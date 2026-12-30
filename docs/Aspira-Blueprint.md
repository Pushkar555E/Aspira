# Aspira • Development blueprint

Design review 0.2  /  28 December 2026  /  Companion to Aspira SRS 0.1

**Approved** — Fold logo, three alternative layouts and technical planning.  
**Proposed** — the architecture, interface choice, limits and release sequence below. This document defines future behaviour. No app, database, account or monitor has been created.

## 1 · A single scenario for comparing designs

Friday in Kolkata. Queues practice and a free cloud meetup both run from 18:00 to 19:00. The learner has one unused hour at 20:00. Merchandise is unconfirmed. All examples are fictional.

| Direction | First thing visible | Best use | Main risk | Phone layout |
|---|---|---|---|---|
| A · Daily planner | Today's commitments and a registration ticket | Fast morning check | Hard to compare several days | Show a conflict above the agenda, then the next task |
| B · Conversation | A question and proposed change | Explaining tradeoffs or adapting a plan | Important facts can disappear in chat | Pin the pending change above the composer |
| C · Week calendar | Overlap and free time in context | Checking feasibility before committing | Dense on a small screen | One-day agenda with a date strip and conflict sheet |

**Recommendation** — A as Home. Open C from Review conflict and B from Ask Aspira. All three read one plan. Do not build three independent dashboards. Keep the violet folded A with a sky-blue tip across themes. In production use a single approved vector master. The concept renders illustrate placement.

**Usability check.** Give each reviewer the same example. Ask them to find the conflict, verify the fee, tell whether a gift is guaranteed, move practice and undo. Record wrong actions, time and unaided completion. A user must never mistake moving a study session for registering for an event.

## 2 · Deployment and ownership

| Layer | Proposed tools | Responsibility | Offline behaviour |
|---|---|---|---|
| App | React, TypeScript, Vite, PWA | Views, input, cached shell and accessibility | Reopen after first successful load |
| Local data | IndexedDB, PDF.js in a browser worker | Files, extracted pages, daily schedules, preferences, backups | Full local editing while storage persists |
| Domain | Pure TypeScript functions | Scheduling, matching, intent validation and undo | No model or network needed for supported commands |
| Public discovery | Scheduled Cloudflare Worker, D1 | Read curated public sources, publish event evidence | Show cached results with last success |
| Private alerts | Separate owner-configured job and Telegram destination | Send opening notices to pilot owner | Requires connected runner, independent of laptop |
| Optional AI | Local model on owner's laptop or explicitly approved provider | Translate prompts into suggested actions | Fall back to forms when unavailable |

**Sharing a link** gives each visitor a fresh browser workspace. A shared browser profile is a shared trust boundary. Separate browser profiles are needed on shared computers. A second device starts empty unless the user restores a backup. Publish only sanitized public listings. For the pilot, a visitor may filter listings locally and receive in-app updates on refresh. Only the configured owner receives unattended messages. Personal background subscriptions for other people require separate self-hosts or the later accounts release.

**Cost boundary.** Use only plans without required billing. No automatic purchase, paid fallback, shared AI key in the frontend or promise of 24-hour availability. Start with one permitted source and expand to five after measurement. One source per six-minute tick gives 240 checks per day, or one check per source per 30 minutes with five sources. That is a target, not a delivery guarantee. A separate notification job consumes additional capacity. Check CPU, read/write, request and notification budgets independently. Pause enrichment first. If no free runner is viable, support manual refresh and ICS export and label unattended monitoring unavailable.

## 3 · Proposed repository map

Paths below describe the eventual repository. Create only the directories needed in each milestone.

| Path | Contents and ownership |
|---|---|
| README.md, LICENSE, CONTRIBUTING.md, SECURITY.md | Local setup, chosen license, contribution checks, private reporting instructions |
| docs/decisions/ | Architecture decisions, provider terms review, quota measurements and migration notes |
| docs/design/ | Approved logo, mockups, spacing, contrast and navigation states |
| apps/web/public/ | Install manifest, icons and offline fallback |
| apps/web/src/app/ | Routes, error boundaries, module registry and startup migrations |
| apps/web/src/features/ | today, assistant, study, discovery, calendar, library, settings |
| apps/web/src/storage/ | IndexedDB repositories, version upgrades, import, export and undo |
| apps/web/src/workers/ | PDF processing and service worker cache policies |
| apps/monitor/src/ | schedule, approved adapters, normalized observations, public reads and private alerts |
| apps/monitor/migrations/ | Ordered D1 schema changes and recovery notes |
| packages/domain/ | Time calculations, plan proposals, event matching and state transitions |
| packages/contracts/ | Versioned request, response, backup and intent definitions |
| packages/ui/ | Fold mark, reusable controls, conflict sheet and evidence labels |
| tests/fixtures/ | Synthetic syllabi, event snapshots and calendar conflicts |
| tests/integration/ and tests/e2e/ | Storage, monitor, browser and offline scenarios |
| .github/workflows/ | Future checks for type safety, tests, build and dependency review |

