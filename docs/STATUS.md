# Aspira project status

## 2026-12-28 · Planning handoff 0.3

- Owner chose Aspira, the Fold logo and a combined dashboard, planner, assistant and calendar.
- User requested instructions and unified concepts before implementation. Awaiting development approval at handoff.
- Requirements and technical design are drafts. No application, repository scaffold, provider account, subscription or deployment was created here.
- Next after approval is the local Friday conflict example in AGENTS.md. No live notifications or personal data needed.
- Open checks include free service signup, source access, parser limits, device benchmarks, title clearance and licensing.

## Future entry format

Date and phase · owner decisions · changed paths · checks and results · known limits · next action.

## 2026-12-28 · v0.1 development authorized and local slice built

React + Vite + TypeScript. See README for commands. Flat src/ layout for a single local app, no remote jobs. src/plan.ts owns time rules. src/main.tsx uses localStorage for the current small text-only dataset. Move to IndexedDB before handling files. No deployment or public release. License pending.

Type check, build, planner tests and offline Chromium workflows passed. Covered cancel, move, reload, undo, personal task lifecycle, filtering views, invalid and valid restore and widths 320–1366. No physical Android or Windows test. Next work is broader navigation and storage migration with compatibility for existing exports. Keep the design references in docs/design and do not mistake demo UI for live data.

## 2026-12-30 · Phase 2 · v0.2

Owner requested Phase 2, GitHub and Vercel. Added responsive sidebar and bottom navigation, hash routes, More, Inbox, task search, Study filtering, daily analytics, rules-only conflict review and explicit unavailable states. Kept the v0.1 workspace and backup format. Files include src/main.tsx, src/navigation.tsx, src/style.css, index.html, bundle.mjs, Aspira.html, package manifests, verify.py, README and Vercel configuration.

npm.cmd test and npm.cmd run build passed. Headless Chrome with touch emulation passed standalone tests for 16 routes across 320–1366 px, keyboard navigation, review/cancel/apply/reload/undo, search, completion and backup validation. Python smoke test updated but not run. Physical mobile and browser zoom checks remain. Large bundled illustration still triggers a Vite size warning.

Private GitHub repository Pushkar555E/Aspira. Production on Vercel Hobby, https://aspira-eta.vercel.app. Verified free plan on 2026-12-30. No paid add-ons. Standalone file remains the fallback. Initial hosted test found offline reload failed after hash navigation. Strip the fragment before looking up the public shell in the service worker. Phase 3 starts with migration and recovery tests for existing workspaces before IndexedDB.

## 2026-12-30 · Phase 3 · v0.3

Owner requested Phase 3, GitHub and Vercel with data preservation and zero spend. Verified existing pushakr-test team on Hobby. No paid services or new runtime dependencies. Automatic deployment from main targets https://aspira-eta.vercel.app.

src/storage.ts and src/workspaces.tsx add transactional IndexedDB storage, named profiles, revision checks, migration, validation and recovery. src/main.tsx and src/style.css connect backup, restore and reversible clearing. Updated package versions, standalone Aspira.html, README, test.mjs, verify.py and storage-check.cjs. Legacy localStorage task records remain unchanged. Keep the same browser profile and path and close older builds. The old plans do not receive future edits.

npm.cmd test and npm.cmd run build passed. Chrome with an isolated synthetic v0.2 standalone copy passed migration, undo after reload, original record retention, profile separation, fresh restores, invalid input rejection, corrupt record recovery, stale write rejection, denied storage and transaction rollback. The production build still warns about the embedded artwork size. Personal browser data was not inspected. Physical Android and Python smoke tests remain unverified. Next is Phase 4 goals and scheduling with locked and missed blocks.

## 2026-12-30 · Phase 4 · v0.4

Owner requested goals, scheduling, GitHub and production on the existing Vercel Hobby team. Verified pushakr-test remains Hobby. No new dependencies, billable features or external storage. Standalone fallback retained.

src/planning.tsx, src/main.tsx, src/navigation.tsx and src/style.css implement Goals, milestones, task links, deadline and prerequisite controls, date selection, capacity and missed work preview. src/plan.ts and src/storage.ts add planning rules and version 4 archives. IndexedDB version 2 keeps all existing stores and records. Close older tabs when upgrading. Projects without settings use 480 minutes per day and 08:00–22:00 local time. Automatic moves target one selected date. Manual overbooking is visible. Updated standalone HTML, package manifests, tsconfig, README, test.mjs and storage-check.cjs.

