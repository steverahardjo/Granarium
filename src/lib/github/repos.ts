import { octokit, getDefaultBranch, parseOwnerRepo } from "./server";

export async function getRepoMetadata(owner: string, repo: string) {
  const [repoResult, langResult, contribResult] = await Promise.allSettled([
    octokit.rest.repos.get({ owner, repo }),
    octokit.rest.repos.listLanguages({ owner, repo }),
    octokit.rest.repos.listContributors({ owner, repo, per_page: 10, anon: false }),
  ]);

  const repoData = repoResult.status === "fulfilled" ? repoResult.value.data : null;
  if (!repoData) throw new Error("Repository not found");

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

export async function getRepoReadme(owner: string, repo: string, ref?: string) {
  try {
    const { data } = await octokit.rest.repos.getReadme({
      owner,
      repo,
      ref,
    });
    return data;
  } catch {
    return null;
  }
}

export async function getRepoTree(owner: string, repo: string, branch: string) {
  const branchData = await octokit.rest.repos.getBranch({ owner, repo, branch });
  const sha = branchData.data.commit.sha;

  const { data } = await octokit.rest.git.getTree({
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
) {
  const { data } = await octokit.rest.repos.getContent({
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
  let content = data.content;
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

export async function getRepoFileTree(owner: string, repo: string, branch?: string) {
  const b = branch ?? (await getDefaultBranch(owner, repo));
  return getRepoTree(owner, repo, b);
}

export async function getTags(owner: string, repo: string) {
  const { data } = await octokit.rest.repos.listTags({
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

export async function getBranchesAndTags(owner: string, repo: string) {
  const [branches, tags] = await Promise.all([
    octokit.rest.repos.listBranches({ owner, repo, per_page: 100 })
      .then(({ data }) => data.map((b) => ({
        name: b.name,
        sha: b.commit.sha,
        kind: "branch" as const,
        protected: b.protected,
      }))),
    octokit.rest.repos.listTags({ owner, repo, per_page: 100 })
      .then(({ data }) => data.map((t) => ({
        name: t.name,
        sha: t.commit.sha,
        kind: "tag" as const,
      }))),
  ]);

  return { branches, tags };
}
