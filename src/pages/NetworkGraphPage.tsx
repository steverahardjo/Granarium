import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  Position,
} from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import { useApi } from "../lib/useApi";
import { CommitNode, type CommitNodeData } from "../components/network/CommitNode";
import type { GraphCommit } from "../lib/github/commitGraph";
import { AppShell } from "../components/layout/AppShell";
import { GitBranch } from "@phosphor-icons/react";
import { ErrorBoundary, ErrorPage, ApiErrorPage } from "../components/ui/ErrorPage";
import { Skeleton } from "../components/ui/Skeleton";

const nodeTypes = { commit: CommitNode };

const BRANCH_COLORS = [
  "#8b5cf6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
];

interface RefItem {
  name: string;
  sha: string;
  kind: "branch" | "tag";
  protected?: boolean;
}

const NODE_WIDTH = 260;
const NODE_HEIGHT = 40;

function getLayoutedElements<T extends Node>(
  nodes: T[],
  edges: Edge[],
  direction: "TB" | "LR" = "LR",
): { nodes: T[]; edges: Edge[] } {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: direction, nodesep: 50, ranksep: 140 });

  for (const node of nodes) {
    dagreGraph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of edges) {
    dagreGraph.setEdge(edge.source, edge.target);
  }

  dagre.layout(dagreGraph);

  const isHorizontal = direction === "LR";

  return {
    nodes: nodes.map((node) => {
      const pos = dagreGraph.node(node.id);
      if (!pos) return node;
      return {
        ...node,
        targetPosition: isHorizontal ? Position.Left : Position.Top,
        sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
        position: {
          x: (pos.x ?? 0) - NODE_WIDTH / 2,
          y: (pos.y ?? 0) - NODE_HEIGHT / 2,
        },
      };
    }),
    edges,
  };
}

