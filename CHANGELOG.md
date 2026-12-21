# Changelog

All notable changes to AMC-Logs are recorded here.

## 1.10.0 — Trip routes, time and branded statements

- Each client fare may record pickup and drop-off locations, local departure and arrival times, and the arrival date for overnight trips. Times are never guessed or copied.
- Reuse the latest active trip's route per client, correct trip details in Ledger, and include the trip details in every dated statement.
- Large pale logo watermark in print-ready HTML, PDF and Word, plus a translucent embedded worksheet image for Excel.
- Keep signed records, existing encrypted data, accounting totals and backup compatibility intact.

## 1.9.2 — Safer fresh start

- Use public initial setup code 1234 for new vault setup, followed by a private passphrase.
- Preserve a locked vault in a separate encrypted slot before starting fresh; switch between the two slots without deleting books.
- Download the automatically generated recovery code at setup or after rotation.
- Reject stale writes from tabs with an inactive vault. Email reset remains unavailable without secure backend configuration.

## 1.9.1 — Safe passphrase recovery

- Reset a forgotten passphrase directly from the lock screen using the previously saved recovery code.
- Authenticate the existing encrypted books before replacing only the passphrase wrapper; preserve the data key, recovery code and encrypted records.
- Reject incorrect recovery codes, mismatched passphrases and concurrent vault changes without writing anything.

## 1.9.0 — Client statements and native documents

- One-click client report access; daily, Monday–Sunday weekly, full calendar-month, all-dates and inclusive custom dates.
- True offline A4 PDF and editable Office Open XML Word exports, with the existing Excel and printable HTML choices. Print preview and file sharing with download fallback.
- Reconciled opening, current-period fares, current-period payments, closing balance and amount owed/credit, with invalid-date blocking and exact minor-unit display.
- One document number for an unchanged statement across formats in the same unlocked session. Signature payload verification supports PDF and Word; existing HTML/Excel and encrypted backups remain compatible.

## 1.8.0 — AMC-Logs (Ali Mubarik Chauffeur Logs)

- Replaced the former AMB artwork with the supplied gold-on-black chauffeur identity, including the original reference, square app icons, favicon, document artwork and installation screenshots.
- Renamed active display, package, deployment, statement-number, audit-download and backup filename references to AMC-Logs.
- Retained the original encrypted vault, recovery and signature identifiers and compatibility with both .amblogs and .astlogs backups.

## 1.7.0 — AMB Logs (Ali Mubarak Chauffeurs Logs)

- Original navy and champagne-gold AMB monogram, lockup, favicon, install icons, A4 and Excel branding; new-vault defaults are Ali Mubarak Chauffeurs and AED.
- Release-pinned offline caches scoped to this app; no deletion of unrelated app caches. Dynamically loaded branding is precached.
- Atomic initial vault setup; keep compatible encrypted data, recovery codes, and legacy backups. New downloads use the .amblogs extension.
- Exact commission rounding, missing commission creation on correction, reconciliation of fare/driver share, and overflow protection.
- A4 preview, signature wording, storage error handling and passphrase/recovery update ordering corrected.
- Automated unit/property tests, coverage, formatting, lint, syntax and secret scan passed. A clean headless Chromium session exercised setup, client and fleet transactions, A4 and Excel, embedded signature verification, backup/restore, rollback, lock/unlock, offline reload, and responsive mobile width.

## [Unreleased]

### Phase 0 — baseline and tooling

- Tests before: 55 passing (`v1.6.0-baseline`, `b68e3fe`).
- Tests after: 55 passing.
- Added lint and format gates. No accounting or vault-format change.

### Phase 1 — spreadsheet cells and the vault passphrase

- Tests before: 55 passing.
- Tests after: 65 passing.
- Minimum passphrase length is 12 at creation and at change. Existing vaults are not forced to change.
- PBKDF2 below 600,000 iterations is rejected on read. Records that omit `v` or `kdf.name` still open when the iteration count is high enough.
- CSV and Excel text cells that could be formulas are prefixed. Numbers stay numeric.
- The page no longer contains an inline script or style. A Content-Security-Policy meta tag is set. `frame-ancestors` cannot be set from that tag.

### Phase 2 — one module per view

- Tests before: 65 passing.
- Tests after: 66 passing.
- The shell is `app.js`. Each screen lives in `src/ui/` and exports its render function and its handler table.
- Taxi math lives in `src/domain/taxi.mjs`. The vault still has one implementation.
- The service worker cache list is generated from the import graph. The cache name is the package version plus a hash of those files.
- The save-time reconciliation adds the raw rows itself and compares that total with the statement. It does not call the statement function to produce both sides.
- Receivables aging uses the shared ledger buckets. The old 999-day stand-in for an opening balance is gone.

### Phase 3 — amounts, commission, and the business date

- Tests before: 66 passing.
- Tests after: 67 passing.
- A grouped European amount such as 1.234,50 is read as 1234.50. A bare 1.234 is still rejected.
- The business date uses the local offset. A late UTC evening is the next day in Dubai and the same day in UTC.
- Aging totals are checked against the client balance and against a separate pass over the rows.

### Accuracy — one statement, and a failed change rolls back

- Tests before: 67 passing.
- Tests after: 68 passing.
- The on-screen statement uses the ledger module. Same-day lines stay in entry order.
- Cash-book amounts always show two decimal places.
- A save no longer replaces the undo copy. If a later step in the same action fails, the books return to the last successful save, including what was already written on this device.

### Phase 4 — property checks and coverage

- Tests before: 68 passing.
- Tests after: 75 passing.
- Random amounts, driver shares, and client books are checked with fast-check. Aging reports what is still owed, so a credit stays a credit and is not forced into a bucket.
- Line coverage of `src/domain`, `src/security`, and `src/export` is 96.44%, above the 90% gate.
- The static shell is served and checked for the logo, the content policy, and the external module.

### Phase 5 — labels, contrast, and target size

- Tests before: 75 passing.
- Tests after: 75 passing.
- Every input and select sits inside its label. Inline styles moved into `app.css`.
- Controls and navigation targets are at least 44px. Label text uses a darker colour than the old muted grey.

### Phase 6 — threat model, formats, and recovery

- Tests before: 75 passing.
- Tests after: 75 passing.
- Added [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md), [docs/FORMATS.md](docs/FORMATS.md), and [docs/RECOVERY.md](docs/RECOVERY.md).
- No licence file. That decision is still the owner's.

### Phase 7 — pinned checks

- Tests before: 75 passing.
- Tests after: 76 passing.
- GitHub Actions pins checkout and setup-node to commits. The job runs lint, format, tests, the 90% line-coverage gate, the syntax check, and a secret scan.
- The page check is the shell test inside `npm test`. There is no separate browser runner.

### Phase 8 — honest scores

- Tests before: 76 passing.
- Tests after: 76 passing.
- [docs/QUALITY-REPORT.md](docs/QUALITY-REPORT.md) records PASS, FAIL, or HUMAN-REQUIRED for each section.
- README feature bullets now point at the test that covers them. The app is not scored 10/10.
