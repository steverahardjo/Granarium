import type { LinkedPullRequest } from "../issueMetadata";

const GITHUB_GRAPHQL = "https://api.github.com/graphql";

type GraphQLResponse<T> = {
  data?: T;
  errors?: { message: string }[];
};

/**
 * GraphQL is only used where REST cannot answer in one call — currently the
 * "Development" links (PRs that close an issue). It needs a token: GitHub
 * rejects unauthenticated GraphQL, so callers must treat a missing token as
 * "no data" rather than an error.
 */
async function graphql<T>(
  query: string,
  variables: Record<string, unknown>,
  token?: string,
): Promise<T | null> {
  const auth = token || process.env.GITHUB_TOKEN;
  if (!auth) return null;

  const res = await fetch(GITHUB_GRAPHQL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${auth}`,
      "Content-Type": "application/json",
      "User-Agent": "granarium",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as GraphQLResponse<T>;
  if (json.errors?.length || !json.data) return null;
  return json.data;
}

const LINKED_PRS_QUERY = `
  query LinkedPRs($owner: String!, $repo: String!, $number: Int!) {
    repository(owner: $owner, name: $repo) {
      issue(number: $number) {
        closedByPullRequestsReferences(first: 10, includeClosedPrs: true) {
          nodes {
            number
            title
            state
            url
            isDraft
          }
        }
      }
    }
  }
`;

type LinkedPRsData = {
  repository: {
    issue: {
      closedByPullRequestsReferences: { nodes: LinkedPullRequest[] };
    } | null;
  } | null;
};

/** PRs GitHub records as closing the issue; `[]` when unavailable. */
export async function getLinkedPullRequests(
  owner: string,
  repo: string,
  issueNumber: number,
  token?: string,
): Promise<LinkedPullRequest[]> {
  try {
    const data = await graphql<LinkedPRsData>(
      LINKED_PRS_QUERY,
      { owner, repo, number: issueNumber },
      token,
    );
    return data?.repository?.issue?.closedByPullRequestsReferences?.nodes ?? [];
  } catch {
    return [];
  }
}
