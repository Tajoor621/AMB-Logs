// Real A4 PDF. Render page artwork locally with browser fonts so complex-script names and
// notes are faithfully drawn without a font download. JPEG pages are high-resolution.
import { displayMajor } from '../domain/money.mjs';
const encoder = new TextEncoder();
const W = 595.28,
  H = 841.89,
  M = 34,
  SCALE = 2.5;
const cols = [78, 198, 80, 80, W - 2 * M - 436];
const txt = (s) => encoder.encode(s);

export function packPdf(images, sealJson = '') {
  if (!images.length) throw new Error('PDF needs at least one page');
  const objects = [];
  const add = (...parts) => {
    objects.push(parts.map((p) => (typeof p === 'string' ? txt(p) : p)));
    return objects.length;
  };
  const stream = (dict, bytes) => [
    `<< ${dict} /Length ${bytes.length} >>\nstream\n`,
    bytes,
    '\nendstream',
  ];
  const catalog = add('');
  const pages = add('');
  const pageIds = [];
  for (const image of images) {
    if (!(image.bytes instanceof Uint8Array) || image.width <= 0 || image.height <= 0)
      throw new Error('Invalid PDF page');
    const img = add(
      ...stream(
        `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
        image.bytes,
      ),
    );
    const content = add(...stream('', txt(`q\n${W} 0 0 ${H} 0 0 cm\n/Im0 Do\nQ\n`)));
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>`,
      ),
    );
  }
  let names = '';
  if (sealJson) {
    const embedded = add(
      ...stream('/Type /EmbeddedFile /Subtype /application#2Fjson', txt(sealJson)),
    );
    const spec = add(`<< /Type /Filespec /F (amc-signature.json) /EF << /F ${embedded} 0 R >> >>`);
    names = ` /Names << /EmbeddedFiles << /Names [(amc-signature.json) ${spec} 0 R] >> >>`;
  }
  objects[catalog - 1] = [txt(`<< /Type /Catalog /Pages ${pages} 0 R${names} >>`)];
  objects[pages - 1] = [
    txt(
      `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((n) => n + ' 0 R').join(' ')}] >>`,
    ),
  ];
  const parts = [txt('%PDF-1.7\n'), new Uint8Array([37, 226, 227, 207, 211, 10])];
  let offset = parts.reduce((n, p) => n + p.length, 0);
  const offsets = [0];
  const push = (part) => {
    parts.push(part);
    offset += part.length;
  };
  objects.forEach((obj, i) => {
    offsets.push(offset);
    push(txt(`${i + 1} 0 obj\n`));
    obj.forEach(push);
    push(txt('\nendobj\n'));
  });
  const start = offset;
  push(
    txt(
      `xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
        .join(
          '',
        )}trailer\n<< /Size ${offsets.length} /Root ${catalog} 0 R >>\nstartxref\n${start}\n%%EOF\n`,
    ),
  );
  const out = new Uint8Array(offset);
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

export function wrapText(value, max, measure) {
  const result = [];
  for (const paragraph of String(value ?? '').split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/u)) {
      const joined = line ? line + ' ' + word : word;
      if (measure(joined) <= max) {
        line = joined;
        continue;
      }
      if (line) result.push(line);
      line = '';
      // Never clip an unbroken reference or long client name.
      for (const ch of Array.from(word)) {
        if (line && measure(line + ch) > max) {
          result.push(line);
          line = '';
        }
        line += ch;
      }
    }
    result.push(line);
  }
  return result;
}
const fmt = displayMajor;

