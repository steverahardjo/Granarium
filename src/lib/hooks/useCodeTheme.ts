import { useState, useCallback } from "react";
import { THEMES } from "../../components/code/FileViewer";

export function useCodeTheme(appTheme: "dark" | "light") {
  const [darkTheme, setDarkTheme] = useState<string>("github-dark-default");
  const [lightTheme, setLightTheme] = useState<string>("github-light-default");
  const codeTheme = appTheme === "dark" ? darkTheme : lightTheme;

  const setCodeTheme = useCallback((newTheme: string) => {
    const info = THEMES.find((t) => t.id === newTheme);
    if (info?.kind === "dark") setDarkTheme(newTheme);
    else setLightTheme(newTheme);
  }, []);

  return { codeTheme, setCodeTheme };
}
