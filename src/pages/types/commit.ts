export interface CommitFile {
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

export interface CommitData {
  sha: string;
  message: string;
  author: { name?: string; email?: string; date?: string } | null;
  committer: {
    name?: string; email?: string; date?: string;
    avatar_url?: string; login?: string;
  } | null;
  stats: { additions: number; deletions: number; total: number } | null;
  files: CommitFile[];
  parents: { sha: string; html_url?: string }[];
  html_url: string;
}
