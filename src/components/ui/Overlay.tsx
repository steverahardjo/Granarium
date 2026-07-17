import { useEffect, useRef, useCallback, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";

export function Overlay({
  open,
  onClose,
  children,
  title,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  maxWidth?: string;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const lockRef = useRef(false);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    const wasLocked = lockRef.current;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    lockRef.current = true;
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (!wasLocked) document.body.style.overflow = "";
      lockRef.current = false;
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4">
      <div
        ref={overlayRef}
        onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
        className="absolute inset-0 bg-black/60 backdrop-blur-md animate-fade-in"
      />

      <div
        className="relative z-10 w-full animate-fade-up"
        style={{ maxWidth: maxWidth === "max-w-2xl" ? "42rem" : maxWidth === "max-w-3xl" ? "48rem" : maxWidth === "max-w-4xl" ? "56rem" : "42rem", animationDuration: "0.25s" }}
      >
        <div className="rounded-2xl bg-card ring-1 ring-border shadow-2xl shadow-black/40 p-[1px]">
          <div className="rounded-[calc(1rem-1px)] bg-card">
            {title && (
              <div className="flex items-center justify-between px-5 py-3 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                <button
                  onClick={onClose}
                  className="p-1 rounded-md text-muted-foreground/65 hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X weight="bold" className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className={title ? "p-5" : "p-5"}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
