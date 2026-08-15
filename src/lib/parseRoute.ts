export interface ParsedRoute {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
  pullList: boolean;
  networkGraph: boolean;
}

function repoRoute(owner: string, repo: string): ParsedRoute {
  return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: false };
}

export function parseGithubUrl(input: string): ParsedRoute | null {
  const url = input.trim();
  if (!url) return null;

  const match = url.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^\s?#]+)/i);
  if (!match) return null;

  let path = match[1]!;
  path = path.replace(/\/+$/, "");
  path = path.replace(/\.git$/i, "");

  const segments = path.split("/").filter(Boolean);
  if (segments.length < 2) return null;

  const owner = segments[0]!;
  const repo = segments[1]!;
  const action = segments[2];
  const id = segments.slice(3).join("/");

  if (!action) return repoRoute(owner, repo);

  switch (action) {
    case "pull": {
      const num = parseInt(id, 10);
      if (Number.isFinite(num) && num > 0) {
        return { owner, repo, pullNumber: num, commitSha: null, pullList: false, networkGraph: false };
      }
      return repoRoute(owner, repo);
    }
    case "pulls":
      return { owner, repo, pullNumber: null, commitSha: null, pullList: true, networkGraph: false };
    case "commit":
      if (id.length >= 7) {
        return { owner, repo, pullNumber: null, commitSha: id, pullList: false, networkGraph: false };
      }
      return repoRoute(owner, repo);
    case "network":
      return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: true };
    default:
      return repoRoute(owner, repo);
  }
}

export function parseRoute(input: string): ParsedRoute | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const gh = parseGithubUrl(trimmed);
  if (gh) return gh;

  const parts = trimmed.split("/");
  if (parts.length < 2) return null;

  const owner = parts[0]!;
  const repo = parts[1]!;

  if (parts.length >= 3 && parts[2] === "pulls") {
    return { owner, repo, pullNumber: null, commitSha: null, pullList: true, networkGraph: false };
  }

  if (parts.length >= 3 && parts[2] === "network") {
    return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: true };
  }

  if (parts.length >= 4 && parts[2] === "pull") {
    const num = parseInt(parts[3]!, 10);
    if (Number.isFinite(num) && num > 0) {
      return { owner, repo, pullNumber: num, commitSha: null, pullList: false, networkGraph: false };
    }
  }

  if (parts.length >= 4 && parts[2] === "commit") {
    const rest = parts.slice(3).join("/");
    if (rest.length >= 7) {
      return { owner, repo, pullNumber: null, commitSha: rest, pullList: false, networkGraph: false };
    }
  }

  return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: false };
}

export function routeToPath(route: {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
  pullList?: boolean;
  networkGraph?: boolean;
}): string {
  let path = `/${route.owner}/${route.repo}`;
  if (route.pullNumber !== null) {
    path += `/pull/${route.pullNumber}`;
  } else if (route.commitSha !== null) {
    path += `/commit/${route.commitSha}`;
  } else if (route.pullList) {
    path += "/pulls";
  } else if (route.networkGraph) {
    path += "/network";
  }
  return path;
}