npm.cmd test and npm.cmd run build passed. Chrome in disposable profiles passed the v0.3 upgrade, persistent undo, isolation, stale edits, recovery, rollback, invalid archives, goal progress and restore, 30-minute capacity shortfall, missed-task preview and reload. Responsive checks at eight widths from 320 to 1366 passed. Large embedded illustration warning persists. Physical devices and personal data were not inspected. Next is Phase 5 local syllabus review and semester planning.

## 2026-12-30 · Phase 5 · v0.5

Owner requested semester planning and production on the linked GitHub and Vercel Hobby project. Confirmed the existing team is still on Hobby. PDF.js 6.5.438 is pinned locally with Apache notices. No paid service or external document processing. The standalone file remains the fallback.

Study now reviews PDF lines or manual topics, schedules selected weekdays around existing blocks, reserves revision before the exam, and previews exact shortfalls. Apply writes a single undoable goal and task batch. Calendar exports a selected week or all tasks to ICS. Source references use page number, filename and SHA-256. Keep the original file separately and reselect it to open a page. Scans need manual entry. Drafts live in the current tab only. IndexedDB 3 retains all stores and previous plans. Version 5 backups also read v0.1–v0.4 exports.

Changed src/study.tsx, src/pdf.ts, src/semester.ts, src/calendar.ts, src/main.tsx, src/plan.ts, src/storage.ts, src/style.css, package files, notices, standalone build, docs and tests. npm.cmd test and npm.cmd run build passed. Synthetic offline Chrome tests passed for ten topics on two PDF pages, image-only fallback, wrong-file rejection, split topics, revision, insufficient capacity, ICS, restore and undo. Disposable v0.4 upgrade, blocked storage, rollback, stale edits, profile isolation and responsive routes at 320–1366 px passed. Vite warns about the large embedded art and PDF.js bundle. Physical devices and personal workspaces were not tested. Next is Phase 6 rules-based assistant and reviewable memory.
Production verification on 2026-12-30 passed at https://aspira-eta.vercel.app after closing and reopening the cached app. A disposable v0.4 profile retained the completed task and undo on v0.5. Hosted offline PDF review, image-only fallback, page matching, ICS downloads, undo and restore passed. The browser test distinguishes service-worker cache hits for the public shell from network activity.

## 2026-12-30 · Phase 6 · v0.6

Owner requested local assistant and memory, GitHub and deployment to the existing Vercel Hobby project. Verified the pushakr-test team remains on Hobby. No dependency or paid-service additions. Offline rules only. No model, external registration, web monitoring or background delivery.

src/assistant.ts, src/conversation.tsx and src/preferences.ts implement Study and local event queries, task previews, a seven-day shorter-day search, Inbox and per-workspace preferences. Review is the default. Automatic saving requires explicit opt-in and a supported preference command. Memory edits preserve task undo and update both preference snapshots. src/main.tsx, src/navigation.tsx, src/plan.ts, src/storage.ts and src/style.css connect the views, reminders and backup version 6. IndexedDB 4 keeps existing records. Updated manifests, README, standalone HTML, assistant-check.cjs, test.mjs and storage-check.cjs.

npm.cmd test and npm.cmd run build passed. Chrome in disposable profiles passed the v0.5 upgrade and undo, command preview, cancel, stale edits, reminder display, opt-in automatic saving, pause, forget, backup history exclusion, offline reload, semester import, recovery and responsive checks from 320 to 1366 pixels. Vite still warns about the embedded PDF and artwork size. Physical Android, personal records and cloud model comparisons were not tested. Next is Phase 7 discovery with synthetic event transitions and evidence.

## 2026-12-30 · Phase 7 · v0.7

Owner requested discovery, GitHub and production deployment. Existing Vercel Hobby team verified. No new subscriptions, dependencies or paid resources. No approved organizer endpoints were supplied. The allowlist is empty. Use manual checks for real events or opt into fictional samples. No background checks, registration or external delivery.

src/discovery.ts, src/discover.tsx and src/organizer.ts add local event tracking, strict fee filtering, field evidence, stale checks, watch history, opening and deadline notices, calendar preview and a restricted JSON reader. src/main.tsx, src/navigation.tsx, src/assistant.ts, src/style.css, src/plan.ts and src/storage.ts integrate workspace state, assistant results, Inbox and version 7 backups. IndexedDB 5 retains previous stores. Updated package manifests, README, Aspira.html, test.mjs, storage-check.cjs and discovery-check.cjs.

