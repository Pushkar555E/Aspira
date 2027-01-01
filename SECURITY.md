# Security and private reports

Review the current main branch first. There is no guaranteed response time or long-term support schedule.

## Reporting privately

If the GitHub repository offers **Security → Report a vulnerability**, use that private form. Otherwise contact the maintainer through an existing trusted private channel. If neither option is available, request a private reporting channel without posting details. Do not file a public issue containing sensitive findings.

Include the affected version from **More → Settings**, browser and operating system, the expected boundary, observed behavior and minimal steps using fictional records. Omit real backups, file contents, chat IDs, access tokens and identifying screenshots. Do not test on another user's data or a live service without permission.

## Local data

- A browser profile is a shared trust boundary. Workspace names and module switches are organizational controls. Anyone with access to the profile may see the records. Use separate profiles on shared devices.
- IndexedDB holds saved plans. Browser storage can be evicted. Export each workspace before an upgrade and keep JSON private. Undo can retain earlier records. Exported calendar files and downloaded copies remain readable after permissions are revoked.
- Restore only a backup from a trusted source. Check the destination workspace, save current data separately and confirm counts. If recovery appears, save the original before attempting repair. Never clear site storage as an upgrade step.
- Treat files and event evidence as untrusted. Keep the organizer allowlist empty unless reviewed. Do not add tokens to organizers' URLs, frontend environment variables, screenshots, backups or examples.
- The optional pilot is a private local command. Leave it off unless explicitly configured for your own destination. Revoke exposed credentials with the provider, remove them from local configuration and privately notify the maintainer. Stop using a compromised build until it has been reviewed.

## Hosting

Serve only the generated dist directory over HTTPS. Keep project files, the Git database and private runtime configuration off the web server. Review the headers in vercel.json when adapting deployment. Isolate deployments by origin. Sharing an origin with unrelated applications can expose browser storage to their scripts. A new origin or standalone path needs its own restore.

## Optional private sync

Treat the workspace key like a password. A holder can read, replace and delete the cloud copy. The browser derives separate authorization and encryption keys. Never log request headers, keys or bodies. A leaked bearer credential allows deletion or replacement even without decryption. Delete a compromised account and create a fresh one from a trusted local copy. Cloud encryption still requires trusting the served app and device. The host sees request metadata and ciphertext size. Per-instance rate limits cannot guarantee availability.

Shared checklists use separate owner and invitation codes. Never send the owner code or a Sync key to recipients. One invitation grants its role to every holder. Remove a leaked invitation using the owner code. Labels and additional invitation secrets are encrypted for the owner. Codes identify access grants, not verified people. Removal blocks subsequent server access and does not rotate the shared content key. For a new encryption key, create a fresh checklist and delete the old one. Editors can replace the entire encrypted checklist, so keep originals privately. Revocation cannot erase content already delivered to a device. Cloud storage sees the role, hashed credentials and encrypted payload size.
