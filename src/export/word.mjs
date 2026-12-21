// Office Open XML, stored ZIP: editable Word tables with real images, no macros or remote resources.
import { zipStore } from './documents.mjs';
import { displayMajor } from '../domain/money.mjs';

// XML 1.0 excludes these control characters.
const clean = (value) =>
  // eslint-disable-next-line no-control-regex
  String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, '');
const xml = (value) =>
  clean(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c],
  );
const ns = 'http://schemas.openxmlformats.org';
const rel = ns + '/officeDocument/2006/relationships';
const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const format = displayMajor;
const run = (value, bold = false, size = 22) =>
  `<w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>${clean(
    value,
  )
    .split(/\r?\n/)
    .map((line, i) => `${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(line)}</w:t>`)
    .join('')}</w:r>`;
const para = (value, opts = {}) =>
  `<w:p><w:pPr><w:spacing w:after="${opts.after ?? 100}"/>${opts.align ? `<w:jc w:val="${opts.align}"/>` : ''}</w:pPr>${run(value, opts.bold, opts.size)}</w:p>`;
const image = `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="812800" cy="812800"/><wp:docPr id="1" name="AMC-Logs logo"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="${ns}/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="AMC-Logs logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="812800" cy="812800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;

function table(rows, widths, numericFrom, header = false) {
  const border = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((n) => `<w:${n} w:val="single" w:sz="4" w:color="C9C2B3"/>`)
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((s, v) => s + v, 0)}" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.map((r, i) => `<w:tr>${header && i === 0 ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${r.map((v, j) => `<w:tc><w:tcPr><w:tcW w:w="${widths[j]}" w:type="dxa"/>${header && i === 0 ? '<w:shd w:val="clear" w:fill="E9E2D4"/>' : ''}</w:tcPr>${para(v, { bold: header && i === 0, align: j >= numericFrom ? 'right' : 'left', after: 0, size: 20 })}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
}

export function wordStatement(doc, logoJpeg) {
  if (!(logoJpeg instanceof Uint8Array) || !logoJpeg.length)
    throw new Error('Word requires the logo');
  const headers = ['Date', 'Notes', 'Cash In', 'Cash Out', 'Balance'];
  const rows = doc.rows.map((r) => [
    r.date,
    r.notes,
    format(r.cashIn),
    format(r.cashOut),
    format(r.balance),
  ]);
  if (!rows.length) rows.push(['', 'No transactions in this period', '', '', '']);
  const title = `${doc.title} — Client statement`;
  const body =
    image +
    para(doc.business, { bold: true, size: 24 }) +
    para(title, { bold: true, size: 32 }) +
    para(`Period: ${doc.period} · ${doc.currency}`) +
    para(`Statement: ${doc.docNo}`) +
    table([headers, ...rows], [1500, 3520, 1500, 1500, 1500], 2, true) +
    para('Summary', { bold: true, size: 26, after: 120 }) +
    table(
      doc.summary.map(([k, v]) => [k, format(v)]),
      [5200, 2000],
      1,
    ) +
    para(
      'Balance is cash in minus cash out including the opening balance. Amount due / credit is shown separately.',
    ) +
    para('Thanks for your business') +
    (doc.sealFingerprint
      ? para(`Digitally signed accounting payload · ${doc.sealFingerprint}`, { size: 18 })
      : '');
  const document =
    decl +
    `<w:document xmlns:w="${ns}/wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:wp="${ns}/drawingml/2006/wordprocessingDrawing" xmlns:a="${ns}/drawingml/2006/main" xmlns:pic="${ns}/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="1000" w:bottom="900" w:left="1000" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const relationships = (items) =>
    decl +
    `<Relationships xmlns="${ns}/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="${rel}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  const files = [
    {
      name: '[Content_Types].xml',
      data:
        decl +
        `<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    },
    { name: '_rels/.rels', data: relationships([['rDoc', 'officeDocument', 'word/document.xml']]) },
    { name: 'word/document.xml', data: document },
    {
      name: 'word/_rels/document.xml.rels',
      data: relationships([
        ['rLogo', 'image', 'media/logo.jpg'],
        ...(doc.sealJson ? [['rSeal', 'customXml', '../customXml/item1.xml']] : []),
      ]),
    },
    { name: 'word/media/logo.jpg', data: logoJpeg },
  ];
  if (doc.sealJson)
    files.push({
      name: 'customXml/item1.xml',
      data: decl + `<amc:seal xmlns:amc="urn:amc-logs:signature:1">${xml(doc.sealJson)}</amc:seal>`,
    });
  return zipStore(files);
}
