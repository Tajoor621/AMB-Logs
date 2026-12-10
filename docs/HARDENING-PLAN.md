# Hardening plan

Baseline tag: `v1.6.0-baseline` (commit `b68e3fe`, 55 tests).
Branch: `hardening/10-of-10`.

Each phase ends with green tests, `npm run lint`, `npm run format:check`, `npm run check`, and one commit. Numbers go in CHANGELOG.md.

| Phase | Commit                                                                 | Scope                                                                        |
| ----- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 0     | `chore: pin the baseline and add lint and format gates`                | Tooling only. No accounting change.                                          |
| 1     | `fix: neutralize spreadsheet cells and harden the vault passphrase`    | Section 1. On-disk PBKDF2 records still open.                                |
| 2     | `refactor: split the shell into one module per view`                   | Section 2. One vault module, generated precache, independent reconciliation. |
| 3     | `fix: make amount, commission, and aging checks independently correct` | Section 3. Listed rule changes only.                                         |
| 4     | `test: add property, fixture, coverage, and browser checks`            | Section 4. Existing tests stay.                                              |
| 5     | `fix: label inputs, move strings, and meet contrast and target size`   | Section 5.                                                                   |
| 6     | `docs: add the threat model, formats, and recovery runbook`            | Section 6, except the licence, which waits for the owner.                    |
| 7     | `ci: pin actions and run lint, coverage, e2e, and secret scans`        | Section 7.                                                                   |
| 8     | `docs: record honest quality scores and README evidence`               | Sections 8 and 10. Section 9 stays HUMAN-REQUIRED.                           |

## Deviations already known

- Item 1.4 was not in the instructions, so Argon2id is not added and no Argon2id parameters are invented. A record whose KDF is not PBKDF2-SHA256 is rejected. PBKDF2 below 600,000 iterations is rejected on read. Existing vaults created by this app use 600,000 iterations and keep working, including records that omit `kdf.name` or `v`.
- Unlock and backup of an existing passphrase are not forced up to 12 characters. The new minimum applies when a passphrase is created or changed.
- The statement footer stays "This statement reflects direct fares only." until the owner confirms different wording. It will become a setting with that default.
- The public repository has no licence decision yet. No licence file is added until the owner chooses one.
- Third-party audit, screen-reader passes, and real-device install/restore stay human gates.
