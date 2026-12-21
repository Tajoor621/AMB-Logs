# AMC-Logs — Ali Mubarik Chauffeur Logs

AMC-Logs is a zero-cost, client-side accounting and taxi fleet workbook designed for static hosting (including GitHub Pages). Data is stored in the browser's IndexedDB and encrypted before it is written. There is no account system, cloud database, analytics, or paid API.

## Features

Each bullet names the test that checks it. These are Node tests, not a full browser run.

- **Encrypted local vault:** passphrase-based key derivation, one-time recovery code, recovery-code passphrase reset without deleting books, recovery rotation, inactivity lock, and a non-destructive fresh-start option that keeps the original encrypted vault in a separate slot. Public initial setup code 1234 is never used for encryption. Covered by [test/vault.test.mjs](test/vault.test.mjs) and [test/security.test.mjs](test/security.test.mjs).
- **Accounting basics:** client list, opening balances, fare entries, receipts, categorized expenses, optional driver commission, voiding with audit trail. Covered by [test/ledger.test.mjs](test/ledger.test.mjs).
- **Ledger:** recent transaction list, type filter, and search. A wrong date, amount, or note can be corrected; a taxi correction updates the driver share with it. Voided entries remain visible but are excluded from financial totals. Covered by [test/books.test.mjs](test/books.test.mjs).
- **Client statements:** open Reports or select **Statement** beside any client. Choose daily, weekly (Monday–Sunday), monthly (complete calendar month), all dates, or a custom inclusive range. Pick any historical date or step backward/forward. The opening balance, period fares, period payments, running cash-book balance, and amount due/credit reconcile to the same client ledger; opening balance is carried forward without being counted as current-period turnover. Download genuine PDF, editable Word (.docx), Excel (.xlsx), or printable HTML; preview/print and share the chosen file, with local download fallback when native file sharing is unsupported. A single unchanged statement reuses its document number across formats in the same unlocked session. Every export is generated locally, including offline, with the AMC-Logs logo and signed accounting payload. The direct PDF is a high-resolution page-rendered file (not selectable text); Word/Excel/HTML provide editable or selectable text. Receipts, profit and loss, and age analysis remain under Reports. Covered by [test/statement-files.test.mjs](test/statement-files.test.mjs), [test/dates.test.mjs](test/dates.test.mjs), and the Chromium smoke workflow.
- **Taxi Fleet module:** vehicle registry, driver registry, driver-to-vehicle assignment, daily or individual taxi revenue, trip count and distance notes, driver-share calculation, fleet-share calculation, taxi revenue history and CSV export. Covered by [test/taxi.test.mjs](test/taxi.test.mjs).
- **Backups:** encrypted `.amclogs` export (legacy `.amblogs` and `.astlogs` supported) and passphrase-protected restore. Restore keeps a local pre-restore copy, and Settings can put that copy back. Covered by [test/vault.test.mjs](test/vault.test.mjs) and [test/fixtures.test.mjs](test/fixtures.test.mjs).
- **Data check:** on unlock and before every save, the books are checked automatically. Amounts, dates, client links, taxi shares, and the statement-to-balance reconciliation must agree. Errors are refused and the rejected edit is discarded, so the open books stay on the last good copy. Voiding still saves, so a bad row can be removed. Warnings, such as a credit balance, an impossible date, or a future date, are shown and still saved. Covered by [test/validate.test.mjs](test/validate.test.mjs).
- **Digital signature:** the vault keeps an ECDSA P-256 key. All original statement files (PDF, Word, Excel and HTML) and receipt files (HTML and Excel) contain a signed accounting payload. Settings can verify a file and will accept its embedded accounting payload only when its signature matches this vault; the signature does not certify unrelated file bytes or presentation changes. The AMC-Logs logo stays on the file. Covered by [test/sign.test.mjs](test/sign.test.mjs).
- **Audit chain:** every successful save adds one signed block linked to the block before it. The block stores a hash of the books and a signature from the vault key. Editing an amount, a note, or an older block makes the chain fail the next check. The log stays inside the encrypted vault and is not published to a public network. Settings can download the public log or copy the chain tip. Covered by [test/audit.test.mjs](test/audit.test.mjs).
- **Offline install:** web app manifest, icon, and service-worker cache for the static app shell. The worker installs each complete release into a scope-specific cache, then activates it after older tabs close. It preserves the last working release when an update fails. A failed script is not replaced with the HTML page. Covered by [test/sw.test.mjs](test/sw.test.mjs).
- **Responsive UI:** works on mobile and desktop, with system light/dark appearance. The stylesheet sets this. The Chromium smoke test checks mobile viewport width.

