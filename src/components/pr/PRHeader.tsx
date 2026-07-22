import {
  GitPullRequest,
  GitMerge,
  Plus,
  Minus,
  ArrowElbowDownRight,
  MapPin,
} from "@phosphor-icons/react";
import { formatDate } from "../../lib/utils";
import type { PullData } from "./types";

export function PRHeader({ pr }: { pr: PullData }) {
  const statusColors: Record<string, string> = {
    open: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    closed: "bg-red-400/10 text-red-400 border-red-400/20",
    merged: "bg-purple-400/10 text-purple-400 border-purple-400/20",
  };

  return (
    <div className="rounded-xl bg-card ring-1 ring-border p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-tight break-words">
            {pr.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground/70">
            {pr.merged ? (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${statusColors.merged}`}>
                <GitMerge weight="bold" className="w-3 h-3" />
                Merged
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${
                  statusColors[pr.state] ?? statusColors.open
                }`}
              >
                <GitPullRequest weight="bold" className="w-3 h-3" />
                {pr.draft ? "Draft" : pr.state === "closed" ? "Closed" : "Open"}
              </span>
            )}
            {pr.user && (
              <>
                <span className="text-muted-foreground/40">by</span>
                <span className="inline-flex items-center gap-1.5">
                  <img
                    src={pr.user.avatar_url}
                    alt={pr.user.login}
                    className="w-4 h-4 rounded-full ring-1 ring-border"
                  />
                  {pr.user.login}
                </span>
              </>
            )}
            <span className="text-muted-foreground/40">·</span>
            <span>{formatDate(pr.created_at)}</span>
          </div>
        </div>
        <a
          href={pr.html_url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
        >
          #{pr.number}
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground/70">
          <MapPin weight="bold" className="w-3 h-3" />
          <span className="font-mono text-[11px]">{pr.head.label}</span>
          <ArrowElbowDownRight className="w-3 h-3 text-muted-foreground/40" />
          <span className="font-mono text-[11px]">{pr.base.label}</span>
        </div>
        <span className="text-muted-foreground/30">|</span>
        <span className="flex items-center gap-1 text-emerald-400/70 tabular-nums">
          <Plus weight="bold" className="w-3 h-3" />{pr.additions}
        </span>
        <span className="flex items-center gap-1 text-red-400/60 tabular-nums">
          <Minus weight="bold" className="w-3 h-3" />{pr.deletions}
        </span>
        <span className="text-muted-foreground/30">|</span>
        <span className="text-muted-foreground/60 tabular-nums">{pr.commits} commits</span>
        <span className="text-muted-foreground/60 tabular-nums">{pr.comments} comments</span>
        {pr.review_comments > 0 && (
          <span className="text-muted-foreground/60 tabular-nums">{pr.review_comments} reviews</span>
        )}
      </div>

      {pr.labels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pr.labels.map((l) => (
            <span
              key={l.name}
              className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
              style={{
                color: `#${l.color}`,
                borderColor: `#${l.color}50`,
                backgroundColor: `#${l.color}18`,
              }}
            >
              {l.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
