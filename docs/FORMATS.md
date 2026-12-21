# On-disk formats

Existing records with `v` omitted, and `.astlogs` files written by the current code, still open. These notes describe what the code reads today. They are not a promise to add fields.

## Vault record (`record.v = 1`)

Stored in IndexedDB under the key `vault`. It does not contain the books.

| Field            | Meaning                                                                       |
| ---------------- | ----------------------------------------------------------------------------- |
| `v`              | `1`. Older records that omit it still open when the KDF is strong enough.     |
| `kdf.name`       | `PBKDF2-SHA256`, or omitted on an old record. Any other name is rejected.     |
| `kdf.iterations` | Integer, at least 600,000.                                                    |
| `kdf.salt`       | 16 random bytes.                                                              |
| `pass`           | AES-GCM wrap of the 32-byte data key under the passphrase.                    |
| `recov`          | AES-GCM wrap of the same data key under the recovery code, with its own salt. |

The books themselves are a second IndexedDB value, `data`, encrypted with that data key. The signing private key is inside those books.

## Backup file (`.amclogs` / legacy `.amblogs` / `.astlogs`, format 1)

39-byte header, then AES-GCM ciphertext. The header is additional authenticated data.

| Offset | Bytes | Contents                          |
| ------ | ----- | --------------------------------- |
| 0      | 4     | ASCII `ASTL`                      |
| 4      | 2     | Format `1`                        |
| 6      | 1     | KDF id `2` (PBKDF2-SHA256)        |
| 7      | 4     | Iteration count, at least 600,000 |
| 11     | 16    | Salt                              |
| 27     | 12    | Nonce                             |

The plaintext is a JSON object with `meta`, `clients`, and `entries`, plus the other books the app had at export time. The backup passphrase is chosen at export. It is not the vault passphrase unless the operator types the same words.

## Statement signature

A signed file carries a JSON block, `ASTSIG1`, over the cash-book rows. Verification uses the public key stored in this vault. A file signed by another vault does not verify here.
