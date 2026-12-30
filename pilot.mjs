// Run privately with Node. Never import this module into the public client.
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  unlinkSync,
  statSync,
  readdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import {
  canAttempt,
  validReceipt,
  validTicket,
  pilotText,
  receipt,
  availableAt,
} from "./src/alerts.ts";

export async function deliver({
  ticket,
  chat,
  token,
  dir,
  clock,
  request,
  zone,
}) {
  const now = clock();
  if (
    !validTicket(ticket, now, zone) ||
    !/^\d{1,16}$/.test(chat) ||
    !/^\d+:[\w-]+$/.test(token)
  )
    throw Error();
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const file of readdirSync(dir)) {
    if (
      /^[a-f0-9]{64}\.json$/.test(file) &&
      now - statSync(join(dir, file)).mtimeMs > 30 * 86400000
    )
      unlinkSync(join(dir, file));
  }
  const key = createHash("sha256")
    .update(chat + "/" + ticket.id)
    .digest("hex");
  const path = join(dir, key + ".json"),
    lock = join(dir, key + ".lock");
  try {
    writeFileSync(lock, "", { flag: "wx", mode: 0o600 });
  } catch {
    return "Locked or interrupted. Check Telegram before any further action.";
  }
  try {
    const prior = existsSync(path)
      ? JSON.parse(readFileSync(path, "utf8"))
      : undefined;
    if (prior !== undefined && !validReceipt(prior)) throw Error();
    const at = clock();
    if (!validTicket(ticket, at, zone)) return "Expired";
    if (availableAt(ticket.quiet, at) > at) return "Quiet hours active";
    if (!canAttempt(prior, ticket.quiet, at)) return describe(prior);
    const save = (r) => writeFileSync(path, JSON.stringify(r), { mode: 0o600 });
    save(receipt("uncertain", at, prior));
    let result = "uncertain",
      wait = 0;
    try {
      const response = await request(
        "https://api.telegram.org/bot" + token + "/sendMessage",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chat,
            text: pilotText,
            allow_paid_broadcast: false,
            protect_content: true,
          }),
        },
      );
      const data = await response.json();
      if (response.ok && data.ok === true) result = "sent";
      else if (data.ok === false) {
        if (response.status === 429 || response.status >= 500) {
          result = "failed";
          const seconds = data.parameters?.retry_after;
          if (
            Number.isSafeInteger(seconds) &&
            seconds > 0 &&
            seconds < 86400000000
          )
            wait = seconds * 1000;
        } else result = "blocked";
      }
    } catch {
      /* A timeout can occur after Telegram accepts the message. */
    }
    const entry = receipt(result, clock(), prior, wait);
    save(entry);
    return describe(entry);
  } finally {
    unlinkSync(lock);
  }
}
function describe(r) {
  if (r.result === "failed")
    return "Failed. Retry after " + new Date(r.retryAt).toLocaleString();
  if (r.result === "uncertain")
    return "Delivery uncertain. Check Telegram. Repeat blocked.";
  if (r.result === "blocked")
    return "Access or request rejected. Repeat blocked.";
  return "Accepted by Telegram. Repeat blocked.";
}
async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file || statSync(file).size > 4096) throw Error();
  const ticket = JSON.parse(readFileSync(file, "utf8"));
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!validTicket(ticket, Date.now(), zone)) throw Error();
  const chat = process.env.ASPIRA_CHAT_ID;
  console.log(
    "Telegram private chat ending in",
    /^\d{1,16}$/.test(chat) ? chat.slice(-4) : "unconfigured",
  );
  console.log(pilotText);
  if (flag !== "--send") {
    console.log("Preview only. No message sent.");
    return;
  }
  const token = process.env.ASPIRA_BOT_TOKEN;
  if (!process.stdin.isTTY || !token || !chat) throw Error();
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (
      (await rl.question(
        "Confirm your own private chat and current alert. Type SEND to send once. ",
      )) !== "SEND"
    )
      return;
  } finally {
    rl.close();
  }
  console.log(
    await deliver({
      ticket,
      chat,
      token,
      zone,
      dir: join(homedir(), ".aspira-receipts"),
      clock: Date.now,
      request: fetch,
    }),
  );
}
if (import.meta.main)
  main().catch(() => {
    console.error(
      "Check the current alert file, time zone, private configuration and receipt storage. If interrupted, check Telegram first.",
    );
    process.exitCode = 1;
  });
