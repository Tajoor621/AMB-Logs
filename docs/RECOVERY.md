# Recovery runbook

Do this on the device that holds the vault. Nothing here is sent to a server.

## You still know the passphrase

1. Open the app and unlock.
2. Settings → Encrypted backup. Choose a backup passphrase and download the `.amclogs` (or legacy `.amblogs` / `.astlogs`) file.
3. Keep that file somewhere other than this device.
4. To move the books, open AMC-Logs on the other device, create a vault, then Settings → Restore backup. The page keeps a pre-restore copy on the device you restore onto. Settings can put that copy back.

## You forgot the passphrase and still have the recovery code

1. On the lock screen, open "Forgot passphrase? Use recovery code".
2. Under Reset passphrase, enter the code (eight groups of four hex characters), your new passphrase, and its confirmation. Select Reset passphrase. The existing encrypted books are checked and preserved.
3. Unlock with the new passphrase. Optionally use Settings → Generate new recovery code to replace the original code.
4. If you rotated the code, store the new code. The old code stops working as soon as the new one is saved.
5. Download a fresh backup.

## You have a backup file and its passphrase

1. Create a new vault on a device, or unlock the one you mean to replace.
2. Settings → Restore backup. Choose the `.amclogs` (or legacy `.amblogs` / `.astlogs`) file and type the passphrase you used when that file was made.
3. Confirm that current books will be replaced.
4. Check a client balance and one recent receipt before you rely on the restored books.

## You have neither the passphrase, the recovery code, nor a backup

The books cannot be opened without a valid credential. Check your password manager and stored recovery-code copies. If you need to start again:

1. Open the lock screen and select **No recovery code? Start fresh**.
2. Select **Preserve old vault and start fresh** and confirm. The original ciphertext, wrapped key and pre-restore copy remain in a separate encrypted slot on the same device.
3. Enter the public initial setup code **1234**, choose your private passphrase and save the newly generated recovery code. The public code never decrypts a vault.
4. If you later find the original credentials, lock and use **Switch encrypted vaults**. The app swaps the two slots without deleting either one. If no new vault has been created, **Return to archived vault** restores the old slot.

Keep the original browser and device data. The archived slot is not an off-device backup. If another device still has the vault unlocked, export an encrypted backup from it.

## Affiliated email and reset links

This static GitHub Pages app has no mail or identity backend, and entering an email cannot verify ownership or recover an encryption key. A genuine online password reset would require a configured identity service, verified email account, secure access-controlled key recovery enrollment while the vault is unlocked, and delivery of expiring one-use reset links. Existing locked vaults cannot be enrolled without their original credentials. Do not put a universal decryption password or server secret in the public repository. Until such a service is provisioned, the generated recovery code is the offline recovery method.

## After any restore

Run the data check in Settings. A failed check is not written. If the numbers are wrong, use "Put back the books from before the last restore" before you enter new rows.
