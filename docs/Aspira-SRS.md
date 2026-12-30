# Aspira | Software requirements specification

**Draft 0.1 · 28 December 2026 · For design review**  
Open-source personal planning for students and other independent users. The name is chosen. The release scope, technology and design below are recommendations. No service has been deployed or reserved.

## 1. Product decision

A person opening a shared link should be able to make a private plan immediately. The first release should answer two questions well. What can I finish today? Has registration opened for an opportunity I care about?

**Proposed pilot:** one learner, one device, one syllabus and up to five public sources. Share the application separately from user data. Start with a static installable web app and a separately configurable background monitor. Someone opening the link gets an independent workspace on that browser. They do not inherit the host's subscriptions, notes or AI credentials. Cross-device access needs backup transfer or later opt-in sync.

| Role | Allowed scope |
|---|---|
| Local owner | Manage plans, files, preferences and backups on this browser |
| Monitor operator | Configure approved public sources, limits and delivery. No syllabus access needed |
| Future invited viewer or editor | Access only explicitly shared items until revoked |
| Contributor or self-host | Fork the source, use sample data and configure separate services |

**Budget boundary:** ₹0 incremental software and hosting charges. Assumes existing hardware, power and connectivity. No required card, paid overage, subscription or custom domain. Verify actual sign-up conditions before adoption. If an account requires billing, retain the offline app and manual refresh. Unattended alerts then require another free runner or an always-on device.

## 2. Requirements and acceptance criteria

P0 covers the pilot. P1 extends it to a small group. P2 covers advanced automation. These priorities preserve the longer-term scope.

| ID | Phase | Required behaviour | Acceptance example |
|---|---|---|---|
| R01 | P0 | Offer manual setup, guided prompts or file import. Ask only for enabled features. Support locale, time zone, quiet hours, capacity and blocked times. | Skip name and files, choose Study only and change the selection later. |
| R02 | P0 | Turn a goal into editable milestones and tasks with duration, due date, dependency and status. | Completing a task updates Today and its parent once. Four of six tasks display 67%. |
| R03 | P0 | Extract text from a syllabus PDF locally. Preserve page numbers, show a review screen and allow correction before saving. | An image-only scan offers manual topic entry. Empty extraction cannot create a completed plan. |
| R04 | P0 | Schedule confirmed topics into available time. Honour deadlines, locked blocks, prerequisites and review buffers. | A 90-minute workload with 60 minutes available exposes a 30-minute shortfall. |
| R05 | P0 | Accept typed commands and form controls for rescheduling, completion and reminders. Preview changes and record undo. | “I have 30 minutes today” keeps one 30-minute session, proposes a new slot for the rest and preserves completed work. |
| R06 | P0 | Provide calendar, task list, search, notes, PDF references, checklists and simple reusable templates. | Search for Queues, jump to the original page, then export the week's plan as ICS. |
| R07 | P0 | Watch permitted organizer feeds, structured endpoints or stable public pages. Separate hard filters from preferences. | Free Kolkata events qualify even if swag is unknown. Unknown fee requires review. A fee-paying event fails a strict free filter. |
| R08 | P0 | Store evidence separately for fee, eligibility, certificates, food and merchandise. Show source, checked time and registration state. | A prior year's T-shirt is labelled historical. No current guarantee is inferred. |
| R09 | P0 | Detect registration transitions, deduplicate notifications and offer a deadline reminder. | Three checks reporting open create one opening alert. A sold-out page shows closed or waitlist. |
| R10 | P0 | Maintain an inbox, opt-in Telegram delivery for the pilot, quiet hours and test delivery. | A nonurgent 23:00 alert waits until 07:00 local time. A failed message remains visible for retry. |
| R11 | P0 | Allow offline work after first load. Include backup, restore, clear and storage warnings. | In airplane mode edit tasks, reopen and verify. Restore a backup in a fresh browser with matching totals. |
| R12 | P0 | Offer one assistant with Study and Discover modes. Route supported intents to rules. Optional model access must be visible and reversible. | When AI is off or rate limited, supported commands and manual controls still work. Unsupported prompts show available actions. |
| R13 | P1 | Allow personality, language, detail and tone settings. Offer manual memory, review suggestions and automatic memory within allowed categories. | Rejecting a suggested preference leaves filters unchanged. Editing or deleting it changes future matching. |
| R14 | P1 | Support explicit watches and interest-based recommendations from the monitored catalogue. Explain the match. | Disabling discovery preserves explicit watches. Hiding an event does not silently alter future preferences. |
| R15 | P1 | Import CSV, XLSX, Markdown, ICS, exported chats and Atlas records through versioned adapters. | Preview counts, conflicts and unsupported fields. A second import detects duplicates. Test Atlas against its actual export before claiming support. |
| R16 | P1 | Add optional accounts, sync and sharing of selected items with viewer or editor permissions. | A second user cannot retrieve a private file by changing an ID. Revocation blocks subsequent reads. Conflicting offline edits retain both versions. |
| R17 | P1 | Connect Calendar, Drive, Gmail, GitHub, Sheets, Tasks, Telegram or Discord independently where permitted. | Revoking one integration stops its jobs without disabling others. Read and write permissions are distinct. |
| R18 | P1 | Offer optional streaks, badges, weekly reviews and progress charts. | Disabling rewards removes streak prompts and keeps task history. |
| R19 | P2 | Build custom modules from fields, lists, reminders and templates. Add education, career, finance and habit presets. | Create a competition tracker with deadline and entry fee, disable it, then restore entries. No generated scripts run. |
| R20 | P2 | Offer four per-module modes covering replies, observation, replanning and approved external actions. | A suggested registration shows destination and exact fields. Cancel sends nothing. A changed payload requires renewed approval. |
| R21 | P2 | Coordinate specialist assistants through one chat and inspectable automation rules. | A research assistant cannot see private notes without permission. Pause, edit or delete a workflow and inspect its last run. |

