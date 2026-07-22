import { useEffect } from "react";

export function useEscapeGuide(
  guideOpen: boolean,
  toggleGuide: () => void,
  closeGuide: () => void,
) {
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
}
