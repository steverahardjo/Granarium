/**
 * Issue metadata as GitHub exposes it (REST issue payload + planning endpoints).
 *
 * Linear's issue fields map onto two GitHub layers, and this module keeps the
 * mapping in one place so the list rows and the detail sidebar agree:
 *
 *   Linear            GitHub
 *   ----------------  ----------------------------------------------------
 *   ID                number
 *   Status            status (planning status, multi-stage) + state/state_reason
 *   Priority/Estimate issue_field_values (Priority / Effort, or custom fields)
 *   Type / Labels     type (Issue Type) + labels
 *   Parent/Sub-issue  parent_issue_url + sub_issues_summary / sub-issues API
 *   Relations         issue_dependencies_summary + dependencies API
 *   Due date          Start date / Target date issue fields, milestone due_on
 *   Cycle             iteration (project field, surfaces as an issue field)
 *   Linked PRs        closedByPullRequestsReferences (GraphQL → /issues/:n/meta)
 */

export type IssueType = {
  id: number;
  name: string;
  description?: string | null;
  color?: string | null;
};

export type IssueStatus = {
  id: number;
  name: string;
  /** backlog | planned | started | completed | not_planned | duplicate */
  category: string;
};

export type SubIssuesSummary = {
  total: number;
  completed: number;
  percent_completed: number;
};

export type IssueDependenciesSummary = {
  blocked_by: number;
  blocking: number;
  total_blocked_by: number;
  total_blocking: number;
};

export type IssueFieldValue = {
  issue_field_id: number;
  issue_field_name: string;
  data_type: "text" | "single_select" | "multi_select" | "number" | "date";
  value?: string | number | null;
  single_select_option?: { id: number; name: string; color: string } | null;
  multi_select_options?: { id: number; name: string; color: string }[];
};

export type IssueRef = {
  number: number;
  title: string;
  state: string;
  html_url?: string;
};

export type LinkedPullRequest = {
  number: number;
  title: string;
  state: string;
  url: string;
  isDraft?: boolean;
};

/** Payload of `/api/github/:owner/:repo/issues/:number/meta`. */
export type IssuePlanning = {
  parent: IssueRef | null;
  subIssues: IssueRef[];
  blockedBy: IssueRef[];
  blocking: IssueRef[];
  linkedPullRequests: LinkedPullRequest[];
};

const TYPE_ACCENTS: Record<string, string> = {
  gray: "#8b949e",
  blue: "#58a6ff",
  green: "#3fb950",
  yellow: "#d29922",
  orange: "#db6d28",
  red: "#f85149",
  pink: "#db61a2",
  purple: "#a371f7",
};

export function typeAccent(color?: string | null): string {
  return TYPE_ACCENTS[color ?? ""] ?? "#8b949e";
}

/**
 * Status tone by category. Categories are stable, names are not (they can be
 * renamed per workspace), so color follows the category like Linear does.
 */
export function statusClasses(category?: string | null): string {
  switch (category) {
    case "started":
      return "border-amber-400/25 bg-amber-400/10 text-amber-300/85";
    case "completed":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300/85";
    case "not_planned":
      return "border-purple-400/25 bg-purple-400/10 text-purple-300/85";
    case "duplicate":
      return "border-rose-400/25 bg-rose-400/10 text-rose-300/80";
    case "planned":
      return "border-sky-400/25 bg-sky-400/10 text-sky-300/85";
    case "backlog":
      return "border-border bg-secondary/60 text-muted-foreground/70";
    default:
      return "border-border bg-secondary/60 text-muted-foreground/70";
  }
}

/** Human label for a closed issue's reason, following GitHub's own wording. */
export function stateReasonLabel(reason?: string | null): string | null {
  switch (reason) {
    case "completed":
      return "completed";
    case "not_planned":
      return "not planned";
    case "duplicate":
      return "duplicate";
    default:
      return null;
  }
}

/** Render one issue-field value as a short string, or null when it is empty. */
export function fieldValueLabel(f: IssueFieldValue): string | null {
  if (f.single_select_option?.name) return f.single_select_option.name;
  if (f.multi_select_options?.length) {
    return f.multi_select_options.map((o) => o.name).join(", ");
  }
  if (f.value === null || f.value === undefined || f.value === "") return null;
  if (f.data_type === "date") {
    const date = new Date(String(f.value));
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  }
  return String(f.value);
}

/** The Priority field, when the repo/org defines one. */
export function priorityField(values?: IssueFieldValue[]): IssueFieldValue | null {
  return values?.find((v) => /^priority$/i.test(v.issue_field_name)) ?? null;
}

/**
 * Priority tones mirror GitHub's single-select colors (red → high, amber →
 * medium, gray → low) so the chip reads the same as on github.com.
 */
export function priorityClasses(f: IssueFieldValue): string {
  const name = fieldValueLabel(f)?.toLowerCase() ?? "";
  if (name.includes("urgent") || name === "p0") {
    return "border-rose-400/30 bg-rose-400/10 text-rose-300/85";
  }
  if (name.includes("high") || name === "p1") {
    return "border-orange-400/30 bg-orange-400/10 text-orange-300/85";
  }
  if (name.includes("medium") || name === "p2") {
    return "border-amber-400/25 bg-amber-400/10 text-amber-300/85";
  }
  if (name.includes("low") || name === "p3") {
    return "border-border bg-secondary/60 text-muted-foreground/65";
  }
  return "border-border bg-secondary/60 text-muted-foreground/65";
}
