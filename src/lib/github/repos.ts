import { createOctokit, getDefaultBranch } from "./server";

export async function getRepoMetadata(owner: string, repo: string, token?: string) {
  const api = createOctokit(token);
  const [repoResult, langResult, contribResult] = await Promise.allSettled([
    api.rest.repos.get({ owner, repo }),
    api.rest.repos.listLanguages({ owner, repo }),
    api.rest.repos.listContributors({ owner, repo, per_page: 10, anon: "false" }),
  ]);

  // Rethrow the original Octokit error so the API route keeps the real status
  // (404 for missing/private repos, 403 for rate limits, no status when GitHub
  // is unreachable). The client uses it to pick the right error page.
  if (repoResult.status === "rejected") throw repoResult.reason;

  const repoData = repoResult.value.data;

  return {
    ...repoData,
    languages: langResult.status === "fulfilled" ? langResult.value.data : {},
    top_contributors: contribResult.status === "fulfilled"
      ? contribResult.value.data
          .filter((c) => c.type !== "Anonymous")
          .map((c) => ({
            login: c.login,
            avatar_url: c.avatar_url,
            contributions: c.contributions,
          }))
      : [],
  };
}

export async function getRepoReadme(owner: string, repo: string, ref?: string, token?: string) {
  const api = createOctokit(token);
  try {
    const { data } = await api.rest.repos.getReadme({
      owner,
      repo,
      ref,
    });
    return data;
  } catch {
    return null;
  }
}

export async function getRepoTree(owner: string, repo: string, branch: string, token?: string) {
  const api = createOctokit(token);
  const branchData = await api.rest.repos.getBranch({ owner, repo, branch });
  const sha = branchData.data.commit.sha;

  const { data } = await api.rest.git.getTree({
    owner,
    repo,
    tree_sha: sha,
    recursive: "true",
  });

  const blobPaths = data.tree
    .filter((item) => item.type === "blob" && item.path)
    .map((item) => item.path!);

  return {
    sha: data.sha,
    truncated: data.truncated,
    blobPaths,
    total: blobPaths.length,
  };
}

export async function getFileContent(
  owner: string,
  repo: string,
  path: string,
  ref?: string,
  token?: string,
) {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.getContent({
    owner,
    repo,
    path,
    ref,
  });

  if (Array.isArray(data)) {
    const items = data.map((item) => ({
      name: item.name,
      path: item.path,
      type: item.type,
      sha: item.sha,
      size: item.size,
    }));
    return { type: "dir" as const, items };
  }

  if (data.type !== "file") {
    return { type: "other" as const, content: data };
  }

  const encoding = data.encoding as string;
  const content = data.content;
  let decoded = "";

  if (encoding === "base64" && content) {
    decoded = Buffer.from(content, "base64").toString("utf-8");
  }

  return {
    type: "file",
    path: data.path,
    name: data.name,
    sha: data.sha,
    size: data.size,
    content: decoded,
    encoding,
    url: data.html_url,
  };
}

export async function getRepoFileTree(owner: string, repo: string, branch?: string, token?: string) {
  const b = branch ?? (await getDefaultBranch(owner, repo, token));
  return getRepoTree(owner, repo, b, token);
}

export async function getTags(owner: string, repo: string, token?: string) {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.listTags({
    owner,
    repo,
    per_page: 100,
  });

  return data.map((t) => ({
    name: t.name,
    sha: t.commit.sha,
    zipball_url: t.zipball_url,
    tarball_url: t.tarball_url,
  }));
}

export async function getBranchesAndTags(owner: string, repo: string, token?: string) {
  const api = createOctokit(token);
  const [branches, tags] = await Promise.all([
    api.rest.repos.listBranches({ owner, repo, per_page: 100 })
      .then(({ data }) => data.map((b) => ({
        name: b.name,
        sha: b.commit.sha,
        kind: "branch" as const,
        protected: b.protected,
      }))),
    api.rest.repos.listTags({ owner, repo, per_page: 100 })
      .then(({ data }) => data.map((t) => ({
        name: t.name,
        sha: t.commit.sha,
        kind: "tag" as const,
      }))),
  ]);

  return { branches, tags };
}
