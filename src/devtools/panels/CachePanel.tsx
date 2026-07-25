import { useState, useEffect, useRef } from "react";
import { devtoolsClient } from "../eventClient";

export function CachePanel() {
  const [entries, setEntries] = useState(0);
  const [expired, setExpired] = useState(0);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string>("");

  useEffect(() => {
    const cleanup = devtoolsClient.on("cache-state", (e) => {
      setEntries(e.payload.entries);
      setExpired(e.payload.expired);
      setStorage(e.payload.storageEstimate);
    });
    return cleanup;
  }, []);

  const scanCache = async () => {
    setScanning(true);
    try {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open("granarium-cache", 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const tx = db.transaction("responses", "readonly");
      const store = tx.objectStore("responses");
      const all = await new Promise<any[]>((resolve) => {
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
      });

      const now = Date.now();
      const expiredItems = all.filter((r) => now > r.expiresAt);
      const lines = all.map((r) => {
        const exp = r.expiresAt > 0 ? `(expires in ${((r.expiresAt - now) / 1000).toFixed(0)}s)` : "(never)";
        return `  ${r.expiresAt > now ? "✓" : "⌛"} ${r.key} ${exp}`;
      });

      setResult(
        `${all.length} entries (${expiredItems.length} expired)\n\n` + lines.join("\n"),
      );

      devtoolsClient.emit("cache-state", {
        entries: all.length,
        expired: expiredItems.length,
        storageEstimate: storage,
      });
    } catch (e: any) {
      setResult(`Error: ${e.message}`);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div style={{ padding: "16px", color: "var(--foreground, #fafafa)", fontSize: "13px", lineHeight: 1.6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
        <h3 style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>IndexedDB Cache</h3>
        <button
          onClick={scanCache}
          disabled={scanning}
          style={{
            padding: "4px 12px",
            borderRadius: "6px",
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.05)",
            color: "#fafafa",
            cursor: "pointer",
            fontSize: "12px",
          }}
        >
          {scanning ? "Scanning..." : "Scan Cache"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "16px" }}>
        <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: "8px", padding: "10px" }}>
          <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)" }}>Entries</div>
          <div style={{ fontSize: "20px", fontWeight: 600 }}>{entries}</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: "8px", padding: "10px" }}>
          <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)" }}>Expired</div>
          <div style={{ fontSize: "20px", fontWeight: 600, color: expired > 0 ? "rgba(255,100,80,0.8)" : undefined }}>
            {expired}
          </div>
        </div>
      </div>

      {storage && (
        <div style={{ marginBottom: "16px", fontSize: "11px", color: "rgba(255,255,255,0.45)" }}>
          Storage: {(storage.usage / 1024 / 1024).toFixed(1)} MB / {(storage.quota / 1024 / 1024).toFixed(1)} MB
          {" "}({((storage.usage / storage.quota) * 100).toFixed(1)}%)
        </div>
      )}

      {result && (
        <pre style={{
          background: "rgba(255,255,255,0.03)",
          borderRadius: "8px",
          padding: "12px",
          margin: 0,
          fontSize: "11px",
          fontFamily: "var(--font-mono, monospace)",
          maxHeight: "400px",
          overflow: "auto",
          whiteSpace: "pre-wrap",
          wordBreak: "break-all",
        }}>
          {result}
        </pre>
      )}

      {!result && !scanning && (
        <div style={{ color: "rgba(255,255,255,0.35)", fontSize: "12px", textAlign: "center", padding: "24px 0" }}>
          Click "Scan Cache" to inspect cached entries
        </div>
      )}
    </div>
  );
}
