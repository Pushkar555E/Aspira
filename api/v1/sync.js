import { createHash } from "node:crypto";
import { get, put, del, BlobPreconditionFailedError } from "@vercel/blob";

// One private object per owner credential. Clients never specify a path or a store.
const buckets = new Map();
function limited(ip, create) {
  const key = createHash("sha256").update(String(ip)).digest("hex");
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || now >= entry.until) {
    if (buckets.size >= 2048) buckets.delete(buckets.keys().next().value);
    entry = { until: now + 60000, requests: 0, creates: 0 };
    buckets.set(key, entry);
  }
  return ++entry.requests > 40 || (create && ++entry.creates > 4);
}
export function makeHandler(storage) {
  return async function sync(req, res) {
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const fail = (status) => res.status(status).json({ error: status });
    if (
      req.method !== "POST" ||
      req.url.includes("?") ||
      req.headers.origin !== "https://" + req.headers.host ||
      !/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")
    )
      return fail(403);
    const token = /^Bearer ([a-f0-9]{64})$/.exec(
      req.headers.authorization || "",
    )?.[1];
    if (!token) return fail(401);
    if (Number(req.headers["content-length"]) > 360000) return fail(413);
    const { action, version, payload } = req.body ?? {};
    const manage = action === "manage" && req.body?.scope === "share";
    if (!manage && !["create", "read", "replace", "delete"].includes(action))
      return fail(400);
    if (
      limited(
        req.headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress,
        action === "create",
      )
    )
      return fail(429);
    if (
      ["create", "replace"].includes(action) &&
      (typeof payload !== "string" ||
        payload.length > 350000 ||
        !/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{24,}$/.test(payload))
    )
      return fail(400);
    const shared = req.body?.scope === "share";
    const hash = (value) => createHash("sha256").update(value).digest("hex");
    const { id, grant, role } = req.body;
    const owner = hash(token);
    if (shared && !/^[a-f0-9]{64}$/.test(typeof id === "string" ? id : ""))
      return fail(400);
    let record;
    if (shared && action === "create") {
      if (
        id !== owner ||
        typeof grant !== "string" ||
        !/^[a-f0-9]{64}$/.test(grant) ||
        !["viewer", "editor"].includes(role)
      )
        return fail(403);
      record = { grant, role };
    }
    if (shared && typeof payload === "string" && payload.length > 32000)
      return fail(413);
    const name = shared
      ? "shares/" + id + ".bin"
      : "accounts/" + createHash("sha256").update(token).digest("hex") + ".bin";
    try {
      if (action !== "create") {
        const prior = await storage.get(name, {
          access: "private",
          useCache: false,
        });
        if (!prior) return fail(404);
        const etag = prior.blob.etag;
        if (shared) {
          if (prior.blob.size > 48000) {
            await prior.stream.cancel();
            return fail(413);
          }
          const saved = JSON.parse(await new Response(prior.stream).text());
          // Legacy records had a single invitation. Read them in place.
          const members = saved.members ?? [
            { grant: saved.grant, role: saved.role },
          ];
          const access =
            id === owner
              ? "owner"
              : members.find((m) => m.grant === owner)?.role;
          if (!access) return fail(404);
          if (action === "read")
            return res.status(200).json({
              version: etag,
              payload: saved.payload,
              access,
              role: members.find((m) => !m.note)?.role,
              ...(access === "owner" ? { members } : {}),
            });
          if (
            access !== "owner" &&
            (action !== "replace" || access !== "editor")
          )
            return fail(403);
          if (manage) {
            const next = req.body.members;
            if (
              !Array.isArray(next) ||
              next.length > 10 ||
              !next.every(
                (m) =>
                  m &&
                  typeof m.grant === "string" &&
                  /^[a-f0-9]{64}$/.test(m.grant) &&
                  ["viewer", "editor"].includes(m.role) &&
                  (m.note === undefined
                    ? members.some((old) => !old.note && old.grant === m.grant)
                    : typeof m.note === "string" &&
                      m.note.length <= 800 &&
                      /^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{24,}$/.test(
                        m.note,
                      )),
              ) ||
              new Set(next.map((m) => m.grant)).size !== next.length
            )
              return fail(400);
            record = {
              members: next.map(({ grant, role, note }) => ({
                grant,
                role,
                note,
              })),
              payload: saved.payload,
            };
          } else record = { members };
        } else if (action === "read") {
          if (prior.blob.size > 350000) {
            await prior.stream.cancel();
            return fail(413);
          }
          return res.status(200).json({
            version: etag,
            payload: await new Response(prior.stream).text(),
          });
        }
        if (!shared) await prior.stream.cancel();
        if (!etag || version !== etag) return fail(409);
        if (action === "delete") {
          await storage.del(name, { ifMatch: etag });
          return res.status(200).json({ deleted: true });
        }
      }
      const result = await storage.put(
        name,
        shared
          ? JSON.stringify(manage ? record : { ...record, payload })
          : payload,
        {
          access: "private",
          addRandomSuffix: false,
          contentType: "application/octet-stream",
          ...(action === "create"
            ? { allowOverwrite: false }
            : { allowOverwrite: true, ifMatch: version }),
        },
      );
      return res.status(200).json({ version: result.etag });
    } catch (error) {
      if (
        error instanceof BlobPreconditionFailedError ||
        /already exists/i.test(error.message ?? "")
      )
        return fail(409);
      return fail(503);
    }
  };
}
export default makeHandler({ get, put, del });
