import { Component } from "react";
import {
  GitFork,
  GitCommit,
  GitPullRequest,
  WarningCircle,
  ArrowLeft,
  ArrowsClockwise,
  WifiSlash,
  CloudSlash,
  Timer,
  LockKey,
} from "@phosphor-icons/react";
import { describeApiError, type ApiErrorKind } from "../../lib/apiError";
import { cn } from "../../lib/utils";

type ErrorVariant =
  | "404"
  | "error"
  | "crash"
  | "not-found-commit"
  | "not-found-pr"
  | "offline"
  | "network"
  | "rate-limit"
  | "unauthorized";

const VARIANT_ICONS: Record<ErrorVariant, React.ReactNode> = {
  "404": <GitFork weight="bold" className="w-6 h-6 text-muted-foreground/55" />,
  "error": <WarningCircle weight="bold" className="w-6 h-6 text-red-400/70" />,
  "crash": <WarningCircle weight="bold" className="w-6 h-6 text-amber-400/70" />,
  "not-found-commit": <GitCommit weight="bold" className="w-6 h-6 text-muted-foreground/55" />,
  "not-found-pr": <GitPullRequest weight="bold" className="w-6 h-6 text-muted-foreground/55" />,
  "offline": <WifiSlash weight="bold" className="w-6 h-6 text-amber-400/70" />,
  "network": <CloudSlash weight="bold" className="w-6 h-6 text-amber-400/70" />,
  "rate-limit": <Timer weight="bold" className="w-6 h-6 text-purple-400/70" />,
  "unauthorized": <LockKey weight="bold" className="w-6 h-6 text-red-400/70" />,
};

const VARIANT_TITLES: Record<ErrorVariant, string> = {
  "404": "Repository not found",
  "error": "Something went wrong",
  "crash": "Something crashed",
  "not-found-commit": "Commit not found",
  "not-found-pr": "Pull request not found",
  "offline": "You're offline",
  "network": "Can't reach GitHub",
  "rate-limit": "GitHub rate limit reached",
  "unauthorized": "GitHub refused the request",
};

const VARIANT_MESSAGES: Record<ErrorVariant, string> = {
  "404": "This repository doesn't exist or is private. Double-check the name and try again.",
  "error": "An unexpected error occurred while loading this page. You can try again or go back.",
  "crash": "A component crashed unexpectedly. The error has been caught so the rest of the app stays functional.",
  "not-found-commit": "This commit doesn't exist, or the SHA is incorrect. Double-check and try again.",
  "not-found-pr": "This pull request doesn't exist. The number may be wrong or the PR may have been deleted.",
  "offline": "Granarium can't reach GitHub because this device has no connection.",
  "network": "The request never made it to GitHub. Its API may be unreachable, or a proxy, VPN, or firewall is blocking the connection.",
  "rate-limit": "Granarium has used up the GitHub API quota for now.",
  "unauthorized": "This repository may be private, or the current session no longer has access.",
};

interface ErrorPageProps {
  variant?: ErrorVariant;
  title?: string;
  message?: string;
  hint?: string;
  detail?: string;
  onRetry?: () => void;
  onBack?: () => void;
}

export function ErrorPage({
  variant = "error",
  title,
  message,
  hint,
  detail,
  onRetry,
  onBack,
}: ErrorPageProps) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-full max-w-md px-6 text-center animate-fade-up">
        <div className="rounded-[1.25rem] bg-card ring-1 ring-border p-[1px] mb-8">
          <div className="rounded-[calc(1.25rem-1px)] bg-card p-8">
            <div className="w-14 h-14 rounded-2xl bg-secondary ring-1 ring-border flex items-center justify-center mx-auto mb-5">
              {VARIANT_ICONS[variant]}
            </div>
            <h1 className="text-lg font-semibold text-foreground/60 mb-2">
              {title ?? VARIANT_TITLES[variant]}
            </h1>
            <p className="text-sm text-muted-foreground/65 leading-relaxed">
              {message ?? VARIANT_MESSAGES[variant]}
            </p>
            {hint && (
              <p className="mt-2 text-xs text-muted-foreground/45 leading-relaxed">
                {hint}
              </p>
            )}
            {detail && (
              <p className="mt-3 text-[11px] text-muted-foreground/40 font-mono break-all">
                {detail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary border border-border text-sm text-muted-foreground hover:text-foreground/70 hover:bg-muted transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            >
              <ArrowLeft weight="bold" className="w-4 h-4" />
              Go back
            </button>
          )}
          {onRetry && (
            <button
              onClick={onRetry}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent border border-accent-foreground/10 text-sm text-accent-foreground hover:brightness-125 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            >
              <ArrowsClockwise weight="bold" className="w-4 h-4" />
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Maps a classified failure to the visual variant of the error page. */
const VARIANT_BY_KIND: Record<ApiErrorKind, ErrorVariant> = {
  offline: "offline",
  network: "network",
  "rate-limit": "rate-limit",
  unauthorized: "unauthorized",
  "not-found": "error",
  server: "error",
  unknown: "error",
};

interface ApiErrorPageProps {
  /** Raw error thrown by the request (string, Error, or anything). */
  error: unknown;
  statusCode?: number | null;
  onRetry?: () => void;
  onBack?: () => void;
  /** Render as a full-screen takeover (mesh background, vertically centered). */
  fullScreen?: boolean;
  className?: string;
}

/**
 * One clear error page for any failed API/network request. Classifies the
 * failure (offline, unreachable, rate limit, auth, server) and only offers
 * retry when retrying can actually help.
 */
export function ApiErrorPage({
  error,
  statusCode,
  onRetry,
  onBack,
  fullScreen = false,
  className,
}: ApiErrorPageProps) {
  const copy = describeApiError(error, statusCode);

  const page = (
    <ErrorPage
      variant={VARIANT_BY_KIND[copy.kind]}
      title={copy.title}
      message={copy.message}
      hint={copy.hint}
      detail={copy.detail}
      onRetry={copy.retryable ? onRetry : undefined}
      onBack={onBack}
    />
  );

  if (!fullScreen) return page;

  return (
    <div className={cn("min-h-screen bg-background relative flex flex-col", className)}>
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 flex-1 flex items-center justify-center px-6 py-16">
        {page}
      </div>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onError?: (error: Error, info: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
    this.props.onError?.(error, info);
  }

  override render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <ErrorPage
          variant="crash"
          detail={this.state.error?.message}
          onRetry={() => this.setState({ hasError: false, error: null })}
        />
      );
    }
    return this.props.children;
  }
}
