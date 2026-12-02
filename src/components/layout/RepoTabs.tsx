import { ChatCircleText, Code, GitBranch, GitPullRequest, House } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export type RepoTabId = "code" | "pulls" | "issues" | "network";

const TABS: { id: RepoTabId; label: string; icon: Icon; suffix: string }[] = [
  { id: "code", label: "Code", icon: Code, suffix: "" },
  { id: "pulls", label: "Pull Requests", icon: GitPullRequest, suffix: "/pulls" },
  { id: "issues", label: "Issues", icon: ChatCircleText, suffix: "/issues" },
  { id: "network", label: "Network", icon: GitBranch, suffix: "/network" },
];

/**
 * The Home entry of the app header strip. Repo pages render it as the one
 * destination above the repository; the dashboard renders it active, so the
 * strip tells you where you are instead of offering a link to itself.
 */
export function HomeTab({ active = false, onClick }: { active?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={active ? undefined : onClick}
      aria-current={active ? "page" : undefined}
      title="Home"
      className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-300 ${
        active
          ? "bg-accent text-accent-foreground ring-1 ring-accent-foreground/10"
          : "text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted"
      }`}
    >
      <House weight="bold" className="w-3.5 h-3.5" />
      Home
    </button>
  );
}

/**
 * The repo-level tab nav that lives in the app header. Shared by every repo
 * page so Home / Code / Pull Requests / Issues / Network are reachable from
 * anywhere inside a repository, not just from the code browser.
 *
 * Home leads the strip because it is the one destination above the repo, so
 * leaving a repo never depends on a page-level back button.
 */
export function RepoTabs({
  owner,
  repo,
  active,
  onNavigateUrl,
  onGoHome,
}: {
  owner: string;
  repo: string;
  active: RepoTabId;
  onNavigateUrl: (url: string) => void;
  onGoHome: () => void;
}) {
  return (
    <>
      <HomeTab onClick={onGoHome} />
      <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border" />
      {TABS.map(({ id, label, icon: TabIcon, suffix }) => {
        const isActive = id === active;
        return (
          <button
            key={id}
            onClick={isActive ? undefined : () => onNavigateUrl(`${owner}/${repo}${suffix}`)}
            aria-current={isActive ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-300 ${
              isActive
                ? "bg-accent text-accent-foreground ring-1 ring-accent-foreground/10"
                : "text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted"
            }`}
          >
            <TabIcon weight="bold" className="w-3.5 h-3.5" />
            {label}
          </button>
        );
      })}
    </>
  );
}
