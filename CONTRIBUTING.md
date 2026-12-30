# Contributing to Aspira

Start with the [handoff guide](docs/HANDOFF.md) for a clean install. Use a separate browser profile and fictional tasks. No account, API key or hosted integration is needed to run the planner. For private reports, follow [SECURITY.md](SECURITY.md).

## Make a small change

1. Start a branch from the latest main in a checkout you can access. Reproduce the issue with the Demo workspace or [sample tasks](samples/tasks.csv). Describe expected and observed behavior.
2. Add a failing regression test. Keep scheduling and validation rules independent of React and browser storage. Pass dates and clocks into domain functions. Preserve stable task IDs, revisions, undo and workspace isolation.
3. Keep the default experience usable offline at zero incremental cost. Never add analytics, external requests or paid fallbacks without an explicit project decision. Preserve preview, confirmation and cancellation for changes.
4. Run the checks below. For schema changes, include an older synthetic fixture, a restore test and a rollback plan. Never overwrite invalid records on startup. Avoid touching unrelated files.
5. Submit a focused change with the motivation, test results, known limitations, data and cost effects and any UI screenshots made with fictional data. Keep patches and discussion in an authorized channel.

## Local checks

Use Node 26 and npm from the project root. On Windows PowerShell use npm.cmd.

```sh
npm ci
npm test
npm run build
npm run preview
```

The build includes TypeScript checks. There is no separate lint command. Run the browser tests in the [release review](docs/RELEASE-REVIEW.md) and **node handoff-check.cjs** with Chrome and the optional QA tools. Run Git's **git diff --check**. Check visible focus, keyboard access, light and dark themes, narrow screens and offline reloads. Do not commit test profiles or screenshots containing personal data.

## Code and assets

Original code contributions use the [MIT License](LICENSE). Contribute only material you may distribute. Identify imported assets, versions, authors, licenses and required notices. Keep [THIRD-PARTY.txt](THIRD-PARTY.txt) current. Commit package-lock.json with intentional dependency changes. Avoid changes to generated Aspira.html during normal development. Release maintainers refresh it from the tested build.

Keep real backups, documents, browser profiles, service configuration, logs and credentials out of commits and reports. Never publish a source archive or deploy someone else's project without authorization.
