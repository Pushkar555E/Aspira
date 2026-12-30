# Aspira v0.4 • Local planner

Open Aspira.html in Chrome or Edge for standalone use. No server, account or API key needed. Keep the file at the same path in the same browser profile. Opening another copy, clearing site data or using a private window can separate or erase local data. Use Backup to download your tasks regularly. Backup files are readable JSON and can include the previous task list, even after clearing tasks.

## Five-minute walkthrough

1. The demo uses the next Friday (including today). Pick Review conflict. The meetup stays at 6 PM. Preview the 8 PM study block, then apply the move. Reload and choose Undo last change.
2. Switch to My workspace using the top selector. Choose Add task. Enter a name, date and a same-day time range. Fixed time prevents automatic moves. Click a task name to edit or delete it.
3. Open More → Tasks to search and filter by status and Calendar to browse days. Check a box to finish a task. One undo is available per workspace until the next edit.
4. Open Backup (under More on phones) to export or restore in the matching workspace. Restore replaces the current tasks after confirmation. Export first.

## Phase 4 goals and scheduling

1. Open Goals (under More on phones), choose New goal, and enter optional milestones on separate lines. Add a linked task or edit an existing task to select a goal and milestone. Progress counts each linked task once. Reassign linked tasks before renaming or removing their milestone.
2. Set a task due date and an optional prerequisite. The earlier of the task and goal dates applies. Finish the prerequisite before marking the dependent task complete. Removing a goal unlinks its tasks and preserves the schedule.
3. In Calendar, jump to a date and set the workspace's daily limit and scheduling window. Defaults are 480 minutes and 08:00–22:00 local time. Fixed and completed blocks count. Manual scheduling can exceed the limit. Calendar reports the excess in minutes.
4. Choose today or a later date, then Review missed. The planner tries whole unfinished blocks that have ended, on 15-minute boundaries. It checks deadlines, prerequisites, capacity and occupied times. Fixed blocks stay put. Review the proposed changes and remaining work before applying. Cancel leaves everything in place. Undo restores the previous plan and settings.

Version 4 JSON backups include tasks, goals, capacity settings and one undo step. Close older tabs and reopen the same URL or standalone file in the same browser profile. IndexedDB upgrades in place without rewriting existing plans. Older builds cannot open the upgraded database. Export a backup for each workspace and keep it private.

## Phase 3 storage and recovery

Before upgrading, export important workspaces when possible. Close old tabs and reopen the same URL or file path in the same browser profile. The first v0.3 launch validates and copies the demo and personal plans, including revision and undo, into IndexedDB in one transaction. The old localStorage plans stay intact as historical copies. Edits made in an old build after migration do not sync. Never clear site data as an upgrade step.

Use **+ New workspace** in the selector for a separate plan. Workspaces share the browser profile and theme. They do not protect against another person using that profile. Use separate browser profiles for privacy. Export each workspace separately. Keep the JSON private because it can include deleted tasks in undo history.

Restore accepts v0.1/v0.2 task exports and version 3 and 4 backups up to 50 MB. Select the matching workspace. A missing custom workspace can be recreated after confirmation. When replacing an existing plan, undo returns to the pre-restore tasks. Clear tasks is reversible until the next edit and does not erase older local copies. If a plan fails validation, save the original for inspection and restore a valid backup. If storage is unavailable, retry after checking permissions and free space. Browser storage can be lost, so keep external copies.

## Phase 2 navigation

Today, Calendar, Study and Tasks share one schedule. Study shows only study tasks across dates. Assistant opens local conflict review. Analytics counts completed tasks for the selected day. Use More for secondary screens and the bell for Inbox. Future tools explain their limits. Browser Back, Forward and bookmarks use hash routes.

The HTTPS deployment caches its public shell after a successful first visit at the site root. Keep a standalone copy for reliable offline access. The hosted site starts with separate browser storage. To transfer your plan, export it from My workspace in the old copy and restore it in My workspace on the new one. A website update does not upload or sync your tasks.

## Development on Windows

Use Node.js 24 and npm. From PowerShell in the project folder run each command separately.

~~~powershell
npm.cmd ci
npm.cmd test
npm.cmd run dev
~~~

Open the local address printed by Vite. The dev server has its own browser storage. To rebuild, run npm.cmd run build and open dist\Aspira.html. The root HTML is the packaged Phase 4 build. Refresh it from dist after testing a release. Dependency installation needs internet. The standalone file includes the interface, artwork and scripts for offline use.

## Learn the project

- src/plan.ts holds the scheduling rules. Two intervals conflict when each starts before the other ends. A task ending at 6 PM can sit directly before a 6 PM event.
- src/planning.tsx contains goal, capacity, prerequisite and missed-task controls.
- src/main.tsx renders the interface, manages separate workspaces and records the previous task list on each change. Only one previous version is retained.
- src/storage.ts validates records and controls IndexedDB transactions. src/workspaces.tsx handles selection and recovery.
- storage-check.cjs uses Chrome and playwright-core in temporary profiles. With playwright-core available, run node storage-check.cjs after building. Pass a v0.2 or v0.3 standalone HTML path as an optional argument for an upgrade test.
- src/style.css contains layout and themes. src/tram.png is the generated Kolkata illustration.
- test.mjs checks pure planner rules. bundle.mjs embeds the compiled assets into one file.
- verify.py is an optional browser smoke test. With Python Playwright and its Chromium installed, run it after building in a disposable checkout. Screenshots are written for inspection.

**Practice:** Change the one-hour buffer after an event to 30 minutes in propose. Predict the new suggested start, update the test and run it. Restore the original rule afterward.

## Boundaries

Local clock times, one task per same-day block, and suggestions for the first unresolved pair on the selected day. Conflict suggestions search later that day within the scheduling window. Missed work is proposed for one selected date at a time. An hour is reserved after the conflicting event. Other travel is not calculated. Review the proposed time yourself. Use one tab for edits. IndexedDB stores workspaces. Browser preferences use localStorage. There is no background monitoring, AI, cross-device sync or registration. No external requests are needed by the standalone build. Third-party license notices are included. A project license still needs selection before open-source publication.
