import { useEffect, useState } from "react";
import { TreeStructure } from "@phosphor-icons/react";
import { cachedFetch } from "../../lib/cachedFetch";
import { InlineError } from "../ui/InlineError";
import { errorSummary } from "../../lib/apiError";

const BRANCH_COLORS = [
  "#818cf8", "#c084fc", "#e879f9", "#f472b6", "#fb7185",
  "#f97316", "#f59e0b", "#84cc16", "#22c55e", "#2dd4bf",
  "#22d3ee", "#38bdf8", "#60a5fa",
];

type BranchInfo = {
  name: string;
  sha: string;
  is_default: boolean;
  protected: boolean;
};

type TreeNode = {
  name: string;
  path: string;
  children: Record<string, TreeNode>;
  branch: BranchInfo | null;
  color: string;
};

function buildTree(branches: BranchInfo[]): Record<string, TreeNode> {
  const root: Record<string, TreeNode> = {};
  branches.forEach((b, i) => {
    const parts = b.name.split("/");
    let current = root;
    parts.forEach((part, idx) => {
      const isLeaf = idx === parts.length - 1;
      if (!current[part]) {
        current[part] = {
          name: part,
          path: parts.slice(0, idx + 1).join("/"),
          children: {},
          branch: null,
          color: BRANCH_COLORS[i % BRANCH_COLORS.length]!,
        };
      }
      if (isLeaf) {
        current[part]!.branch = b;
      }
      current = current[part]!.children;
    });
  });
  return root;
}

function TreeNodeRow({
  node,
  depth,
  defaultBranch,
  onSelect,
  selectedBranch,
}: {
  node: TreeNode;
  depth: number;
  defaultBranch: string;
  onSelect: (name: string) => void;
  selectedBranch: string | null;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = Object.keys(node.children).length > 0;
  const isLeaf = node.branch !== null;
  const isDefault = node.branch?.is_default ?? false;
  const isSelected = selectedBranch === node.branch?.name;

  return (
    <>
      <button
        onClick={() => {
          if (hasChildren) setExpanded(!expanded);
          if (isLeaf && node.branch) onSelect(node.branch.name);
        }}
        className={`w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group ${
          isSelected
            ? "bg-accent text-foreground"
            : "hover:bg-muted/60 text-muted-foreground/70 hover:text-foreground/80"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {hasChildren ? (
          <TreeStructure
            weight="bold"
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 ${
              expanded ? "rotate-0" : "-rotate-90"
            } ${isSelected ? "text-accent-foreground" : "text-muted-foreground/30"}`}
          />
        ) : (
          <span
            className="w-2 h-2 rounded-full shrink-0 ring-1 ring-border"
            style={{ backgroundColor: node.color }}
          />
        )}
        <span className={`truncate font-medium ${isDefault ? "text-foreground/85" : ""}`}>
          {node.name}
        </span>
        {isDefault && (
          <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground/45 ml-auto shrink-0">default</span>
        )}
        {node.branch?.protected && !isDefault && (
          <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground/35 ml-auto shrink-0">protected</span>
        )}
      </button>
      {hasChildren && expanded && (
        <div>
          {Object.values(node.children)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((child) => (
              <TreeNodeRow
                key={child.path}
                node={child}
                depth={depth + 1}
                defaultBranch={defaultBranch}
                onSelect={onSelect}
                selectedBranch={selectedBranch}
              />
            ))}
        </div>
      )}
    </>
  );
}

export function BranchTreeView({
  owner,
  repo,
  onBranchSelect,
  selectedBranch,
}: {
  owner: string;
  repo: string;
  onBranchSelect: (branch: string) => void;
  selectedBranch: string | null;
}) {
  const [branches, setBranches] = useState<BranchInfo[]>([]);
  const [defaultBranch, setDefaultBranch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    cachedFetch<{ branches: BranchInfo[]; default_branch: string }>(
      `/api/github/${owner}/${repo}/branches/tree`,
      "branches",
    )
      .then(({ data }) => {
        setBranches(data.branches ?? []);
        setDefaultBranch(data.default_branch ?? "main");
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [owner, repo]);

  const tree = buildTree(branches);

  return (
    <div>
      {/* Matches the file tree's label row so switching tabs does not move
          the content underneath it. */}
      <div className="flex items-center justify-between mb-2 shrink-0">
        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground/50">
          Branches
        </span>
        <span className="text-[10px] text-muted-foreground/45 font-mono tabular-nums">
          {branches.length}
        </span>
      </div>

      {loading && (
        <div className="space-y-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-7 bg-secondary/60 rounded-lg animate-pulse" style={{ marginLeft: `${(i % 3) * 16}px`, width: `${100 - (i % 3) * 10}%` }} />
          ))}
        </div>
      )}

      {error && <InlineError message={errorSummary(error)} className="p-3 text-red-400/70" />}

      {!loading && !error && (
        <div className="space-y-0.5 max-h-[600px] overflow-y-auto scrollbar-thin">
          {Object.values(tree)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((node) => (
              <TreeNodeRow
                key={node.path}
                node={node}
                depth={0}
                defaultBranch={defaultBranch}
                onSelect={onBranchSelect}
                selectedBranch={selectedBranch}
              />
            ))}
        </div>
      )}
    </div>
  );
}
