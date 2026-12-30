import { useEffect, useState } from "react";
import { HardDrive } from "lucide-react";

const size = (n: number) =>
  n < 1048576
    ? Math.ceil(n / 1024) + " KiB"
    : (n / 1048576).toLocaleString(undefined, { maximumFractionDigits: 1 }) +
      " MiB";
async function shell() {
  if (location.protocol === "file:")
    return "Standalone file · keep this file at the same path.";
  const unknown =
    "Offline copy unverified. Reconnect, close all Aspira tabs and reopen to refresh.";
  try {
    const worker = navigator.serviceWorker?.controller;
    if (!worker) return unknown;
    const channel = new MessageChannel();
    return await new Promise<string>((resolve) => {
      const finish = (ready: boolean) => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(ready ? "Offline app files cached on this device." : unknown);
      };
      const timer = setTimeout(() => finish(false), 3000);
      channel.port1.onmessage = (e) => finish(e.data === true);
      worker.postMessage("check-shell", [channel.port2]);
    });
  } catch {
    return unknown;
  }
}
export function StorageReview({ backup }: { backup: () => void }) {
  const [check, setCheck] = useState(0);
  const [cache, setCache] = useState("Checking offline files…");
  const [estimate, setEstimate] = useState<StorageEstimate>();
  useEffect(() => {
    let active = true;
    setCache("Checking offline files…");
    shell().then((info) => {
      if (active) setCache(info);
    });
    (async () => {
      try {
        const data = await navigator.storage?.estimate();
        if (active) setEstimate(data);
      } catch {
        if (active) setEstimate(undefined);
      }
    })();
    return () => {
      active = false;
    };
  }, [check]);
  const { usage, quota } = estimate ?? {};
  const known = usage !== undefined && quota !== undefined && quota > 0;
  return (
    <section className="card memory storage-review">
      <h2>
        <HardDrive />
        Storage and recovery
      </h2>
      <p role="status">{cache}</p>
      {known ? (
        <>
          <p>
            Browser estimate for this site · {size(usage)} used ·{" "}
            {size(Math.max(0, quota - usage))} available
          </p>
          <progress
            value={Math.min(usage, quota)}
            max={quota}
            aria-label="Estimated browser storage used"
          />
          {usage >= quota * 0.8 && (
            <p role="alert">
              Storage is at least 80% full. Download a backup before importing
              more files.
            </p>
          )}
        </>
      ) : (
        <p>Browser storage estimate unavailable.</p>
      )}
      <p>
        Local data belongs to this browser profile. Offline files can be
        evicted. Download a private JSON backup for each workspace before
        clearing storage or changing devices.
      </p>
      <p>
        Restore in the matching workspace through Backup. Save its current data
        first. Keep original PDFs separately.
      </p>
      <button onClick={() => setCheck((v) => v + 1)}>Check again</button>{" "}
      <button className="primary" onClick={backup}>
        Open backup
      </button>
    </section>
  );
}
