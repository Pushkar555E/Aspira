# Aspira user guide

[Back to the project](../README.md) · [Open Aspira](https://aspira-eta.vercel.app/)

Open Aspira.html in Chrome or Edge for standalone use. No server, account or API key needed. Keep the file at the same path in the same browser profile. Opening another copy, clearing site data or using a private window can separate or erase local data. Use Backup to download your tasks regularly. Backup files are readable JSON and can include the previous task list, even after clearing tasks.

## Getting started

Start with the [clean installation and self-hosting guide](HANDOFF.md). For a quick offline exercise, open **More → Settings** and download the [sample CSV](../samples/tasks.csv). Preview it in an empty workspace through **More → Modules**. No account, cloud key or private data is needed.

- [Contributing](../CONTRIBUTING.md) covers testing and code changes.
- [Security](../SECURITY.md) covers private reporting and data handling.
- [MIT License](../LICENSE) covers Aspira's original software and documentation. [Third-party notices](../THIRD-PARTY.txt) are also readable offline in Settings.
- [Release review](RELEASE-REVIEW.md) records performance, accessibility, quotas and recovery checks.

## Five-minute walkthrough

1. The demo uses the next Friday (including today). Pick Review conflict. The meetup stays at 6 PM. Preview the 8 PM study block, then apply the move. Reload and choose Undo last change.
2. Switch to My workspace using the top selector. Choose Add task. Enter a name, date and a same-day time range. Fixed time prevents automatic moves. Click a task name to edit or delete it.
3. Open More → Tasks to search and filter by status and Calendar to browse days. Check a box to finish a task. One undo is available per workspace until the next edit.
4. Open Backup (under More on phones) to export or restore in the matching workspace. Restore replaces the current tasks after confirmation. Export first.

## Release review

Open **More → Settings → Storage and recovery** to check cached app files and estimated browser space. If the browser reports at least 80% usage, save private backups before importing more. The hosted app downloads the artwork and PDF reader separately for offline availability. The standalone HTML still works on its own. Keep using the same browser profile and URL or file path. No database or backup format change is required.

See the [release review](RELEASE-REVIEW.md) for accessibility, security, performance, quota measurements, recovery checks and remaining manual tests.

## Modules and local file exchange

Open **More → Modules** to switch Study, Discover, Assistant or Rewards on or off per workspace. Disabling Discover hides its Inbox items and assistant mode while preserving explicit watches. Turning off Study hides its PDF tools. Calendar and Tasks still show saved blocks. Changing modules can close unsaved drafts or chat. Rewards is off by default and calculates streaks, badges and completion milestones from current tasks.

Under **File permissions**, choose a read format and select a local file up to 1 MiB and 1,000 tasks. Review conflicts, ignored fields and skipped entries. Overlaps start unchecked. Grant permission to add the selected tasks, then import. Changes to the selection clear that approval. The batch uses one undo step. Compare the preview before applying. A matching title, date and time counts as a duplicate. Changed calendar entries with the same UID as a previously imported block are skipped for manual review.

Supported v1 formats use device-local same-day times and titles up to 100 characters.

- CSV with comma separators or a single XLSX worksheet using text cells in columns A–Z. Use headers **title,date,start,end,kind**. Example row **Practice,2027-04-12,09:00,10:00,Study**. Kind is optional and accepts Study, Project, Personal or Event. Convert spreadsheet dates and times to text first. Formula sheets are unsupported.
- Markdown checklists such as **- [ ] 2027-04-12 09:00-10:00 Practice**. Use [x] for completed tasks. Chat JSON requires a messages array with a plain text field on each message containing these checklist lines. Other conversation text is skipped.
- ICS single events with SUMMARY, DTSTART and DTEND in UTC or floating time at whole minutes. Recurring events, all-day dates, named time zones, alarms and cancellations are unsupported.

**Revoke import** discards the preview. **Allow selected calendar export** independently permits one local ICS download containing selected titles and times with fresh identifiers. Leaving Modules or changing the saved workspace revision clears these grants. Previously downloaded files cannot be recalled. These controls apply to the Modules panel. Existing Backup and Calendar downloads remain separate. No files are uploaded. Cloud sync, cross-user permissions, connected accounts and Atlas imports are unavailable.

Version 9 backups include module settings and exclude temporary file permissions. With Chrome and playwright-core available, run node modules-check.cjs after building to check offline imports, revocation and workspace isolation.

## Alerts

Open **Inbox → Quiet hours** to pause the bell during a daily interval in your device time zone. This is off by default. The bell refreshes about every 30 seconds while open. Inbox remains readable. A 23:00 reminder during 22:00–07:00 quiet hours counts again at 07:00 if still outstanding. Personal alerts and external delivery are off by default.

Under **Test delivery**, simulate success, failure or a timeout without contacting any provider. After a failure, retry manually when the delay expires. Delays double from 30 seconds up to one hour. A timeout leaves the outcome uncertain and blocks a duplicate attempt. Clear the simulated result to start a new test. Backup version 8 includes each workspace's hours and latest test result. The database schema is unchanged.

### Personal reminders and calendar alarms

Open **Inbox → Enable personal reminders** on the hosted site and grant browser notification permission if desired. Keep one tab open. The setting applies to the current workspace until you stop it, reload or switch workspaces. Every 30 seconds, Aspira checks new task reminders, unfinished Study sessions, current registration openings and enabled deadline reminders. Quiet hours delay eligible alerts. An expired task reminder cannot trigger a late start alert. The Inbox shows unfinished Study sessions for 24 hours. Background tabs can be suspended by the browser. Alert text omits task and event titles.

For reminders with Aspira closed, set **Inbox reminder (minutes before)** on the task. In Calendar, enable **Include reminder alarms** and export the week or all tasks. Only future reminder times on unfinished tasks receive display alarms. Import the file into a calendar that supports [iCalendar alarms](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.6). Check one example. The receiving calendar can ignore imported alarms, sync titles to its service or use its own quiet hours. Later edits and completion do not update exported files. Repeated imports can duplicate appointments.

### Optional automatic email or Telegram alerts

**Inbox → Telegram or email when Aspira is closed** generates an editable script for a private [Google Apps Script](https://script.google.com/) project. No account is connected by the download. The script checks the shared public report about once an hour. It cannot access your local watches, tasks, PDFs or private study schedule.

1. Pick one channel and at least one type of change. Use a city substring and comma-separated keywords to match any word in event titles. Blank fields match everything. The downloaded file includes these choices, your quiet hours and device time zone. Do not put credentials in these fields.
2. Open the .gs file in a text editor. Review it and paste the code into a new, unshared Apps Script project. Save without publishing. Google processes the configuration, script state and public report.
3. Email only sends to the Google account installing the trigger. For Telegram, start your own bot and set ASPIRA_BOT_TOKEN and ASPIRA_CHAT_ID in **Project Settings → Script Properties**. Only a positive private chat ID is accepted. Verify the destination. Google stores the credentials and Telegram processes the chat ID and generic text. Keep paid broadcasts disabled.
4. Run **installAlerts** and review the permissions. The script checks the destination and report before enabling a time trigger. Only later changes qualify. Each run can deliver one generic message. A matching event never guarantees a seat or free entry. Both the public check and delivery schedule can be delayed. The script rejects reports older than 12 hours and ignores changes older than 24 hours or expired events.
5. Check **Executions** for failures. Explicit transient rejections back off for up to three retries. Uncertain delivery stops automatic retries. Check the destination before reinstalling. Run **stopAlerts** to remove the trigger and delivery state. Delete any script properties containing credentials when disconnecting. To change quiet hours, filters or the destination, stop the existing script and replace it before reinstalling.

This setup uses [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas) and the [Telegram Bot API](https://core.telegram.org/bots/api#sendmessage) with paid broadcasts disabled. Use a free personal account. No paid fallback runs if limits are reached. A local simulation is available through **npm test**. No live provider delivery is required to test the application.

### Optional private Telegram pilot

The website cannot send messages. For an owner-run trial on one trusted machine with Node 26, use a real watched event that changed to open and is still unread, current and fresh. Check the organizer again if needed. Outside quiet hours, **Inbox → Private Telegram pilot** can download an alert file containing only an opaque ID, timestamps, quiet hours and time zone. It expires within 15 minutes or sooner at the deadline or event end. Delete it after use. It is a snapshot and cannot reflect later changes. Check the current event and quiet hours before sending.

1. Run **node pilot.mjs path-to-alert.json** locally for a preview. Use only a file you just exported. The script does not take a workspace backup.
2. If opting in, use your own bot and a private chat you have started. Set ASPIRA_BOT_TOKEN and ASPIRA_CHAT_ID in that private process environment only. Never include them in Vite variables, logs, repository files or the website. Review the [Telegram terms](https://telegram.org/tos/bot-developers) and [free limits](https://core.telegram.org/bots/faq). Keep paid broadcasts disabled. The script requests a single message with paid broadcasting explicitly off.
3. Run the same command with **--send** only when ready. Verify the destination suffix and generic text before typing **SEND**. Telegram receives the chat ID and text through its Bot API. No task, title, URL, event details or backup is transmitted. Allow at least a second between messages. Stop running the tool and unset credentials to disable it.
4. Check the terminal for results. Retry transient failures manually after the displayed time with a valid file for the same opening. If uncertain or interrupted, inspect the chat before doing anything else. The tool fails closed. Local receipts in ~/.aspira-receipts use a hash per chat and transition. Old JSON receipts are pruned after 30 days on subsequent runs. A crash can leave a lock for manual review. Removing receipts or switching machines loses duplicate protection. There is no automatic synchronization with Inbox.

## Discovery

Choose **Discover → Track event** to save a public HTTPS organizer page and edition. Use device-local dates and times. Check the organizer yourself, then use **Record check** to update registration, fee, eligibility and benefits. Use **Check failed** if the page is unavailable. Two failures or an hour without a successful check marks the result stale. Historical benefits refer to earlier editions.

**Free only** excludes paid listings and separates unknown fees for review. A saved interest prioritizes title matches. Watching creates local Inbox entries when registration changes to open. An event already open at first sight gets a label. You can set a one-day deadline reminder. Preview overlaps before adding a fixed calendar block. Removing a listing leaves calendar tasks intact.

**Try sample events** loads fictional examples. Run six checks on Cloud Builders Meetup to see opening, repeat, two failures, closure and reopening. Use **Remove samples** to discard the examples and their notices. From version 7, backups include tracked URLs, observations and Inbox state. Keep them private.

On the hosted site, open **Discover → Upcoming → Check live events**. This requests a shared public snapshot of up to four [FOSS United chapter events](https://fossunited.org/events). Aspira checks the chapter pages with a delay and caches results, so a fresh request can take up to a minute. Search, city, fee and interest matching run locally. Reset filters to see other cities. The chapter name may differ from the venue. Check the organizer link for travel details.

Use **Watch this event** for a same-day listing. Multi-day listings link to the organizer. Open means a registration or ticket link was visible, with no confirmed seat or guarantee of a working form. An initial open status creates no alert. Each verified transition from a known non-open state into Open creates one Inbox notice while watched. Changes between checks can be missed. Watches are due every 30 minutes. Missing, ambiguous or rescheduled entries retain the prior watch status and require review. Calendar entries never move automatically.

Use **Check live events** again or enable the 30-minute check while Upcoming stays visible and online. Leaving that view ends automatic refresh. The separate public monitor continues independently. No automatic signup. The standalone file supports saved events and manual checks. Unknown prices never qualify as free. Only explicit current statements count toward benefits. Verify merchandise and conditions yourself.

The read-only Vercel function at **GET /api/v1/events** accepts no parameters or user-provided targets. It reads only the public event index and matching chapter pages. No workspace fields go to the function. Keep the hosted deployment on Hobby, without paid services. If the source or hosting quota is unavailable, use manual checks. Before expanding coverage, review access rules, rate limits, field mappings and evidence for each source. Run **node live-check.cjs** with Chrome and playwright-core after building for synthetic transition checks. Pass the hosted root URL to check current listings in an isolated browser.

With Chrome and playwright-core available, run node discovery-check.cjs after building to exercise the offline workflow.

### Hourly monitor and alerts

Open **Discover → Upcoming → Load report**. The [public monitor](https://github.com/Pushkar555E/Aspira/actions/workflows/events.yml) checks FOSS United and [Hack Club Hackathons](https://hackathons.hackclub.com/) about once an hour, even with your devices off. It reads the same public sources for everyone. Personal watches, location filters and workspaces stay on your device. **Refresh report** loads the most recent snapshot. Source health and timestamps appear above the results. Check organizer pages before making plans.

- Choose **Online or hybrid only** to filter hackathons. Reset the city if it hides online results. The [Hack Club API](https://hackathons.hackclub.com/data/) supplies links and times. Eligibility, registration, fees and perks need verification. A single-day entry can be saved for manual checks. Multi-day events link to the organizer.
- **Get automatic alerts → Copy RSS link** gives you the [public RSS feed](https://aspira-eta.vercel.app/api/v1/updates?format=rss). Subscribe with an RSS reader and enable its notifications to get alerts while Aspira is closed. The feed covers all cities. Your reader controls delivery and quiet hours. It can be empty until something changes.
- **Enable browser alerts** requests notification permission for this site. While Upcoming is visible it checks every 30 minutes and groups new matches into one generic alert using search and city. Aspira quiet hours defer these alerts until a later check. **Stop browser alerts** or leave Upcoming to end the session. Site permission can also be revoked in browser settings.
- The first successful check of each source establishes a baseline. Later reports cover new listings, newly observed FOSS registration links and upcoming starts within 24 hours. A new listing does not prove that registration opened. Missing pages and network failures do not establish closure. Duplicate alerts are suppressed per transition. The monitor keeps up to 80 recent changes for events that have not ended.

The workflow runs on a standard public GitHub runner and writes public data to a separate **aspira-feed** branch with Vercel deployments disabled. It has no recipient secrets or personal inputs. Schedules can be delayed or disabled. If a source is unavailable, check its last successful timestamp. The live FOSS button and manual tracking work independently. Run **node monitor.mjs** for a read-only source check and **node monitor-check.cjs** after building to exercise synthetic browser alerts with Chrome and playwright-core. Passing the hosted root URL checks the real report and RSS.

## Personal profile

In **My workspace**, start from Today or **More → Profile**. Choose **Guided setup** for one question at a time or **Use a form** to see the fields together. All answers are optional. Skipping a guided question keeps the saved answer. Clear a field in the form to remove it. Review and save before leaving. The questions run locally and use fixed prompts.

- Save a preferred name, wishes, ambition, current goal, strengths, study habits and subjects to practise. Separate subjects and event keywords with commas or new lines. **Draft a goal** opens an editable proposal. In Study, **Use profile subjects** adds topics to the semester draft.
- Enter weekly class blocks with weekdays and local start and end times. Scheduling suggestions avoid these blocks. Existing tasks stay put and overlaps are flagged. In Assistant, **Plan my focus** previews a free slot for the first practice subject or a goal. Confirm to create a task.
- Discover uses your city and a ₹0 budget as defaults. For higher budgets check the organizer's price manually. Interests match listing titles and preferred perks match current offers. Topics to avoid reduce recommendations. Written wishes are notes. Aspira does not infer merchandise availability or fetch live listings.
- **Pause profile** suspends personalization including class blocks. **Delete profile** removes the answers from the workspace and its undo state. Tasks and goals already created, assistant preferences and downloaded files remain separate. Anyone with access to the browser profile may see answers. Keep exports private.

Version 10 workspace backups include the profile, even when paused. **Export profile** downloads just the answers for inspection. Use a full workspace backup for restore. With Chrome and playwright-core available, run **node profile-check.cjs** after building to check setup and isolation.

## Local AI

Open **Assistant**, select **Study** or **Discover**, then **Local AI**. Aspira checks for the browser's [Prompt API](https://developer.chrome.com/docs/ai/prompt-api). It never selects a cloud provider. If unavailable, choose **Back to commands**. The planner works independently.

1. Use compatible desktop Chrome on HTTPS. Check [Chrome's hardware requirements](https://developer.chrome.com/docs/ai/get-started) before downloading. Chrome currently specifies 22 GB of free space and a compatible GPU or CPU configuration. The first model download can use several GB of data. Only approve it on an unmetered connection. Chrome manages the model and can remove it when space runs low.
2. Review the displayed profile fields. The checkbox starts off for each session. Pausing Profile excludes its answers. Aspira sends only instructions for the chosen mode, the optional displayed context and the current AI conversation to the on-device model. It cannot read your calendar, files or command history. Use English. Check the answers yourself.
3. In Study try “I'm stuck on derivatives. Can we plan a short practice session?” Answer any follow-up. If the reply suggests a block, choose **Preview study block**. Aspira searches the next seven days locally, checks classes, calendar and capacity and shows the actual time. **Apply change** adds one study task after rechecking the suggestion. Use **Undo last change** on Today to reverse it. Discover offers conversation only. Verify all event information with organizers.
4. End the AI chat or leave Assistant to discard it. Only the latest ten exchanges are displayed. The model can retain earlier context within the session. AI messages are excluded from backups. Approved tasks remain. A failed or invalid response ends the model session. Offline commands remain available.

After building, run **node ai-check.cjs** with Chrome and playwright-core. It checks native availability, then uses a simulated browser API to exercise the workflow without downloading a model. To verify real inference on a supported device, use the fictional prompt above, check that a follow-up refers to the original topic and cancel the preview. Confirm the calendar stayed unchanged.

## Assistant and memory

Open **Assistant** and choose Study or Discover. Type **Help** to see examples. English commands use local rules, with no AI service, account, model key or internet connection. Chat keeps the last ten exchanges in the tab. Reload, clear chat, switch workspaces or save the Memory form to discard the conversation. JSON backups omit chat history.

| Try this command | What happens |
|---|---|
| Show my day | Lists the selected calendar date. Today uses your device date. |
| What's next? | Finds the next open task with satisfied prerequisites. |
| Add Reading tomorrow at 9 AM for 45 minutes | Previews a new study block. |
| Move Reading to 8 PM | Checks the original date, duration, conflicts, travel, capacity, prerequisites and deadline. |
| Complete Reading | Previews completion. Reopen Reading reverses the status. |
| Remind me about Reading 15 minutes before | Shows an in-app reminder. Use Remove reminder for Reading to remove it. |
| I have 30 minutes today | Keeps whole unfinished blocks that fit. Looks up to seven days ahead for the rest. If no safe arrangement fits, nothing moves. |
| Show events | Discover searches upcoming events already in this workspace. Includes locally tracked listings. |

Check the proposal before applying. Cancel leaves the plan untouched. Undo restores the previous plan. Choose the exact task in Tasks when several titles match. Inbox reminders follow a task when it moves and disappear on completion. The bell count refreshes while the app is open. For calendar alarms and the optional browser session, see Personal reminders above.

Choose **More → Memory** to change the assistant name, tone, detail, or greeting and summary language. Hindi is available for selected replies. Commands and controls use English. Manual saves only form edits. Review, the default, asks before saving a preference. Automatic is opt-in and limited to explicit session-length or event-keyword requests such as “I prefer 45 minute sessions” and “I prefer events about cloud”. Pausing uses defaults. Clear a field to forget one value, or use Forget all. Preference changes preserve task undo. Previously downloaded backups retain their original contents.

From version 6, backups include saved preferences and reminder offsets. Close previous tabs before opening the upgrade on the same device, browser profile and URL or file path. The existing IndexedDB stores are retained. Avoid clearing site data.

## Semester planning

Open **Study → Plan semester**. Choose a course, start date, exam date, available weekdays and course minutes per day. The exam date is excluded from scheduling. The defaults are weekdays, up to 120 course minutes per day and 60 total revision minutes. The course shares the existing Calendar window and daily capacity.

1. Select a syllabus PDF or enter topics manually, one per line. PDF.js runs locally. One import accepts up to 15 MB, 100 pages and 200 suggested lines. For scans, follow the OCR steps below.
2. Check titles, page references and minute estimates. PDF lines start unselected. Select the topics to include. The optional sequence setting makes each new block depend on its predecessor.
3. Preview the plan. The planner leaves existing tasks in place, reserves revision time near the exam, and fills earlier gaps in list order. Topics may span multiple blocks. Resolve any shortfall before applying. Reloading the page or switching workspaces discards the draft.
4. Apply once to add a goal and its study blocks. Undo reverses the whole addition until the next edit. To revisit a PDF page, open its task and reselect the original file. Aspira verifies its fingerprint and provides a page link for your browser's PDF viewer.
5. In Calendar, export Monday through Sunday for the selected week or export the entire workspace. The private .ics file contains task titles and times converted from device-local time to UTC. Importing is a separate action. Repeated imports may create duplicates in other calendar apps.

### Scanned or mixed PDFs

**Run English OCR** reads the numbered pages of the last PDF on your device. Pages without text are suggested first. For a mixed page, enter the number yourself. Use commas to select up to five pages per batch. The app includes the engine and English data in its offline files. It sends no document to a server or language model.

- OCR adds up to 200 unchecked lines per batch. Exact repeats on the same page are skipped. Cancel to discard the current batch. **Release PDF** drops the file reference while keeping the extracted draft. Import another PDF to switch files.
- Check page confidence, spelling, headings and order. Confidence is a page average. Handwriting, tables, non-English text, formulas, unusually large images or poor scans can produce missing or incorrect text. Use manual entry if needed.
- Suggested time uses a recognized duration at the end of the title, such as **Algebra (1.5 hrs)**. Otherwise title keywords and length suggest 30 minutes for introductory material, 45 for standard topics or 75 for challenging work. A matching practice subject adds 15 minutes to those defaults. The labels are estimates. Changing a title refreshes the suggestion while preserving your minutes field. Only the chosen minutes count toward the schedule.
- With Chrome and playwright-core available, run **node ocr-check.cjs** after building. It creates an image-only PDF in memory, runs the real OCR worker offline and checks page references and backup contents.

From backup version 5, Aspira saves page numbers, filenames and fingerprints with linked tasks. Keep the original PDFs separately. The upgrade keeps existing IndexedDB stores and plans. Close old tabs, keep using the same path and browser profile, and never clear site data to upgrade.

## Goals and scheduling

1. Open Goals (under More on phones), choose New goal, and enter optional milestones on separate lines. Add a linked task or edit an existing task to select a goal and milestone. Progress counts each linked task once. Reassign linked tasks before renaming or removing their milestone.
2. Set a task due date and an optional prerequisite. The earlier of the task and goal dates applies. Finish the prerequisite before marking the dependent task complete. Removing a goal unlinks its tasks and preserves the schedule.
3. In Calendar, jump to a date and set the workspace's daily limit and scheduling window. Defaults are 480 minutes and 08:00–22:00 local time. Fixed and completed blocks count. Manual scheduling can exceed the limit. Calendar reports the excess in minutes.
4. Choose today or a later date, then Review missed. The planner tries whole unfinished blocks that have ended, on 15-minute boundaries. It checks deadlines, prerequisites, capacity and occupied times. Fixed blocks stay put. Review the proposed changes and remaining work before applying. Cancel leaves everything in place. Undo restores the previous plan and settings.

From version 4, JSON backups include tasks, goals, capacity settings and one undo step. Close older tabs and reopen the same URL or standalone file in the same browser profile. IndexedDB upgrades in place without rewriting existing plans. Older builds cannot open the upgraded database. Export a backup for each workspace and keep it private.

## Storage and recovery

Before upgrading, export important workspaces when possible. Close old tabs and reopen the same URL or file path in the same browser profile. The first v0.3 launch validates and copies the demo and personal plans, including revision and undo, into IndexedDB in one transaction. The old localStorage plans stay intact as historical copies. Edits made in an old build after migration do not sync. Never clear site data as an upgrade step.

Use **+ New workspace** in the selector for a separate plan. Workspaces share the browser profile and theme. They do not protect against another person using that profile. Use separate browser profiles for privacy. Export each workspace separately. Keep the JSON private because it can include deleted tasks in undo history.

Restore accepts v0.1/v0.2 task exports and version 3 through 10 backups up to 50 MB. Select the matching workspace. A missing custom workspace can be recreated after confirmation. When replacing an existing plan, undo returns to the pre-restore tasks. Clear tasks is reversible until the next edit and does not erase older local copies. If a plan fails validation, save the original for inspection and restore a valid backup. If storage is unavailable, retry after checking permissions and free space. Browser storage can be lost, so keep external copies.

## Navigation

Today, Calendar, Study and Tasks share one schedule. Study shows only study tasks across dates. Assistant opens local conflict review. Analytics compares weekly completion and shows tasks for the selected day. Use More for secondary screens and the bell for Inbox. Future tools explain their limits. Browser Back, Forward and bookmarks use hash routes.

The HTTPS deployment caches its public shell after a successful first visit at the site root. Keep a standalone copy for reliable offline access. The hosted site starts with separate browser storage. To transfer your plan, export it from My workspace in the old copy and restore it in My workspace on the new one. A website update does not upload or sync your tasks.

## Development on Windows

Tested with Node.js 26 and npm 11. From PowerShell in the project folder run each command separately.

~~~powershell
npm.cmd ci
npm.cmd test
npm.cmd run dev
~~~

Open the local address printed by Vite. The dev server has its own browser storage. To rebuild, run npm.cmd run build and open dist\Aspira.html. The root HTML is the packaged Phase 11 build. Refresh it from dist after testing a release. Dependency installation needs internet. The standalone file includes the interface, artwork and scripts for offline use.

## Learn the project

- src/assistant.ts interprets requests and previews changes. src/conversation.tsx renders chat, Memory and Inbox. src/preferences.ts validates settings. With Chrome and playwright-core available, run node assistant-check.cjs after building.
- src/study.tsx handles review and preview. src/pdf.ts loads the bundled PDF.js worker. src/semester.ts and src/calendar.ts implement scheduling and calendar export.
- With Chrome and playwright-core available, run node semester-check.cjs after building to test a two-page PDF, corrections, revision, offline export, undo and restore.
- src/plan.ts holds the scheduling rules. Two intervals conflict when each starts before the other ends. A task ending at 6 PM can sit directly before a 6 PM event.
- src/planning.tsx contains goal, capacity, prerequisite and missed-task controls.
- src/main.tsx renders the interface, manages separate workspaces and records the previous task list on each change. Only one previous version is retained.
- src/storage.ts validates records and controls IndexedDB transactions. src/workspaces.tsx handles selection and recovery.
- storage-check.cjs uses Chrome and playwright-core in temporary profiles. With playwright-core available, run node storage-check.cjs after building. Pass a v0.2 through v0.10 standalone HTML path as an optional argument for an upgrade test.
- src/style.css contains layout and themes. src/tram.png is the generated Kolkata illustration.
- test.mjs checks pure planner rules. bundle.mjs embeds the compiled assets into one file.
- verify.py is an optional browser smoke test. With Python Playwright and its Chromium installed, run it after building in a disposable checkout. Screenshots are written for inspection.

**Practice:** Change the one-hour buffer after an event to 30 minutes in propose. Predict the new suggested start, update the test and run it. Restore the original rule afterward.

## Boundaries

Local clock times, one task per same-day block, and suggestions for the first unresolved pair on the selected day. Conflict suggestions search later that day within the scheduling window. Missed work is proposed for one selected date at a time. An hour is reserved after the conflicting event. Other travel is not calculated. Review the proposed time yourself. Use one tab for edits. IndexedDB stores workspaces. Browser preferences use localStorage. There is no cross-device sync or automatic registration. No external requests are needed by the standalone build. Keep the project license and third-party notices with distributed copies.

## Private sync

1. Keep a private JSON backup. On the hosted HTTPS site, choose your personal workspace and **More → Sync → Create cloud account**. Save the generated key in a password manager before **Create and upload**. Each key controls one cloud workspace. There is no email recovery or sharing permission.
2. On a second device, open a fresh personal workspace and use **Sign in and compare** with that key. Choose **Use cloud copy** to bring the plan onto this device. Check the destination first.
3. Use **Sync now** or enable automatic uploads for this session. While open, Aspira can upload edits after 15 seconds and check for changes every five minutes. Incoming differences require review. Choose which plan to keep after checking both JSON downloads if necessary. Aspira saves the other plan as a separate local workspace before replacing a copy. Downloads are readable by anyone with file access.
4. Sign out when finished. Reloading or switching workspaces also ends the session. Deleting the cloud account leaves device copies intact. Clearing a local plan does not delete its cloud account.

Sync covers tasks and settings, including private notes and preferences stored there. Undo history and original files stay out of sync. The browser encrypts the snapshot before upload. The 256,000-byte limit and shared free quota can interrupt sync. Keep independent backups and use local planning offline. Demo and standalone workspaces cannot connect.

## Shared checklists

On the HTTPS site, open a personal workspace and choose **More → Sharing**. No sync account is required.

1. Select up to 30 tasks. Choose **Viewer** for reading or **Editor** for renaming and checking off items. Review every title, date, time and completion state. Remove anything sensitive before sharing. Times use the original clock without timezone conversion.
2. Save the owner code privately. Upload the separate encrypted copy, then send only the invitation code through a trusted channel. Anyone with it gets the same access.
3. Open either code under **Sharing**. Refresh to see other edits. If a save conflicts, refresh to compare, download your unencrypted draft before leaving, then load the newer copy and reapply any edits. Drafts live only on this screen.
4. Reopen with the owner code to manage up to ten active invitations. Existing Phase 19 codes appear as **Original invitation**. Add a private label, choose the new role and select **Create invitation**. Give each person their own code. Only the owner can see the list and recover these codes.
5. Choose **Make viewer** or **Make editor** to change one code’s permissions. **Remove invitation** blocks that code on the next request. Everyone using the same code is affected. Other codes keep working. Save checklist edits first. If another person just saved changes, refresh before trying again.
6. **Delete checklist for everyone** deletes the shared copy and ends all access. Previously viewed or downloaded copies cannot be recalled.

Private tasks never change through Sharing. Checklists exist independently from Sync and local backups. Deleting a sync account or clearing a workspace leaves checklists in place. Revoke each separately before discarding its owner code. Lost codes cannot be reset. Free storage limits can temporarily interrupt access.

## Library

Open **Library** on desktop or **More → Library** on mobile. Search across the four tabs. The count on each tab shows how many entries match.

- **Notes** saves text and checklists. Use **Tasks → Add linked note** to keep a task reference. Removing the task leaves your note intact. Use Undo immediately after a mistaken edit or deletion.
- **Templates** stores reusable starting points. Choose **Save as template** in the editor. **Use template** starts a separate draft with unchecked items.
- **PDF** searches up to 200 extracted topic lines from one local text PDF (15 MB and 100 pages maximum). Choose **Note on this page** to keep its title and reference. For scanned pages use Study. Choose the original file again from the saved note to verify it and open the referenced page. Page navigation depends on your PDF viewer.
- Save up to 300 entries per workspace, each with up to 10,000 text characters and 50 checklist items. Save before leaving. JSON backups contain readable entries and can include undo history. Optional encrypted Sync includes the library and still has a 256,000-byte limit for the entire workspace. Keep separate backups, especially for large collections. Shared task checklists exclude library content. Original PDF files remain on your device.

## Weekly reviews

Choose **More → Analytics**. Use the arrows to move by week or **This week** to return to today. Select a day in the chart to see tasks and open that date in Calendar. The chart shows completed tasks out of scheduled tasks, Monday through Sunday. Weekly comparisons use rounded percentages and include future days. Minutes add up each completed block’s scheduled duration, including overlaps. They do not measure time spent.

Choose **Review this week** to reflect on the week in view. Your summary updates with the plan until saved. A draft stays attached to its original week as you navigate. Save it to Library before reloading or switching workspaces. Each saved review is a separate note with the same backup, undo and optional private sync behavior as other notes.

For optional badges, enable **Rewards** in **More → Modules** and open **More → Rewards**. A streak counts consecutive scheduled dates with at least one completed task, through today or yesterday. Future dates are excluded. Editing, moving or removing tasks can change these results. Disabling Rewards hides them and preserves tasks and saved reviews.