## 3. Scheduling and monitoring logic

**Study example.** A learner has 120 minutes on each of five days. Reserve 120 of the 600 minutes for revision. If confirmed topics require 540 minutes, report 60 minutes of excess work before committing. Sort ready topics by deadline and user priority, split only where allowed, then fill free slots. Recalculate unfinished sessions after a missed day. Never move an exam automatically.

**Event example.** Follow a specific organizer page for a Kolkata developer event. Store the first observation as a baseline. If already open, say “Open when first checked”. For a later change from announced to open, send one alert with a registration link, event time, fee, eligibility, evidence and last successful check. The Register control opens the organizer's site. Only user confirmation or a verified receipt marks registration complete.

- Keep separate states for unknown, announced, open, waitlisted, closed and expired. A timeout changes source health, never the registration status. Hide past events from active results.
- Identify an event by organizer ID or canonical URL plus edition. Deduplicate by event, state transition and recipient. Handle a genuine reopening as a fresh change.
- Use a 30-minute target interval and stagger checks. Five sources checked 48 times yield 240 source fetches per day before retries. A short registration window can be missed. Show last success, delay and next check. After two missed intervals mark stale.
- Honour source rules. Prefer feeds. Back off on rate limits, stop on access restrictions and flag JavaScript-only or sign-in-only pages for manual review. Do not equate an unrelated page edit with registration.
- A device-only planner cannot send server reminders about private deadlines unless the owner exports them to a calendar or explicitly shares the minimum reminder metadata with a runner.

## 4. Interface specification