Views call domain services through typed interfaces. Domain rules must never import React, provider clients or database drivers. Keep provider adapters replaceable. A self-host can omit the monitor entirely.

## 4 · Database design

Use opaque string IDs, integer minutes, ISO UTC instants and IANA time zones. Store calendar-only dates separately. Use half-open intervals so a task ending at 19:00 does not collide with a task beginning at 19:00. Local rows carry workspaceId, updatedAt and integer revision. Enforce local references in a single IndexedDB transaction. Remote rows use SQL constraints.

### Local stores

| Store | Key and important fields | Index or rule |
|---|---|---|
| workspaces | id, displayName?, zone, enabledModules, quietHours, planRevision | Default to device zone with confirmation |
| availability | id, weekday, startMinute, endMinute, kind, dateOverride? | Workspace + weekday. Blocked intervals win |
| goals | id, title, targetDate?, priority | Workspace + targetDate |
| documents / pages | documentId, fileBlob, title, fingerprint / documentId + pageNo, text | Page numbering starts at one. Delete source and page text together |
| topics | id, documentId?, firstPage?, lastPage?, label, estimateMin, prerequisiteIds, reviewed | Reject cycles, require review |
| tasks | id, goalId?, topicId?, title, durationMin, deadline?, status, splittable | Workspace + status + deadline. Positive duration |
| sessions | id, taskId, beginsAt, endsAt, locked, completion | Workspace + beginsAt. End after start |
| changes | id, baseRevision, before, after, outcome, appliedRevision? | Apply once. Undo only against matching versions |
| libraryItems | id, kind, title, body, referencedIds, tags | Notes, links, checklists and templates |
| watches | id, sourceId, feeRule, locality, interests, enabled | Local filter only. No remote signup implied |
| cachedEvents / inbox | eventId, snapshot, asOf / noticeId, eventId, transitionId, readAt?, remindAt? | Unique watch + transition. Preserve source timestamp |
| preferences | id, category, value, origin, scope, approvedAt? | Only approved preferences influence planning |

### Monitor tables

| Table | Primary key and fields | Constraint or index |
|---|---|---|
| sources | id, canonical_url, adapter, next_check, last_ok, errors, lease_until, enabled | Unique URL. Index enabled + next_check |
| events | id, source_id, external_key, edition, title, starts_at, ends_at, registration_url, state, version | Unique source + external key + edition. Index starts_at |
| evidence | id, event_id, field, value, confidence, source_url, observed_at | Index event + field + observation time |
| transitions | id, event_id, version, previous_state, next_state, observed_at | Unique event + version |
| outbox | id, transition_id, destination_alias, status, attempts, retry_at, lease_until | Unique transition + alias. Index status + retry_at |

Destination aliases resolve in private runtime configuration. Never return them through the public API. Keep pilot filters separate from public data. Archive expired observations and clear delivery logs after the proposed 30 days. Migrations must back up first, validate row totals and fail closed on unsupported newer schemas.

## 5 · Contracts

### Device-only commands

These operations run inside the app. Private plans and uploaded pages stay on the device by default.

| Operation | Inputs | Result and guard |
|---|---|---|
| importSyllabus | PDF or manual topics | Review draft with page references and warnings. Reject unreadable files without changing the active plan |
| buildPlan | Reviewed topics, availability, exams, buffer | Proposed sessions plus unscheduled minutes and reasons |
| interpret | Prompt, permitted context, active module | Typed intent or a clarification. Unknown actions do nothing |
| previewMove | Task ID, target interval, base revision | Proposal ID, before, after, conflicts, impact and revision |
| applyChange | Proposal ID, expected revision | Atomic session and history update. Reject stale previews |
| undoChange | Change ID, expected revision | Restore prior sessions or describe intervening edits |
| exportBackup / restore | Selected attachments / versioned archive | Preview record counts and missing references. Exclude secrets. Replace only after validation and approval |

**Worked example.** At revision 12, preserve the meetup and propose moving Queues from 18:00–19:00 to 20:00–21:00 IST. Check free time, the exam deadline, locked tasks and total daily minutes. Applying increments the revision to 13. A second tap returns the existing result. Undo at 13 restores the previous block and records revision 14. If another edit intervenes, recalculate instead of overwriting it.

### Public HTTP API v1

Only public event data is readable. No pilot HTTP endpoint accepts arbitrary URLs, uploads, tokens or changes to the operator's watches. Allow GET only for the listed resources. Return JSON, UTC timestamps, stable opaque IDs and a request ID. Use conditional reads with ETag. Cache only the public projection.

