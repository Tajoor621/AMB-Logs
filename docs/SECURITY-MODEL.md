# Security model

AMC-Logs keeps the books on the device. The page does not call a backend.

`frame-ancestors` cannot be set from a `<meta>` Content-Security-Policy. A host that can send headers, such as GitHub Pages, would have to add that directive. The meta policy still blocks unexpected scripts, objects, and connections.

Threats covered by the local design:

- device theft: the vault is AES-GCM ciphertext, and the data-encryption key is wiped from memory on lock
- offline passphrase guessing: PBKDF2-SHA256 with at least 600,000 iterations; a record below that minimum is refused
- a malicious backup file: the `.astlogs` header is authenticated, and a weaker KDF or a foreign format is refused before use
- tampering: statement and receipt signatures, and the signed hash-chain audit log
- cross-site scripting: no inline script, and a Content-Security-Policy of `script-src 'self'`
- CSV and spreadsheet formula injection: text cells that start with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed

Argon2id is not implemented. A record whose KDF name is present and is not `PBKDF2-SHA256` is rejected. Existing records that omit `v` or `kdf.name`, and that use at least 600,000 PBKDF2 iterations, still open.
