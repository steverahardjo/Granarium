import { useState, useCallback } from "react";
import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoBrowser } from "./pages/RepoBrowser";
import { useApi } from "./lib/useApi";
import "./index.css";

type OwnerRepo = { owner: string; repo: string } | null;

function App() {
  const [input, setInput] = useState("facebook/react");
  const [ownerRepo, setOwnerRepo] = useState<OwnerRepo>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const apiUrl = ownerRepo
    ? `/api/github/${ownerRepo.owner}/${ownerRepo.repo}`
    : null;
  const { data: repoMeta, statusCode, loading: metaLoading, error: metaError } = useApi<any>(apiUrl);

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const parts = trimmed.split("/");
    if (parts.length >= 2) {
      setOwnerRepo({ owner: parts[0]!, repo: parts.slice(1).join("/") });
    }
  }, [input]);

  const navigateToRepo = useCallback((owner: string, repo: string) => {
    setOwnerRepo({ owner, repo });
    setInput(`${owner}/${repo}`);
  }, []);

  const goHome = useCallback(() => {
    setOwnerRepo(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      document.documentElement.classList.toggle("light", next === "light");
      return next;
    });
  }, []);

  if (!ownerRepo) {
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
        owner={ownerRepo.owner}
        repo={ownerRepo.repo}
        onBack={goHome}
        onSearch={goHome}
      />
    );
  }

  return (
    <RepoBrowser
      owner={ownerRepo.owner}
      repo={ownerRepo.repo}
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
