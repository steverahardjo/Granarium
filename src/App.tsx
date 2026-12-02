import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoBrowser } from "./pages/RepoBrowser";
import { NetworkGraphPage } from "./pages/NetworkGraphPage";
import { AuthGate } from "./components/layout/AuthGate";
import { Skeleton, SkeletonCard, SkeletonLineGroup } from "./components/ui/Skeleton";
import { useApi } from "./lib/useApi";
import { setAuthFlag } from "./lib/cache";
import { parseRoute, type ParsedRoute } from "./lib/parseRoute";
import { devtoolsClient } from "./devtools/eventClient";
import { useKeyboardGuide, type ShortcutContext } from "./lib/hooks/useKeyboardGuide";
import { useNavigation } from "./lib/hooks/useNavigation";
import { useEscapeGuide } from "./lib/hooks/useEscapeGuide";
import { ShortcutOverlay } from "./components/ui/ShortcutOverlay";
import { LoadingBar } from "./components/ui/LoadingBar";
import { Toaster } from "./components/ui/Toaster";
import { ErrorBoundary, ApiErrorPage } from "./components/ui/ErrorPage";
import "./index.css";

const PullRequestPage = lazy(() =>
  import("./pages/PullRequestPage").then((m) => ({ default: m.PullRequestPage })),
);
const CommitPage = lazy(() =>
  import("./pages/CommitPage").then((m) => ({ default: m.CommitPage })),
);
const PullListPage = lazy(() =>
  import("./pages/PullListPage").then((m) => ({ default: m.PullListPage })),
);
const IssueListPage = lazy(() =>
  import("./pages/IssueListPage").then((m) => ({ default: m.IssueListPage })),
);
const IssuePage = lazy(() =>
  import("./pages/IssuePage").then((m) => ({ default: m.IssuePage })),
);

const PageFallback = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <div className="fluid-mesh-bg" />
    <div className="relative z-10 w-full max-w-2xl px-6 space-y-6">
      <Skeleton className="h-8 w-48 mx-auto rounded" />
      <div className="grid grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i}>
            <SkeletonLineGroup count={3} />
          </SkeletonCard>
        ))}
      </div>
      <SkeletonLineGroup count={5} />
    </div>
  </div>
);

