// AMC-Logs logo is integrated here: A4 paper and Excel sheets embed logo.jpg.
// Pure builders. No DOM, no network. Amounts in sheet rows are numbers.

import { neutralizeCell } from './cells.mjs';
import { displayMajor, exportMajor } from '../domain/money.mjs';
import { tripText } from '../domain/trips.mjs';

const text = new TextEncoder();

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512" role="img" aria-label="AMC-Logs logo"><title>AMC-Logs logo</title><image width="512" height="512" xlink:href="data:image/jpeg;base64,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yx454c088EEcnzWqVyaayiLWHgIiL08CIiAIiIAiIgCIiAIiIAiIgCIiAIiIAiIgCIiAIiIAp32cLuOo7qQvyuTqYytPi8lV9quPLYY3zUZ4mdRAJAL3tHPB81BEHgfBQqQ34OD6VglGW7JMtjCY/T+B05mtA5zW2AfDqZta5Uy+LmltV6Vqs+QMjsgMDwx7ZpBy0OLT0u4I5X4wU+E2swOatwaqxOoNQ5erHRqVsUZJq1aHv4pnzTSuY0Fx7kNaxvJ94l3HABqoknzJQknzKp/D55y0fPlr/MEuJjki7XfovkNyMnuBg9e6SoY7OyyWr1LUmK9tt450r+8ljZXfC9kzmu5DHsPvDjks5cF68ZqrEZfc7UupdDatg27vTTRx4qpPWbXx92m1nQ9kwiY5jZHdDJCxzDGSXjkEDmluTxxyg8PJR/CLr6MdHLy18T3ivqJnv1kNO5LcKS1pxtEsNSu2/Njq5gp2LgiaJ5IIyB0Ruk5IHS0eZAAIChiItFOChFRXQVyeXkIiKZ4EREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQBERAEREAREQH//2Q=="/></svg>`;

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function safeText(value) {
  if (typeof value === 'string' && /^-?\d+\.\d{2}$/.test(value)) return value;
  const safe = neutralizeCell(value);
  return typeof safe === 'number' ? String(safe) : safe;
}

function colName(index) {
  let n = index + 1;
  let s = '';
  while (n) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

// Stored ZIP (method 0). Excel opens it without a compression library.
export function zipStore(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  const time = 10 << 11;
  const date = (46 << 9) | (12 << 5) | 1;
  for (const file of files) {
    const name = text.encode(file.name);
    const data = file.data instanceof Uint8Array ? file.data : text.encode(file.data);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, time, true);
    dv.setUint16(12, date, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true);
    dv.setUint32(22, data.length, true);
    dv.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    parts.push(local);
    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);
    central.push(cen);
    offset += local.length;
  }
  let centralSize = 0;
  for (const c of central) centralSize += c.length;
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  for (const c of central) {
    out.set(c, p);
    p += c.length;
  }
  out.set(eocd, p);
  return out;
}

function xmlCell(value, ref) {
  if (value == null || value === '') return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}" s="2"><v>${value}</v></c>`;
  }
  if (typeof value === 'object') {
    const raw = value.v;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return `<c r="${ref}" s="${value.out ? 3 : 2}"><v>${raw}</v></c>`;
    }
    const style = value.header ? ' s="1"' : value.wrap || value.top ? ' s="4"' : '';
    return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${esc(safeText(raw))}</t></is></c>`;
  }
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(safeText(value))}</t></is></c>`;
}

function sheetXml(rows, withLogo, withWatermark) {
  const start = withLogo ? 6 : 1;
  const body = rows
    .map((row, i) => {
      const r = start + i;
      const cells = (row || []).map((value, c) => xmlCell(value, `${colName(c)}${r}`)).join('');
      const wrapIndex = (row || []).findIndex(
        (value) => value && typeof value === 'object' && value.wrap,
      );
      const wrap = row?.[wrapIndex];
      const wrapColumns = wrapIndex === 0 ? 22 : wrapIndex === 1 ? 42 : 18;
      const height = wrap
        ? Math.min(
            409,
            Math.max(
              20,
              String(wrap.v)
                .split('\n')
                .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / wrapColumns)), 0) * 19,
            ),
          )
        : 0;
      const hidden = typeof row?.[0] === 'string' && row[0].startsWith('ASTSIG1:');
      return `<row r="${r}"${hidden ? ' hidden="1"' : ''}${height ? ` ht="${height}" customHeight="1"` : ''}>${cells}</row>`;
    })
    .join('');
  const spacer = withLogo
    ? '<row r="1" ht="18" customHeight="1"/><row r="2" ht="18" customHeight="1"/><row r="3" ht="18" customHeight="1"/><row r="4" ht="18" customHeight="1"/><row r="5" ht="8" customHeight="1"/>'
    : '';
  const drawing = withLogo ? '<drawing r:id="rId1"/>' : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${withWatermark ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ''}
