/** Where a command exists. One scope per page, plus `global` everywhere. */
export type CommandScope =
  | "global"
  /** Only reachable right after `:` — the kakoune prompt, e.g. `?` for the deck. */
  | "prompt"
  | "home"
  | "repo"
  | "pulls"
  | "issues"
  | "issue"
  | "pull"
  | "commit"
  | "network";

export type CommandGroup =
  | "Deck"
  | "Navigate"
  | "Search"
  | "Selection"
  | "File"
  | "View";

/**
 * A keyboard command. `keys` is both what is displayed and what is bound — the
 * deck renders the registry, the dispatcher binds it, so the two cannot drift.
 */
export interface CommandSpec {
  id: string;
  group: CommandGroup;
  title: string;
  /** `[":"]` = one key, `["g", "p"]` = a sequence. */
  keys: string[];
  scopes: CommandScope[];
  run: () => void;
  /** `false` keeps a command bound and running but out of the deck's list. */
  listed?: boolean;
}

export interface Layer {
  id: string;
  /** `Esc` on the top layer calls this. */
  dismiss: () => void;
}

export const SCOPE_LABELS: Record<CommandScope, string> = {
  global: "Global",
  prompt: "Kakoune",
  home: "Home",
  repo: "Code",
  pulls: "Pull requests",
  issues: "Issues",
  issue: "Issue",
  pull: "Pull request",
  commit: "Commit",
  network: "Network",
};