function App() {
  const [input, setInput] = useState("facebook/react");
  const [route, setRoute] = useState<ParsedRoute | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [authUser, setAuthUser] = useState<{ login: string; avatar_url: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const { guideOpen, toggleGuide, closeGuide, setActiveContext } = useKeyboardGuide();
  const { handleSearch, navigateToRepo, navigateToUrl, goHome } = useNavigation(input, setInput, setRoute);

  useEscapeGuide(guideOpen, toggleGuide, closeGuide);

  useEffect(() => {
    const path = window.location.pathname;
    if (path === "/" || path === "") return;
    if (path.startsWith("/api/")) return;

    const parsed = parseRoute(path.slice(1));
    if (parsed) {
      setRoute(parsed);
      setInput(`${parsed.owner}/${parsed.repo}`);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path === "/" || path === "") {
        setRoute(null);
        return;
      }
      if (path.startsWith("/api/")) return;

      const parsed = parseRoute(path.slice(1));
      if (parsed) {
        setRoute(parsed);
        setInput(`${parsed.owner}/${parsed.repo}`);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    devtoolsClient.emit("route-state", {
      route,
      pathname: window.location.pathname,
      input,
    });
  }, [route, input]);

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
          setAuthFlag(true);
        } else {
          setAuthFlag(false);
        }
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  const apiUrl = route
    ? `/api/github/${route.owner}/${route.repo}`
    : null;
  const { data: repoMeta, statusCode, loading: metaLoading, error: metaError, refetch: metaRefetch, fromCache: metaFromCache, stale: metaStale, cachedAt: metaCachedAt } = useApi<any>(apiUrl, { cache: "repo_meta" });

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
    <ErrorBoundary>
    <LoadingBar />
    <Toaster />
    <AuthGate authChecked={authChecked}>
      {!loggedIn ? (
        <LoginPage onContinueWithoutLogin={() => setLoggedIn(true)} />
      ) : !route ? (
        <HomePage
          input={input}
          onInputChange={setInput}
          onSearch={handleSearch}
          onNavigateRepo={navigateToRepo}
          onNavigateUrl={navigateToUrl}
          authUser={authUser}
          onOpenGuide={toggleGuide}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
        />
      ) : statusCode === 404 ? (
        <NotFoundPage
          owner={route.owner}
          repo={route.repo}
          onBack={goHome}
          onSearch={goHome}
        />
      ) : metaError && !repoMeta ? (
        <ApiErrorPage
          fullScreen
          error={metaError}
          statusCode={statusCode}
          onRetry={metaRefetch}
          onBack={goHome}
        />
      ) : route.pullList ? (
        <Suspense fallback={<PageFallback />}>
          <PullListPage
            owner={route.owner}
            repo={route.repo}
            input={input}
            onInputChange={setInput}
            onSearch={handleSearch}
            onNavigateUrl={navigateToUrl}
            onBack={goHome}
            theme={theme}
            onToggleTheme={toggleTheme}
            authUser={authUser}
            onLogout={handleLogout}
            onOpenGuide={toggleGuide}
            onGoHome={goHome}
            repoMeta={repoMeta}
            metaFromCache={metaFromCache}
            metaStale={metaStale}
            metaCachedAt={metaCachedAt}
            metaRefetch={metaRefetch}
            metaLoading={metaLoading}
          />
        </Suspense>
      ) : route.issueList ? (
        <Suspense fallback={<PageFallback />}>
          <IssueListPage
            owner={route.owner}
            repo={route.repo}
            input={input}
            onInputChange={setInput}
            onSearch={handleSearch}
            onNavigateUrl={navigateToUrl}
            onBack={goHome}
            theme={theme}
            onToggleTheme={toggleTheme}
            authUser={authUser}
            onLogout={handleLogout}
            onOpenGuide={toggleGuide}
            onGoHome={goHome}
            repoMeta={repoMeta}
            metaFromCache={metaFromCache}
            metaStale={metaStale}
            metaCachedAt={metaCachedAt}
            metaRefetch={metaRefetch}
            metaLoading={metaLoading}
          />
        </Suspense>
      ) : route.issueNumber !== null ? (
        <Suspense fallback={<PageFallback />}>
          <IssuePage
            owner={route.owner}
            repo={route.repo}
            issueNumber={route.issueNumber}
            input={input}
            onInputChange={setInput}
            onSearch={handleSearch}
            onNavigateUrl={navigateToUrl}
            onBack={goHome}
            theme={theme}
            onToggleTheme={toggleTheme}
            authUser={authUser}
            onLogout={handleLogout}
            onOpenGuide={toggleGuide}
            onGoHome={goHome}
          />
        </Suspense>
      ) : route.networkGraph ? (
        <NetworkGraphPage
          owner={route.owner}
          repo={route.repo}
          input={input}
          onInputChange={setInput}
          onSearch={handleSearch}
          onNavigateUrl={navigateToUrl}
          onBack={() => navigateToRepo(route.owner, route.repo)}
          theme={theme}
          onToggleTheme={toggleTheme}
          authUser={authUser}
          onLogout={handleLogout}
          onOpenGuide={toggleGuide}
          onGoHome={goHome}
        />
      ) : route.pullNumber !== null ? (
        <Suspense fallback={<PageFallback />}>
          <PullRequestPage
            owner={route.owner}
            repo={route.repo}
            pullNumber={route.pullNumber}
            theme={theme}
            onToggleTheme={toggleTheme}
            onBack={() => navigateToRepo(route.owner, route.repo)}
          />
        </Suspense>
      ) : route.commitSha !== null ? (
        <Suspense fallback={<PageFallback />}>
          <CommitPage
            owner={route.owner}
            repo={route.repo}
            sha={route.commitSha}
            theme={theme}
            onToggleTheme={toggleTheme}
            onBack={() => navigateToRepo(route.owner, route.repo)}
          />
        </Suspense>
      ) : (
        <RepoBrowser
          owner={route.owner}
          repo={route.repo}
          repoMeta={repoMeta}
          metaLoading={metaLoading}
          metaError={metaError}
          metaRefetch={metaRefetch}
          metaFromCache={metaFromCache}
          metaStale={metaStale}
          metaCachedAt={metaCachedAt}
          input={input}
          onInputChange={setInput}
          onSearch={handleSearch}
          onNavigateUrl={navigateToUrl}
          theme={theme}
          onToggleTheme={toggleTheme}
          authUser={authUser}
          onLogout={handleLogout}
          onOpenGuide={toggleGuide}
          onGoHome={goHome}
        />
      )}
      <ShortcutOverlay
        open={guideOpen}
        context={activeShortcutContext}
        onClose={closeGuide}
      />
    </AuthGate>
    </ErrorBoundary>
  );
}

export { App };
export default App;
