# Threat model

AMB Logs is a static page. The books never leave the device except as a file the operator downloads. There is no account server.

| Asset                           | Where it lives                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| Passphrase and recovery code    | Operator's memory or a place they choose. The page shows a new recovery code once. |
| Data-encryption key             | Memory only, wiped on lock.                                                        |
| Books, audit chain, signing key | IndexedDB, as AES-GCM ciphertext.                                                  |
| Statement and receipt files     | Files the operator saves or shares.                                                |

## What this build resists

- Someone with the locked device, but not the passphrase or recovery code, gets ciphertext. PBKDF2-SHA256 uses at least 600,000 iterations. A weaker record is refused.
- A backup file that is not an AMB Logs file, or that uses a weaker header, is refused before decryption. The header is authenticated with the ciphertext.
- A changed statement, receipt, or audit block fails verification. The audit chain stays inside the vault.
- Spreadsheet cells that could be formulas are prefixed. Numbers stay numeric.
- The page has no inline script. The content policy allows scripts only from the same origin.

## What this build does not resist

- A passphrase or recovery code that the operator stores in the same place as the device.
- Malware that runs while the vault is unlocked.
- A person who can change the files on the host before the page is loaded. The page cannot prove the script it just downloaded is the one the operator reviewed.
- `frame-ancestors` cannot be set from the meta policy. A host that sends headers would have to add it.
- Legal, tax, or accounting review. The statement footer is still "This statement reflects direct fares only."

Argon2id is not implemented. A record that names a different KDF is rejected. Records that omit `v` or `kdf.name`, and that still use at least 600,000 PBKDF2 iterations, open.

There is no licence decision yet. No licence file is shipped until the owner chooses one.
