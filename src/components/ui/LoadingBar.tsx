import { useEffect, useRef, useState } from "react";
import { fetchBus } from "../../lib/fetchBus";

export function LoadingBar() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const trickleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = fetchBus.subscribe((active) => {
      if (active > 0) {
        if (finishRef.current) {
          clearTimeout(finishRef.current);
          finishRef.current = null;
        }
        setVisible(true);
        setProgress((p) => (p === 0 ? 8 : p));
        if (!trickleRef.current) {
          trickleRef.current = setInterval(() => {
            setProgress((p) => (p >= 90 ? p : p + (90 - p) * 0.1));
          }, 200);
        }
      } else {
        if (trickleRef.current) {
          clearInterval(trickleRef.current);
          trickleRef.current = null;
        }
        setProgress(100);
        finishRef.current = setTimeout(() => {
          setVisible(false);
          setProgress(0);
          finishRef.current = null;
        }, 350);
      }
    });

    return () => {
      unsubscribe();
      if (trickleRef.current) clearInterval(trickleRef.current);
      if (finishRef.current) clearTimeout(finishRef.current);
    };
  }, []);

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] h-[2px] pointer-events-none"
      style={{ opacity: visible ? 1 : 0, transition: "opacity 0.25s ease" }}
    >
      <div
        className="h-full rounded-r-full"
        style={{
          width: `${progress}%`,
          transition: "width 0.25s ease",
          background: "linear-gradient(90deg, #8b5cf6, #10b981)",
          boxShadow: "0 0 10px rgba(139, 92, 246, 0.5)",
        }}
      />
    </div>
  );
}
