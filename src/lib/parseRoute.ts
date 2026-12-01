export interface ParsedRoute {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
  pullList: boolean;
  networkGraph: boolean;
  issueNumber: number | null;
  issueList: boolean;
}

export function repoRoute(owner: string, repo: string): ParsedRoute {
  return {
    owner,
    repo,
    pullNumber: null,
    commitSha: null,
    pullList: false,
    networkGraph: false,
    issueNumber: null,
    issueList: false,
  };
}

function withRoute(
  owner: string,
  repo: string,
  patch: Partial<Omit<ParsedRoute, "owner" | "repo">>,
): ParsedRoute {
  return { ...repoRoute(owner, repo), ...patch };
}

/**
 * Parse GitHub web URLs and internal paths like
 * `owner/repo`, `owner/repo/pulls`, `owner/repo/issues/42`.
 */
export function parseRoute(input: string): ParsedRoute | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Strip a full GitHub URL down to its path segments.
  let path = trimmed;
  const urlMatch = path.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/(.+)$/i);
  if (urlMatch) path = urlMatch[1]!;

  path = path.replace(/[?#].*$/, "");
  path = path.replace(/\/+$/, "");
  path = path.replace(/\.git$/i, "");

  const parts = path.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0]!;
  const repo = parts[1]!;
  const action = parts[2];
  const rest = parts.slice(3).join("/");

  if (!action) return repoRoute(owner, repo);

  switch (action) {
    case "pull": {
      const num = parseInt(rest, 10);
      if (Number.isFinite(num) && num > 0) {
        return withRoute(owner, repo, { pullNumber: num });
      }
      return repoRoute(owner, repo);
    }
    case "pulls":
      return withRoute(owner, repo, { pullList: true });
    case "issues": {
      const num = parseInt(rest, 10);
      if (Number.isFinite(num) && num > 0) {
        return withRoute(owner, repo, { issueNumber: num });
      }
      return withRoute(owner, repo, { issueList: true });
    }
    case "commit": {
      if (rest.length >= 7) return withRoute(owner, repo, { commitSha: rest });
      return repoRoute(owner, repo);
    }
    case "network":
      return withRoute(owner, repo, { networkGraph: true });
    default:
      return repoRoute(owner, repo);
  }
}

/** @deprecated Use `parseRoute` — kept for callers that only accept GitHub URLs. */
export function parseGithubUrl(input: string): ParsedRoute | null {
  const url = input.trim();
  if (!/^(?:https?:\/\/)?(?:www\.)?github\.com\//i.test(url)) return null;
  return parseRoute(url);
}

export function routeToPath(route: ParsedRoute): string {
  let path = `/${route.owner}/${route.repo}`;
  if (route.pullNumber !== null) {
    path += `/pull/${route.pullNumber}`;
  } else if (route.commitSha !== null) {
    path += `/commit/${route.commitSha}`;
  } else if (route.issueNumber !== null) {
    path += `/issues/${route.issueNumber}`;
  } else if (route.pullList) {
    path += "/pulls";
  } else if (route.issueList) {
    path += "/issues";
  } else if (route.networkGraph) {
    path += "/network";
  }
  return path;
}