<sheetFormatPr defaultRowHeight="16"/>
<cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="48" customWidth="1"/><col min="3" max="6" width="20" customWidth="1"/></cols>
<sheetData>${spacer}${body}</sheetData>
${withWatermark ? '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.25" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' : ''}
${drawing}
</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF173B86"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF4B6C8"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="4" fontId="0" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function drawingXml(withWatermark) {
  const emu = 777240;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor>
<xdr:from><xdr:col>0</xdr:col><xdr:colOff>80000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>40000</xdr:rowOff></xdr:from>
<xdr:ext cx="${emu}" cy="${emu}"/>
<xdr:pic>
<xdr:nvPicPr><xdr:cNvPr id="1" name="AMC-Logs logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu}" cy="${emu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
</xdr:pic>
<xdr:clientData/>
</xdr:oneCellAnchor>
${withWatermark ? `<xdr:oneCellAnchor><xdr:from><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>7</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="4050000" cy="4050000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="AMC-Logs shaded watermark"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rIdWatermark"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="4050000" cy="4050000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>` : ''}
</xdr:wsDr>`;
}

function sheetName(name, used) {
  let base =
    String(name || 'Sheet')
      .replace(/[\\/*?:[\]]/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet';
  let n = base;
  let i = 2;
  while (used.has(n)) n = `${base.slice(0, 28)} ${i++}`;
  used.add(n);
  return n;
}

// sheets: [{ name, rows }] where a cell may be a number, string, or { v, header:true }.
// logoJpeg: Uint8Array of the AMC-Logs logo, embedded on every sheet.
export function excelWorkbook(sheets, logoJpeg, watermarkPng, sealJson) {
  if (!sheets?.length) throw new Error('Excel workbook needs a sheet');
  const withLogo = logoJpeg instanceof Uint8Array && logoJpeg.length > 0;
  const withWatermark = withLogo && watermarkPng instanceof Uint8Array && watermarkPng.length > 0;
  const used = new Set();
  const names = sheets.map((s) => sheetName(s.name, used));
  const files = [];
  const overrides = [
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
  ];
  const workbookRels = [
    '<Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
  ];
  const sheetTags = names
    .map((name, i) => `<sheet name="${esc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('');
  names.forEach((name, i) => {
    const n = i + 1;
    overrides.push(
      `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    );
    workbookRels.push(
      `<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`,
    );
    files.push({
      name: `xl/worksheets/sheet${n}.xml`,
      data: sheetXml(sheets[i].rows || [], withLogo, withWatermark),
    });
    if (withLogo) {
      overrides.push(
        `<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
      );
      files.push({ name: `xl/drawings/drawing${n}.xml`, data: drawingXml(withWatermark) });
      files.push({
        name: `xl/drawings/_rels/drawing${n}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.jpg"/>${withWatermark ? '<Relationship Id="rIdWatermark" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/watermark.png"/>' : ''}</Relationships>`,
      });
    }
    if (withLogo || withWatermark) {
      files.push({
        name: `xl/worksheets/_rels/sheet${n}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${withLogo ? `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/>` : ''}</Relationships>`,
      });
    }
  });
  if (withLogo) files.push({ name: 'xl/media/logo.jpg', data: logoJpeg });
  if (withWatermark) files.push({ name: 'xl/media/watermark.png', data: watermarkPng });
  // Keep the full signature outside cells: Excel limits cell text and long cells distort print scaling.
  if (sealJson) {
    workbookRels.push(
      '<Relationship Id="rSeal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/item1.xml"/>',
    );
    files.push({
      name: 'customXml/item1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><amc:seal xmlns:amc="urn:amc-logs:signature:1">${esc(sealJson)}</amc:seal>`,
    });
  }
  files.push(
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${withLogo || withWatermark ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : ''}${withWatermark ? '<Default Extension="png" ContentType="image/png"/>' : ''}${overrides.join('')}</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetTags}</sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${workbookRels.join('')}</Relationships>`,
    },
    { name: 'xl/styles.xml', data: STYLES },
  );
  return zipStore(files);
}

function money(n, currency) {
  const sign = n < 0 ? '−' : '';
  return `${sign}${Math.abs(Number(n) || 0).toFixed(2)} ${esc(currency || '')}`.trim();
}

function mark(logoHref) {
  if (logoHref) return `<img src="${esc(logoHref)}" alt="AMC-Logs logo" width="84" height="84">`;
  return LOGO_SVG;
}

function watermarkMarkup(doc) {
  return `<div class="report-watermark${doc.watermarkHref ? ' shaded' : ''}" aria-hidden="true">${mark(doc.watermarkHref || doc.logoHref)}</div>`;
}
const WATERMARK_CSS = `
.report-watermark{position:absolute;z-index:-1;pointer-events:none;left:50%;top:50%;transform:translate(-50%,-50%);width:min(77%,145mm)}
.report-watermark img,.report-watermark svg{display:block;width:100%;height:auto;filter:grayscale(1) invert(1);opacity:.19}
.report-watermark.shaded img,.report-watermark.shaded svg{filter:none;opacity:1}
@media print{.report-watermark{position:fixed;width:145mm;max-width:85%;top:50%;left:50%}}
`;
function plain(n) {
  return displayMajor(n);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function prettyDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return iso || '';
  return `${Number(m[3])}-${MONTHS[Number(m[2]) - 1]}-${m[1]}`;
}

// Running balance is cash in minus cash out, in major units.
// Final balance equals -(opening + fares - receipts) / 100, the client balance with the sign flipped.
export function cashbookFrom(st) {
  let pos = -(st.opening || 0);
  let faresMinor = 0,
    paidMinor = 0;
  const rows = [];
  const major = exportMajor;
  if (st.opening) {
    rows.push({
      date: prettyDate(st.from),
      notes: 'Opening balance',
      cashIn: null,
      cashOut: null,
      balance: major(pos),
    });
  }
  for (const e of st.lines || []) {
    const cashIn = e.type === 'receipt' ? e.amount_minor : 0;
    const cashOut = e.type === 'fare' ? e.amount_minor : 0;
    paidMinor += cashIn;
    faresMinor += cashOut;
    pos += cashIn - cashOut;
    const written = String(e.description || '').trim();
    const notes =
      e.type === 'fare'
        ? [tripText(e), written || 'Fare'].filter(Boolean).join('\n')
        : [written, e.payment_method].filter(Boolean).join(' · ') || 'Payment';
    rows.push({
      date: prettyDate(e.business_date),
      notes,
      cashIn: cashIn ? major(cashIn) : null,
      cashOut: cashOut ? major(cashOut) : null,
      balance: major(pos),
    });
  }
  const summary = [
    ['Opening balance (owed + / credit -)', major(st.opening || 0)],
    ['Period fares', major(faresMinor)],
    ['Period payments', major(paidMinor)],
    ['Balance', major(pos)],
    [pos > 0 ? 'Credit balance' : 'Amount due', major(Math.abs(pos))],
  ];
  return {
    rows,
    summary,
    asOf: prettyDate(st.to),
    period: `${prettyDate(st.from)} to ${prettyDate(st.to)}`,
    title: st.name || '',
    closing: major(pos),
  };
}

const CASHBOOK_CSS = `
.cashbook{position:relative;isolation:isolate;color:#111;background:#fff;padding:6mm 0 10mm;font:12pt Calibri,"Segoe UI",Arial,sans-serif}
.cashbook .mark{display:flex;justify-content:center;margin-top:4mm}
.cashbook .mark img,.cashbook .mark svg{width:16mm;height:16mm;border-radius:3.5mm}
.cashbook h1{text-align:center;font-size:18pt;letter-spacing:.06em;margin:8mm 0 8mm;font-weight:700;color:#111}
.cashbook .asof{margin:0 0 5mm;font-size:11pt;color:#111}
.cashbook table{width:100%;border-collapse:collapse;display:table;white-space:normal;overflow:visible}
.cashbook th{background:#e9e2d4;border:1px solid #8d8d8d;padding:2mm 2.2mm;text-align:left;font-weight:650;font-size:11pt;letter-spacing:0;text-transform:none;color:#111}
.cashbook td{border:1px solid #b5b5b5;padding:2mm 2.2mm;background:transparent;color:#111;vertical-align:middle}
.cashbook td.out{background:#f4b6c86b}
.cashbook td.trip-note{white-space:pre-line;overflow-wrap:anywhere;word-break:break-word}
.cashbook .num,.cashbook th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.cashbook h2{font-size:13pt;margin:8mm 0 3mm;font-weight:700;color:#111}
.cashbook .sum{width:100%;max-width:120mm;margin:0}
.cashbook .thanks{margin-top:12mm;font-size:12pt}
.cashbook .docno{margin:2mm 0 0;color:#64748b;font-size:9pt}
`;

// Cash-book statement: centered name, date, Cash In / Cash Out / Balance. AMC-Logs logo sits above the title.
export function cashbookMarkup(doc) {
  const title = esc(String(doc.title || 'Statement').toUpperCase());
  const body = (doc.rows || [])
    .map((r) => {
      const hasOut = r.cashOut != null && r.cashOut !== '';
      return `<tr><td>${esc(r.date)}</td><td class="trip-note">${esc(r.notes)}</td><td class="num">${esc(plain(r.cashIn))}</td><td class="num${hasOut ? ' out' : ''}">${hasOut ? esc(plain(r.cashOut)) : ''}</td><td class="num">${esc(plain(r.balance))}</td></tr>`;
    })
    .join('');
  const summary = (doc.summary || [])
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${esc(plain(v))}</td></tr>`)
    .join('');
  const tail = [doc.docNo, doc.currency].filter(Boolean).join(' · ');
  return `<section class="cashbook">
${watermarkMarkup(doc)}
<div class="mark">${mark(doc.logoHref)}</div>
<h1>${title}</h1>
<p class="asof">Statement period: ${esc(doc.period || doc.asOf || '')} · ${esc(doc.currency || '')}</p>
<table>
<thead><tr><th>Date</th><th>Trip route / time / notes</th><th class="num">Cash In</th><th class="num">Cash Out</th><th class="num">Balance</th></tr></thead>
<tbody>${body || '<tr><td colspan="5">No lines in this period.</td></tr>'}</tbody>
</table>
<h2>Summary</h2>
<table class="sum"><tbody>${summary}</tbody></table>
<p class="thanks">${esc(doc.thanks || 'Thanks for your business')}</p>
${tail ? `<p class="docno">${esc(tail)}</p>` : ''}
${sealMarkup(doc)}
</section>`;
}

function sealMarkup(doc) {
  if (!doc.sealJson) return '';
  const note = doc.sealFingerprint
    ? `<p class="docno">Digitally signed · ${esc(doc.sealFingerprint)}</p>`
    : '';
  return `${note}<script type="application/json" id="ast-signature">${doc.sealJson}</script>`;
}

function cashbookPage(doc) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(doc.docNo || doc.title || 'AMC-Logs statement')}</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#111}
.page{width:182mm;margin:0 auto}
${CASHBOOK_CSS}
${WATERMARK_CSS}
.noprint{position:sticky;top:0;background:#352814;color:#fff;padding:8px 12px;display:flex;gap:8px;align-items:center}
.noprint button{background:#fff;color:#352814;border:0;border-radius:8px;padding:8px 12px;font:inherit;font-weight:700}
@media print{.noprint{display:none}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{width:auto}thead{display:table-header-group}tr{break-inside:avoid}.sum{break-inside:avoid}}
</style>
</head>
<body>
<div class="noprint"><button onclick="print()">Print A4</button><span>AMC-Logs logo · clean A4 paper</span></div>
<main class="page">${cashbookMarkup(doc)}</main>
</body>
</html>`;
}

// Clean A4 stationery. No app chrome. logoHref should be a data URL so a shared file still shows the AMC-Logs logo.
export function a4Document(doc) {
  if (doc.kind === 'cashbook') return cashbookPage(doc);
  const logo = mark(doc.logoHref);
  const meta = (doc.meta || [])
    .map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`)
    .join('');
  const head = (doc.columns || [])
    .map((c, i) => `<th class="${i === doc.columns.length - 1 ? 'num' : ''}">${esc(c)}</th>`)
    .join('');
  const body = (doc.rows || [])
    .map(
      (row) =>
        `<tr>${row
          .map((cell, i) => {
            const last = i === row.length - 1;
            const shown = last && typeof cell === 'number' ? money(cell, doc.currency) : esc(cell);
            return `<td class="${last ? 'num' : ''}">${shown}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('');
  const totals = (doc.totals || [])
    .map(
      ([k, v], i, arr) =>
        `<tr class="${i === arr.length - 1 ? 'close' : ''}"><td>${esc(k)}</td><td class="num">${typeof v === 'number' ? money(v, doc.currency) : esc(v)}</td></tr>`,
    )
    .join('');
  const slips = doc.slips;
  const slipHtml = slips
    ? slips
        .map(
          (s) => `<article class="slip">
    <header class="band">${logo}<div><div class="biz">${esc(doc.business || 'AMC-Logs')}</div><div class="product">AMC-Logs · Fleet & Accounts</div></div></header>
    <p class="kicker">Official receipt</p>
    <h1>${esc(s.number)}</h1>
    <dl>
      <div><dt>Date</dt><dd>${esc(s.date)}</dd></div>
      <div><dt>Received from</dt><dd>${esc(s.client)}</dd></div>
      <div><dt>Method</dt><dd>${esc(s.method || '—')}</dd></div>
      <div><dt>Currency</dt><dd>${esc(doc.currency || '')}</dd></div>
    </dl>
    <p class="amount">${money(s.amount, doc.currency)}</p>
    ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
    <p class="sign">Received with thanks.</p>
    <footer>${esc(doc.footer || '')}</footer>
  </article>`,
        )
        .join('')
    : '';
  const tableHtml = slips
    ? ''
    : `<table><thead><tr>${head}</tr></thead><tbody>${body || '<tr><td colspan="4">No lines in this period.</td></tr>'}</tbody></table>
    <table class="totals">${totals}</table>
    <p class="foot">${esc(doc.footer || '')}</p>`;
  const letter = slips
    ? ''
    : `<header class="band">${logo}<div><div class="biz">${esc(doc.business || 'AMC-Logs')}</div><div class="product">AMC-Logs · Fleet & Accounts</div><h1>${esc(doc.heading || 'Document')}</h1><p class="docno">${esc(doc.docNo || '')}</p></div></header><section class="meta">${meta}</section>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(doc.docNo || doc.heading || 'AMC-Logs')}</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#172033}
body{font:11.5pt "Segoe UI",Calibri,Arial,sans-serif}
.page{position:relative;isolation:isolate;width:182mm;margin:0 auto;padding:8mm 0 12mm}
${WATERMARK_CSS}
.band{display:flex;gap:6mm;align-items:center;border-bottom:2.5px solid #352814;padding-bottom:4mm;margin-bottom:6mm}
.band img,.band svg{width:22mm;height:22mm;border-radius:4mm;flex:none}
.biz{font-size:16pt;font-weight:700;color:#352814;line-height:1.1}
.product{font-size:9pt;letter-spacing:.08em;text-transform:uppercase;color:#755410;margin-top:1mm}
h1{font-size:13.5pt;margin:2mm 0 0;font-weight:650}
.docno{margin:1mm 0 0;color:#475569;font-size:10pt}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:2mm 8mm;margin:0 0 6mm}
.meta span{display:block;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase;color:#64748b}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-size:8.5pt;letter-spacing:.06em;text-transform:uppercase;color:#755410;border-bottom:1.5px solid #352814;padding:2mm 2mm 1.5mm}
td{padding:2.2mm 2mm;border-bottom:1px solid #e6ebf2;vertical-align:top}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.totals{width:78mm;margin:6mm 0 0 auto}
.totals td{border-bottom:1px solid #e6ebf2}
.totals .close td{border-bottom:0;border-top:2px solid #352814;font-weight:700;color:#352814;font-size:12.5pt}
.foot,.slip footer{margin-top:8mm;font-size:8.5pt;color:#64748b}
.slip{border:1px solid #d5deea;border-radius:3mm;padding:10mm;margin:0 0 8mm;break-after:page;page-break-after:always;min-height:150mm}
.slip:last-child{break-after:auto;page-break-after:auto}
.kicker{margin:0;letter-spacing:.14em;text-transform:uppercase;color:#755410;font-size:9pt}
.slip h1{font-size:14pt;color:#352814}
dl{display:grid;grid-template-columns:1fr 1fr;gap:3mm 8mm;margin:6mm 0}
dt{font-size:8pt;letter-spacing:.06em;text-transform:uppercase;color:#64748b}
dd{margin:0;font-weight:650}
.amount{font-size:22pt;font-weight:700;color:#352814;margin:4mm 0}
.note{margin:0 0 6mm}
.sign{margin-top:12mm;border-top:1px solid #d5deea;padding-top:3mm;color:#334155}
.noprint{position:sticky;top:0;background:#352814;color:#fff;padding:8px 12px;display:flex;gap:8px;align-items:center}
.noprint button{background:#fff;color:#352814;border:0;border-radius:8px;padding:8px 12px;font:inherit;font-weight:700}
@media print{.noprint{display:none}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.page{width:auto;padding:0}}
</style>
</head>
<body>
<div class="noprint"><button onclick="print()">Print A4</button><span>AMC-Logs logo · clean A4 paper</span></div>
<main class="page">
${watermarkMarkup(doc)}
${letter}
${tableHtml}
${slipHtml}
${sealMarkup(doc)}
</main>
</body>
</html>`;
}
