/** Mirror of the server's `/api/user` payload. */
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

export interface UserProfileResponse {
  user: UserProfile;
  /** True when a real session cookie supplied the token (not the server token). */
  viaSession: boolean;
}

export type NotificationKind = "issue" | "pull" | "discussion" | "commit" | "release" | "other";

/** Mirror of the server's `/api/user/notifications` rows. */
export interface UserNotification {
  id: string;
  unread: boolean;
  reason: string;
  title: string;
  kind: NotificationKind;
  number: number | null;
  repoFullName: string;
  repoOwner: string;
  repoName: string;
  updatedAt: string;
  htmlUrl: string;
}