| Method and path | Query | Success |
|---|---|---|
| GET /v1/sources | None | 200 with items containing id, label, publicUrl, health, lastSuccessfulAt, nextCheckAt |
| GET /v1/events | sourceId?, state?, from?, cursor?, limit? | 200 with items, asOf and nextCursor. Default 20, maximum 50. Sort by startsAt then id |
| GET /v1/events/{id} | None | 200 with event, evidence and current source health |
| GET /v1/events/{id}/changes | afterVersion? | 200 with ordered public transitions and latestVersion |

**Example event detail** — synthetic data, reserved example URL. An open state means the form was observed open, never that the user is registered.

~~~json
{
  "event": {
    "id": "evt_demo", "sourceId": "src_demo", "version": 2,
    "title": "Kolkata Cloud Meetup", "state": "open",
    "startsAt": "2027-01-08T12:30:00Z", "endsAt": "2027-01-08T13:30:00Z",
    "registrationUrl": "https://example.org/demo"
  },
  "health": "fresh",
  "evidence": [
    {"field":"fee","value":"Free","confidence":"confirmed","sourceUrl":"https://example.org/demo","observedAt":"2027-01-07T06:30:00Z"},
    {"field":"swag","value":null,"confidence":"unknown","sourceUrl":"https://example.org/demo","observedAt":"2027-01-07T06:30:00Z"}
  ]
}
~~~

Return 304 when unchanged, 400 for invalid query or cursor, 404 for unknown IDs, 405 for writes, 429 with Retry-After for throttling and 503 when unavailable. Errors contain code, message and requestId. On failure keep the previous snapshot and label its age. No stack traces or credentials. Do not use the event list to infer private eligibility.

## 6 · Monitor and assistant safeguards

1. Lease the oldest due enabled source. Fetch only approved public endpoints. Recheck redirects, bound response size, honour rate limits and stop at login walls. Ignore instructions embedded in imported text.
2. Parse evidence separately for costs, benefits, dates and eligibility. Unknown fees go to review. Prefer a current organizer statement. If facts disagree, show both and flag uncertainty.
3. Compare with the stored version. First observation open means “Already open when checked”. Repeated open results do nothing. A genuine reopening creates a new version. Timeouts leave the prior state intact and mark stale after two missed intervals.
4. Write the observation, transition and eligible outbox record atomically. Respect quiet hours in the owner's zone. Expire messages whose deadline has passed. Retry transient failures with backoff. If delivery is uncertain after a timeout, show that uncertainty. Deduplication cannot guarantee exactly-once delivery across services.
5. Run local checks on every AI proposal. Never let generated text issue network requests or write directly to storage. Explain any remote data transfer. Require a separate approval for any future submission. The pilot only opens official links.

**Calendar render correction.** In concept C the Friday grid misplaces Queues and implies the organizer's meetup can be moved. Show both current blocks side by side at 18:00, a dashed preview at 20:00, and a second choice of “Keep study and skip meetup”. Recheck travel time before suggesting an in-person commitment.

## 7 · Milestones and release tests

| Stage | SRS scope | Exit check and learner exercise |
|---|---|---|
| 1. Offline shell | R01, R02, R11 | Create two separate browser workspaces. Complete four of six tasks and see 67%. Restore from backup offline. Trace a task from UI to storage. |
| 2. Study | R03–R06 | Import ten known topics, correct one, flag a scan and expose a 30-minute shortfall. Export ICS and test undo. Write a boundary case for adjacent sessions. |
| 3. Discovery | R07–R10 | Run synthetic announced, open, duplicate, expired, failed and reopened observations. Confirm alerts and quiet hours. Compare a permitted live source manually for seven days after approval. |
| 4. Assistant | R12 | Test ten commands with AI off and on. Reject stale previews. Verify no personal PDF leaves the browser by default. Explain how an intent becomes a proposal. |
| 5. Optional accounts | R13–R18 | Add remote identities, workspace memberships, item grants and subscription ownership before sync. Test denied reads, revoke access, delete account, preserve conflicting edits and reject duplicate imports. |
| 6. Extensions | R19–R21 | Test template validation, disabled automations and renewed permission after a payload change. Verify specialist isolation. |

Before release, review keyboard navigation, 360-pixel and laptop layouts, 200% zoom, reduced motion, offline recovery, storage errors and stale data. Run a clean install without cloud keys. Publish only synthetic fixtures. Keep release blocked if a visitor can change owner settings, a task can disappear on reschedule or any service can silently incur a charge.

**First future development slice:** local Today screen with two synthetic commitments, one conflict preview, Apply, Undo and persistence after reload. This tests the shared plan before external integrations.
