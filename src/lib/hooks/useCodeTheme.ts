import { useState, useCallback } from "react";
import { THEMES, type ThemeId } from "../../components/code/types";

export function useCodeTheme(appTheme: "dark" | "light") {
  const [darkTheme, setDarkTheme] = useState<ThemeId>("github-dark-default");
  const [lightTheme, setLightTheme] = useState<ThemeId>("github-light-default");
  const codeTheme = appTheme === "dark" ? darkTheme : lightTheme;

  const setCodeTheme = useCallback((newTheme: ThemeId) => {
    const info = THEMES.find((t) => t.id === newTheme);
    if (info?.kind === "dark") setDarkTheme(newTheme);
    else setLightTheme(newTheme);
  }, []);

  return { codeTheme, setCodeTheme };
}
