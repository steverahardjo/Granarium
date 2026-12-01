import { GitFork, Star, Circle, GitBranch, Clock, BookOpen } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { CacheBadge } from "../ui/CacheBadge";

export type RepoMeta = {
  full_name: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  language: string | null;
  languages: Record<string, number>;
  license: { spdx_id: string; name: string } | null;
  updated_at: string;
  created_at: string;
  owner: {
    login: string;
    avatar_url: string;
    type: string;
  };
  subscribers_count: number;
  topics: string[];
  html_url: string;
};

function StatPill({ icon, value, label, accent }: { icon: ReactNode; value: string | number; label?: string; accent?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-2.5 py-1 border transition-colors duration-300"
      style={{ borderColor: accent ? `${accent}30` : undefined, background: accent ? `${accent}10` : undefined, color: accent ?? undefined }}
    >
      <span className="opacity-80">{icon}</span>
      <span className="tabular-nums">{value.toLocaleString()}</span>
      {label && <span className="text-muted-foreground/60 font-normal">{label}</span>}
    </span>
  );
}

function LanguageBar({ languages }: { languages: Record<string, number> }) {
  const total = Object.values(languages).reduce((s, n) => s + n, 0);
  if (total === 0) return null;
  const colors: Record<string, string> = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Rust: "#dea584", Python: "#3572A5",
    Go: "#00ADD8", Java: "#b07219", Ruby: "#701516", C: "#555555", "C++": "#f34b7d",
    HTML: "#e34c26", CSS: "#563d7c", Shell: "#89e051", Swift: "#F05138",
    Kotlin: "#A97BFF", Dart: "#00B4AB", Lua: "#000080", Scala: "#c22d40",
  };
  const top = Object.entries(languages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6);

  return (
    <div className="mt-3">
      <div className="flex gap-0.5 h-1.5 rounded-full overflow-hidden mb-2">
        {top.map(([lang, count]) => (
          <div
            key={lang}
            className="h-full transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] hover:brightness-125"
            style={{ width: `${(count / total) * 100}%`, backgroundColor: colors[lang] ?? "#6b7280" }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {top.map(([lang, count]) => (
          <span key={lang} className="text-[10px] text-muted-foreground/70 flex items-center gap-1.5 font-mono">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: colors[lang] ?? "#6b7280" }} />
            {lang} <span className="text-muted-foreground/50">{((count / total) * 100).toFixed(1)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function RepoHeader({
  meta,
  onFileSelect,
  onRefresh,
  refreshing,
  fromCache,
  stale,
  cachedAt,
  variant = "full",
  onNavigate,
}: {
  meta: RepoMeta;
  onFileSelect?: (path: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  fromCache?: boolean;
  stale?: boolean;
  cachedAt?: number | null;
  /** `compact` is the single-row form used above list pages (issues, pulls). */
  variant?: "full" | "compact";
  onNavigate?: () => void;
}) {
  const daysAgo = Math.floor(
    (Date.now() - new Date(meta.updated_at).getTime()) / (1000 * 60 * 60 * 24),
  );
  const repoName = meta.full_name.split("/")[1] ?? meta.full_name;

  if (variant === "compact") {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-secondary/40 p-4">
        <div className="flex items-start gap-3">
          <a
            href={`https://github.com/${meta.owner.login}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0"
          >
            <div className="w-10 h-10 rounded-xl ring-1 ring-border overflow-hidden bg-secondary">
              <img
                src={meta.owner.avatar_url}
                alt={meta.owner.login}
                className="w-full h-full object-cover"
              />
            </div>
          </a>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap text-sm leading-tight">
              <a
                href={`https://github.com/${meta.owner.login}`}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground/75 hover:text-foreground/85 transition-colors duration-300 truncate"
              >
                {meta.owner.login}
              </a>
              <span className="text-muted-foreground/30 font-light select-none">/</span>
              <button
                onClick={onNavigate}
                className="font-bold text-foreground tracking-tight truncate hover:underline decoration-border underline-offset-4"
              >
                {repoName}
              </button>
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50 bg-secondary/80 rounded-md px-2 py-0.5 font-semibold border border-border/60">
                {meta.owner.type === "Organization" ? "org" : "user"}
              </span>
            </div>

            {meta.description && (
              <p className="text-xs text-muted-foreground/70 leading-relaxed mt-1 line-clamp-2">
                {meta.description}
              </p>
            )}
          </div>

          <CacheBadge
            fromCache={fromCache}
            stale={stale}
            cachedAt={cachedAt}
            onRefresh={onRefresh}
            refreshing={refreshing}
            className="shrink-0"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-secondary/40">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-primary/3 pointer-events-none" />

      <div className="relative p-6">
        <div className="flex items-start gap-5">
          <a
            href={`https://github.com/${meta.owner.login}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 group/avatar"
          >
            <div className="w-14 h-14 rounded-2xl ring-1 ring-border ring-offset-2 ring-offset-background overflow-hidden bg-secondary shadow-sm transition-shadow duration-300 group-hover/avatar:shadow-md">
              <img
                src={meta.owner.avatar_url}
                alt={meta.owner.login}
                className="w-full h-full object-cover"
              />
            </div>
          </a>

          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-center gap-2 mb-0.5 flex-wrap">
              <a
                href={`https://github.com/${meta.owner.login}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-muted-foreground/80 hover:text-foreground/85 transition-colors duration-300 tracking-tight"
              >
                {meta.owner.login}
              </a>
              <span className="text-muted-foreground/30 text-sm font-light select-none">/</span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/50 bg-secondary/80 rounded-md px-2 py-0.5 font-semibold border border-border/60">
                {meta.owner.type === "Organization" ? "org" : "user"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight leading-tight break-words">
              {repoName}
            </h1>

            {meta.description && (
              <p className="text-sm text-muted-foreground/75 leading-relaxed mt-2 max-w-2xl">
                {meta.description}
              </p>
            )}
          </div>

          <CacheBadge
            fromCache={fromCache}
            stale={stale}
            cachedAt={cachedAt}
            onRefresh={onRefresh}
            refreshing={refreshing}
            className="shrink-0"
          />
        </div>

        <div className="h-px bg-gradient-to-r from-border via-border/50 to-transparent mt-5 mb-4" />

        <div className="flex flex-wrap items-center gap-2">
          {meta.language && (
            <StatPill
              icon={<Circle weight="fill" className="w-2 h-2" />}
              value={meta.language}
            />
          )}
          <StatPill
            icon={<Star weight="bold" className="w-3 h-3" />}
            value={meta.stargazers_count}
            label="stars"
            accent="#eab308"
          />
          <StatPill
            icon={<GitFork weight="bold" className="w-3 h-3" />}
            value={meta.forks_count}
            label="forks"
            accent="#60a5fa"
          />
          <StatPill
            icon={<GitBranch weight="bold" className="w-3 h-3" />}
            value={meta.default_branch}
          />
          {meta.license && (
            onFileSelect ? (
              <button
                onClick={() => onFileSelect("LICENSE")}
                className="inline-flex items-center gap-1.5 text-xs rounded-full px-2.5 py-1 border border-border text-muted-foreground/70 hover:text-foreground/80 hover:border-muted-foreground/30 transition-colors duration-300"
              >
                <BookOpen weight="bold" className="w-3 h-3" />
                <span className="tabular-nums">{meta.license.spdx_id}</span>
              </button>
            ) : (
              <StatPill
                icon={<BookOpen weight="bold" className="w-3 h-3" />}
                value={meta.license.spdx_id}
              />
            )
          )}
          <StatPill
            icon={<Clock weight="bold" className="w-3 h-3" />}
            value={daysAgo === 0 ? "today" : daysAgo === 1 ? "1d ago" : `${daysAgo}d ago`}
          />
        </div>

        <LanguageBar languages={meta.languages} />

        {meta.topics && meta.topics.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {meta.topics.slice(0, 8).map((t) => (
              <span
                key={t}
                className="text-[10px] text-muted-foreground/60 bg-background/60 rounded-md px-2 py-0.5 border border-border/50 hover:text-muted-foreground/80 hover:border-border transition-colors duration-300 cursor-default font-medium"
              >
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
