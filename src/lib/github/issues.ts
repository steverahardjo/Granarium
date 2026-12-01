import { createOctokit } from "./server";
import type {
  IssueDependenciesSummary,
  IssueFieldValue,
  IssueRef,
  IssueStatus,
  IssueType,
  SubIssuesSummary,
} from "../issueMetadata";

/**
 * GitHub's issue payload has grown a lot of planning metadata (issue types,
 * planning status, issue fields, sub-issue and dependency summaries). Octokit's
 * generated types lag behind some of it, so the mapping below reads the raw
 * payload instead of fighting the types — everything is normalised here and the
 * client only ever sees the shapes in `lib/issueMetadata.ts`.
 */
type RawIssue = Record<string, any>;

function mapFieldValues(values: unknown): IssueFieldValue[] {
  if (!Array.isArray(values)) return [];
  return values
    .filter((v) => v && typeof v === "object" && v.issue_field_name)
    .map((v: any) => ({
      issue_field_id: v.issue_field_id,
      issue_field_name: v.issue_field_name,
      data_type: v.data_type,
      value: v.value ?? null,
      single_select_option: v.single_select_option ?? null,
      multi_select_options: Array.isArray(v.multi_select_options) ? v.multi_select_options : [],
    }));
}

function mapType(t: any): IssueType | null {
  if (!t || typeof t !== "object" || !t.name) return null;
  return {
    id: t.id,
    name: t.name,
    description: t.description ?? null,
    color: t.color ?? null,
  };
}

function mapStatus(s: any): IssueStatus | null {
  if (!s || typeof s !== "object" || !s.name) return null;
  return { id: s.id, name: s.name, category: s.category ?? "backlog" };
}

function mapMilestone(m: any) {
  if (!m) return null;
  return { title: m.title, number: m.number, due_on: m.due_on ?? null };
}

function mapIssueRef(i: any): IssueRef | null {
  if (!i || typeof i !== "object" || typeof i.number !== "number") return null;
  return {
    number: i.number,
    title: i.title ?? "",
    state: i.state ?? "open",
    html_url: i.html_url,
  };
}

/** Fields shared by the list and single-issue payloads. */
function mapIssueSummary(i: RawIssue) {
  return {
    number: i.number,
    title: i.title,
    state: i.state,
    state_reason: i.state_reason ?? null,
    locked: i.locked,
    comments: i.comments,
    created_at: i.created_at,
    updated_at: i.updated_at,
    closed_at: i.closed_at ?? null,
    user: i.user ? { login: i.user.login, avatar_url: i.user.avatar_url } : null,
    labels: ((i.labels ?? []) as Array<{ name: string; color: string }>).map((l) => ({
      name: l.name,
      color: l.color,
    })),
    assignees: (i.assignees ?? []).map((a: any) => ({
      login: a!.login,
      avatar_url: a!.avatar_url,
    })),
    milestone: mapMilestone(i.milestone),
    html_url: i.html_url,
    // Linear equivalents: Type / Status / Priority-Effort / Hierarchy / Relations.
    type: mapType(i.type),
    status: mapStatus(i.status),
    sub_issues_summary: (i.sub_issues_summary ?? null) as SubIssuesSummary | null,
    issue_dependencies_summary: (i.issue_dependencies_summary ??
      null) as IssueDependenciesSummary | null,
    issue_field_values: mapFieldValues(i.issue_field_values),
    parent_issue_url: i.parent_issue_url ?? null,
  };
}

export async function getIssues(
  owner: string,
  repo: string,
  state: string,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data, headers } = await api.rest.issues.listForRepo({
    owner,
    repo,
    state: (state || "all") as "open" | "closed" | "all",
    page,
    per_page: perPage,
    filter: "all",
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  const issues = (data as unknown as RawIssue[])
    .filter((i) => !i.pull_request)
    .map(mapIssueSummary);

  return { issues, hasNext, page };
}

export async function getSingleIssue(
  owner: string,
  repo: string,
  issueNumber: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data } = await api.rest.issues.get({
    owner,
    repo,
    issue_number: issueNumber,
  });
  const raw = data as unknown as RawIssue;

  return {
    ...mapIssueSummary(raw),
    body: raw.body ?? "",
    reactions: raw.reactions,
    author_association: raw.author_association ?? null,
    closed_by: raw.closed_by ? { login: raw.closed_by.login } : null,
  };
}

export async function getIssueComments(
  owner: string,
  repo: string,
  issueNumber: number,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data, headers } = await api.rest.issues.listComments({
    owner,
    repo,
    issue_number: issueNumber,
    page,
    per_page: perPage,
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  const comments = data.map((c) => ({
    id: c.id,
    body: c.body ?? "",
    created_at: c.created_at,
    updated_at: c.updated_at,
    user: c.user
      ? { login: c.user.login, avatar_url: c.user.avatar_url }
      : null,
    reactions: c.reactions,
    html_url: c.html_url,
  }));

  return { comments, hasNext, page };
}

export async function getIssueTimeline(
  owner: string,
  repo: string,
  issueNumber: number,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data, headers } = await api.rest.issues.listEventsForTimeline({
    owner,
    repo,
    issue_number: issueNumber,
    page,
    per_page: perPage,
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  return { events: data, hasNext, page };
}

type Request = (route: string, params: Record<string, unknown>) => Promise<{ data: unknown }>;

/**
 * Sub-issues, dependencies, and the parent issue live on their own endpoints
 * (Linear's hierarchy/relations). Each is optional: repos that don't use them
 * either 404 or return an empty list, and a single failure must not blank the
 * whole sidebar, so every call degrades independently.
 */
export type PlanningHints = {
  /** `undefined` = unknown, fetch; `0` = known empty, skip the request. */
  subIssues?: number;
  blockedBy?: number;
  blocking?: number;
  parent?: boolean;
};

export async function getIssuePlanning(
  owner: string,
  repo: string,
  issueNumber: number,
  token?: string,
  hints: PlanningHints = {},
) {
  const request = createOctokit(token).request as unknown as Request;
  const base = `/repos/${owner}/${repo}/issues/${issueNumber}`;
  const params = { owner, repo, issue_number: issueNumber, per_page: 50 };

  // The issue payload already carries counts for sub-issues/dependencies and a
  // parent URL. The client passes them through so an issue with none of these
  // costs zero extra requests — the unauthenticated budget is 60 req/h.
  const skip = <T,>(known: number | undefined, call: Promise<T>) =>
    known === 0 ? Promise.resolve({ data: [] }) : call;

  const [subs, blockedBy, blocking, parent] = await Promise.allSettled([
    skip(hints.subIssues, request(`GET ${base}/sub_issues`, params)),
    skip(hints.blockedBy, request(`GET ${base}/dependencies/blocked_by`, params)),
    skip(hints.blocking, request(`GET ${base}/dependencies/blocking`, params)),
    hints.parent === false
      ? Promise.resolve({ data: null })
      : request(`GET ${base}/parent`, params),
  ]);

  const list = (result: PromiseSettledResult<{ data: unknown }>): IssueRef[] => {
    if (result.status !== "fulfilled" || !Array.isArray(result.value.data)) return [];
    return result.value.data.map(mapIssueRef).filter((r): r is IssueRef => r !== null);
  };

  return {
    parent:
      parent.status === "fulfilled" ? mapIssueRef(parent.value.data) : null,
    subIssues: list(subs),
    blockedBy: list(blockedBy),
    blocking: list(blocking),
  };
}
