# Aspira v0.10 · Release review

31 December 2026 · Windows · Chrome 159.0.8154.113 headless · Node 26.13.1 · npm 11.20.0

## Decision

Ship the existing personal, local-first pilot on Vercel Hobby. Keep remote accounts, background services and paid add-ons off. Open-source publication, license selection and naming clearance remain separate decisions. This review used fictional records in disposable profiles.

## Accessibility

- axe-core 4.14.1 reported zero violations across 15 default routes in light and dark themes and the Add task and Backup dialogs. The selected rule tags cover WCAG 2.0 and 2.1 A/AA and 2.2 AA. Automated scans cannot certify conformance.
- A keyboard check found lost focus after dismissing Add task. The dialog now closes before React unmounts it. Enter, Escape, focus return and subsequent Tab passed. Added sidebar expansion state and reduced-motion styles.
- Checked page overflow at 320, 360, 390, 680, 683, 768, 1024 and 1366 CSS pixels. Tested 200% equivalent reflow at 683 × 384 with device scale 2 on eight routes. Native browser zoom, screen readers, physical Android and all possible populated states remain manual checks.

## Security and privacy

- npm audit reported zero known advisories against the lockfile. A clean npm ci, test and production build in a fresh folder without project secrets produced the same standalone SHA-256 as the working build. No new app dependencies. npm warned about the esbuild install script and Vite reported Lucide directives and a large PDF chunk.
- Vercel headers restrict scripts, connections, frames, camera, microphone, location and payments. The app document permits blob modules and workers for local PDF.js and inline styles for UI layout. The policy restricts network connections to the same origin and blobs. Review the policy before enabling any real feed. The standalone file is served as a download. HTTP headers do not apply when opened from disk.
- The worker caches public build assets and the root document only. The pilot sender stays outside the browser. Personal data stays in the current browser profile. Anyone with profile access can see it. Backups are readable JSON. Keep copies private and keep original PDFs separately. Penetration testing was outside this review.

## Performance and offline use

| Measure | Result |
| --- | --- |
| Hosted entry JavaScript, uncompressed | 4,961,430 bytes approximately in v0.9, now 347,054 bytes |
| Hosted entry JavaScript, gzip estimate | 113.96 kB |
| Separate artwork | 2,148,207 bytes |
| Separate PDF reader loaded on demand | 1,754,019 bytes |
| Standalone HTML | 5,002,174 bytes |
| Local production shell offline reloads | 64, 55, 62, 55, 62 ms, median 62 ms |
| Standalone offline reloads in the same run | 185, 129, 136, 130, 140 ms, median 136 ms |

Times measure navigation start to the demo conflict button becoming visible in five warm reloads per build. The local server used loopback and the production headers. These timings include automation overhead and do not predict mobile or network performance. Both split assets still download for offline installation. The smaller entry script reduces startup parsing. It does not remove the first download cost. Keep the site open until Settings confirms cached files.

## Budget and limits

Vercel CLI confirmed Hobby. The team usage report for 30 November through 30 December 2026 showed 22,852 of 1,000,000 CDN requests, 0.39 of 100 GB fast data transfer and 0.01 of 10 GB fast origin transfer. This is a team snapshot before deployment. No billing or plan changes. Use only for personal, non-commercial work under the [Vercel Hobby terms and limits](https://vercel.com/docs/plans/hobby). If limits interrupt hosting, use the existing offline copy or wait for reset. Do not upgrade automatically.

Settings shows the browser's estimated site usage, remaining space and an 80% warning. The estimate can change and includes cached assets. Low space and unavailable estimates were simulated. The app cannot guarantee persistence or restore browser data after deletion.

## Recovery and regression

- Existing IndexedDB version 5 and backup format 9 remain unchanged. Tested v0.9 upgrade with persistent undo, profile isolation, fresh restore, legacy data, invalid backup rejection, blocked storage, interrupted writes and stale-tab rejection.
- Tested study, assistant, offline PDF import, calendar export, discovery, quiet hours, module permissions and duplicate imports. No personal records or live messages were used.
- For recovery, close other tabs, reopen the same URL or file path in the original browser profile and check More → Settings. Save an external backup for each workspace. If recovery is needed, save current data first, then restore a known-good backup into its matching workspace. Do not clear site data to update.

## Repeat the checks

Run npm.cmd ci, npm.cmd test and npm.cmd run build. Use Chrome with playwright-core 1.66.1 and axe-core 4.14.1 available to Node for browser checks. They can be installed separately in the ignored .qa folder.

```powershell
npm.cmd install --prefix .qa --no-save --ignore-scripts playwright-core@1.66.1 axe-core@4.14.1
$env:NODE_PATH=(Resolve-Path .qa/node_modules).Path
node release-check.cjs
node storage-check.cjs
node assistant-check.cjs
node semester-check.cjs
node discovery-check.cjs
node modules-check.cjs
```

Pass an older standalone file path to storage-check.cjs for the upgrade scenario. Pass a deployed HTTPS root URL to release-check.cjs for the hosted headers and offline checks. The release check opens fresh browser contexts and loads the accessibility library locally.
