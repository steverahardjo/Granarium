import { X, Keyboard } from "@phosphor-icons/react";
import {
  SHORTCUTS,
  CONTEXT_LABELS,
  type ShortcutContext,
} from "../../lib/hooks/useKeyboardGuide";

function KeyBadge({ children }: { children: string }) {
  const parts = children.split("+").map((s) => s.trim());
  return (
    <span className="inline-flex items-center gap-1">
      {parts.map((part, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && (
            <span className="text-[9px] text-muted-foreground/30">+</span>
          )}
          <kbd className="inline-flex items-center justify-center min-w-[1.5rem] h-5 px-1.5 rounded-[4px] bg-black/40 border border-white/10 text-[10px] font-mono font-medium text-foreground/75 leading-none">
            {part}
          </kbd>
        </span>
      ))}
    </span>
  );
}

export function ShortcutOverlay({
  open,
  context,
  onClose,
}: {
  open: boolean;
  context: ShortcutContext;
  onClose: () => void;
}) {
  if (!open) return null;

  const sections: ShortcutContext[] = ["global", context];

  return (
    <>
      <div
        className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="fixed right-0 top-0 bottom-0 z-[90] w-[340px] max-w-[90vw] animate-in slide-in-from-right duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
        <div className="h-full bg-card/95 backdrop-blur-2xl border-l border-border shadow-2xl shadow-black/60 flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-accent/20 flex items-center justify-center">
                <Keyboard weight="bold" className="w-3.5 h-3.5 text-accent-foreground" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">
                Keyboard Shortcuts
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground/55 hover:text-foreground hover:bg-muted transition-colors duration-200"
            >
              <X weight="bold" className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 custom-scrollbar">
            {sections.map((section) => {
              const defs = SHORTCUTS[section];
              if (!defs || defs.length === 0) return null;

              return (
                <div key={section}>
                  <h3 className="text-[10px] font-semibold tracking-[0.15em] uppercase text-muted-foreground/45 mb-3">
                    {CONTEXT_LABELS[section]}
                  </h3>
                  <div className="space-y-px">
                    {defs.map((shortcut, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between py-2 px-3 -mx-3 rounded-lg hover:bg-white/[0.03] transition-colors duration-150 group"
                      >
                        <span className="text-[11px] text-muted-foreground/60 mr-3">
                          {shortcut.action}
                        </span>
                        <KeyBadge>{shortcut.keys}</KeyBadge>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 py-3 border-t border-border shrink-0 flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground/35">
              Press <kbd className="inline-flex items-center justify-center min-w-[1.25rem] h-4 px-1 rounded-[3px] bg-white/[0.04] border border-white/[0.06] text-[9px] font-mono font-medium text-muted-foreground/45">Esc</kbd> to exit
            </span>
            <span className="text-[10px] text-muted-foreground/25">
              Granarium
            </span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slide-in-from-right {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-in {
          animation-fill-mode: both;
        }
        .slide-in-from-right {
          animation-name: slide-in-from-right;
        }
        .fade-in {
          animation-name: fade-in;
        }
      `}</style>
    </>
  );
}
