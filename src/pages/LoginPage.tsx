import { ArrowRight } from "@phosphor-icons/react";
import githubSvg from "../../public/github.svg";

export function LoginPage({
  onContinueWithoutLogin,
}: {
  onContinueWithoutLogin: () => void;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 w-full max-w-md px-6">
        <div className="bg-card border border-border rounded-2xl p-8 animate-fade-up">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
              <img src={githubSvg} alt="GitHub" className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-semibold text-foreground tracking-tight">
              Granarium
            </h1>
          </div>

          <p className="text-muted-foreground text-sm mb-8 leading-relaxed">
            A hyper-performant, stylish frontend for browsing GitHub
            repositories. Sign in with your GitHub account to browse your repos
            with a 5,000 req/hr rate limit, or continue without login to use the
            server token.
          </p>

          <div className="space-y-3">
            <a
              href="/api/auth/login"
              className="flex items-center justify-center gap-3 w-full bg-foreground text-background hover:bg-foreground/90 rounded-xl px-5 py-3 text-sm font-medium transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98]"
            >
              <img src={githubSvg} alt="GitHub" className="w-5 h-5" />
              Login with GitHub
              <ArrowRight weight="bold" className="w-3.5 h-3.5" />
            </a>

            <button
              onClick={onContinueWithoutLogin}
              className="flex items-center justify-center gap-2 w-full bg-muted hover:bg-secondary border border-border rounded-xl px-5 py-3 text-sm text-muted-foreground hover:text-foreground/85 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            >
              <span>Continue without login</span>
              <ArrowRight weight="bold" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
