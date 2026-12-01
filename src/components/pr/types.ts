export interface PullFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string | null;
  previous_filename: string | null;
  raw_url: string;
  blob_url: string;
}

/** One page of `GET /api/github/:owner/:repo/pulls/:number/files`. */
export interface PullFilesPage {
  files: PullFile[];
  page: number;
  perPage: number;
  hasMore: boolean;
  nextPage: number | null;
  /** The PR has more files than GitHub will return (3000 file cap). */
  capped: boolean;
}

export interface PullData {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  merged: boolean;
  comments: number;
  review_comments: number;
  commits: number;
  additions: number;
  deletions: number;
  changed_files: number;
  created_at: string;
  updated_at: string;
  html_url: string;
  user: { login: string; avatar_url: string } | null;
  head: { label: string; ref: string; sha: string };
  base: { label: string; ref: string; sha: string };
  labels: { name: string; color: string }[];
}
