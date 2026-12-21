# AMC-Logs audit: 1.7.0 baseline and 1.8.0 rebrand

Reviewed the complete 89-file starting tree, including the shell, install assets, domain, export, security, UI, service worker, build scripts, documentation and tests. This is a software quality review, not an independent financial or security certification.

## Findings and repairs

| Area         | Finding                                                                                                 | Repair                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Identity     | Old brand in UI, package metadata, assets, exports and documentation                                    | 1.8: supplied original gold-and-black lockup; derived AMC icons; updated names, manifest, filenames, report titles and statement numbers |
| Offline      | Installation could reuse an older cache manifest; activation deleted unrelated origin caches            | Version stamp, fresh complete precache, scoped cache names, activation after prior tabs close                                            |
| Backup       | Legacy vault and backup identities must not be broken by a rename                                       | Keep original IndexedDB name, cryptographic context and file format markers; new .amclogs extension; accept both earlier extensions      |
| Vault        | Initial record and books were written separately                                                        | Atomic IndexedDB transaction and add-only creation                                                                                       |
| Fleet        | Changing zero share to positive could leave no commission; independent void could desynchronize reports | Create linked commission; require exact sum and void through linked fare                                                                 |
| Money        | Intermediate integer multiplication and totals could exceed exact JS integer precision                  | BigInt commission rounding and safe-total check                                                                                          |
| Exports      | CSP blocked blob A4 preview; missing logo could silently omit branding                                  | Allow app-created blob preview and fail explicitly if logo is missing                                                                    |
| Verification | Existing signature checked only the embedded accounting payload, not all visible content                | Clarify signature scope; retain old signatures                                                                                           |
| Storage      | Blocked storage looked like a fresh-vault setup                                                         | Display storage error without offering overwrite                                                                                         |
| UI           | Hidden header could be shown; contrast and focus not consistent                                         | Enforce hidden attribute, focus indicators, cohesive dark/light palette                                                                  |
| PWA          | Manifest declared unimplemented inbound share, protocol, widget and file-handler integrations           | Remove unsupported declarations; keep install, shortcuts and genuine updated screenshots                                                 |

## 1.7.0 baseline verification

- 81 automated unit/property/fixture tests passed.
- Core module line coverage 96.52%; branch coverage 68.93%.
- ESLint, syntax/CSP check and secret scan passed.
- A headless Chromium test with a clean synthetic vault passed setup, client creation, fare/payment, driver and vehicle creation, revenue, A4 preview and export, Excel download, embedded signature verification, backup restore and rollback, lock/unlock, offline reload, and mobile overflow check. No uncaught page errors. Reproduce with Python Playwright and a Chromium executable using `scripts/browser-smoke.py`.
- New install screenshots were captured from that synthetic test vault.

## 1.8.0 brand integration

The supplied 1536 × 810 artwork is stored verbatim as `lockup.webp`; its car emblem is reused for the square AMC-Logs install icons, favicon and document export art. The company name follows the supplied artwork (Ali Mubarik Chauffeur). Existing vault business names are not rewritten. Previous backup extensions and legacy encrypted database, format and signature identities remain supported.

## 1.8.0 verification

- 82 automated tests passed, including original artwork hash, all manifest icon dimensions and cache assets, canonical app name, and legacy backup acceptance.
- Core module line coverage 96.53%; branch coverage 68.97%.
- Headless Chromium passed the complete baseline smoke workflow plus restore and rollback with both older backup filename extensions; no uncaught page errors. New screenshots were captured from synthetic data.

## Remaining limitations

No independent accounting or security certification, no full cross-browser/physical-device or screen-reader audit, no cloud sync or multi-user concurrency management, and no full-file signature attestation. Existing historical fixtures intentionally retain their old identifiers. Keep regular encrypted backups and confirm the new deployment before relying on it for business records.
