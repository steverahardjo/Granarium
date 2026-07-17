import { GitFork, Star, Circle, GitBranch, Clock, BookOpen } from "@phosphor-icons/react";
import type { ReactNode } from "react";

type RepoMeta = {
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

function StatItem({ icon, label, value }: { icon: ReactNode; label: string; value: string | number }) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground text-sm group hover:text-foreground/75 transition-colors duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]">
      <span className="text-muted-foreground/80 group-hover:text-foreground/70 transition-colors duration-500">{icon}</span>
      <span className="text-foreground/75 font-medium">{value.toLocaleString()}</span>
      <span>{label}</span>
    </div>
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
          <span key={lang} className="text-xs text-muted-foreground/80 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: colors[lang] ?? "#6b7280" }} />
            {lang} <span className="text-muted-foreground/70">{((count / total) * 100).toFixed(1)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function RepoHeader({ meta, onFileSelect }: { meta: RepoMeta; onFileSelect?: (path: string) => void }) {
  const daysAgo = Math.floor(
    (Date.now() - new Date(meta.updated_at).getTime()) / (1000 * 60 * 60 * 24),
  );

  return (
    <div className="relative">
      <div className="rounded-[1.25rem] bg-card ring-1 ring-border p-[1px]">
        <div className="rounded-[calc(1.25rem-1px)] bg-card p-6">
          <div className="flex items-start gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <a
                  href={`https://github.com/${meta.owner.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 group/owner"
                >
                  <img
                    src={meta.owner.avatar_url}
                    alt={meta.owner.login}
                    className="w-5 h-5 rounded-full ring-1 ring-border"
                  />
                  <span className="text-muted-foreground/80 text-sm font-medium group-hover/owner:text-foreground/85 transition-colors duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]">
                    {meta.owner.login}
                  </span>
                </a>
                <span className="text-muted-foreground/65">/</span>
                <h1 className="text-2xl font-bold text-foreground tracking-tight truncate">
                  {meta.full_name.split("/")[1]}
                </h1>
                <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70 bg-secondary rounded-full px-2.5 py-0.5 font-medium border border-border">
                  {meta.owner.type === "Organization" ? "ORG" : "USER"}
                </span>
              </div>

              {meta.description && (
                <p className="text-foreground/80 text-sm leading-relaxed mb-4 max-w-3xl">
                  {meta.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {meta.language && (
                  <StatItem
                    icon={<Circle weight="fill" className="w-2.5 h-2.5" />}
                    label=""
                    value={meta.language}
                  />
                )}
                <StatItem icon={<Star weight="bold" className="w-3.5 h-3.5" />} label="stars" value={meta.stargazers_count} />
                <StatItem icon={<GitFork weight="bold" className="w-3.5 h-3.5" />} label="forks" value={meta.forks_count} />
                <StatItem icon={<GitBranch weight="bold" className="w-3.5 h-3.5" />} label="branch" value={meta.default_branch} />
                {meta.license && (
                  onFileSelect ? (
                    <button
                      onClick={() => onFileSelect("LICENSE")}
                      className="flex items-center gap-2 text-muted-foreground text-sm hover:text-foreground/75 transition-colors duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
                    >
                      <span className="text-muted-foreground/80 group-hover:text-foreground/70 transition-colors duration-500">
                        <BookOpen weight="bold" className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-foreground/75 font-medium">{meta.license.spdx_id}</span>
                    </button>
                  ) : (
                    <StatItem icon={<BookOpen weight="bold" className="w-3.5 h-3.5" />} label="" value={meta.license.spdx_id} />
                  )
                )}
                <StatItem icon={<Clock weight="bold" className="w-3.5 h-3.5" />} label={`${daysAgo}d ago`} value="" />
              </div>

              <LanguageBar languages={meta.languages} />

              {meta.topics && meta.topics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                  {meta.topics.slice(0, 8).map((t) => (
                    <span
                      key={t}
                      className="text-[11px] text-muted-foreground/75 bg-secondary rounded-md px-2 py-0.5 border border-border transition-colors duration-500 hover:text-foreground/50 hover:border-input cursor-default"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
