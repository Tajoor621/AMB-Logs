// AST-Logs logo is integrated here: this view is part of the shell that shows the logo.
let ui;
export function bind(value) {
  ui = value;
}

export function taxiView() {
  const { localDate, esc, desc, money, tbl, S, taxiEdit, CATS } = ui;
  S.vehicles ||= [];
  S.drivers ||= [];
  const cur = S.meta.currency,
    today = localDate();
  const taxiRows = S.entries.filter((e) => e.type === 'fare' && e.taxi_trip && !e.voided_at);
  const todayRows = taxiRows.filter((e) => e.business_date === today);
  const sum = (rows) => rows.reduce((n, e) => n + e.amount_minor, 0);
  const revenue = sum(todayRows);
  const commissions = S.entries
    .filter(
      (e) =>
        e.type === 'commission' &&
        !e.voided_at &&
        e.business_date === today &&
        todayRows.some((f) => f.id === e.fare_id),
    )
    .reduce((n, e) => n + e.amount_minor, 0);
  const assigned = S.vehicles.filter(
    (v) => v.driver_id && S.drivers.some((d) => d.id === v.driver_id && d.active),
  ).length;
  const driverOptions =
    `<option value="">Unassigned</option>` +
    S.drivers
      .filter((d) => d.active)
      .map((d) => `<option value="${d.id}">${esc(d.name)}</option>`)
      .join('');
  const vehicleOptions =
    `<option value="">Select vehicle</option>` +
    S.vehicles
      .filter((v) => v.active)
      .map((v) => `<option value="${v.id}">${esc(v.plate)} · ${esc(v.model)}</option>`)
      .join('');
  const driverName = (id) => S.drivers.find((d) => d.id === id)?.name || '—';
  const vehicleName = (id) => S.vehicles.find((v) => v.id === id)?.plate || '—';
  const tripsTable = taxiRows
    .slice()
    .sort(desc)
    .slice(0, 100)
    .map((e) => [
      e.business_date,
      esc(vehicleName(e.vehicle_id)),
      esc(driverName(e.driver_id)),
      esc(e.description || 'Daily revenue'),
      money(e.amount_minor, cur),
      money(e.driver_share_minor || 0, cur),
    ]);
  const monthStart = today.slice(0, 7) + '-01',
    monthTaxi = taxiRows.filter((e) => e.business_date >= monthStart && e.business_date <= today);
  const monthlyDriverRows = S.drivers
    .map((d) => {
      const entries = monthTaxi.filter((e) => e.driver_id === d.id),
        gross = sum(entries),
        share = sum(entries.map((e) => ({ amount_minor: e.driver_share_minor || 0 }))),
        trips = entries.reduce((n, e) => n + (e.trip_count || 1), 0),
        km = entries.reduce((n, e) => n + (e.distance_km || 0), 0);
      return [
        esc(d.name),
        money(gross, cur),
        money(share, cur),
        money(gross - share, cur),
        trips,
        km.toFixed(1),
      ];
    })
    .filter((r) => Number(r[1].replace(/[^0-9.]/g, '')) > 0);
  const vehicleMonthRows = S.vehicles
    .map((v) => {
      const rows = monthTaxi.filter((e) => e.vehicle_id === v.id),
        gross = sum(rows),
        share = sum(rows.map((e) => ({ amount_minor: e.driver_share_minor || 0 }))),
        expenses = sum(
          S.entries.filter(
            (e) =>
              e.type === 'expense' &&
              e.vehicle_id === v.id &&
              !e.voided_at &&
              e.business_date >= monthStart &&
              e.business_date <= today,
          ),
        ),
        distance = rows.reduce((n, e) => n + (e.distance_km || 0), 0);
      return [
        esc(v.plate),
        esc(v.model),
        money(gross, cur),
        money(share, cur),
        money(expenses, cur),
        money(gross - share - expenses, cur),
        distance.toFixed(1),
      ];
    })
    .filter((r) => r[2] !== money(0, cur) || r[4] !== money(0, cur));
  return `<div class="hero"><h2>Taxi Fleet Operations</h2><p class="muted">Fleet, driver, daily revenue and settlement workspace.</p><div class="toolbar"><span class="pill">${S.vehicles.length} vehicles</span><span class="pill">${S.drivers.filter((d) => d.active).length} active drivers</span></div></div>
<div class="stats"><div class="card"><div class="muted">Revenue today</div><div class="big">${money(revenue, cur)}</div></div><div class="card"><div class="muted">Driver share today</div><div class="big">${money(commissions, cur)}</div></div><div class="card"><div class="muted">Fleet share today</div><div class="big">${money(revenue - commissions, cur)}</div></div><div class="card"><div class="muted">Vehicles assigned</div><div class="big">${assigned} / ${S.vehicles.length}</div></div></div>
<div class="card"><h2>Record taxi revenue</h2><p class="muted">Individual trip or daily total. Driver share is automatically calculated and posted as commission.</p><form data-form="taxi"><div class="row"><div><label>Vehicle<select name="vehicle" required>${vehicleOptions}</select></label></div><div><label>Driver<select name="driver" required>${driverOptions}</select></label></div><div><label>Business date<input type="date" name="date" value="${today}" required></label></div><div><label>Revenue (${esc(cur)})<input name="amount" inputmode="decimal" placeholder="0.00" required></label></div><div><label>Driver share (%)<input name="share" inputmode="decimal" value="50" required></label></div><div><label>Trip count<input name="trips" type="number" min="1" value="1" required></label></div><div><label>Distance (km, optional)<input name="distance" type="number" min="0" step="0.1"></label></div></div><label>Notes / shift details<input name="desc" placeholder="Route, shift, trip summary…"></label><button class="p">Save taxi revenue</button></form></div>
${(() => {
  const alerts = S.vehicles.flatMap((v) => {
    const list = [];
    if (v.service_due_km && Number(v.odometer || 0) >= v.service_due_km)
      list.push(`${esc(v.plate)}: service due at ${Number(v.service_due_km).toLocaleString()} km`);
    for (const [label, date] of [
      ['Insurance', v.insurance_expiry],
      ['Registration', v.registration_expiry],
    ])
      if (date) {
        const days = Math.ceil(
          (Date.parse(date + 'T00:00:00') - Date.parse(today + 'T00:00:00')) / 86400000,
        );
        if (days < 0) list.push(`${esc(v.plate)}: ${label} expired ${Math.abs(days)} day(s) ago`);
        else if (days <= 30) list.push(`${esc(v.plate)}: ${label} expires in ${days} day(s)`);
      }
    return list;
  });
  return alerts.length
    ? `<div class="card"><h2>Fleet reminders</h2><ul>${alerts.map((a) => `<li class="err">${a}</li>`).join('')}</ul></div>`
    : `<div class="card"><h2>Fleet reminders</h2><p class="ok">No service or document expiry reminders due within the next 30 days.</p></div>`;
})()}
<div class="card"><h2>Vehicle register</h2><form data-form="vehicle"><div class="row"><div><label>Registration / plate<input name="plate" required></label></div><div><label>Make / model<input name="model" required></label></div><div><label>Year<input name="year" type="number" min="1950" max="2100" placeholder="2022"></label></div><div><label>Assigned driver<select name="driver">${driverOptions}</select></label></div><div><label>Starting odometer (km)<input name="odo" type="number" min="0" value="0"></label></div><div><label>Service due at (km)<input name="serviceDue" type="number" min="0"></label></div><div><label>Insurance expiry<input name="insurance" type="date"></label></div><div><label>Registration expiry<input name="registration" type="date"></label></div></div><button class="p">Add vehicle</button></form>${
    S.vehicles.length
      ? tbl(
          [
            { h: 'Plate' },
            { h: 'Vehicle' },
            { h: 'Year' },
            { h: 'Driver' },
            { h: 'Odometer' },
            { h: 'Service due' },
            { h: 'Insurance expiry' },
            { h: 'Registration expiry' },
            { h: 'Status' },
            { h: '' },
          ],
          S.vehicles.map((v) => [
            esc(v.plate),
            esc(v.model),
            esc(v.year || '—'),
            esc(driverName(v.driver_id)),
            Number(v.odometer || 0).toLocaleString() + ' km',
            v.service_due_km ? Number(v.service_due_km).toLocaleString() + ' km' : '—',
            esc(v.insurance_expiry || '—'),
            esc(v.registration_expiry || '—'),
            v.active ? 'Active' : 'Inactive',
            `<button data-act="edit-vehicle" data-id="${v.id}">Edit</button><form data-form="assign" data-vehicle="${v.id}" class="toolbar"><select name="driver" aria-label="Assigned driver">${driverOptions.replace('<option value="">Unassigned</option>', '<option value="">Unassigned</option>').replace('<option value="' + v.driver_id + '">', '<option value="' + v.driver_id + '" selected>')}</select><button>Assign</button></form><button data-act="veh-toggle" data-id="${v.id}">${v.active ? 'Deactivate' : 'Activate'}</button><button class="d" data-act="veh-delete" data-id="${v.id}">Remove</button>`,
          ]),
        )
      : '<p class="muted">No vehicles registered.</p>'
  }</div>
${
  taxiEdit?.kind === 'vehicle'
    ? (() => {
        const v = S.vehicles.find((x) => x.id === taxiEdit.id);
        return v
          ? `<div class="card"><h2>Edit vehicle</h2><form data-form="taxi-edit-vehicle" data-id="${v.id}"><div class="row"><div><label>Plate<input name="plate" value="${esc(v.plate)}" required></label></div><div><label>Make / model<input name="model" value="${esc(v.model)}" required></label></div><div><label>Year<input name="year" type="number" min="1950" max="2100" value="${v.year || ''}"></label></div><div><label>Driver assignment<select name="driver">${driverOptions.replace('<option value="">Unassigned</option>', '<option value="">Unassigned</option>').replace('<option value="' + v.driver_id + '">', '<option value="' + v.driver_id + '" selected>')}</select></label></div><div><label>Odometer (km)<input name="odo" type="number" min="${v.odometer || 0}" value="${v.odometer || 0}" required></label></div><div><label>Service due at (km)<input name="serviceDue" type="number" min="0" value="${v.service_due_km || ''}"></label></div><div><label>Insurance expiry<input name="insurance" type="date" value="${v.insurance_expiry || ''}"></label></div><div><label>Registration expiry<input name="registration" type="date" value="${v.registration_expiry || ''}"></label></div></div><button class="p">Save vehicle</button><button type="button" data-act="edit-cancel">Cancel</button></form></div>`
          : '';
      })()
    : ''
}
<div class="card"><h2>Driver register</h2><form data-form="driver"><div class="row"><div><label>Driver name<input name="name" required></label></div><div><label>Phone<input name="phone"></label></div><div><label>Driver ID / reference<input name="ref"></label></div></div><button class="p">Add driver</button></form>${
    S.drivers.length
      ? tbl(
          [{ h: 'Driver' }, { h: 'Phone' }, { h: 'Reference' }, { h: 'Status' }, { h: '' }],
          S.drivers.map((d) => [
            esc(d.name),
            esc(d.phone || '—'),
            esc(d.ref || '—'),
            d.active ? 'Active' : 'Inactive',
            `<button data-act="edit-driver" data-id="${d.id}">Edit</button><button data-act="driver-toggle" data-id="${d.id}">${d.active ? 'Deactivate' : 'Activate'}</button><button class="d" data-act="driver-delete" data-id="${d.id}">Remove</button>`,
          ]),
        )
      : '<p class="muted">No drivers registered.</p>'
  }</div>
<div class="card"><h2>Driver settlements · Month to date</h2><p class="muted">Settlement view totals gross taxi revenue, driver share and fleet share for the current month.</p>${monthlyDriverRows.length ? tbl([{ h: 'Driver' }, { h: 'Gross revenue' }, { h: 'Driver share' }, { h: 'Fleet share' }, { h: 'Trips' }, { h: 'Distance km' }], monthlyDriverRows) : '<p class="muted">No taxi revenue recorded this month.</p>'}</div>
<div class="card"><h2>Vehicle performance · Month to date</h2>${vehicleMonthRows.length ? tbl([{ h: 'Plate' }, { h: 'Vehicle' }, { h: 'Gross revenue' }, { h: 'Driver share' }, { h: 'Vehicle expenses' }, { h: 'Net fleet share' }, { h: 'Distance km' }], vehicleMonthRows) : '<p class="muted">No vehicle activity this month.</p>'}</div>
<div class="card"><h2>Record vehicle expense</h2><form data-form="taxi-expense"><div class="row"><div><label>Vehicle<select name="vehicle">${vehicleOptions}</select></label></div><div><label>Expense category<select name="category">${CATS.map((c) => `<option value="${c}">${c}</option>`).join('')}</select></label></div><div><label>Date<input type="date" name="date" value="${today}" required></label></div><div><label>Amount (${esc(cur)})<input name="amount" inputmode="decimal" required placeholder="0.00"></label></div></div><label>Details / receipt reference<input name="desc"></label><button class="p">Save vehicle expense</button></form></div>
${
  taxiEdit?.kind === 'driver'
    ? (() => {
        const d = S.drivers.find((x) => x.id === taxiEdit.id);
        return d
          ? `<div class="card"><h2>Edit driver</h2><form data-form="taxi-edit-driver" data-id="${d.id}"><div class="row"><div><label>Driver name<input name="name" value="${esc(d.name)}" required></label></div><div><label>Phone<input name="phone" value="${esc(d.phone || '')}"></label></div><div><label>Reference<input name="ref" value="${esc(d.ref || '')}"></label></div></div><button class="p">Save driver</button><button type="button" data-act="edit-cancel">Cancel</button></form></div>`
          : '';
      })()
    : ''
}
<div class="card"><h2>Taxi revenue history</h2><button data-act="taxi-csv">Export taxi CSV</button>${taxiRows.length ? tbl([{ h: 'Date' }, { h: 'Vehicle' }, { h: 'Driver' }, { h: 'Description' }, { h: 'Gross' }, { h: 'Driver share' }], tripsTable) : '<p class="muted">Records will appear after entries are saved.</p>'}</div>`;
}

