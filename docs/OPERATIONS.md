# Yabil operations

## Production safeguards

- The API writes an immutable audit entry for each successful authenticated mutation. Administrators can read the latest entries from `GET /api/v1/audit-log`.
- Authenticated traffic is rate-limited, login and refresh routes have tighter limits, and browser-facing responses carry security headers.
- The Electron renderer is isolated from Node.js and can neither open arbitrary windows nor navigate to arbitrary URLs.
- The desktop installer is released through the `Publish desktop update` workflow. It uploads the installer and `latest.yml` to the public `yabil-desktop-updates` Vercel Blob store. Installed copies check that public feed on launch, download a new version, and install it when the user closes the app. The source repository and its GitHub releases can remain private.

## Company database backup

This is a database-scoped export intended for an operator-controlled backup or restore drill. It never runs from Vercel and it does not run automatically. Store the resulting file in encrypted storage outside the workstation and database account.

```powershell
$env:MONGODB_URI = '<Atlas connection string>'
$env:YABIL_BACKUP_DATABASE = '<company database name>'
$env:YABIL_BACKUP_FILE = 'C:\secure-backups\company-2026-07-28.json'
corepack pnpm --filter @yabil/api backup:company
```

The restore command is intentionally destructive only to the explicitly named company database. Use a non-production database for a restore drill first. It refuses to continue unless its exact confirmation matches the selected target.

```powershell
$env:MONGODB_URI = '<Atlas connection string>'
$env:YABIL_RESTORE_DATABASE = '<non-production company database name>'
$env:YABIL_BACKUP_FILE = 'C:\secure-backups\company-2026-07-28.json'
$env:YABIL_RESTORE_CONFIRM = 'RESTORE_<non-production company database name>'
corepack pnpm --filter @yabil/api restore:company
```

After a restore, make one authenticated request for the company. The API recreates its application indexes on the warm instance. Schedule an operator-owned encrypted export and a non-production restore drill according to the business recovery target; the free Vercel deployment is not an appropriate location for backup files.