export async function pdfStatement(doc, logoHref) {
  const logo = new Image();
  logo.src = logoHref;
  await logo.decode();
  const watermark = doc.watermarkHref ? new Image() : null;
  if (watermark) {
    watermark.src = doc.watermarkHref;
    await watermark.decode();
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * SCALE);
  canvas.height = Math.round(H * SCALE);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PDF rendering is unavailable on this device');
  const images = [];
  let y,
    page = 0;
  const color = '#1b1813',
    gold = '#755410',
    line = '#c7c0b4';
  const font = (size, bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, "Noto Sans", sans-serif`;
  };
  function text(value, x, at, width, size = 10, bold = false, align = 'left') {
    font(size, bold);
    while (ctx.measureText(String(value)).width > width && size > 5) font(--size, bold);
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, at, width);
  }
  function header(table = true) {
    page++;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    if (watermark) ctx.drawImage(watermark, (W - 418) / 2, (H - 418) / 2, 418, 418);
    ctx.drawImage(logo, M, M, 58, 58);
    text(doc.business, M + 70, M, W - M * 2 - 70, 13, true);
    text('Client statement', M + 70, M + 21, W - M * 2 - 70, 20, true);
    text(doc.title, M + 70, M + 48, W - M * 2 - 70, 12, true);
    y = M + 72;
    font(10);
    for (const l of wrapText(
      `Period: ${doc.period}  |  Currency: ${doc.currency}  |  ${doc.docNo}`,
      W - 2 * M,
      (s) => ctx.measureText(s).width,
    )) {
      text(l, M, y, W - 2 * M);
      y += 14;
    }
    ctx.fillStyle = gold;
    ctx.fillRect(M, y, W - M * 2, 1.8);
    y += 11;
    if (table) {
      const labels = ['Date', 'Route / time / notes', 'Cash In', 'Cash Out', 'Balance'];
      ctx.fillStyle = '#e9e2d4';
      ctx.fillRect(M, y, W - 2 * M, 24);
      let x = M;
      labels.forEach((label, i) => {
        text(
          label,
          i >= 2 ? x + cols[i] - 5 : x + 5,
          y + 7,
          cols[i] - 10,
          10,
          true,
          i >= 2 ? 'right' : 'left',
        );
        x += cols[i];
      });
      y += 24;
    }
    text(`AMC-Logs  ·  Page ${page}`, M, H - M - 9, W - 2 * M, 9, false);
  }
  async function flush() {
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PDF page could not be encoded'))),
        'image/jpeg',
        0.94,
      ),
    );
    images.push({
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width: canvas.width,
      height: canvas.height,
    });
  }
  header();
  const bottom = H - M - 24;
  const rows = doc.rows.length ? doc.rows : [{ date: '', notes: 'No transactions in this period' }];
  for (const row of rows) {
    font(10);
    const notes = wrapText(row.notes, cols[1] - 10, (s) => ctx.measureText(s).width);
    let start = 0;
    while (start < notes.length) {
      let available = Math.floor((bottom - y - 12) / 14);
      if (available < 1) {
        await flush();
        header();
        available = Math.floor((bottom - y - 12) / 14);
      }
      const part = notes.slice(start, start + available);
      const height = Math.max(26, part.length * 14 + 12);
      if (y + height > bottom) {
        await flush();
        header();
        continue;
      }
      ctx.strokeStyle = line;
      ctx.lineWidth = 0.55;
      let x = M;
      for (const w of cols) {
        ctx.strokeRect(x, y, w, height);
        x += w;
      }
      text(start ? 'Continued' : row.date || '', M + 5, y + 6, cols[0] - 10, 10);
      part.forEach((l, i) => text(l, M + cols[0] + 5, y + 6 + i * 14, cols[1] - 10));
      if (!start) {
        let xx = M + cols[0] + cols[1];
        [row.cashIn, row.cashOut, row.balance].forEach((v, i) => {
          text(fmt(v), xx + cols[i + 2] - 5, y + 6, cols[i + 2] - 10, 10, i === 2, 'right');
          xx += cols[i + 2];
        });
      }
      y += height;
      start += part.length;
    }
  }
  const summaryHeight = 60 + doc.summary.length * 23 + 60;
  if (y + summaryHeight > bottom) {
    await flush();
    header(false);
  }
  y += 20;
  text('Summary', M, y, W - 2 * M, 15, true);
  y += 25;
  for (const [label, value] of doc.summary) {
    ctx.strokeStyle = line;
    ctx.strokeRect(M, y, W - 2 * M, 23);
    text(label, M + 7, y + 6, W - 2 * M - 145, 10, true);
    text(fmt(value), W - M - 7, y + 6, 130, 11, true, 'right');
    y += 23;
  }
  y += 10;
  text(
    'Cash-book balance is the reverse of amount due; opening balance is carried forward.',
    M,
    y,
    W - 2 * M,
    9,
  );
  y += 15;
  text('Thanks for your business', M, y, W - 2 * M, 10);
  y += 15;
  if (doc.sealFingerprint)
    text(`Digitally signed accounting payload · ${doc.sealFingerprint}`, M, y, W - 2 * M, 9);
  await flush();
  return packPdf(images, doc.sealJson);
}
