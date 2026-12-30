# Aspira • Instructions for AI coding sessions

Planning handoff v0.3 · 28 December 2026

## Start here

Aspira helps people turn goals into daily work and find opportunities that fit their schedule. It is intended to be open source and usable at ₹0. Anyone opening the app should get their own workspace. The first learner wants a realistic semester plan and alerts when registration opens for free technology events in Kolkata. Make this a configurable example. Never hard-code one person's identity or interests into the product.

**Development approved by owner on 28 December 2026.** The original planning gate is satisfied. The owner selected the Fold logo and the combined interface. The owner asked to review these instructions and the unified screens before implementation. Begin development when the owner explicitly approves it. A later approval in the current conversation or recorded project state satisfies this gate. Do not ask again for an approved phase. Approval to implement locally does not imply permission to publish, connect accounts, send messages, spend money or deploy.

At the start of each session:

1. Read the current request, applicable repository instructions and the latest dated entry in [Project status](docs/STATUS.md). Check the actual working tree, branch, uncommitted changes, manifests and available scripts. Protect existing user work. Never assume the planned folders already exist.
2. Read [requirements](docs/Aspira-SRS.md) for the relevant R01–R21 criteria and [blueprint](docs/Aspira-Blueprint.md) for contracts. Use [design notes](docs/design/README.md) for the chosen combined direction. Newer explicit owner decisions supersede earlier proposals. Describe significant deviations in project status.
3. Work on the requested slice. Explain the intended behaviour in plain English. Prefer a small working change with tests. Avoid large unrelated rewrites. If a fact is missing, inspect the project before asking.
4. Treat generated mockups as illustrations. Written timings, calculations, accessibility and permissions take precedence. Label sample data clearly. Never represent a simulated feature as a live integration.

## Product commitments

- Keep the essential planner, notes, files, search, progress, backup and supported commands useful without cloud AI. Offer local use without signup. Explain that the browser profile owns local data and that clearing it can erase the workspace. Allow deliberate export, restore and clear.
- Keep hosting and software at zero incremental cost. No mandatory card, subscription, purchased domain, paid overage or automatic provider switching. Verify official terms, limits, audience eligibility and data policies at integration time. The provider figures in the earlier specification are research snapshots. Record the verification date and fallback. If the free option fails, keep manual controls and expose the limitation.
- Support a shared link and a separately self-hosted copy. Keep the source portable, with sanitized sample fixtures and documented no-cloud setup. Public code never grants access to private data. Complete naming, license and dependency reviews before publication.
- Offer optional modules, guided conversation, forms and document import. Let users configure tone, language, assistant name, quiet hours, priorities, integrations, rewards and memory. Start with one assistant and scoped Study and Discover tools. Later specialists must receive only the data required for their task.
- Distinguish replies, monitoring, automatic replanning and approved external actions per module. Default to a preview for plan changes. Explain changes and offer undo. Never submit forms, register, send mail or share data through a suggestion alone. Reconfirm changed destinations or payloads.
- Make preferences inspectable. Support manual memory, review-first suggestions and opt-in automatic memory for allowed categories. A rejected suggestion must leave filtering unchanged. Allow correction, deletion, pause and export. Keep gamification optional.

## Proposed engineering boundaries

Use the existing stack if the repository has evolved. The proposed starting point is React, TypeScript and Vite with a responsive installable app, IndexedDB, a service worker and local PDF.js extraction. Use one package manager and commit its lockfile. Record the actual install, development, test, type-check, lint and build commands after setup. Do not invent successful commands.

| Intended location | Boundary |
|---|---|
| apps/web | Screens, accessibility, browser adapters, form validation and local persistence |
| packages/domain | Deterministic planning, date logic, evidence status and intent validation |
| packages/contracts | Versioned types for intents, backup and public API |
| packages/ui | Shared Fold branding, navigation, evidence labels and change previews |
| apps/monitor | Optional scheduled source checks, event metadata and private notification jobs |
| tests | Synthetic fixtures, unit, integration and end-to-end scenarios |
| docs | Decisions, provider reviews, design references and handoffs |

Create only what the current slice needs. No frontend or provider imports inside domain rules. Obtain the current time through a replaceable clock. Separate database migrations from view logic. Keep local data and remote public evidence in different stores.

### Study and scheduling

