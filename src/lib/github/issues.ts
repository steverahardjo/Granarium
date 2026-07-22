import { createOctokit } from "./server";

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

  const issues = data
    .filter((i) => !i.pull_request)
    .map((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      locked: i.locked,
      comments: i.comments,
      created_at: i.created_at,
      updated_at: i.updated_at,
      closed_at: i.closed_at ?? null,
      user: i.user
        ? { login: i.user.login, avatar_url: i.user.avatar_url }
        : null,
      labels: (i.labels as Array<{ name: string; color: string }>).map((l) => ({
        name: l.name,
        color: l.color,
      })),
      assignees: (i.assignees ?? []).map((a) => ({
        login: a!.login,
        avatar_url: a!.avatar_url,
      })),
      milestone: i.milestone
        ? { title: i.milestone.title, number: i.milestone.number }
        : null,
      html_url: i.html_url,
    }));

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

  return {
    number: data.number,
    title: data.title,
    body: data.body ?? "",
    state: data.state,
    locked: data.locked,
    comments: data.comments,
    created_at: data.created_at,
    updated_at: data.updated_at,
    closed_at: data.closed_at ?? null,
    user: data.user
      ? { login: data.user.login, avatar_url: data.user.avatar_url }
      : null,
    labels: (data.labels as Array<{ name: string; color: string }>).map((l) => ({
      name: l.name,
      color: l.color,
    })),
    assignees: (data.assignees ?? []).map((a) => ({
      login: a!.login,
      avatar_url: a!.avatar_url,
    })),
    milestone: data.milestone
      ? { title: data.milestone.title, number: data.milestone.number, due_on: data.milestone.due_on }
      : null,
    reactions: data.reactions,
    html_url: data.html_url,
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