## Taxi commission example

For AED 360.00 gross taxi revenue and a 60% driver share, AMC-Logs records AED 216.00 driver commission and AED 144.00 fleet share. Driver commission is posted as an expense in the P&L. Taxi fare records are marked separately from client fares, so they do not change a client receivable balance.

## Hosting

Static site: publish the repository root through GitHub Pages. The app uses relative paths and requires HTTPS for WebCrypto on browsers (GitHub Pages supplies HTTPS). No build process or external dependency is required at runtime. The GitHub repository slug is `AMC-Logs` (spaces are not supported). Paths are relative so deployment works under either the previous or new slug.

## Local test commands

Requires Node.js 20+ (Node 22 recommended):

```bash
npm test
npm run coverage
npm run lint
npm run format:check
npm run check
npm run secrets
```

The test suite covers ledger calculations, automatic data checks, digital signatures, the signed audit chain, vault encryption, recovery, backup integrity, taxi commission, branded A4 paper, and Excel exports. The AMC-Logs logo is checked in [test/shell.test.mjs](test/shell.test.mjs) and [test/export.test.mjs](test/export.test.mjs). Sharing actions are checked in [test/export.test.mjs](test/export.test.mjs). Signatures are checked in [test/sign.test.mjs](test/sign.test.mjs). None of those is a full browser test. See [docs/QUALITY-REPORT.md](docs/QUALITY-REPORT.md).

## Data and security notes

- The vault protects stored app data using WebCrypto AES-GCM. Keep the recovery code separate and secure; it is shown once on vault creation and when rotated.
- Encrypted backups still require their original backup passphrase to restore.
- Browser storage can be cleared by the user, browser policies, device cleanup, or low-storage conditions. Make regular encrypted backups.
- This build uses PBKDF2-SHA256 at 600,000 iterations, as the supported fallback; it does not yet implement Argon2id or SQLCipher/SQLite persistence.
- No cloud sync or multi-user/role permissions are provided. Do not treat the app as audited or certified financial/security software. Verify totals and keep independent backups before using it for real business records.
- This app is not a substitute for jurisdiction-specific tax/accounting advice.

## Scope intentionally kept simple

No reservation engine, dispatch GPS, payment gateway, payroll, bank reconciliation, cloud collaboration, or rental-car contracts. The Taxi Fleet area focuses on fleet records, assignments, revenue and driver-share accounting.

## Upgrading from AMB-Logs or AST-Logs

Open AMC-Logs on the same browser and same GitHub Pages origin to unlock your existing books. The database name, encryption derivation label, legacy encrypted backup magic, and document signature markers are intentionally unchanged for compatibility. New backups use `.amclogs`; existing `.amblogs` and `.astlogs` backups and old signed documents still open. Before changing the GitHub Pages path or reinstalling the PWA, create an encrypted backup and keep the recovery code. Do not clear browser site data.

## Browser smoke test

The 1.9 release includes an optional real Chromium smoke test using synthetic data. Install Python Playwright and Chromium, serve the repository root via `python -m http.server 8765 --bind 127.0.0.1`, then run `python scripts/browser-smoke.py` (set `CHROMIUM_EXECUTABLE` if needed). See [the AMC-Logs audit](docs/AMC-LOGS-AUDIT.md) and [the 1.9 statement release report](docs/STATEMENTS-1.9.md).

### Trip details and statement watermark

Use Dashboard → New fare to enter the service date (pickup date), pickup/drop-off locations and both local 24-hour times. If arrival is on another day, specify the drop-off date. **Use client's last route** retrieves only the latest non-voided client trip's locations; times must be individually recorded. Use Ledger → Correct to edit a saved trip. Existing fares without trip details remain valid. Daily, weekly, monthly and custom statements show the recorded information and include it in the signed accounting payload. Trips are assigned to the period containing their pickup date. All statement exports carry the shaded app logo; Excel includes a large translucent drawing on each worksheet (rather than a header repeated on every printed page).
