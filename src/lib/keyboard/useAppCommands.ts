import type { ParsedRoute } from "../parseRoute";
import { enterPrompt, openDeck, useCommands } from "./store";
import type { CommandScope, CommandSpec } from "./types";

/** Pages that belong to a repository: navigation between them is a `g` away. */
const REPO_SCOPES: CommandScope[] = ["repo", "pulls", "issues", "issue", "pull", "commit", "network"];

/** The page's search field: the header one, or the dashboard's hero box. */
export function focusSearchField() {
  const field = document.querySelector<HTMLInputElement>("[data-command-search]");
  if (!field) return;
  field.focus();
  field.select();
}

export function scopeForRoute(route: ParsedRoute | null): CommandScope {
  if (!route) return "home";
  if (route.pullList) return "pulls";
  if (route.issueList) return "issues";
  if (route.issueNumber !== null) return "issue";
  if (route.networkGraph) return "network";
  if (route.pullNumber !== null) return "pull";
  if (route.commitSha !== null) return "commit";
  return "repo";
}

/**
 * The commands that exist everywhere, plus the repo-navigation set. Pages add
 * their own later; anything not registered here is not in the deck, which is the
 * point — the deck may only advertise keys that actually run.
 */
export function useAppCommands({
  route,
  goHome,
  navigateToUrl,
}: {
  route: ParsedRoute | null;
  goHome: () => void;
  navigateToUrl: (url: string) => void;
}) {
  useCommands(() => {
    const commands: CommandSpec[] = [
      {
        id: "prompt.enter",
        group: "Deck",
        title: "Kakoune mode",
        keys: [":"],
        scopes: ["global"],
        // The deck is what `:` leads to, so offering it inside the deck is noise.
        listed: false,
        run: enterPrompt,
      },
      {
        id: "deck.open",
        group: "Deck",
        title: "Keyboard guide",
        keys: ["?"],
        scopes: ["prompt"],
        run: openDeck,
      },
      {
        id: "search.focus",
        group: "Search",
        title: "Focus the search field",
        keys: ["/"],
        scopes: ["global"],
        run: focusSearchField,
      },
    ];

    if (route) {
      const base = `${route.owner}/${route.repo}`;
      commands.push(
        {
          id: "nav.home",
          group: "Navigate",
          title: "Home",
          keys: ["g", "h"],
          scopes: REPO_SCOPES,
          run: goHome,
        },
        {
          id: "nav.code",
          group: "Navigate",
          title: "Code",
          keys: ["g", "c"],
          scopes: REPO_SCOPES,
          run: () => navigateToUrl(base),
        },
        {
          id: "nav.pulls",
          group: "Navigate",
          title: "Pull requests",
          keys: ["g", "p"],
          scopes: REPO_SCOPES,
          run: () => navigateToUrl(`${base}/pulls`),
        },
        {
          id: "nav.issues",
          group: "Navigate",
          title: "Issues",
          keys: ["g", "i"],
          scopes: REPO_SCOPES,
          run: () => navigateToUrl(`${base}/issues`),
        },
        {
          id: "nav.network",
          group: "Navigate",
          title: "Network",
          keys: ["g", "n"],
          scopes: REPO_SCOPES,
          run: () => navigateToUrl(`${base}/network`),
        },
      );
    }

    return commands;
  });
}
