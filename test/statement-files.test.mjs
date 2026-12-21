import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { packPdf, pdfStatement, wrapText } from '../src/export/pdf.mjs';
import { wordStatement } from '../src/export/word.mjs';
import { cashbookFrom, excelWorkbook } from '../src/export/documents.mjs';
import {
  createSigningKey,
  signPayload,
  statementPayload,
  sealJson,
  readSignedBytes,
  verifyBlock,
} from '../src/security/sign.mjs';
import { statement } from '../src/domain/ledger.mjs';
import { displayMajor, exportMajor, minorText } from '../src/domain/money.mjs';

const logo = new Uint8Array(await readFile(new URL('../logo.jpg', import.meta.url)));
const client = { id: 'a', name: 'محمد & Amina', opening_balance_minor: 10000 };
const entry = (id, type, date, amount, clientId = 'a', voided_at = null) => ({
  id,
  type,
  business_date: date,
  amount_minor: amount,
  client_id: clientId,
  voided_at,
  description: 'Airport <terminal>',
});
const e = [
  entry('1', 'receipt', '2026-01-01', 5000),
  entry('2', 'fare', '2026-01-05', 12000),
  entry('3', 'receipt', '2026-01-05', 3000),
  entry('4', 'fare', '2026-01-06', 5000, 'b'),
  entry('5', 'fare', '2026-01-07', 9000, 'a', '2026-01-07'),
  entry('6', 'fare', '2026-01-12', 4000),
];
const calculated = statement(client, e, {
  from: '2026-01-05',
  to: '2026-01-11',
  number: 'AMC-2026-1',
});
const book = cashbookFrom({
  name: client.name,
  from: calculated.period.from,
  to: calculated.period.to,
  opening: calculated.opening_minor,
  lines: calculated.lines,
});
const doc = {
  ...book,
  business: 'AMC-Logs',
  docNo: 'AMC-2026-1',
  currency: 'AED',
  sealFingerprint: 'ABCD',
};
test('a weekly statement excludes other clients, voids and later rows and reconciles opening, period and closing', () => {
  assert.equal(calculated.opening_minor, 5000);
  assert.equal(calculated.fares_minor, 12000);
  assert.equal(calculated.paid_minor, 3000);
  assert.equal(calculated.closing_minor, 14000);
  assert.equal(book.rows.length, 3);
  assert.equal(book.rows[0].cashIn, null);
  assert.equal(book.rows[0].cashOut, null);
  assert.equal(book.rows[2].balance, -140);
  assert.deepEqual(book.summary, [
    ['Opening balance (owed + / credit -)', 50],
    ['Period fares', 120],
    ['Period payments', 30],
    ['Balance', -140],
    ['Amount due', 140],
  ]);
  const credit = cashbookFrom({
    name: 'Credit',
    from: '2026-01-01',
    to: '2026-01-02',
    opening: -100,
    lines: [],
  });
  assert.deepEqual(credit.summary.at(-1), ['Credit balance', 1]);
});
test('native Word and PDF containers preserve their signed accounting payload', async () => {
  const k = await createSigningKey();
  const payload = statementPayload({
    business: doc.business,
    currency: doc.currency,
    number: doc.docNo,
    client: doc.title,
    from: calculated.period.from,
    to: calculated.period.to,
    rows: doc.rows,
    summary: doc.summary,
  });
  const block = {
    v: 1,
    payload,
    signature: await signPayload(k.privateJwk, payload),
    publicJwk: k.publicJwk,
    fingerprint: k.fingerprint,
  };
  const seal = sealJson(block);
  const word = wordStatement({ ...doc, sealJson: seal }, logo, logo);
  const rawWord = new TextDecoder().decode(word);
  assert.match(rawWord, /word\/media\/watermark.jpg/);
  assert.match(rawWord, /behindDoc="1"/);
  // Signature is stored outside worksheet cells, so even a large signature cannot distort printing.
  const excel = excelWorkbook(
    [
      {
        name: 'Statement',
        rows: [
          ['Date', 'Notes'],
          ['2026-01-05', { v: 'Pickup: A\nDrop-off: B', wrap: true }],
        ],
      },
    ],
    logo,
    logo,
    seal,
  );
  const rawExcel = new TextDecoder().decode(excel);
  assert.match(rawExcel, /xl\/media\/watermark.png/);
  assert.match(rawExcel, /AMC-Logs shaded watermark/);
  assert.match(rawExcel, /customXml\/item1.xml/);
  assert.match(rawExcel, /wrapText="1"/);
  assert.doesNotMatch(rawExcel, /ASTSIG1:/);
  const pdf = packPdf(
    [
      { bytes: logo, width: 512, height: 512 },
      { bytes: logo, width: 512, height: 512 },
    ],
    seal,
  );
  assert.equal(new TextDecoder().decode(pdf.slice(0, 8)), '%PDF-1.7');
  assert.match(new TextDecoder().decode(pdf), /\/Count 2/);
  assert.equal(word[0], 0x50);
  assert.match(new TextDecoder().decode(word), /word\/document.xml/);
  for (const bytes of [word, pdf, excel]) {
    assert.deepEqual(readSignedBytes(bytes), block);
    assert.equal((await verifyBlock(readSignedBytes(bytes), k.fingerprint)).ok, true);
  }
  assert.throws(() => readSignedBytes(packPdf([{ bytes: logo, width: 512, height: 512 }])));
  assert.throws(() => wordStatement(doc, null));
  assert.throws(() => packPdf([]));
  assert.throws(() => packPdf([{ bytes: 'wrong', width: 1, height: 1 }]));
});
test('Word table handles no transactions, Unicode and XML escaping', () => {
  const empty = wordStatement(
    { ...doc, rows: [], title: 'A & B\nمريم', sealFingerprint: '' },
    logo,
  );
  const raw = new TextDecoder().decode(empty);
  assert.match(raw, /No transactions in this period/);
  assert.match(raw, /A &amp; B/);
  assert.match(raw, /مريم/);
  assert.match(raw, /w:tblHeader/);
  assert.match(raw, /w:br/);
  assert.throws(() => readSignedBytes(empty));
});
test('PDF wrap handles long unbroken text and multiple paragraphs', () => {
  assert.deepEqual(
    wrapText('one two three', 7, (s) => s.length),
    ['one two', 'three'],
  );
  assert.deepEqual(
    wrapText('abcdef\nx', 3, (s) => s.length),
    ['abc', 'def', 'x'],
  );
});
test('PDF renderer paginates long notes, repeats headers and generates a valid PDF container', async () => {
  const oldImage = globalThis.Image,
    oldDocument = globalThis.document;
  const calls = [];
  let watermarks = 0;
  const ctx = {
    measureText: (s) => ({ width: s.length * 5 }),
    fillText: (s) => calls.push(s),
    drawImage(_image, _x, _y, width) {
      if (width === 418) watermarks++;
    },
    setTransform() {},
    fillRect() {},
    strokeRect() {},
  };
  const canvas = {
    getContext: () => ctx,
    toBlob: (cb) => cb(new Blob([logo], { type: 'image/jpeg' })),
  };
  globalThis.Image = class {
    async decode() {}
  };
  globalThis.document = { createElement: () => canvas };
  try {
    const long = {
      ...doc,
      rows: [
        {
          date: '05-Jan-2026',
          notes: 'Long note '.repeat(1000),
          cashIn: 0,
          cashOut: 120,
          balance: -120,
        },
      ],
      sealJson: '{"v":1}',
      watermarkHref: 'data:image/jpeg;base64,BB',
    };
    const pdf = await pdfStatement(long, 'data:image/jpeg;base64,AA');
    assert.match(new TextDecoder().decode(pdf), /\/Count [2-9]/);
    assert.ok(calls.filter((v) => v === 'Cash In').length > 1);
    assert.ok(watermarks > 1);
    assert.equal(calls.filter((v) => v === '120.00').length, 2); // row and summary
    assert.deepEqual(readSignedBytes(pdf), { v: 1 });
    await pdfStatement({ ...doc, rows: [], sealFingerprint: '' }, 'data:');
    assert.ok(calls.includes('No transactions in this period'));
    canvas.getContext = () => null;
    await assert.rejects(pdfStatement(doc, 'data:'), /PDF rendering/);
  } finally {
    globalThis.Image = oldImage;
    globalThis.document = oldDocument;
  }
});

test('large monetary values preserve every cent rather than rounding in Office or PDF', () => {
  const amount = 9007199254740990;
  assert.equal(minorText(amount), '90071992547409.90');
  assert.equal(minorText(-amount), '-90071992547409.90');
  assert.equal(exportMajor(amount), '90071992547409.90');
  assert.equal(displayMajor(exportMajor(amount)), '90071992547409.90');
  assert.equal(exportMajor(101), 1.01);
  assert.equal(displayMajor(null), '');
  assert.equal(displayMajor(NaN), '');
  assert.throws(() => minorText(0.5));
  const b = cashbookFrom({
    name: 'Large',
    from: '2026-01-01',
    to: '2026-01-02',
    opening: amount,
    lines: [],
  });
  assert.equal(b.summary.at(-1)[1], '90071992547409.90');
});