| Screen | Primary action | Empty, offline or failure state |
|---|---|---|
| Welcome | Choose modules, local use or restore | Skip optional questions and show sample workspace separately |
| Today | Complete next task or preview a shorter day | Show free time and unscheduled work |
| Study | Import, review and schedule | Manual entry for scans or invalid PDFs |
| Assistant | Review proposed changes, apply, then undo | Label rules-only mode and show command examples |
| Discover and inbox | Follow source, check evidence, open official registration | Mark stale sources and let users retry |
| Calendar | Lock sessions or export ICS | Flag clashes and display time zone |
| Library | Search, import and open a source page | Explain missing attachments and relink |
| Modules and settings | Manage memory, permissions, exports and automation | Show disconnected services and local-only limitations |

Use the Fold mark provisionally. Keep Today prominent, move secondary controls into More on phones and use the full sidebar on laptops. Provide light, dark and system themes. Use visible focus, text alongside colour, keyboard navigation, reduced motion and readable contrast. Test at 360 and 1366 CSS pixels and at 200% zoom. Mockup dates, counters and example events are illustrative. The requirements govern state and calculations.

## 5. System boundaries and data

Use TypeScript with a static responsive frontend, service worker for the app shell, IndexedDB for local records and PDF.js for text extraction. A separate scheduled worker checks public sources and writes only changed observations. For the pilot, configure one owner and a fixed destination privately. A public visitor cannot change the owner's watches. Bring-your-own deployment instructions should cover disabling all remote services.

| Local record | Essential fields |
|---|---|
| Profile and memory | ID, time zone, capacity, enabled modules, preference, origin, scope, review state |
| Document and topic | ID, local blob reference, title, page range, corrected text, duration, prerequisites |
| Goal, task and session | Parent IDs, due time, duration, status, scheduled interval, lock, revision |
| Plan change | Before and after values, reason, actor, time, applied or undone |
| Remote source | Approved URL, parser, edition, last attempt, last success, next retry |
| Observation and delivery | Event ID, field evidence, state, observed time, recipient alias, deduplication key, delivery result |

Use UTC instants and a named local time zone. Preserve date-only deadlines without inventing a closing hour. A versioned backup includes records and selected attachments with a manifest. Validate before replacing data. Exclude credentials and warn that exported documents may be sensitive. Clearing site storage can remove the only local copy. People sharing a browser profile can see its local data.

**Privacy and safety requirements.** Start with external access disabled. Display the data and destination before enabling a provider. Keep secrets outside the client and repository. Treat downloaded pages and imported files as untrusted content, never instructions to execute. Permit only reviewed public source addresses. Enforce owner checks on every remote record, restrict requests, redact logs and provide deletion. Avoid sending personal schedules in lock-screen alerts. Proposed retention is 30 days for delivery logs and until deletion for local content. Review retention and consent before introducing public accounts.

## 6. Free infrastructure review

Selected candidates and documented limits, subject to change. No accounts or live integrations tested. Each linked provider is the source for its row.

