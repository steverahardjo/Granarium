import iconUrl from "../../../public/granarium-icon.svg";
import { cn } from "../../lib/utils";

/**
 * The Granarium app tile — the vase glyph on its `#08090a` rounded square.
 * The baked background is deliberate: this is the app icon (favicon, login
 * card, header mark), not a bare glyph, so it stays legible on both themes.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={iconUrl}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn("shrink-0 select-none", className)}
    />
  );
}

/**
 * The wordmark is set in the app font rather than shipped as an image: the
 * provided lockups bake in an opaque panel, and live text follows `--foreground`
 * in both themes for free.
 */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("text-sm font-semibold tracking-tight text-foreground", className)}>
      Granarium
    </span>
  );
}
