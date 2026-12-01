import { Handle, Position, type NodeProps } from "@xyflow/react";
import { timeAgo } from "../../lib/utils";

export interface CommitNodeData {
  /** xyflow requires node data to satisfy `Record<string, unknown>`. */
  [key: string]: unknown;
  sha: string;
  message: string;
  author: {
    name: string;
    date: string;
  };
  committer: {
    avatar_url?: string;
    login?: string;
  };
  branch: string | null;
  branchColor: string;
}

export function CommitNode({ data, sourcePosition, targetPosition }: NodeProps) {
  const nodeData = data as unknown as CommitNodeData;
  const shortSha = nodeData.sha.slice(0, 7);
  const firstLine = nodeData.message.split("\n")[0] ?? "";
  const truncatedMessage = firstLine.length > 45 ? firstLine.slice(0, 42) + "..." : firstLine;

  const timeAgoLabel = (() => {
    try {
      return timeAgo(nodeData.author.date);
    } catch {
      return "";
    }
  })();

  return (
    <>
      <Handle type="target" position={targetPosition ?? Position.Top} />
      <div className="group relative">
        {nodeData.branch && (
          <div
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-1.5 py-px rounded-full text-[9px] font-semibold tracking-wider uppercase whitespace-nowrap border"
            style={{
              backgroundColor: nodeData.branchColor + "20",
              color: nodeData.branchColor,
              borderColor: nodeData.branchColor + "50",
            }}
          >
            {nodeData.branch}
          </div>
        )}
        <div
          className="flex items-start gap-2 px-2.5 py-2 rounded-lg border transition-all duration-200 cursor-pointer select-none"
          style={{
            backgroundColor: "rgba(15, 15, 20, 0.95)",
            borderColor: nodeData.branch
              ? nodeData.branchColor + "40"
              : "rgba(139, 92, 246, 0.12)",
          }}
        >
          <div className="shrink-0 mt-0.5">
            {nodeData.committer.avatar_url ? (
              <img
                src={nodeData.committer.avatar_url}
                alt=""
                className="w-5 h-5 rounded-full ring-1 ring-white/10"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center">
                <span className="text-[9px] font-mono text-accent">
                  {(nodeData.committer.login ?? nodeData.author.name)?.[0]?.toUpperCase() ?? "?"}
                </span>
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="text-[11px] font-mono font-semibold tracking-tight"
                style={{ color: nodeData.branchColor || "#8b5cf6" }}
              >
                {shortSha}
              </span>
              <span className="text-[11px] text-muted-foreground/60 truncate max-w-[200px]">
                {truncatedMessage}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[9px] text-muted-foreground/40">
              {nodeData.committer.login && (
                <span className="font-medium text-muted-foreground/50">
                  {nodeData.committer.login}
                </span>
              )}
              {timeAgoLabel && <span>{timeAgoLabel}</span>}
              {nodeData.branch && (
                <span
                  className="font-mono font-medium uppercase tracking-wide ml-auto"
                  style={{ color: nodeData.branchColor }}
                >
                  {nodeData.branch}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
      <Handle type="source" position={sourcePosition ?? Position.Bottom} />
    </>
  );
}
