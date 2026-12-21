# Recovery runbook

Do this on the device that holds the vault. Nothing here is sent to a server.

## You still know the passphrase

1. Open the app and unlock.
2. Settings → Encrypted backup. Choose a backup passphrase and download the `.amclogs` (or legacy `.amblogs` / `.astlogs`) file.
3. Keep that file somewhere other than this device.
4. To move the books, open AMC-Logs on the other device, create a vault, then Settings → Restore backup. The page keeps a pre-restore copy on the device you restore onto. Settings can put that copy back.

## You forgot the passphrase and still have the recovery code

1. On the lock screen, open "Forgot passphrase? Use recovery code".
2. Enter the code. The code looks like eight groups of four hex characters.
3. After unlock, Settings → Change passphrase, then Settings → Generate new recovery code.
4. Store the new code. The old code stops working as soon as the new one is saved.
5. Download a fresh backup.

## You have a backup file and its passphrase

1. Create a new vault on a device, or unlock the one you mean to replace.
2. Settings → Restore backup. Choose the `.amclogs` (or legacy `.amblogs` / `.astlogs`) file and type the passphrase you used when that file was made.
3. Confirm that current books will be replaced.
4. Check a client balance and one recent receipt before you rely on the restored books.

## You have neither the passphrase, the recovery code, nor a backup

The books cannot be opened. Erase the device only if you are sure. That deletes the ciphertext on this device. It does not delete a backup file you already downloaded.

## After any restore

Run the data check in Settings. A failed check is not written. If the numbers are wrong, use "Put back the books from before the last restore" before you enter new rows.
