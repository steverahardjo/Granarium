import { useState, useEffect } from "react";
import { devtoolsClient } from "../eventClient";

export function RoutePanel() {
  const [route, setRoute] = useState<{
    owner: string; repo: string; pullNumber: number | null; commitSha: string | null;
  } | null>(null);
  const [pathname, setPathname] = useState("");
  const [input, setInput] = useState("");

  useEffect(() => {
    const cleanup = devtoolsClient.on("route-state", (e) => {
      setRoute(e.payload.route);
      setPathname(e.payload.pathname);
      setInput(e.payload.input);
    });
    return cleanup;
  }, []);

  return (
    <div style={{ padding: "16px", color: "var(--foreground, #fafafa)", fontSize: "13px", lineHeight: 1.6 }}>
      <h3 style={{ margin: "0 0 16px 0", fontSize: "14px", fontWeight: 600 }}>Route State</h3>

      <div style={{ marginBottom: "12px" }}>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", marginBottom: "2px" }}>Browser Path</div>
        <code style={{
          background: "rgba(255,255,255,0.03)",
          padding: "4px 8px",
          borderRadius: "4px",
          fontSize: "12px",
          fontFamily: "var(--font-mono, monospace)",
        }}>
          {pathname || "/"}
        </code>
      </div>

      <div style={{ marginBottom: "12px" }}>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", marginBottom: "2px" }}>Search Input</div>
        <code style={{
          background: "rgba(255,255,255,0.03)",
          padding: "4px 8px",
          borderRadius: "4px",
          fontSize: "12px",
          fontFamily: "var(--font-mono, monospace)",
        }}>
          {input || "(empty)"}
        </code>
      </div>

      <div style={{
        background: "rgba(255,255,255,0.03)",
        borderRadius: "8px",
        padding: "12px",
        marginTop: "12px",
      }}>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", marginBottom: "8px" }}>Parsed Route</div>
        {route ? (
          <div style={{ display: "grid", gap: "4px", fontSize: "12px" }}>
            <div>
              <span style={{ color: "rgba(255,255,255,0.4)" }}>owner: </span>
              <span style={{ fontWeight: 600 }}>{route.owner}</span>
            </div>
            <div>
              <span style={{ color: "rgba(255,255,255,0.4)" }}>repo: </span>
              <span style={{ fontWeight: 600 }}>{route.repo}</span>
            </div>
            <div>
              <span style={{ color: "rgba(255,255,255,0.4)" }}>pullNumber: </span>
              <span>{route.pullNumber ?? "none"}</span>
            </div>
            <div>
              <span style={{ color: "rgba(255,255,255,0.4)" }}>commitSha: </span>
              <span style={{ fontFamily: "var(--font-mono, monospace)" }}>
                {route.commitSha?.slice(0, 7) ?? "none"}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ color: "rgba(255,255,255,0.35)", fontSize: "12px" }}>No route active</div>
        )}
      </div>
    </div>
  );
}