npm.cmd test and npm.cmd run build passed. Mock responses covered allowlisting, incomplete observations and rate and access restrictions. Offline Chrome passed mobile discovery, first sighting, repeat, timeout, reopening, calendar and manual checks. Synthetic v0.6 upgrade, persistent undo, blocked storage, recovery, profile isolation, assistant, semester and responsive checks passed. Large bundle warning remains. No physical device, personal data or live organizer was tested. Next is Phase 8 quiet hours, retries and deduplication with fake delivery.

## 2026-12-31 · Phase 8 · v0.8

Owner requested alerts, GitHub push and production deployment. Confirmed pushakr-test remains on Hobby. No billing changes or added dependencies. Reviewed the Telegram Bot FAQ, developer terms and Bot API paid broadcast flag on 2026-12-30. Keep the browser local and the pilot off by default. No credentials, live messages, external jobs or new infrastructure. The separate owner CLI previews one generic chat message and requires private configuration and confirmation. Paid broadcasts are disabled. Without the tool, Inbox and simulated delivery remain available.

src/alerts.ts and src/AlertPanel.tsx implement per-workspace device-local quiet hours, Inbox tests, retry delay, uncertain outcomes and short-lived export for fresh watched registration openings. pilot.mjs uses private destination-specific receipts, rejects repeats and requires manual retry after a transient failure. No unattended delivery or automatic status sync. Use a single trusted machine and recheck the source before sending a snapshot. src/main.tsx, src/style.css, src/plan.ts and src/storage.ts integrate bell updates, preference changes that preserve undo and version 8 backups. IndexedDB remains at version 5. Updated manifests, standalone HTML, README, test.mjs, discovery-check.cjs and storage-check.cjs.

npm.cmd test and npm.cmd run build passed. Mocked Telegram responses verified duplicate protection, 429 backoff, uncertain timeout and expiry. Local preview sent nothing. Offline Chrome with a simulated clock passed 23:00 suppression, 07:00 release, retry after reload, 320 px layout and alert export. Synthetic v0.7 upgrade, undo, storage recovery, profile isolation, assistant, semester, discovery and responsive checks passed. Large bundle warning remains. No physical Android, live provider or personal data tests. Next is Phase 9 module controls and scoped integrations with synthetic import and revocation tests.

## 2026-12-31 · Phase 9 · v0.9

Owner requested modules and integrations, GitHub push and production deployment. Verified the existing Vercel team pushakr-test is on Hobby. No new dependencies, external service connections, paid resources or billing changes. Local file exchange provides independently revocable read, selection approval and selected calendar export controls in Modules. These are temporary workflow permissions on this device. No remote identities, cross-user authorization, sync, cloud connectors or Atlas support. A real Atlas fixture and verified provider arrangements remain outstanding.

src/modules.ts, src/ModulePanel.tsx, src/imports.ts and src/sheet.ts add workspace switches, optional completion milestones, local CSV, text-sheet XLSX, Markdown checklist, timed ICS and checklist chat JSON previews. Imports skip duplicates and changed calendar IDs, flag overlaps and preserve existing tasks. src/main.tsx, src/navigation.tsx, src/conversation.tsx, src/assistant.ts, src/plan.ts, src/storage.ts and src/style.css integrate routing, assistant restrictions and version 9 backups. IndexedDB stays at 5. Updated manifests, README, packaged HTML, test.mjs, storage-check.cjs and modules-check.cjs.

npm.cmd test and npm.cmd run build passed. Offline synthetic Chrome checks passed module disable and re-enable, watch retention, direct routes, CSV duplicates, simple deflated XLSX fixture, formula rejection, selection-only ICS, revocation, undo and profile isolation. Disposable v0.8 upgrade, stale edits, blocked storage, restore, assistant, semester, discovery, alerts and responsive routes from 320 to 1366 px passed. Large offline bundle warning remains. No personal workspaces, physical Android device or live provider integrations were tested. Next is Phase 10 release review for accessibility, security, performance, quotas and recovery.

## 2026-12-31 · Phase 10 · v0.10

Owner requested release review, GitHub and Vercel production. Checked Vercel Hobby and team quotas. No paid services, changes to billing, new application dependencies or personal data access. IndexedDB stays at 5 and backup JSON at 9.

