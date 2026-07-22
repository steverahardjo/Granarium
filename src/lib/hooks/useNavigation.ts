import { useCallback } from "react";
import { parseRoute } from "../parseRoute";

export function useNavigation(
  input: string,
  setInput: (value: string) => void,
  setRoute: (route: { owner: string; repo: string; pullNumber: number | null; commitSha: string | null } | null) => void,
) {
  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseRoute(input);
    if (parsed) setRoute(parsed);
  }, [input, setRoute]);

  const navigateToRepo = useCallback((owner: string, repo: string) => {
    setRoute({ owner, repo, pullNumber: null, commitSha: null });
    setInput(`${owner}/${repo}`);
  }, [setRoute, setInput]);

  const navigateToUrl = useCallback((url: string) => {
    const parsed = parseRoute(url);
    if (parsed) {
      setRoute(parsed);
      setInput(url);
    }
  }, [setRoute, setInput]);

  const goHome = useCallback(() => {
    setRoute(null);
  }, [setRoute]);

  return { handleSearch, navigateToRepo, navigateToUrl, goHome };
}
