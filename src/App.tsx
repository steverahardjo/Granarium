import { useState, useEffect, useMemo } from "react";
import { HomePage } from "./pages/HomePage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoBrowser } from "./pages/RepoBrowser";
import { PullRequestPage } from "./pages/PullRequestPage";
import { CommitPage } from "./pages/CommitPage";
import { AuthGate } from "./components/layout/AuthGate";
import { useApi } from "./lib/useApi";
import { useKeyboardGuide, type ShortcutContext } from "./lib/hooks/useKeyboardGuide";
import { useNavigation } from "./lib/hooks/useNavigation";
import { useEscapeGuide } from "./lib/hooks/useEscapeGuide";
import { ShortcutOverlay } from "./components/ui/ShortcutOverlay";
import "./index.css";

function App() {
  const [input, setInput] = useState("facebook/react");
  const [route, setRoute] = useState<{ owner: string; repo: string; pullNumber: number | null; commitSha: string | null } | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [authUser, setAuthUser] = useState<{ login: string; avatar_url: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const { guideOpen, toggleGuide, closeGuide, setActiveContext } = useKeyboardGuide();
  const { handleSearch, navigateToRepo, navigateToUrl, goHome } = useNavigation(input, setInput, setRoute);

  useEscapeGuide(guideOpen, toggleGuide, closeGuide);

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

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      document.documentElement.classList.toggle("light", next === "light");
      return next;
    });
  };

  const handleLogout = () => {
    window.location.href = "/api/auth/logout";
  };

  return (
    <AuthGate authChecked={authChecked}>
      {!loggedIn ? (
        <LoginPage onContinueWithoutLogin={() => setLoggedIn(true)} />
      ) : !route ? (
        authUser ? (
          <HomePage
            authUser={authUser}
            onNavigateRepo={navigateToRepo}
            onOpenGuide={toggleGuide}
          />
        ) : (
          <LandingPage
            input={input}
            onInputChange={setInput}
            onSearch={handleSearch}
          />
        )
      ) : statusCode === 404 ? (
        <NotFoundPage
          owner={route.owner}
          repo={route.repo}
          onBack={goHome}
          onSearch={goHome}
        />
      ) : route.pullNumber !== null ? (
        <PullRequestPage
          owner={route.owner}
          repo={route.repo}
          pullNumber={route.pullNumber}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => navigateToRepo(route.owner, route.repo)}
        />
      ) : route.commitSha !== null ? (
        <CommitPage
          owner={route.owner}
          repo={route.repo}
          sha={route.commitSha}
          theme={theme}
          onBack={() => navigateToRepo(route.owner, route.repo)}
        />
      ) : (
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
      )}
      <ShortcutOverlay
        open={guideOpen}
        context={activeShortcutContext}
        onClose={closeGuide}
      />
    </AuthGate>
  );
}

export { App };
export default App;
