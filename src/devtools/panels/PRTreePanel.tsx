import { useState, useEffect, useMemo } from "react";
import { devtoolsClient } from "../eventClient";

interface PRFileState {
  owner: string;
  repo: string;
  count: number;
  additions: number;
  deletions: number;
  filenames: string[];
}

interface TreeItem {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeItem[];
}

function buildTree(filenames: string[]): TreeItem {
  const root: TreeItem = { name: "", path: "", isDir: true, children: [] };
  for (const f of filenames) {
    const parts = f.split("/");
    let current = root;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i]!;
      const isDir = i < parts.length - 1;
      const path = parts.slice(0, i + 1).join("/");
      let child = current.children.find((c) => c.name === name);
      if (!child) {
        child = { name, path, isDir, children: [] };
        current.children.push(child);
      }
      current = child;
    }
  }
  const sort = (n: TreeItem) => {
    n.children.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const c of n.children) if (c.isDir) sort(c);
  };
  sort(root);
  return root;
}

function TreeNodeView({ node, depth }: { node: TreeItem; depth: number }) {
  const [expanded, setExpanded] = useState(true);
  const indent = depth * 16;

  if (node.isDir) {
    return (
      <div>
        <div
          onClick={() => setExpanded(!expanded)}
          style={{
            paddingLeft: indent,
            cursor: "pointer",
            color: "rgba(139,92,246,0.8)",
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <span style={{ fontSize: "10px", width: "12px" }}>
            {expanded ? "▼" : "▶"}
          </span>
          <span style={{ fontWeight: 600 }}>{node.name}/</span>
        </div>
        {expanded && node.children.map((child) => (
          <TreeNodeView key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }

  return (
    <div style={{
      paddingLeft: indent + 16,
      color: "rgba(255,255,255,0.7)",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    }}>
      {node.name}
    </div>
  );
}

export function PRTreePanel() {
  const [files, setFiles] = useState<PRFileState | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const cleanup = devtoolsClient.on("pr-files", (e) => setFiles(e.payload));
    return cleanup;
  }, []);

  const tree = useMemo(
    () => files ? buildTree(files.filenames) : null,
    [files],
  );

  const filtered = useMemo(() => {
    if (!files) return [];
    const q = query.toLowerCase();
    return files.filenames.filter((f) => f.toLowerCase().includes(q));
  }, [files, query]);

  if (!files) {
    return (
      <div style={{ padding: "16px", color: "rgba(255,255,255,0.35)", fontSize: "12px", textAlign: "center" }}>
        Open a pull request to see its file tree here
      </div>
    );
  }

  return (
    <div style={{ padding: "16px", color: "var(--foreground, #fafafa)", fontSize: "13px" }}>
      <h3 style={{ margin: "0 0 12px 0", fontSize: "14px", fontWeight: 600 }}>
        PR File Tree
        <span style={{ fontSize: "11px", fontWeight: 400, color: "rgba(255,255,255,0.4)", marginLeft: "8px" }}>
          {files.owner}/{files.repo}
        </span>
      </h3>

      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr 1fr",
        gap: "6px",
        marginBottom: "12px",
      }}>
        <StatBox label="Files" value={String(files.count)} />
        <StatBox label="+ Additions" value={`+${files.additions}`} color="rgba(52,211,153,0.8)" />
        <StatBox label="− Deletions" value={`−${files.deletions}`} color="rgba(248,113,113,0.8)" />
      </div>

      <input
        type="text"
        placeholder="Filter files..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{
          width: "100%",
          padding: "6px 10px",
          borderRadius: "6px",
          border: "1px solid rgba(255,255,255,0.1)",
          background: "rgba(255,255,255,0.04)",
          color: "#fafafa",
          fontSize: "12px",
          marginBottom: "12px",
          outline: "none",
          boxSizing: "border-box",
        }}
      />

      <div style={{
        background: "rgba(255,255,255,0.03)",
        borderRadius: "8px",
        padding: "8px 10px",
        maxHeight: "400px",
        overflow: "auto",
        fontSize: "11px",
        fontFamily: "var(--font-mono, monospace)",
        lineHeight: 1.8,
      }}>
        {query ? (
          filtered.map((f) => <div key={f} style={{ color: "rgba(255,255,255,0.5)" }}>{f}</div>)
        ) : tree ? (
          tree.children.map((node) => (
            <TreeNodeView key={node.path} node={node} depth={0} />
          ))
        ) : null}
      </div>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)",
      borderRadius: "6px",
      padding: "8px",
      textAlign: "center",
    }}>
      <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)", marginBottom: "2px" }}>{label}</div>
      <div style={{ fontSize: "14px", fontWeight: 600, color }}>{value}</div>
    </div>
  );
}