See docs/RELEASE-REVIEW.md for measurements, procedures and limitations. src/StorageReview.tsx, src/navigation.tsx, src/main.tsx and src/style.css add storage estimates, an offline cache check, focus restoration, reduced motion and recovery guidance. vite.config.js, bundle.mjs and src/study.tsx split hosted assets while retaining single-file use. vercel.json adds browser protections. Updated manifests, standalone HTML, README, release-check.cjs and semester-check.cjs.

Clean install without project keys, npm.cmd test, npm.cmd run build, npm audit, automated accessibility, local hosted shell, offline browser workflows, synthetic v0.9 upgrade, restore, undo and regression checks passed. The PDF chunk is still large. Physical devices, native zoom and assistive technology remain unverified. Next is Phase 11 open-source handoff preparation. License selection and public release require a separate owner decision.

## 2026-12-31 · Phase 11 · v0.11

Owner requested the handoff, GitHub push and Vercel production deployment, then delegated license selection. Selected MIT for original software and associated documentation. Kept GitHub visibility unchanged and disabled accidental npm publication. No paid services or new app dependencies. Existing Vercel team verified on Hobby. No change to database version 5 or backup version 9.

Added LICENSE, CONTRIBUTING.md, SECURITY.md, docs/HANDOFF.md, samples/tasks.csv and handoff scripts. Updated README, manifests, ignore rules, src/About.tsx, src/navigation.tsx, src/ModulePanel.tsx, src/style.css, bundle.mjs, release-check.cjs and standalone HTML. Settings exposes the build version, license texts and fictional CSV offline. Packaging uses selected committed paths and emits a checksum alongside the ZIP.

npm.cmd test and npm.cmd run build passed. npm audit reported no known advisories. Installed runtime notice checks, synthetic v0.10 upgrade, offline sample preview, import, duplicate detection, reload, undo, recovery, storage, semester, discovery, modules, assistant, quiet hours and accessibility passed in disposable Chrome profiles. No private workspaces, external delivery or provider accounts tested. Existing PDF bundle warning remains. Before a wider public release, confirm visibility authorization, naming and artwork clearance, private reporting arrangements and physical Android and screen-reader checks.

The initial ZIP passed npm ci, tests, build and the offline CSV exercise. Git on Windows converted text to CRLF in the archive, changing the packaged and rebuilt HTML hashes. Added .gitattributes to pin text to LF and keep PNG and ZIP files binary. The handoff includes these rules for future checkouts.

## 2026-12-31 · Public README

Reworked README.md around the live app, demo, features, installation and privacy. Preserved the longer instructions in docs/GUIDE.md. Added four real Chrome screenshots in docs/images from a disposable desktop and phone-sized demo session using fictional tasks and sample events. Updated handoff.mjs so the guide and screenshots accompany the README in new ZIPs. No app, storage, dependencies, billing or hosting configuration changes.

A fresh public clone passed npm ci, npm test and npm run build. The rebuilt and packaged standalone HTML hashes matched. Verified the production site and offline attachment both respond successfully. No personal workspaces or physical phones were used. Refresh the screenshots when the interface changes.
## 2026-12-31 · Phase 12 · Personal profile · v0.12.0

Added optional guided questions and a form with review, pause, export and deletion in src/ProfilePanel.tsx and src/learner.ts. Updated navigation, Today, Calendar, planning, Study, semester scheduling, Assistant, Discover and styles under src/. Saved class hours constrain suggestions. Existing tasks stay in place. A profile belongs to one local workspace. Profile edits also update the undo snapshot so task undo cannot bring deleted answers back. src/storage.ts keeps IndexedDB version 5 and accepts earlier backups. New workspace exports use version 10. Updated package versions, standalone Aspira.html, README, GUIDE, HANDOFF and handoff.mjs. No new dependencies, cloud storage, keys or paid services.

npm test and npm run build passed. Chrome with synthetic data passed profile-check.cjs, storage-check.cjs against v0.11, assistant, semester, discovery, modules, handoff, responsive workflows and release checks including offline reload, keyboard, 2× reflow and automated accessibility scans. Profile coverage includes review, cancellation, invalid class hours, study suggestions, pause, export, workspace isolation and deletion. Standalone build and repository HTML hashes match.

Fixed prompts and keyword matching only. Positive price limits require manual verification. Physical phones and screen readers remain unverified. Next for Phase 13, specify a consent screen and offline fallback before testing an optional local model with fictional answers.

