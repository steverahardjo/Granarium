import { createOctokit } from "./server";

/**
 * Profile of whoever the active token belongs to: the signed-in user when the
 * request carries a session cookie, otherwise the server token (the app's
 * documented "continue without login" mode).
 */
export interface UserProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
}

export async function getUserProfile(token?: string): Promise<UserProfile> {
  const api = createOctokit(token);
  const { data } = await api.rest.users.getAuthenticated();

  return {
    login: data.login,
    name: data.name ?? null,
    avatar_url: data.avatar_url,
    html_url: data.html_url,
    bio: data.bio ?? null,
    company: data.company ?? null,
    location: data.location ?? null,
    blog: data.blog ?? null,
    public_repos: data.public_repos ?? 0,
    public_gists: data.public_gists ?? 0,
    followers: data.followers ?? 0,
    following: data.following ?? 0,
    created_at: data.created_at,
  };
}

export type NotificationKind = "issue" | "pull" | "discussion" | "commit" | "release" | "other";

export interface UserNotification {
  id: string;
  unread: boolean;
  reason: string;
  title: string;
  kind: NotificationKind;
  /** Set when the target is an issue/PR we can open inside the app. */
  number: number | null;
  repoFullName: string;
  repoOwner: string;
  repoName: string;
  updatedAt: string;
  htmlUrl: string;
}

function subjectKind(type: string | undefined): NotificationKind {
  switch (type) {
    case "Issue":
      return "issue";
    case "PullRequest":
      return "pull";
    case "Discussion":
      return "discussion";
    case "Commit":
      return "commit";
    case "Release":
      return "release";
    default:
      return "other";
  }
}

/** `https://api.github.com/repos/o/r/issues/123` → `123`. */
function trailingNumber(apiUrl: string | undefined): number | null {
  if (!apiUrl) return null;
  const match = /\/(?:issues|pulls)\/(\d+)$/.exec(apiUrl);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Unread notifications for the token's owner — the "current messages" feed.
 *
 * Read-only: nothing is ever marked as read, so the list keeps matching what
 * GitHub shows.
 */
export async function getNotifications(
  token?: string,
  perPage = 20,
): Promise<UserNotification[]> {
  const api = createOctokit(token);
  const { data } = await api.rest.activity.listNotificationsForAuthenticatedUser({
    all: false,
    per_page: perPage,
  });

  return data.map((n) => {
    const kind = subjectKind(n.subject?.type);
    const repoFullName = n.repository?.full_name ?? "";
    const [repoOwner = "", repoName = ""] = repoFullName.split("/");
    const number = kind === "issue" || kind === "pull" ? trailingNumber(n.subject?.url) : null;

    // The REST payload's subject.url points at the API; rebuild the web URL so
    // a stray click still lands somewhere sensible.
    const htmlUrl =
      repoFullName && n.subject?.url
        ? `https://github.com/${repoFullName}/${
            kind === "pull" ? "pull" : "issues"
          }/${trailingNumber(n.subject.url) ?? ""}`
        : n.repository?.html_url ?? "https://github.com/notifications";

    return {
      id: n.id,
      unread: n.unread,
      reason: n.reason,
      title: n.subject?.title ?? "(untitled)",
      kind,
      number,
      repoFullName,
      repoOwner,
      repoName,
      updatedAt: n.updated_at,
      htmlUrl,
    };
  });
}
