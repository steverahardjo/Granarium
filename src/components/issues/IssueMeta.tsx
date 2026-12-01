import { CheckCircle, DotOutline, Flag } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import {
  fieldValueLabel,
  priorityClasses,
  stateReasonLabel,
  statusClasses,
  typeAccent,
} from "../../lib/issueMetadata";
import type {
  IssueFieldValue,
  IssueRef,
  IssueStatus,
  IssueType,
} from "../../lib/issueMetadata";

/**
 * Shared badges for GitHub's issue metadata. The same triage vocabulary shows
 * up in list rows and in the detail sidebar, so the rendering lives here once.
 */

export function TypeBadge({ type }: { type: IssueType }) {
  const accent = typeAccent(type.color);
  return (
    <span
      title={type.description ?? undefined}
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium"
      style={{ color: accent, borderColor: `${accent}40`, background: `${accent}12` }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: accent }} />
      {type.name}
    </span>
  );
}

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span
      title={`Planning status · ${status.category.replace("_", " ")}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusClasses(
        status.category,
      )}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      {status.name}
    </span>
  );
}

export function FieldChip({ field }: { field: IssueFieldValue }) {
  const label = fieldValueLabel(field);
  if (!label) return null;
  const isPriority = /^priority$/i.test(field.issue_field_name);
  const tone = isPriority
    ? priorityClasses(field)
    : "border-border bg-secondary/60 text-muted-foreground/65";
  return (
    <span
      title={field.issue_field_name}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${tone}`}
    >
      <Flag weight="bold" className="w-2.5 h-2.5 opacity-70" />
      {label}
    </span>
  );
}

export function StateBadge({
  state,
  stateReason,
  size = "sm",
}: {
  state: string;
  stateReason?: string | null;
  size?: "sm" | "md";
}) {
  const reason = stateReasonLabel(stateReason);
  const padding = size === "md" ? "px-2.5 py-1 text-[10px]" : "px-2 py-0.5 text-[10px]";
  if (state === "open") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full font-semibold border border-emerald-400/20 bg-emerald-400/10 text-emerald-400/80 ${padding}`}
      >
        <DotOutline weight="bold" className="w-3 h-3" />
        Open
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border border-purple-400/20 bg-purple-400/10 text-purple-400/80 ${padding}`}
    >
      <CheckCircle weight="bold" className="w-3 h-3" />
      {reason ? `Closed · ${reason}` : "Closed"}
    </span>
  );
}

/** A titled sidebar card; every metadata group uses this shell. */
export function MetaSection({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/60 bg-secondary/20">
        <h3 className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground/50">
          {title}
        </h3>
        {action}
      </div>
      <div className="p-3 space-y-2">{children}</div>
    </section>
  );
}

/** One linked issue (parent, sub-issue, dependency) as an in-app jump. */
export function IssueRefRow({
  owner,
  repo,
  issue,
  onNavigate,
}: {
  owner: string;
  repo: string;
  issue: IssueRef;
  onNavigate: (url: string) => void;
}) {
  const open = issue.state === "open";
  return (
    <button
      onClick={() => onNavigate(`${owner}/${repo}/issues/${issue.number}`)}
      title={issue.title}
      className="flex w-full items-center gap-1.5 text-left group"
    >
      {open ? (
        <DotOutline weight="bold" className="w-3 h-3 shrink-0 text-emerald-400/70" />
      ) : (
        <CheckCircle weight="bold" className="w-3 h-3 shrink-0 text-purple-400/70" />
      )}
      <span className="flex-1 min-w-0 truncate text-[11px] text-muted-foreground/75 group-hover:text-foreground/85 transition-colors">
        {issue.title}
      </span>
      <span className="shrink-0 font-mono text-[10px] text-muted-foreground/40 tabular-nums">
        #{issue.number}
      </span>
    </button>
  );
}
