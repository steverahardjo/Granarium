import { useEffect, useRef, useCallback, useState, type ReactNode } from "react";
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
  const [closing, setClosing] = useState(false);
  const [mounted, setMounted] = useState(false);

  const handleClose = useCallback(() => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      setMounted(false);
      onClose();
    }, 200);
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
    }
  }, [open]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    },
    [handleClose],
  );

  useEffect(() => {
    if (!mounted) return;
    const wasLocked = lockRef.current;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    lockRef.current = true;
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (!wasLocked) document.body.style.overflow = "";
      lockRef.current = false;
    };
  }, [mounted, handleKeyDown]);

  if (!mounted && !closing) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4">
      <div
        ref={overlayRef}
        onClick={(e) => { if (e.target === overlayRef.current) handleClose(); }}
        className={`absolute inset-0 bg-black/60 backdrop-blur-md ${closing ? "animate-fade-out" : "animate-fade-in"}`}
      />

      <div
        className={`relative z-10 w-full ${closing ? "animate-slide-out-up" : "animate-fade-up"}`}
        style={{ maxWidth: maxWidth === "max-w-2xl" ? "42rem" : maxWidth === "max-w-3xl" ? "48rem" : maxWidth === "max-w-4xl" ? "56rem" : "42rem", animationDuration: "0.25s" }}
      >
        <div className="rounded-2xl bg-card ring-1 ring-border shadow-2xl shadow-black/40 p-[1px]">
          <div className="rounded-[calc(1rem-1px)] bg-card">
            {title && (
              <div className="flex items-center justify-between px-5 py-3 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                <button
                  onClick={handleClose}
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