export function NetworkGraphPage({
  owner,
  repo,
  input,
  onInputChange,
  onSearch,
  onNavigateUrl,
  onBack,
  theme,
  onToggleTheme,
  authUser,
  onLogout,
  onOpenGuide,
}: {
  owner: string;
  repo: string;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateUrl: (url: string) => void;
  onBack: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  authUser: { login: string; avatar_url: string } | null;
  onLogout: () => void;
  onOpenGuide: () => void;
}) {
  const commitsUrl = `/api/graph/${owner}/${repo}?max_pages=5`;
  const refsUrl = `/api/github/${owner}/${repo}/refs`;

  const {
    data: commits,
    loading: commitsLoading,
    error: commitsError,
    refetch: refetchCommits,
  } = useApi<GraphCommit[]>(commitsUrl, { cache: "commit_graph" });

  const {
    data: refs,
    loading: refsLoading,
    error: refsError,
    refetch: refetchRefs,
  } = useApi<{ branches: RefItem[]; tags: RefItem[] }>(refsUrl, { cache: "refs" });

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<CommitNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const branchColorMap = useMemo(() => {
    const map = new Map<string, string>();
    const branches = refs?.branches ?? [];
    branches.forEach((b, i) => {
      map.set(b.sha, BRANCH_COLORS[i % BRANCH_COLORS.length]!);
    });
    return map;
  }, [refs]);

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    const branches = refs?.branches ?? [];
    branches.forEach((b) => {
      map.set(b.sha, b.name);
    });
    return map;
  }, [refs]);

  const layoutApplied = useRef(false);
  const [viewport, setViewport] = useState<{ x: number; y: number; zoom: number }>({ x: 0, y: 0, zoom: 0.55 });

  useEffect(() => {
    if (!commits || commits.length === 0) return;

    const shaSet = new Set(commits.map((c) => c.sha));
    const newNodes: Node<CommitNodeData>[] = commits.map((c) => ({
      id: c.sha,
      type: "commit",
      position: { x: 0, y: 0 },
      data: {
        sha: c.sha,
        message: c.message,
        author: c.author,
        committer: c.committer,
        branch: branchNameMap.get(c.sha) ?? null,
        branchColor: branchColorMap.get(c.sha) ?? "#8b5cf6",
      },
    }));

    const newEdges: Edge[] = [];
    for (const c of commits) {
      for (const parentSha of c.parents) {
        if (shaSet.has(parentSha)) {
          newEdges.push({
            id: `${c.sha}->${parentSha}`,
            source: c.sha,
            target: parentSha,
            style: { stroke: "rgba(139, 92, 246, 0.15)", strokeWidth: 1.5 },
          });
        }
      }
    }

    const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
      newNodes,
      newEdges,
    );

    layoutApplied.current = true;
    setNodes(layoutedNodes);
    setEdges(layoutedEdges);

    requestAnimationFrame(() => {
      const xs = layoutedNodes.map((n) => n.position.x);
      const ys = layoutedNodes.map((n) => n.position.y);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);
      const minY = Math.min(...ys);

      setViewport({
        x: -(maxX - window.innerWidth / 3),
        y: -((maxY + minY) / 2 - window.innerHeight / 3),
        zoom: 0.55,
      });
    });
  }, [commits, branchColorMap, branchNameMap]);

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      onNavigateUrl(`${owner}/${repo}/commit/${node.id}`);
    },
    [owner, repo, onNavigateUrl],
  );

  const loading = commitsLoading || refsLoading;
  const error = commitsError ?? refsError;

  return (
    <div className={`min-h-screen bg-background ${theme}`}>
      <div className="fluid-mesh-bg" />
      <AppShell
        input={input}
        onInputChange={onInputChange}
        onSearch={onSearch}
        theme={theme}
        onToggleTheme={onToggleTheme}
        ghUrl={`https://github.com/${owner}/${repo}`}
        authUser={authUser}
        onLogout={onLogout}
        onOpenGuide={onOpenGuide}
      />

      <nav className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-screen-2xl mx-auto px-6 flex items-center gap-1 py-1.5">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/70 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent text-accent-foreground ring-1 ring-accent-foreground/10 relative">
            <GitBranch weight="bold" className="w-3.5 h-3.5" />
            Network
            <span className="absolute -bottom-[5px] left-2 right-2 h-[2px] bg-accent rounded-full animate-fade-up" />
          </button>
        </div>
      </nav>

      <main className="relative z-10" style={{ height: "calc(100vh - 9.5rem)" }}>
        <ErrorBoundary
          fallback={
            <ErrorPage
              variant="error"
              message="The network graph encountered an error. Try refreshing or navigating to a different page."
            />
          }
        >
          {loading && (
            <div className="flex items-center justify-center h-full">
              <div className="flex flex-col items-center gap-3 text-muted-foreground/50">
                <Skeleton className="w-64 h-4 rounded" />
                <Skeleton className="w-48 h-3 rounded" />
                <div className="flex gap-3 mt-4">
                  <Skeleton className="w-32 h-32 rounded-xl" />
                  <Skeleton className="w-32 h-32 rounded-xl" />
                  <Skeleton className="w-32 h-32 rounded-xl" />
                </div>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="flex items-center justify-center h-full">
              <ApiErrorPage
                error={error}
                onRetry={() => {
                  refetchCommits();
                  refetchRefs();
                }}
                onBack={onBack}
              />
            </div>
          )}

          {!loading && !error && (!commits || commits.length === 0) && (
            <div className="flex items-center justify-center h-full">
              <ErrorPage
                variant="error"
                message={commits && commits.length === 0 ? "No commits found in this repository." : "Waiting for commit data..."}
              />
            </div>
          )}

          {!loading && !error && commits && commits.length > 0 && (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={onNodeClick}
              nodeTypes={nodeTypes}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={true}
              viewport={viewport}
              onViewportChange={setViewport}
              colorMode="dark"
              minZoom={0.1}
              maxZoom={2}
              defaultEdgeOptions={{
                type: "smoothstep",
              }}
            >
              <Background
                color="rgba(139, 92, 246, 0.04)"
                gap={24}
              />
              <Controls
                className="!bg-card !border-border !rounded-xl !shadow-lg"
                style={{
                  backgroundColor: "rgba(15, 15, 20, 0.8)",
                  backdropFilter: "blur(12px)",
                }}
              />
              <MiniMap
                nodeColor={(node) => {
                  const data = node.data as unknown as CommitNodeData | undefined;
                  return data?.branchColor ?? "#8b5cf6";
                }}
                maskColor="rgba(5, 5, 5, 0.7)"
                style={{
                  backgroundColor: "rgba(15, 15, 20, 0.6)",
                  border: "1px solid rgba(139, 92, 246, 0.1)",
                }}
              />
            </ReactFlow>
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
