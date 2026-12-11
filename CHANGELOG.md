# Changelog

All notable changes to AST-Logs are recorded here.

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
