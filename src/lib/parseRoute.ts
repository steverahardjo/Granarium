export function parseRoute(input: string): {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
} | null {
  let trimmed = input.trim();
  if (!trimmed) return null;

  const ghMatch = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+(?:\/[\w.-]+)*?)(?:\/(pull|commit|tree)\/([\w.-]+(?:\/[\w.-]+)*))?(?:\/.*)?$/,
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
        return { owner, repo, pullNumber: num, commitSha: null };
      }
    }
    if (action === "commit" && actionId) {
      if (actionId.length >= 7) {
        return { owner, repo, pullNumber: null, commitSha: actionId };
      }
    }
    return { owner, repo, pullNumber: null, commitSha: null };
  }

  const parts = trimmed.split("/");
  if (parts.length < 2) return null;

  const owner = parts[0]!;
  const repo = parts[1]!;

  if (parts.length >= 4 && parts[2] === "pull") {
    const num = parseInt(parts[3]!, 10);
    if (Number.isFinite(num) && num > 0) {
      return { owner, repo, pullNumber: num, commitSha: null };
    }
  }

  if (parts.length >= 4 && parts[2] === "commit") {
    const rest = parts.slice(3).join("/");
    if (rest.length >= 7) {
      return { owner, repo, pullNumber: null, commitSha: rest };
    }
  }

  return { owner, repo, pullNumber: null, commitSha: null };
}

export function routeToPath(route: {
  owner: string;
  repo: string;
  pullNumber: number | null;
  commitSha: string | null;
}): string {
  let path = `/${route.owner}/${route.repo}`;
  if (route.pullNumber !== null) {
    path += `/pull/${route.pullNumber}`;
  } else if (route.commitSha !== null) {
    path += `/commit/${route.commitSha}`;
  }
  return path;
}