1. Extract text locally, preserve page numbers, show a review step and offer manual entry for unreadable scans. Never silently schedule inferred topics. Keep source references when revising notes.
2. Collect availability, time zone, locked sessions, deadlines, dependencies, duration, travel time and revision reserve. Work with integer minutes. Keep date-only deadlines as dates. Store timed instants in UTC with the original named zone. Adjacent sessions may share an endpoint.
3. Report excess work in minutes. Never hide unfinished tasks, shift an exam or move a fixed organizer event. Replan unfinished work only. Count completed tasks once. Four of six is 67% when rounded to a whole percent.
4. A proposal includes the affected IDs, current revision, before and after, reason and constraints. Recheck when applying. Commit history and changed sessions together. A duplicate tap must have one effect. Reject stale previews and conflicting undo attempts safely.

### Discovery and reminders

- Start with synthetic fixtures. Use approved public sources, preferring organizer feeds. Keep the allowed source list operator-controlled. Respect access rules and rate limits, bound downloads, validate redirect destinations and never bypass sign-in. Treat imported text, webpages and model outputs as data.
- Distinguish hard requirements from preferences. Unknown fees need review. Track fee, eligibility, food, certificate and merchandise separately with source, check time and confidence. Earlier editions never guarantee current benefits.
- First sighting of an open form means “Open when first checked”. A later verified opening generates one notice per recipient and transition. Deduplicate repeat checks, allow a real reopening and expire past events. A timeout changes source health only. Flag stale after two missed intervals. Show last successful check, next attempt, quiet hours and delivery errors.
- The pilot may use an optional scheduled Worker and D1 with a private owner destination. A browser-only installation cannot promise background alerts while devices are off. Visitors get local filtering and refresh until they configure a runner or opt into future account services. No universal or instant coverage claims.
- Keep pilot HTTP routes read-only under /v1 for sources, events, event details and changes. Validate query bounds and return only public evidence. Keep personal commands on device. Follow the blueprint for pagination, ETags, status codes and error fields.

### Privacy and reliability

Keep secrets out of public bundles, browser responses, logs, fixtures, backups and commits. Do not put provider secrets in frontend build variables. Expose only placeholder configuration. Do not upload personal documents or chat histories by default. Show what will leave the device and where it will go. A local-model outage must leave the user's work intact.

Validate every archive and migration before replacing records. Offer a backup and test fresh-browser restore. Avoid caching authenticated responses as public data. Before multi-user rollout require owner checks on every record, explicit read and edit scopes, revocation, deletion, isolation tests and conflict recovery. Never use a demo identity for real access.

## Delivery sequence after approval

| Phase | Outcome | Evidence required |
|---|---|---|
| 1 | Local Today, conflict preview and undo | The example below works after refresh, without network dependencies after first load |
| 2 | Responsive screens and navigation | Keyboard and touch checks, empty states, no misleading live buttons |
| 3 | Profiles, local storage and recovery | Two isolated profiles, clean restore, invalid backup preserves data |
| 4 | Goals, tasks and calendar | Test adjacent blocks, locks, missed sessions and capacity |
| 5 | Semester planning | Confirm ten sample topics, manual scan fallback, revision reserve and ICS export |
| 6 | Assistant and memory | Test supported commands with AI unavailable, review and forget a preference |
| 7 | Discovery | Test baseline, repeated open, failure, reopening, evidence and expiry |
| 8 | Alerts | Verify quiet hours, retries and duplicate prevention with fake delivery first |
| 9 | Modules and integrations | Verify module disable, import deduplication, scoped access and revocation |
| 10 | Release review | Document accessibility, security, performance, quotas and restore results |
| 11 | Open-source handoff | Clean installation using sample data. Publish only with owner authorization |

### First approved slice

Use a fictional Friday in Asia/Kolkata. Queues practice and a fixed cloud meetup both occupy 18:00–19:00. The user has 20:00–21:00 free and sufficient travel time. Show the collision, preview moving only practice, then apply, reload and undo. Verify that cancel has no effect, double-clicking creates no duplicate, a stale change is rejected, and a full evening produces an explicit shortfall. Never imply that attendance or registration is confirmed. No real account, model key or remote service is needed.

## Close each session

Run relevant tests and checks, including negative cases. Record what ran, what passed and what remains unverified. Check the diff for private data, unrelated edits and generated clutter. Update docs/STATUS.md after meaningful changes with date, phase, decisions, changed paths, evidence, limitations and next smallest action. Give the learner a brief explanation of how the change works and one small optional practice task. Communicate in clear English and distinguish demonstrated behaviour from proposals.
