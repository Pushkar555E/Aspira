# Aspira v0.2 • Local planner

Open Aspira.html in Chrome or Edge for standalone use. No server, account or API key needed. Keep the file at the same path in the same browser profile. Opening another copy, clearing site data or using a private window can separate or erase local data. Use Backup to download your tasks regularly. Backup files are readable JSON and include no undo history.

## Five-minute walkthrough

1. The demo uses the next Friday (including today). Pick Review conflict. The meetup stays at 6 PM. Preview the 8 PM study block, then apply the move. Reload and choose Undo last change.
2. Switch to My workspace using the top selector. Choose Add task. Enter a name, date and a same-day time range. Fixed time prevents automatic moves. Click a task name to edit or delete it.
3. Open More → Tasks to search and filter by status and Calendar to browse days. Check a box to finish a task. One undo is available per workspace until the next edit.
4. Open Backup (under More on phones) to export or restore in the matching workspace. Restore replaces the current tasks after confirmation. Export first.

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

Open the local address printed by Vite. The dev server has its own browser storage. To rebuild, run npm.cmd run build and open dist\Aspira.html. The root HTML is the packaged Phase 2 build. Refresh it from dist after testing a release. Dependency installation needs internet. The standalone file includes the interface, artwork and scripts for offline use.

## Learn the project

- src/plan.ts holds the scheduling rules. Two intervals conflict when each starts before the other ends. A task ending at 6 PM can sit directly before a 6 PM event.
- src/main.tsx renders the interface, manages separate workspaces and records the previous task list on each change. Only one previous version is retained.
- src/style.css contains layout and themes. src/tram.png is the generated Kolkata illustration.
- test.mjs checks pure planner rules. bundle.mjs embeds the compiled assets into one file.
- verify.py is an optional browser smoke test. With Python Playwright and its Chromium installed, run it after building in a disposable checkout. Screenshots are written for inspection.

**Practice:** Change the one-hour buffer after an event to 30 minutes in propose. Predict the new suggested start, update the test and run it. Restore the original rule afterward.

## Boundaries

Local clock times, one task per same-day block, and suggestions for the first unresolved pair on the selected day. The search only looks later that day through 10 PM. An hour is reserved after the conflicting event. Other travel is not calculated. Review the proposed time yourself. Use one tab for edits. This pilot uses localStorage for small task lists. There is no background monitoring, AI, cross-device sync or registration. No external requests are needed by the standalone build. Third-party license notices are included. A project license still needs selection before open-source publication.
