import { useState, useCallback, useEffect, useMemo } from "react";
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoBrowser } from "./pages/RepoBrowser";
import { PullRequestPage } from "./pages/PullRequestPage";
import { CommitPage } from "./pages/CommitPage";
import { useApi } from "./lib/useApi";
import { useKeyboardGuide, type ShortcutContext } from "./lib/hooks/useKeyboardGuide";
import { ShortcutOverlay } from "./components/ui/ShortcutOverlay";
import "./index.css";

type OwnerRepo = { owner: string; repo: string };

function parseRoute(input: string): {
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

function App() {
  const [input, setInput] = useState("facebook/react");
  const [route, setRoute] = useState<{ owner: string; repo: string; pullNumber: number | null; commitSha: string | null } | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [authUser, setAuthUser] = useState<{ login: string; avatar_url: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const { guideOpen, toggleGuide, closeGuide, setActiveContext } = useKeyboardGuide();

  const activeShortcutContext: ShortcutContext = useMemo(() => {
    if (!loggedIn) return "global";
    if (route) return "repo";
    if (authUser) return "home";
    return "global";
  }, [loggedIn, route, authUser]);

  useEffect(() => {
    setActiveContext(activeShortcutContext);
  }, [activeShortcutContext, setActiveContext]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const el = document.activeElement;
        const isInput = el instanceof HTMLInputElement
          || el instanceof HTMLTextAreaElement
          || (el instanceof HTMLElement && el.isContentEditable);
        if (isInput) return;

        if (guideOpen) {
          closeGuide();
          return;
        }

        e.preventDefault();
        toggleGuide();
      }
    };

    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [guideOpen, toggleGuide, closeGuide]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setAuthUser(data.user);
          setLoggedIn(true);
        }
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  const apiUrl = route
    ? `/api/github/${route.owner}/${route.repo}`
    : null;
  const { data: repoMeta, statusCode, loading: metaLoading, error: metaError } = useApi<any>(apiUrl);

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseRoute(input);
    if (parsed) setRoute(parsed);
  }, [input]);

  const navigateToRepo = useCallback((owner: string, repo: string) => {
    setRoute({ owner, repo, pullNumber: null, commitSha: null });
    setInput(`${owner}/${repo}`);
  }, []);

  const navigateToUrl = useCallback((url: string) => {
    const parsed = parseRoute(url);
    if (parsed) {
      setRoute(parsed);
      setInput(url);
    }
  }, []);

  const goHome = useCallback(() => {
    setRoute(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      document.documentElement.classList.toggle("light", next === "light");
      return next;
    });
  }, []);

  const handleLogout = useCallback(() => {
    window.location.href = "/api/auth/logout";
  }, []);

  const appContent = useMemo(() => {
    if (!authChecked) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="fluid-mesh-bg" />
          <div className="relative z-10">
            <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          </div>
        </div>
      );
    }

    if (!loggedIn) {
      return <LoginPage onContinueWithoutLogin={() => setLoggedIn(true)} />;
    }

    if (!route) {
      if (authUser) {
        return (
          <HomePage
            authUser={authUser}
            onNavigateRepo={navigateToRepo}
            onOpenGuide={toggleGuide}
          />
        );
      }
      return (
        <LandingPage
          input={input}
          onInputChange={setInput}
          onSearch={handleSearch}
        />
      );
    }

    if (statusCode === 404) {
      return (
        <NotFoundPage
          owner={route.owner}
          repo={route.repo}
          onBack={goHome}
          onSearch={goHome}
        />
      );
    }

    if (route.pullNumber !== null) {
      return (
        <PullRequestPage
          owner={route.owner}
          repo={route.repo}
          pullNumber={route.pullNumber}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateToRepo(route.owner, route.repo)}
        />
      );
    }

    if (route.commitSha !== null) {
      return (
        <CommitPage
          owner={route.owner}
          repo={route.repo}
          sha={route.commitSha}
          theme={theme}
          onBack={() => navigateToRepo(route.owner, route.repo)}
        />
      );
    }

    return (
      <RepoBrowser
        owner={route.owner}
        repo={route.repo}
        repoMeta={repoMeta}
        metaLoading={metaLoading}
        metaError={metaError}
        input={input}
        onInputChange={setInput}
        onSearch={handleSearch}
        onNavigateRepo={navigateToRepo}
        onNavigateUrl={navigateToUrl}
        theme={theme}
        onToggleTheme={toggleTheme}
        authUser={authUser}
        onLogout={handleLogout}
        onOpenGuide={toggleGuide}
      />
    );
  }, [
    authChecked, loggedIn, route, authUser, statusCode,
    metaLoading, metaError, repoMeta, input, theme,
    handleSearch, navigateToRepo, navigateToUrl, goHome, toggleTheme, handleLogout, toggleGuide,
  ]);

  return (
    <>
      {appContent}
      <ShortcutOverlay
        open={guideOpen}
        context={activeShortcutContext}
        onClose={closeGuide}
      />
    </>
  );
}

export { App };
export default App;
