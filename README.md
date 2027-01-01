<h1 align="center">Aspira</h1>

<p align="center">
  An offline-first planner for students. Turn a syllabus into a study schedule, fit events around it, and see what needs your attention today.
</p>

<p align="center">
  <strong><a href="https://aspira-eta.vercel.app/">Open Aspira on Vercel</a></strong>
  · <a href="https://aspira-eta.vercel.app/Aspira.html">Download the offline app</a>
  · <a href="docs/GUIDE.md">User guide</a>
  · <a href="#installation">Installation</a>
</p>

[![Aspira Today showing a six-task agenda, progress and two commitments that overlap at 6 PM](docs/images/today.png)](https://aspira-eta.vercel.app/)

## Try the demo

Open the [live app](https://aspira-eta.vercel.app/) and choose **Demo workspace**. No account or API key is required.

1. On **Today**, select **Review conflict**. Queues practice and a fixed meetup both start at 6 PM.
2. Review the proposed 8 PM study slot. The meetup stays in place, with an hour left for travel.
3. Choose **Apply move**, reload, then select **Undo last change** to restore the original schedule.

Switch to **My workspace** when you want to start your own plan.

## Features

| Tool | What you can do |
| --- | --- |
| [Weekly reviews](docs/GUIDE.md#weekly-reviews) | Compare completion by day and category, save reflections to Library and optionally track streaks and badges. |
| [Library](docs/GUIDE.md#library) | Search notes, tasks and syllabus topics. Save page references and reuse checklists as templates. |
| [Shared checklists](docs/GUIDE.md#shared-checklists) | Invite viewers or editors to a separate encrypted copy of selected tasks. Use your owner code to manage up to ten invitations independently. |
| **Profile** | Use guided questions or a form to save goals, class hours and event preferences. Try `Plan my focus` in Assistant to preview a study slot. |
| **Today & Calendar** | See your remaining workload, spot overlaps, and preview changes around fixed commitments. |
| **Study** | Read text PDFs or run offline English OCR on scanned pages. Review topic difficulty, edit suggested minutes and preview the schedule before adding it. |
| **Goals** | Break goals into milestones, set prerequisites, and reschedule missed work without moving completed tasks. |
| **Assistant** | Use on-device commands like `Add Reading tomorrow at 9 AM for 45 minutes`. Review the proposed change before applying it. |
| **Local AI** | Explore a goal, answer follow-up questions and preview a study block before adding it. Profile context is optional for each chat. |
| **Reminders** | Enable personal browser reminders, export calendar alarms or prepare an optional [private email or Telegram script](docs/GUIDE.md#optional-automatic-email-or-telegram-alerts) for public event updates. |
| **Discover & Inbox** | Find FOSS United events and [Hack Club Hackathons](https://hackathons.hackclub.com/). Watch public registration links and review the scheduled report. Set deadline reminders and quiet hours. |
| **Import & export** | Preview supported CSV, XLSX, Markdown, ICS and chat JSON files. Check duplicates and overlaps, export calendar blocks, or back up a workspace as JSON. |

The assistant defaults to offline commands. **Assistant → Local AI** offers optional English conversation on [compatible desktop Chrome installations](https://developer.chrome.com/docs/ai/prompt-api). The initial model download can take several GB. No API key is needed. Discover includes fictional examples for testing. In **Discover → Upcoming**, choose **Check live events**. Use **Load report** to see scheduled checks, or subscribe to the [public RSS feed](https://aspira-eta.vercel.app/api/v1/updates?format=rss) for updates while Aspira is closed. Optional browser alerts run while Upcoming stays visible. Confirm availability with the organizer.

## Mobile screenshots

| Review a conflict | Preview an assistant command | Filter sample events |
| :---: | :---: | :---: |
| ![Keeping the meetup fixed and moving practice to 8 PM](docs/images/conflict.png) | ![Reviewing a 45-minute reading block before adding it](docs/images/assistant.png) | ![Dark theme showing a simulated free meetup in Kolkata](docs/images/discover.png) |

All screenshots use fictional demo data from Aspira v0.11.

## Installation

### Use Aspira offline

[Download Aspira.html](https://aspira-eta.vercel.app/Aspira.html) and open it in Chrome or Edge. The single file includes the interface, artwork and PDF reader. Keep it at the same path in the same browser profile.

For the hosted version, visit the [site root](https://aspira-eta.vercel.app/) online once. Check **More → Settings → Storage and recovery** to confirm the app files are cached before going offline.

### Run from source

Use Git, Node.js and npm. The setup has been tested with Node.js 26 and npm 11.

```sh
git clone https://github.com/Pushkar555E/Aspira.git
cd Aspira
npm ci
npm run dev
```

Open the local URL printed by Vite. On Windows PowerShell, use `npm.cmd` if script execution is restricted.

| Command | Purpose |
| --- | --- |
| `npm test` | Check planner rules, backups, sample imports and dependency notices. |
| `npm run build` | Type-check and generate the static site and standalone `dist/Aspira.html`. |
| `npm run preview` | Serve the production build locally after building. |

Aspira uses React, TypeScript, Vite, IndexedDB and PDF.js. No backend or environment file is required. See the [self-hosting guide](docs/HANDOFF.md) for HTTPS deployment and offline checks.

## Privacy and backups

**Your workspace stays in your browser by default.** On the hosted site, [More → Sync](docs/GUIDE.md#private-sync) can link one personal workspace across devices using a secret key. Save it securely before uploading. There is no key reset. The hosted site, development server and standalone file use separate storage. Anyone with access to the same browser profile may be able to read saved data.

Use **Backup → Download JSON** for each workspace before switching devices, moving the standalone file or clearing browser storage. Keep backups private and retain original PDFs separately. See the [recovery guide](docs/GUIDE.md#storage-and-recovery) for restore instructions.

## Project resources

- [User guide](docs/GUIDE.md) · [Sample CSV](samples/tasks.csv) · [Release review](docs/RELEASE-REVIEW.md)
- [Contributing](CONTRIBUTING.md) · [Private security reporting](SECURITY.md)
- [MIT License](LICENSE) · [Third-party notices](THIRD-PARTY.txt)
