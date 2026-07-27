export function parseRoute(input: string): {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
  pullList: boolean;
  networkGraph: boolean;
} | null {
  let trimmed = input.trim();
  if (!trimmed) return null;

  const ghMatch = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+(?:\/[\w.-]+)*?)(?:\/(pull|commit|tree|pulls|issues|network)(?:\/([\w.-]+(?:\/[\w.-]+)*))?)?(?:\/.*)?$/,
  );
  if (ghMatch) {
    const owner = ghMatch[1]!;
    const repoPath = ghMatch[2]!;
    const action = ghMatch[3];
    const actionId = ghMatch[4];

    const repo = repoPath;
    if (action === "pull" && actionId) {
      const num = parseInt(actionId, 10);
      if (Number.isFinite(num) && num > 0) {
        return { owner, repo, pullNumber: num, commitSha: null, pullList: false, networkGraph: false };
      }
    }
    if (action === "pulls") {
      return { owner, repo, pullNumber: null, commitSha: null, pullList: true, networkGraph: false };
    }
    if (action === "network") {
      return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: true };
    }
    if (action === "commit" && actionId) {
      if (actionId.length >= 7) {
        return { owner, repo, pullNumber: null, commitSha: actionId, pullList: false, networkGraph: false };
      }
    }
    return { owner, repo, pullNumber: null, commitSha: null, pullList: false, networkGraph: false };
  }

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
