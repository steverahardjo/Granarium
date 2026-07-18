import { useState, useCallback } from "react";
import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoBrowser } from "./pages/RepoBrowser";
import { PullRequestPage } from "./pages/PullRequestPage";
import { useApi } from "./lib/useApi";
import "./index.css";

type OwnerRepo = { owner: string; repo: string };

function parseRoute(input: string): {
  owner: string;
  repo: string;
  pullNumber: number | null;
} | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const parts = trimmed.split("/");
  if (parts.length < 2) return null;

  const owner = parts[0]!;
  const repo = parts[1]!;

  if (parts.length >= 4 && parts[2] === "pull") {
    const num = parseInt(parts[3]!, 10);
    if (Number.isFinite(num) && num > 0) {
      return { owner, repo, pullNumber: num };
    }
  }

  return { owner, repo, pullNumber: null };
}

function App() {
  const [input, setInput] = useState("facebook/react");
  const [route, setRoute] = useState<{ owner: string; repo: string; pullNumber: number | null } | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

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
    setRoute({ owner, repo, pullNumber: null });
    setInput(`${owner}/${repo}`);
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

  if (!route) {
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
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}

export { App };
export default App;
