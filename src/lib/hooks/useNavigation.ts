import { useCallback } from "react";
import { parseRoute, repoRoute, routeToPath, type ParsedRoute } from "../parseRoute";

export function useNavigation(
  input: string,
  setInput: (value: string) => void,
  setRoute: (route: ParsedRoute | null) => void,
) {
  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseRoute(input);
    if (parsed) {
      setRoute(parsed);
      setInput(`${parsed.owner}/${parsed.repo}`);
      window.history.pushState({}, "", routeToPath(parsed));
    }
  }, [input, setRoute, setInput]);

  const navigateToRepo = useCallback((owner: string, repo: string) => {
    const route = repoRoute(owner, repo);
    setRoute(route);
    setInput(`${owner}/${repo}`);
    window.history.pushState({}, "", routeToPath(route));
  }, [setRoute, setInput]);

  const navigateToUrl = useCallback((url: string) => {
    const parsed = parseRoute(url);
    if (parsed) {
      setRoute(parsed);
      setInput(url);
      window.history.pushState({}, "", routeToPath(parsed));
    }
  }, [setRoute, setInput]);

  const goHome = useCallback(() => {
    setRoute(null);
    window.history.pushState({}, "", "/");
  }, [setRoute]);

  return { handleSearch, navigateToRepo, navigateToUrl, goHome };
}