export const handlers = {
  actions: {
    'edit-vehicle': (b) => {
      ui.taxiEdit = { kind: 'vehicle', id: b.dataset.id };
      ui.view = 'taxi';
      ui.render();
    },
    'edit-driver': (b) => {
      ui.taxiEdit = { kind: 'driver', id: b.dataset.id };
      ui.view = 'taxi';
      ui.render();
    },
    'edit-cancel': () => {
      ui.taxiEdit = null;
      ui.render();
    },
    'veh-toggle': async (b) => {
      const v = ui.S.vehicles.find((x) => x.id === b.dataset.id);
      if (v) {
        v.active = !v.active;
        await ui.save();
        ui.ok(v.active ? 'Vehicle activated' : 'Vehicle deactivated');
      }
    },
    'veh-delete': async (b) => {
      const v = ui.S.vehicles.find((x) => x.id === b.dataset.id);
      if (!v) return;
      if (ui.S.entries.some((e) => e.vehicle_id === v.id))
        throw new Error('Vehicle has linked taxi records; deactivate instead.');
      if (confirm('Remove this vehicle?')) {
        ui.S.vehicles = ui.S.vehicles.filter((x) => x.id !== v.id);
        await ui.save();
        ui.ok('Vehicle removed');
      }
    },
    'driver-toggle': async (b) => {
      const d = ui.S.drivers.find((x) => x.id === b.dataset.id);
      if (d) {
        d.active = !d.active;
        await ui.save();
        ui.ok(d.active ? 'Driver activated' : 'Driver deactivated');
      }
    },
    'driver-delete': async (b) => {
      const d = ui.S.drivers.find((x) => x.id === b.dataset.id);
      if (!d) return;
      if (ui.S.entries.some((e) => e.driver_id === d.id))
        throw new Error('Driver has linked taxi records; deactivate instead.');
      if (confirm('Remove this driver?')) {
        ui.S.drivers = ui.S.drivers.filter((x) => x.id !== d.id);
        ui.S.vehicles.forEach((v) => {
          if (v.driver_id === d.id) v.driver_id = '';
        });
        await ui.save();
        ui.ok('Driver removed');
      }
    },
    'taxi-csv': () => {
      const rows = [
        [
          'Date',
          'Vehicle',
          'Driver',
          'Gross',
          'Driver share',
          'Fleet share',
          'Trip count',
          'Distance km',
          'Notes',
        ],
        ...ui.S.entries
          .filter((e) => e.type === 'fare' && e.taxi_trip && !e.voided_at)
          .map((e) => [
            e.business_date,
            ui.S.vehicles.find((v) => v.id === e.vehicle_id)?.plate || '',
            ui.S.drivers.find((d) => d.id === e.driver_id)?.name || '',
            Number((e.amount_minor / 100).toFixed(2)),
            Number((e.driver_share_minor / 100).toFixed(2)),
            Number(((e.amount_minor - (e.driver_share_minor || 0)) / 100).toFixed(2)),
            e.trip_count || 1,
            e.distance_km || '',
            e.description || '',
          ]),
      ];
      const csv = rows.map((row) => row.map((value) => ui.csvField(value)).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
      Object.assign(document.createElement('a'), {
        href: url,
        download: `ast-logs-taxi-${ui.localDate()}.csv`,
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
  },
  forms: {
    vehicle: async function (f, d) {
      const plate = String(d.get('plate')).trim().toUpperCase();
      if (ui.S.vehicles.some((v) => v.plate.toUpperCase() === plate))
        throw new Error('Registration already exists.');
      const did = d.get('driver') || '';
      if (did && ui.S.vehicles.some((v) => v.active && v.driver_id === did))
        throw new Error('Driver already assigned to an active vehicle.');
      ui.S.vehicles.push({
        id: crypto.randomUUID(),
        plate,
        model: String(d.get('model')).trim(),
        year: Number(d.get('year')) || null,
        driver_id: did,
        odometer: Number(d.get('odo')) || 0,
        service_due_km: Number(d.get('serviceDue')) || null,
        insurance_expiry: d.get('insurance') || '',
        registration_expiry: d.get('registration') || '',
        active: true,
        created_at: new Date().toISOString(),
      });
      await ui.save();
      ui.ok('Vehicle added');
    },
    'taxi-edit-vehicle': async function (f, d) {
      const v = ui.S.vehicles.find((x) => x.id === f.dataset.id);
      if (!v) throw new Error('Vehicle record unavailable.');
      const plate = String(d.get('plate')).trim().toUpperCase();
      if (ui.S.vehicles.some((x) => x.id !== v.id && x.plate.toUpperCase() === plate))
        throw new Error('Another vehicle already uses this registration.');
      const driverId = d.get('driver') || '';
      if (driverId) ui.validateTaxiAssignment(ui.S.vehicles, v.id, driverId);
      const odo = Number(d.get('odo'));
      if (!Number.isFinite(odo) || odo < (v.odometer || 0))
        throw new Error('Odometer cannot be reduced.');
      v.plate = plate;
      v.model = String(d.get('model')).trim();
      v.year = Number(d.get('year')) || null;
      v.driver_id = driverId;
      v.odometer = odo;
      v.service_due_km = Number(d.get('serviceDue')) || null;
      v.insurance_expiry = d.get('insurance') || '';
      v.registration_expiry = d.get('registration') || '';
      ui.taxiEdit = null;
      await ui.save();
      ui.ok('Vehicle updated');
    },
    'taxi-edit-driver': async function (f, d) {
      const driver = ui.S.drivers.find((x) => x.id === f.dataset.id);
      if (!driver) throw new Error('Driver record unavailable.');
      const name = String(d.get('name')).trim();
      if (
        ui.S.drivers.some((x) => x.id !== driver.id && x.name.toLowerCase() === name.toLowerCase())
      )
        throw new Error('Another driver already has this name.');
      driver.name = name;
      driver.phone = String(d.get('phone') || '').trim();
      driver.ref = String(d.get('ref') || '').trim();
      ui.taxiEdit = null;
      await ui.save();
      ui.ok('Driver profile updated');
    },
    assign: async function (f, d) {
      const vehicle = ui.S.vehicles.find((v) => v.id === f.dataset.vehicle);
      if (!vehicle) throw new Error('Vehicle not found.');
      const driverId = d.get('driver') || '';
      if (driverId) ui.validateTaxiAssignment(ui.S.vehicles, vehicle.id, driverId);
      vehicle.driver_id = driverId;
      await ui.save();
      ui.ok('Driver assignment updated');
    },
    driver: async function (f, d) {
      const name = String(d.get('name')).trim();
      if (ui.S.drivers.some((x) => x.name.toLowerCase() === name.toLowerCase()))
        throw new Error('Driver already exists.');
      ui.S.drivers.push({
        id: crypto.randomUUID(),
        name,
        phone: String(d.get('phone') || '').trim(),
        ref: String(d.get('ref') || '').trim(),
        active: true,
        created_at: new Date().toISOString(),
      });
      await ui.save();
      ui.ok('Driver added');
    },
    'taxi-expense': async function (f, d) {
      const amt = ui.toMinor(d.get('amount'));
      if (amt <= 0) throw new Error('Expense amount must be greater than zero.');
      const vehicleId = d.get('vehicle') || '';
      const vehicle = ui.S.vehicles.find((v) => v.id === vehicleId && v.active);
      if (!vehicle) throw new Error('Choose an active vehicle.');
      ui.S.entries.push({
        id: crypto.randomUUID(),
        type: 'expense',
        taxi_expense: true,
        vehicle_id: vehicle.id,
        business_date: d.get('date'),
        amount_minor: amt,
        category: d.get('category'),
        description: String(d.get('desc') || '').trim(),
        created_at: new Date().toISOString(),
        voided_at: null,
      });
      await ui.save();
      ui.ok('Vehicle expense recorded');
    },
    taxi: async function (f, d) {
      const amt = ui.toMinor(d.get('amount')),
        share = Number(d.get('share')),
        trips = Number(d.get('trips'));
      if (amt <= 0) throw new Error('Revenue must be greater than zero.');
      if (!Number.isFinite(share) || share < 0 || share > 100)
        throw new Error('Driver share must be 0–100%.');
      if (!Number.isInteger(trips) || trips < 1)
        throw new Error('Trip count must be a whole number of at least 1.');
      const vehicle = ui.S.vehicles.find((v) => v.id === d.get('vehicle') && v.active),
        driver = ui.S.drivers.find((x) => x.id === d.get('driver') && x.active);
      if (!vehicle || !driver) throw new Error('Select an active vehicle and driver.');
      if (vehicle.driver_id && vehicle.driver_id !== driver.id)
        throw new Error('Vehicle assigned to a different driver.');
      if (ui.S.vehicles.some((v) => v.active && v.id !== vehicle.id && v.driver_id === driver.id))
        throw new Error('Driver assigned to another active vehicle.');
      const now = new Date().toISOString(),
        com = ui.taxiCommissionMinor(amt, share),
        e = ui.createTaxiRevenueEntry({
          id: crypto.randomUUID(),
          vehicleId: vehicle.id,
          driverId: driver.id,
          date: d.get('date'),
          grossMinor: amt,
          sharePercent: share,
          tripCount: trips,
          distanceKm: Number(d.get('distance')) || 0,
          description: d.get('desc') || '',
          createdAt: now,
        });
      ui.S.entries.push(e);
      if (com)
        ui.S.entries.push({
          id: crypto.randomUUID(),
          type: 'commission',
          taxi_trip: true,
          fare_id: e.id,
          vehicle_id: vehicle.id,
          driver_id: driver.id,
          business_date: e.business_date,
          amount_minor: com,
          category: 'driver_commission',
          description: 'Taxi driver share',
          created_at: now,
          voided_at: null,
        });
      if (!vehicle.driver_id) vehicle.driver_id = driver.id;
      if (e.distance_km > 0) vehicle.odometer = (Number(vehicle.odometer) || 0) + e.distance_km;
      await ui.save();
      ui.ok(
        `Taxi revenue saved: ${ui.money(amt, ui.S.meta.currency)} · Driver share ${ui.money(com, ui.S.meta.currency)}`,
      );
    },
  },
  changes: {},
};
