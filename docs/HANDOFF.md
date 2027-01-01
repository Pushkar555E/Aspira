# Aspira v0.22 handoff

## Run without a cloud account

For immediate use, open the packaged Aspira.html in Chrome or Edge. Keep it at the same path in the same browser profile. For an independent test use a new disposable profile. No keys, login or service setup are needed.

For source work, extract the entire ZIP or use a checkout you are authorized to access. From the directory containing package.json, use Node 26 with npm. The lockfile pins dependencies. Downloading them requires internet unless your npm cache is complete.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

On other platforms use npm in place of npm.cmd. Open the local address printed by Vite. Stop the preview with Ctrl+C. Open dist/Aspira.html separately to check the standalone build. The development server, preview, standalone file and hosted site have separate storage. Use npm run dev for source editing. The optional Telegram pilot and any environment files are unnecessary.

## Five-minute acceptance check

1. In a fresh profile, open Demo workspace. Choose **Review conflict**. Confirm the fixed meetup stays at 18:00 and practice moves to 20:00. Cancel once, apply, reload and undo.
2. Switch to an empty My workspace. Go to **More → Settings → Download sample CSV** or use [samples/tasks.csv](../samples/tasks.csv). The dates are fictional and fixed at 11 January 2030.
3. Under **More → Modules**, grant CSV reading and select the file. Expect four new entries, one duplicate and two overlaps. Leave the two overlapping entries unchecked. Grant permission to add the two selected tasks and import.
4. Reload and select the file again. Expect two new entries and three duplicate rows. Cancel the preview. In Tasks verify Sample reading and Sample project. Use Undo to remove the test batch.
5. For browser automation follow the [release checks](RELEASE-REVIEW.md) and run **node handoff-check.cjs**. Pass an HTTPS site root to exercise its offline cache. Use only isolated profiles for tests.

## Data and recovery

Version 0.22 keeps database version 5 and writes backup schema 10. JSON exports contain version, workspace ID (space), name and plan. The plan includes tasks, a revision, optional settings and at most one previous task and settings snapshot. Settings can include goals, module choices, reminders, alert test results, event evidence and assistant preferences, plus an optional private learner profile. File references can include filenames, page numbers and hashes. PDFs and temporary grants are excluded.

Export each workspace before moving it. To migrate, restore the matching JSON into a fresh profile, compare task counts, dates and settings, then verify offline reload before retiring the original. Older exports are validated by src/storage.ts. ICS is a calendar exchange format and CSV is a one-way task import. Neither restores a full workspace. See [private data guidance](../SECURITY.md).

## Independent hosting

- Deploy the entire generated dist directory at the root of a dedicated HTTPS origin. Use npm ci and npm run build. No server functions, database, account credentials, analytics or paid provider are required.
- Serve JavaScript, CSS and PNG with their correct MIME types. Keep hashed filenames intact. Mirror [the header policy](../vercel.json), serve sw.js with revalidation and offer Aspira.html as a download. The app uses hash navigation. Keep access restricted to the intended audience.
- Visit the root online once. Check **More → Settings → Storage and recovery**, close any old tabs and reopen. Test offline reload and a synthetic PDF. Cached files can be evicted. Retain the standalone copy.
- At a quota limit keep using the offline build. No automatic service upgrades. A code rollback cannot reverse browser data changes. Preserve backups and validate schema compatibility before reverting a deployment.

## Maintainer packaging

From a clean Git checkout, test both builds, update the root Aspira.html from dist and commit the reviewed files. Run **npm run handoff** to produce a ZIP and SHA-256 file under releases. This command reads the committed tree and requires Git. The archive excludes history, private runtime settings, developer notes, design boards, personal data directories and installed dependencies. Review the contents for sensitive data before sharing. The archive itself builds without Git.

Compare the ZIP checksum using PowerShell **Get-FileHash -Algorithm SHA256** and the accompanying checksum file. Extract into a new folder and repeat the installation and sample checks. The checksum detects changes when compared against a trusted copy. It does not verify publisher identity. Packaging does not publish to npm, change GitHub visibility or deploy the site.

## License and release boundaries

The owner delegated license selection for this handoff. The [MIT License](../LICENSE) covers original Aspira software and associated documentation. Retain the notices in redistributions. See the [OSI license reference](https://opensource.org/license/mit). The package is marked private to prevent accidental npm publishing. This flag is independent of GitHub visibility.

| Shipped software | Locked version | Notice |
| --- | --- | --- |
| React and React DOM | 19.3.1 | MIT |
| Scheduler | 0.28.0 | MIT |
| Lucide React | 1.96.0 | ISC and included icon notices |
| PDF.js | 6.5.438 | Apache-2.0 |

[Third-party notices](../THIRD-PARTY.txt) accompany both builds and are available offline in Settings. The test suite compares them with installed license files. Build tools and optional QA packages are separate from the app. The Fold mark and generated tram illustration are project assets. No trademark clearance or exclusive naming rights are claimed. Aspira remains a working name. Review the name, artwork provenance, repository history and private reporting channel before a broader public launch.

Scope is local-first personal planning. Both builds include Tesseract English OCR. The hosted content security policy permits WebAssembly compilation for the local OCR worker. Keep the bundled license notices. For the optional browser model, see [Local AI](GUIDE.md#local-ai). The model is supplied by a compatible browser and excluded from the ZIP. Live public listings require the Vercel function in api/v1/events.js. Static copies retain manual tracking. The hourly public report and RSS depend on api/v1/updates.js and the public GitHub monitor. Forks do not run the scheduled workflow by default. The optional email and Telegram templates in notify/ run only after installation in a private Apps Script project. Never commit a configured download or credentials. No private data sync, external accounts or Atlas imports are enabled by default. Physical Android, native zoom and screen-reader verification remain open.

## Private sync hosting

Deploy api/v1/sync.js with the locked @vercel/blob SDK on the same HTTPS origin. Connect a private Vercel Blob store only to production via BLOB_READ_WRITE_TOKEN. Never expose this variable in client code or connect previews to production data. Without a store, keep using local workspaces. Stay on Hobby and expect requests to stop at quota. Run node sync-check.cjs with playwright-core and Chrome after building for isolated tests.

Sharing uses the existing sync endpoint and private store under a separate shares/ prefix. The hosted UI needs HTTPS. Run node share-check.cjs after building for a local simulation. Keep production out of routine tests. No migration, new provider or extra scheduled job is required.

Deploy the sharing API and browser build together. Phase 19 records with a single grant open directly. Subsequent updates preserve invitations in a members array. Keep the current API when rolling back the frontend to avoid losing access to additional invitations.

Library entries use optional settings.notes in backup version 10. No migration is required. With Chrome and playwright-core available, run node library-check.cjs after building to check the standalone offline flow with a synthetic PDF.

Weekly analytics and optional rewards derive from current tasks. Weekly reviews use standard Library notes. Run node progress-check.cjs after building with Chrome and playwright-core for the offline flow.