| Service | Evidence and decision |
|---|---|
| [Cloudflare Pages](https://developers.cloudflare.com/pages/functions/pricing/) | Static asset requests are free and unlimited. Functions consume Workers quota. Use for the app shell. |
| [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/) | Free plan lists 100,000 requests daily and 10 ms CPU per scheduled run. Test a single lightweight source per run. Full browser rendering is outside the pilot. |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | Free allowance of 5 million rows read and 100,000 written per day, 5 GB total. Keep compact source metadata and indexed lookups. |
| [Supabase](https://supabase.com/pricing) | Alternative for future accounts. Free projects have a 500 MB database and can pause after one inactive week. |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) and [GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) | Suitable candidates for documentation and periodic test jobs. Pages has hosting restrictions and scheduled Actions may be delayed. |
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | Alternative personal prototype host. Recheck permitted use before any business launch. |
| [Telegram](https://core.telegram.org/bots/faq) and [Firebase Cloud Messaging](https://firebase.google.com/pricing) | Start with one opted-in bot chat, paid broadcasts disabled. Consider FCM later for browser push. Test delivery on Android with the app closed. |
| [Ollama](https://docs.ollama.com/faq) | Preferred optional desktop model runtime. Benchmark a small quantized model on the existing laptop. No assumption of phone access or availability while powered off. |
| [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10,000 neurons per day on Free, shared across requests. Cost varies by model and tokens. Reserve for opt-in, nonpersonal sample text after terms review. |
| [Groq](https://console.groq.com/docs/rate-limits) and [OpenRouter](https://openrouter.ai/docs/api-reference/limits) | Candidate free models with provider and model-specific limits. Verify credits, data handling and eligibility before enabling. Never switch providers silently. |
| [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and [API terms](https://ai.google.dev/gemini-api/terms) | Exclude from the general student app. Terms restrict apps likely to reach minors and warn against personal or sensitive data in unpaid services. |

**Release policy.** Never upgrade automatically. Expose remaining quota where known. At a proposed 80% consumption defer optional enrichment. At exhaustion disable affected actions and display the last successful result. Test provider outages without losing local work. Every new hosted user increases delivery volume. Poll a common source once, then match interests. No promise of unlimited AI, universal discovery or instant delivery.

## 7. Competition and naming

| Reference | Existing strength | Aspira hypothesis to test |
|---|---|---|
| [MyStudyLife](https://mystudylife.com/faq) | Classes, assignments and exam organization | Can a student turn a syllabus into a reviewed first week faster than manual entry? |
| [Reclaim](https://help.reclaim.ai/en/articles/4303610-key-concepts-in-reclaim-tasks) | Scheduling tasks around calendar pressure | Can users explain why a topic moved and undo the change? |
| [changedetection.io](https://changedetection.io/) | Web change monitoring and notifications | Can a registration-specific rule suppress cosmetic edits and retain evidence? |
| [Aspira Prism](https://www.aspira.net.in/prism/features/aiva) | Proactive revision guidance | Can a user balance a real meetup with exam revision in one workflow? |

The strongest demonstration is a mock registration opening during a study block. Show the fee and evidence, flag the conflict, offer a replacement slot and leave the decision to the learner. Measure time saved, missed changes and false alerts against manual checks. No competitive superiority has been established.

[Aspira.com](https://aspira.com/) is a premium resale listing. [Another Aspira education project](https://devpost.com/software/aspira-6ytd8m) and an [opportunity finder on GitHub](https://github.com/parvanehyaghoubi/aspira) increase search confusion. Keep Aspira as the working name and consider the repository slug aspira-study-discover under the owner's account. The exact GitHub handle, owner's repository path, aspira.pages.dev, aspira.ai and aspira.in remain unverified. A failed lookup cannot establish availability. Check the [Indian trademark registry](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/) and relevant markets before a public launch. No clearance is claimed.

## 8. Delivery and validation plan

1. **Local planner.** Review the screen flow, then test a synthetic syllabus with ten known topics. Require ten accounted-for topics after review, no overlapping sessions and successful offline restore. Learning exercise: change a task duration and trace the resulting schedule.
2. **Registration monitor.** Test announced, open, unchanged, closed, expired and unreachable fixtures. Require one alert for a single opening and none for cosmetic edits. Run a seven-day comparison with manual checks before expanding coverage. Learning exercise: add a test for reopening.
3. **Assistant.** Compare rules with optional model suggestions on ten sample requests. Validate all dates and durations before applying. Require zero silent external actions. Learning exercise: explain the difference between a suggested change and a committed one.
4. **Open-source release.** Choose a license after dependency review. Include setup, no-cloud mode, sample data, export format, limits, test instructions and a contribution guide. Verify a clean install without credentials. Demonstrate on Windows and Android.
5. **Hosted beta.** Require access-isolation tests, revocation, account deletion, abuse limits and a hard spending boundary before accepting personal information from others.

**Unresolved pilot checks:** verify actual organizer feed availability, free signup without payment details, parser CPU, alert delivery, browser storage recovery and model performance. No code, account creation, external registration, monitoring or publication is authorized by this planning document.