## 2026-12-31 · Phase 13 · Optional on-device chat · v0.13.0

Selected the browser Prompt API for English conversations after reviewing [Chrome's Prompt API](https://developer.chrome.com/docs/ai/prompt-api) and [device and download conditions](https://developer.chrome.com/docs/ai/get-started) on 31 December 2026. Compatible desktop browsers supply the model. Aspira bundles no model, uses no API key, sends no prompts to a server and has no paid fallback. Consent precedes model creation and possible download. Chat and optional mode-specific profile context are session-only. Commands remain the default.

Added src/localAI.ts and src/LocalChat.tsx, updated src/conversation.tsx, main.tsx, style.css and the shared slot finder in assistant.ts. Study can suggest one title and duration. The planner checks constraints locally and requires preview and approval. Discover is conversation only. Updated test.mjs, ai-check.cjs, handoff.mjs, package versions, README, GUIDE, HANDOFF and Aspira.html. IndexedDB version 5 and backup format 10 are unchanged.

npm test and npm run build passed. Disposable Chrome tests passed v0.12 migration, undo, restore, assistant, profile, offline reload, keyboard, reflow and automated accessibility checks. The native browser reported unavailable. Simulated model tests passed consent, scoped context, multi-turn replies, cancellation, stale preview rejection, explicit apply, backup privacy, failure and undo. Real model quality, download and physical devices remain unverified. Next verify a fictional multi-turn study request on a compatible desktop with the model available.

## 2026-12-31 · Phase 14 · Scanned syllabi and topic estimates · v0.14.0

Interpreted the next syllabus milestone as local English OCR and editable topic estimates. Added src/ocr.ts and src/syllabus.ts. Updated PDF rendering, Study review, styles, vercel.json, package files, THIRD-PARTY, standalone HTML, documentation, handoff and tests. Reviewed tesseract.js-core 6.1.2 (Apache-2.0) and @tesseract.js-data/eng 1.0.0 (MIT packaging, Apache-2.0 trained data). Both are pinned and bundled locally. The worker needs WebAssembly compilation. No cloud OCR, accounts, keys or billing changes. OCR assets add about 4.4 MB compressed to the offline cache. No database or backup format changes.

npm test and npm run build passed. Synthetic Chrome tests passed real offline OCR of six lines across two raster pages, page bounds, cancellation, repeated pages, 320px reflow, corrections, source page and private backup checks. Semester, storage migration from v0.13, rollback, undo, restore, profile and release checks passed including offline reload, keyboard and automated accessibility. Standalone HTML hashes match.

Review remains essential for handwriting, complex layouts and formulas. Estimates use explicit durations, title heuristics and practice subjects. Five pages and 200 lines per OCR batch. No language model receives files. Next check an authorized representative scan on physical mobile hardware before tuning accuracy or adding languages.

## 2026-12-31 · Phase 15 · Public event pilot · v0.15.0

Selected [FOSS United](https://fossunited.org/events) as the first source after checking its [public access rules](https://fossunited.org/robots.txt). Read-only api/v1/events.js visits the index and up to four matching chapter pages, respects a five-second delay, refuses redirects and excludes forms, APIs, queries and private pages. Responses are bounded and cached. Added Vercel function duration in vercel.json. Verified Hobby with Vercel CLI. No paid plans, keys, new dependencies, private payloads, database or backup format changes.

Updated src/PublicEvents.tsx, organizer.ts, discovery.ts, discover.tsx and styles, docs, package versions, handoff, tests and standalone HTML. Check now or opt into visible Upcoming checks every 30 minutes. Direct signup links are public evidence only. No seat guarantees, registration or closed-app monitoring. Apply narrow current-edition rules for perks. Single-day watches use existing history, Inbox and calendar preview. Multi-day listings link out. No calendar edits from refresh.

The local adapter saw MangaloreFOSS and FOSS Meetup Delhi. npm test, build, live-check.cjs fixtures, discovery, storage upgrade from v0.14, profile and release checks passed in disposable Chrome contexts. Covered first open, ambiguous status, duplicates, failure, reopening, pause, backup and narrow layout. No real accounts or form submissions. Longitudinal reliability and physical devices remain unverified. Next compare the public pilot with organizer pages over seven days before expanding sources.

Production follow-up · The initial deployment retained the synthetic v0.14 workspace and offline undo but returned 503 on the first catalog request. Moved the public function closer to the source in Mumbai and allowed slower responses within a 51-second total budget. Added bounded failure categories without returning internal errors or page content.

## 2026-12-31 · Phase 16 · Scheduled public monitor · v0.16.0

Added monitor.mjs and .github/workflows/events.yml. An hourly schedule at minute 23 runs on a standard GitHub-hosted public runner. The job only runs on the canonical public repository's main branch. It publishes bounded public observations on aspira-feed with Vercel deployment disabled for that branch. Verified [GitHub billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [scheduling limitations](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule), [Hack Club Hackathons API and attribution](https://hackathons.hackclub.com/data/) and Vercel Hobby. No new paid services, accounts, API keys, storage migrations or dependencies. Never place recipient details, user profiles, locations from users or private watches in this branch.

The [first hosted workflow](https://github.com/Pushkar555E/Aspira/actions/runs/52940108916) succeeded on push with 14 usable Hack Club listings and two FOSS United listings. Existing events established a quiet baseline. Added api/v1/updates.js for read-only JSON and RSS, src/BackgroundEvents.tsx and src/bulletin.ts for filtering, source health, manual saves and optional visible-session browser alerts. Updated discovery, organizer, styles, service worker, versions, docs, handoff, tests and standalone build. Database version 5 and backup version 10 unchanged.

npm test and build passed. Disposable Chrome tests passed for simulated permissions and grouped notification deduplication, manual saves, existing public event transitions, quiet hours, v0.15 storage migration, offline undo, restore, keyboard and reflow. Standalone hashes match. Closed-app delivery needs a subscribed RSS reader. The public monitor cannot see local preferences. GitHub schedules may be delayed. No physical phone notification or recurring cron delivery verified yet. Next compare scheduled results to public source pages over several days.

## 2027-01-01 · Phase 17 · Private reminders and event delivery · v0.17.0

Interpreted the next milestone as R09–R11 personal notifications. Verified two successful scheduled GitHub checks, [first](https://github.com/Pushkar555E/Aspira/actions/runs/53012773238) and [second](https://github.com/Pushkar555E/Aspira/actions/runs/53057444308), hours apart. Changed the report copy to explain timing variation. Added src/reminders.ts and src/ReminderPanel.tsx, integrated the per-workspace opt-in session across views in main.tsx, and updated Inbox, discovery, Calendar exports, styles, service worker, README, guide, handoff, versions and standalone HTML. Optional display alarms only cover future reminder times. No database, backup format, dependency or hosting changes.

Added notify/ templates and notify-test.mjs plus reminder-check.cjs. Personal event filters are applied inside a separately installed private script. No private recipient data or secrets go into the public runner or Aspira. Checked [Google quotas](https://developers.google.com/apps-script/guides/services/quotas), [installable triggers](https://developers.google.com/apps-script/guides/triggers/installable), [Telegram free limits](https://core.telegram.org/bots/faq) and [Bot API options](https://core.telegram.org/bots/api#sendmessage). One grouped notification per hourly run at most. Paid broadcasts explicitly disabled. Verified Vercel Hobby. No account connections or live messages.

npm test and production build passed. Synthetic headless Chrome checks passed v0.16 migration, restores, undo, offline, keyboard, reflow, automated accessibility, discovery, semester, assistant, monitor, reminder downloads, privacy and navigation. Browser notifications and Apps Script services were simulated, including quiet hours, retries and uncertain receipt protection. Standalone hashes match. Actual OS notification delivery, calendar import and private Google/Telegram authorization remain unverified. Next verify one reminder on a physical device and continue the seven-day public monitor comparison.

## 1 January 2027 · Phase 18 · v0.18.0

Optional one-owner sync under More with a generated key per cloud workspace. src/cloud.ts and src/SyncPanel.tsx handle browser encryption, comparison, optional visible-tab uploads, sign-out and deletion. src/workspaces.tsx preserves the alternate plan before replacement. IndexedDB 5 and backup 10 unchanged. No automatic migration to cloud. Email recovery and viewer/editor sharing deferred. Key loss prevents future access to the cloud copy.

api/v1/sync.js uses the pinned @vercel/blob server SDK with private production-only Vercel Hobby storage and conditional writes. Free quota exhaustion can pause sync. No paid plan or new background jobs. Updated navigation, styles, handoff, guide, security notes and standalone build.

npm test, both builds, matching standalone hashes, migration, undo, recovery, profile, reminder, offline, keyboard and layout checks passed. sync-test.mjs and sync-check.cjs cover account boundaries, competing edits, auto upload, cancel, recovery, sign-out and deletion with simulated storage. Next verify the production store using disposable data and a v0.17 offline upgrade. Physical device and screen-reader checks remain open.

## 1 January 2027 · Phase 19 · v0.19.0

Following R16, More → Sharing creates an independent encrypted checklist with up to 30 explicitly reviewed tasks. src/Sharing.tsx and src/share.ts handle owner and invitation codes, selection, comparison and draft download. api/v1/sync.js enforces one viewer or editor role per checklist with conditional writes and owner-only revocation. Updated cloud helpers, main, navigation, styling, standalone, handoff, documentation and tests. Same Hobby private store, separate shares/ prefix, no new service or billing change. Local database 5, backup 10 and account format unchanged. Local planning remains available when quota runs out.

npm test, both builds, standalone hash comparison, share-check.cjs and sync-check.cjs with simulated storage and release-check.cjs passed. Tested both roles, wrong IDs, stale writes, revocation, private task isolation, offline, keyboard and narrow layouts. Invitations are transferable. Revocation affects all holders. Drafts must be downloaded before leaving. No public directory, individual membership or automatic merging. Next verify disposable hosted shares and the v0.18 upgrade, then physical device accessibility.

## 1 January 2027 · Phase 20 · v0.20.0

R16 follow-up in src/Sharing.tsx, src/share.ts, src/cloud.ts, src/style.css and api/v1/sync.js. Owners can add, recover, promote, demote and remove invitations independently. Up to ten codes including the original. Additional credentials and labels are encrypted for the owner. API access changes use the same conditional version as task edits. Existing single-grant records open directly. No local database, backup, account, provider or billing changes. Updated standalone, README, security notes, handoff and guide.

npm test including sync-test.mjs, production and standalone builds, matching hashes, simulated share-check.cjs and sync-check.cjs, offline, keyboard and layout tests passed. Confirmed legacy access, stale edit rejection, owner-only controls, selective removal and preserved content. Each code is transferable. Revocation stops subsequent server reads without rotating the checklist key. Next verify temporary hosted shares and v0.19 offline upgrade. Physical device and screen-reader checks remain open.

## 1 January 2027 · Phase 21 · v0.21.0

Selected unfinished P0 requirement R06. Replaced Library placeholder with src/LibraryPanel.tsx for searchable notes, checklists, reusable templates, task links and local PDF topic search with verified page references. src/plan.ts and src/storage.ts validate optional settings.notes, including undo. Updated navigation, main, sync summaries, styles, standalone, handoff, README and guide. Existing IndexedDB 5 and backup 10 remain readable. No provider changes. Notes are included in private workspace sync and readable backups, excluded from shared checklists. Large libraries can exceed the existing 256 KB private sync limit.

npm test including library-test.mjs, both builds and offline library-check.cjs passed with synthetic PDFs and two workspaces. Verified matching and mismatched PDFs, template copies, reload, undo and isolation. Storage and release checks passed including failed writes, stale tabs, migration, keyboard and reflow. Search covers up to 200 extracted topic lines per PDF. Original files must be supplied again to open pages. Next verify the hosted Library and v0.20 offline upgrade. Physical devices and screen readers remain unverified.

## 1 January 2027 · Phase 22 · v0.22.0

Selected R18. src/progress.ts and src/WeeklyReview.tsx add Monday–Sunday charts, category counts, comparisons, selectable days, Calendar links and an optional reflection saved as a Library note. src/ModulePanel.tsx adds opt-in streaks and badges. Updated main, styles, guide, README, handoff, tests and standalone. Statistics reflect task status on scheduled dates. They cannot reconstruct actual time spent or completion timestamps. Drafts survive in-app navigation only. No database, backup, provider or billing changes.

npm test including progress-test.mjs passed with leap day, year boundary, gaps, empty weeks, scheduled minutes and 67% rounding checks. Offline progress-check.cjs and modules-check.cjs passed for charts, navigation, 320px layout, notes, workspace isolation and Rewards controls. Automated accessibility checks flagged chart button names. Moved day details into separate descriptions. Final release-check.cjs reported no issues. Both builds passed with matching standalone hashes. Next verify the deployed weekly review and upgrade from v0.21. Physical device and screen-reader checks remain open.
