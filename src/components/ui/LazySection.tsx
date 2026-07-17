import { useEffect, useRef, useState, type ReactNode } from "react";

export function LazySection({
  children,
  rootMargin = "300px",
  placeholderHeight = 400,
}: {
  children: ReactNode;
  rootMargin?: string;
  placeholderHeight?: number;
}) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [rootMargin]);

  if (!visible) {
    return <div ref={ref} style={{ height: placeholderHeight }} />;
  }

  return <div ref={ref}>{children}</div>;
}
