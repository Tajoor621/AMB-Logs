export function tripFields(esc, entry, reuse = false, route = null) {
  const trip = entry?.trip;
  const val = (name) => esc(trip?.[name] || '');
  return `<fieldset class="trip-fields"><legend>Trip route and time</legend>
<p class="muted">Enter both locations and times for a journey. Leave all fields blank only for a fare without recorded trip details. Times are local, in 24-hour format.</p>
${reuse ? `<button type="button" data-act="last-route" ${route ? '' : 'disabled'}>Use client’s last route</button><p class="muted" data-last-route>${route ? esc('Saved: ' + route.pickup + ' → ' + route.dropoff) : 'No previous route recorded for this client.'}</p>` : ''}
<label>Pickup location<input name="pickup" maxlength="160" placeholder="e.g. Dubai Marina" value="${val('pickup')}"></label>
<label>Drop-off location<input name="dropoff" maxlength="160" placeholder="e.g. Airport Terminal 3" value="${val('dropoff')}"></label>
<div class="row"><div><label>Pickup time<input type="time" name="departure" value="${val('departure')}"></label></div>
<div><label>Drop-off time<input type="time" name="arrival" value="${val('arrival')}"></label></div>
<div><label>Drop-off date (if another day)<input type="date" name="arrival_date" value="${trip && trip.arrival_date !== entry.business_date ? val('arrival_date') : ''}"></label></div></div></fieldset>`;
}

export function updateLastRoute(form, route, { clear = false } = {}) {
  if (!form?.elements.pickup) return;
  if (clear) {
    form.elements.pickup.value = '';
    form.elements.dropoff.value = '';
    form.elements.departure.value = '';
    form.elements.arrival.value = '';
    form.elements.arrival_date.value = '';
  }
  const info = form.querySelector('[data-last-route]');
  const button = form.querySelector('[data-act="last-route"]');
  if (button) button.disabled = !route;
  if (info)
    info.textContent = route
      ? `Saved: ${route.pickup} → ${route.dropoff}`
      : 'No previous route recorded for this client.';
}
