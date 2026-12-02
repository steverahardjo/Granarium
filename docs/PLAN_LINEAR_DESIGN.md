# Plan — Codebase-wide redesign on the Linear design system

**Status:** partially applied — P0 (tokens) and P5 (light parity) shipped; P1–P4 and P6 remain.
**Source of truth for what exists now:** `styles/globals.css` (tokens), `CLAUDE.md` (UI conventions).
**Source of truth for the target:** [`linear-app` DESIGN.md](https://github.com/nexu-io/open-design/tree/main/design-systems/linear-app) (Open Design, 9-section schema) — mirrored summary in §2 below.
**Scope:** every rendered surface in `src/`.

> **State check (2026-12-02).** The palette and light theme in §2 are live: `:root` is the Linear
> dark ladder (`#08090a` / `#0f1011` / `#191a1b` / `#28282c`), `.light` mirrors it, fonts are Inter +
> JetBrains Mono, and the accent is indigo (`--brand #5e6ad2`, `--accent-foreground #b3b4ff`). So the
> "today" column in §1 below describes the *pre-token* app and must not be read as current.
> Still open: the type scale and the 94 remaining `text-[Npx]` sizes (P1), surface/blur discipline
> (P2 — 16 `backdrop-blur` hits, mesh gradient still in `src/index.css`), the primitive sweep (P3),
> a Shiki theme matching the tokens (P4-2 — still `github-dark-default`), and `docs/design_system.md`
> plus `scripts/design-lint.ts` (P6). `ShortcutOverlay.tsx` no longer exists: the keyboard guide is
> now `components/keyboard/CommandDeck.tsx` (see `docs/PLAN_KEYBOARD.md`).

---

## 1. Diagnosis — what actually diverges today

The codebase is already token-clean at the *color-literal* level (0 hardcoded hex, 0 `text-white/NN`). So this is **not** a hex-swap job. The divergence is structural: our tokens encode a *different design language* (soft glass, warm violet, 700-weight type, huge radii) than Linear's (luminance-stepped near-black, indigo accent, 510-weight type, tight radii).

| Axis | Today (granarium) | Linear target | Evidence in repo |
|---|---|---|---|
| Canvas | `#050505` OLED, `#0a0a0a` card, `#141414` secondary | `#08090a` marketing, `#0f1011` panel, `#191a1b` surface, `#28282c` hover | `styles/globals.css:70-98` |
| Accent | violet `#8b5cf6` @ 15 % alpha | indigo `#5e6ad2` bg / `#7170ff` interactive / `#828fff` hover | `--accent`, `--chart-1`, `text-purple-400` × 6 |
| Text tiers | 1 token (`muted-foreground: rgba(255,255,255,0.45)`) + **12 arbitrary opacity steps** (`/15 /20 /25 /30 /35 /40 /45 /50 /55 /60 /65 /70 /75 /80 /85 /90`) → ~330 occurrences | 4 fixed solids: `#f7f8f8` / `#d0d6e0` / `#8a8f98` / `#62666d` | grep table in §3.1 |
| Type scale | `xs 13 · sm 15 · base 17 · lg 19 · xl 22 · 2xl 26 · 3xl 32 · 4xl 40` | `10 · 11 · 12 · 13 · 14 · 15 · 16 · 18 · 20 · 24 · 32 · 48 · 64 · 72` | `@theme inline` in `globals.css` |
| Arbitrary sizes | `text-[10px]` ×67, `text-[11px]` ×42, `text-[9px]` ×8, `text-[12px]` ×3, `text-[13px]` ×2 = **122** off-scale sizes | zero — everything on the scale | §3.2 |
| Weights | `font-medium` ×45, `font-semibold` ×36, `font-bold` ×3, `font-extrabold` ×1 (900-ish) | 400 read / **510 workhorse** / 590 announce, **never 700+** | §3.3 |
| Tracking | none anywhere (0 `tracking-*` utilities) | negative at every size ≥ 16 px (`-0.13` @13 → `-1.584` @72), plus `cv01`,`ss03` | §3.4 |
| Fonts | DM Sans + JetBrains Mono | Inter Variable + Berkeley Mono → `ui-monospace, SF Mono, Menlo` | `globals.css:1` Google Fonts import |
| Surfaces | translucent white alphas + `backdrop-blur-*` ×16 + fluid radial mesh gradient | translucent-white alphas **without blur**, elevation by luminance step, inset shadow for recessed panels | `src/index.css` `.fluid-mesh-bg`, `backdrop-blur-xl` in `AppShell` |
| Radii | `rounded` ×71, `xl` ×47, `full` ×46, `lg` ×31, `md` ×23, `2xl` ×8 (`--radius: 10px` → xl=14, 2xl=18) | 2 / 4 / 6 / 8 / 12 / 22 / 9999 / 50 % | §3.5 |
| Elevation | no shadow utilities at all (0 `shadow-*` in app code) | 7-step ladder incl. `0 0 0 1px` ring-as-shadow and dialog stack | §3.6 |
| Motion | spring `cubic-bezier(0.32,0.72,0,1)` at 300–700 ms, blur-in `fade-up` | 100–200 ms quiet ease for interaction; no blur-in | `globals.css` keyframes |
| Motion tokens | ad-hoc `transition-all duration-300` | duration/easing tokens | ~every interactive element |

**Conclusion:** fix the *system* (tokens + primitives), then let the 330 text-tier hits, 122 arbitrary sizes, and 85 weight usages collapse onto it. Do not hand-edit 55 files for aesthetics.

---

## 2. Target system (the constraints we commit to)

### 2.1 Color — dark (native)
```
canvas        #08090a    page background
panel         #0f1011    sticky headers, sidebars, toolbars
surface       #191a1b    cards, dropdowns, code shells
surface-hover #28282c    hover / pressed on surface
text-primary  #f7f8f8    (never pure white)
text-body     #d0d6e0
text-muted    #8a8f98
text-faint    #62666d
border        rgba(255,255,255,0.05)   subtle divider
border-strong rgba(255,255,255,0.08)   card / input edge
brand         #5e6ad2    CTA fills only
accent        #7170ff    links, active, selected
accent-hover  #828fff
success       #10b981 / #27a644  status only
danger        #ef4444  warning #f59e0b  (status only)
overlay       rgba(0,0,0,0.85)
```
### 2.2 Color — light (parity, derived from Linear's light neutrals)
`#f7f8f8` bg · `#ffffff` card · `#f3f4f5` surface · `#d0d6e0` border · `#09090b` text · `#52565e` muted · same indigo accents (darkened 1 step for contrast: `#4f5ac4` fill, `#5b5bd6` interactive).

### 2.3 Type
- **Family:** `Inter Variable` (`cv01`, `ss03` on `:root` via `font-feature-settings`), fallback `SF Pro Display, -apple-system, system-ui, …`; mono: `Berkeley Mono, ui-monospace, SF Mono, Menlo, JetBrains Mono, monospace`.
- **Scale (Tailwind names retuned):** `xs 11 · sm 13 · base 14 · lg 15 · xl 16 · 2xl 20 · 3xl 24 · 4xl 32 · 5xl 48`; plus `--text-micro 10px` and `--text-tiny 11px` for the 117 micro-label sites, replacing `text-[10px]`/`text-[11px]`.
- **Weights:** add `--font-weight-workhorse: 510` and `--font-weight-announce: 590`, exposed as `font-medium` → 510 and `font-semibold` → 590 overrides. `font-bold`/`font-extrabold` are **deleted** from the codebase (4 sites).
- **Tracking:** `--tracking-caption: -0.13px` … `--tracking-display: -1.056px`; applied via `text-*` defaults so no per-site `tracking-*` is needed at small sizes, and explicitly on the 5 display/heading classes.

### 2.4 Space, radius, elevation
- Spacing base 8 px (`4 · 8 · 12 · 16 · 24 · 32 · 40 · 48`), section gap 48–80 px on marketing pages.
- Radius remap: `--radius: 6px` → `rounded-sm 4 / md 6 / lg 8 / xl 12 / 2xl 22 / full 9999`. Existing `rounded` sites (71) resolve to 6 px automatically; `rounded-xl` (47) → 12 px; `rounded-2xl` (8) → 22 px.
- Elevation ladder as 6 named CSS vars (`--elev-flat … --elev-dialog`) with helpers `.surface-raised`, `.inset-panel`, `.ring-hairline`; **no blur-based depth**.

### 2.5 Motion
`--ease-quiet: cubic-bezier(0.16,1,0.3,1)`; durations 120 ms (color/opacity), 180 ms (transform), 240 ms (panel). Remove `filter: blur()` from `fade-up`; drop `gradient-shift` (mesh gradient removal).

---

## 3. Workstreams

Each phase is independently shippable and verifiable. Phases 0–2 are the codebase-wide sweep; 3–5 are targeted.

### P0 — Token foundation (1 commit, no visual surprise where avoidable)
**Files:** `styles/globals.css`, `src/index.css`, `src/index.html`, new `src/lib/design/tokens.md` (human reference).
1. Replace Google Fonts `<link>` with Inter Variable + preconnect in `index.html`; delete the DM Sans import. Keep JetBrains Mono **only** for Shiki-rendered code (loaded lazily by the highlighter, not the page).
2. Rewrite the `:root` and `.light` blocks to §2.1/§2.2 values; add `--panel`, `--surface`, `--surface-hover`, `--text-body/muted/faint`, `--brand`, `--accent-hover`, `--overlay` and map each into `@theme inline` (`--color-panel`, `--color-surface`, `text-subtle`…).
3. Retune `--text-*` scale and add `--text-micro`, `--text-tiny`.
4. Add `--font-weight-*` and `--tracking-*`; set `font-feature-settings: "cv01","ss03"` and `font-optical-sizing: auto` on `body`.
5. Remap `--radius` and the `--radius-*` derivatives; add elevation vars + helper utilities.
6. Add a `@layer base` rule enforcing `font-weight` legal set (guard comment) and `::selection` in brand indigo.

**Verification:** `bunx tsc --noEmit --ignoreDeprecations 6.0`; `bun run build`; every route still renders.

### P1 — Typography sweep (2 commits)
1. **Arbitrary sizes → scale** (122 sites): `text-[10px]`→`text-micro`, `text-[11px]`/`text-[9px]`→`text-tiny`, `text-[12px]`→`text-xs`, `text-[13px]`→`text-sm`. Scripted with a reviewed perl one-liner; diff must be size-only.
2. **Weights:** `font-semibold`→`font-semibold` (now 590, no source change needed beyond deleting `font-bold`/`font-extrabold` ×4), and audit the 45 `font-medium` sites for the 21 that should be 400 body.
3. **Headings/tracking:** 5 display sites get explicit `tracking-display` / `tracking-heading`; the 19 uppercase micro-labels keep `tracking-[0.12em]` (Linear allows positive tracking for overlines only) → convert to `text-micro uppercase tracking-overline` utility.
4. **Line-height:** body 1.5, small 1.6, display 1.0 — set per step in `@theme` so `leading-*` utilities can be deleted (13 sites).

**Verification:** grep gates — `text-\[` = 0 in `src/`, `font-bold|font-extrabold` = 0, `leading-` = 0 outside `@theme`.

### P2 — Surface & atmosphere (1 commit)
1. Delete `.fluid-mesh-bg` from `src/index.css` + its usage in `LandingPage`/`HomePage`/`App`.
2. Replace `backdrop-blur-*` (16 sites) with solid `bg-panel` / `bg-surface` + `border-b border-border` — headers become opaque, matching Linear's sticky nav.
3. Adopt luminance stepping: page `canvas` → sticky chrome `panel` → card `surface` → hover `surface-hover`. Strip the `bg-card/40`, `bg-card/60`, `bg-background/80` fractional alphas (23 sites) that currently fake elevation.
4. Convert the double-bezel pattern (outer `p-[1px] ring-1` + inner `bg-[#080808]`) into one `<Panel>` primitive: `bg-surface ring-1 ring-border-strong rounded-xl` + optional `.inset-panel`.
5. Gradients: keep only `RepoHeader`'s language bar and `LoadingBar`; drop decorative radial glows in `RepoHeader`/`ImageViewer`.

**Verification:** grep gate `backdrop-blur` = 2 (modal + command palette only); visual pass on 7 routes.

### P3 — Primitives & components (2 commits)
| File | Work |
|---|---|
| `ui/button.tsx` | Rebuild variants to Linear set: `ghost` (`rgba(255,255,255,0.02)` + `1px solid #24282c`, r6), `subtle` (`0.04`, r6), `brand` (`#5e6ad2`, r6, `8px 16px`), `icon` (circle r50 %), `pill` (r9999, `#23252a` border), `toolbar` (r2, 12 px/510). Kill `shadow-xs`, replace focus `ring-[3px]` with the 5-layer focus shadow. |
| `ui/card.tsx` | Map to `<Panel>`: `bg-surface` + hairline ring, r12, no `shadow-sm`; title 20/590/−0.24, description 15/400 `text-muted`. |
| `ui/input.tsx`, `ui/select.tsx`, `ui/textarea` | `bg-white/[0.02]`, `1px solid rgba(255,255,255,0.08)`, r6, padding `12px 14px`, focus = multi-layer shadow; remove `dark:` variant scaffolding (we are dark-first, `:root` *is* dark). |
| `ui/ErrorPage.tsx`, `ui/InlineError.tsx` | Status colors from the palette (`danger`/`warning`/`success`), remove `text-red-400` ×15 / `text-amber-400` ×7 literals. |
| `ui/RateLimitBadge.tsx`, `CacheBadge.tsx`, `LoadingBar.tsx`, `ThemeToggle.tsx`, `keyboard/CommandDeck.tsx` | Retype to micro/tiny + 510; overlay → `bg-black/85`, dialog shadow stack, r12. |
| `layout/AppShell.tsx` | Sticky opaque panel header, 13 px/510 links, `text-muted` → hover `text-primary`, hairline bottom border, search as command-palette-style trigger. |
| `pr/PRHeader.tsx`, `repo/RepoHeader.tsx`, `repo/BranchTagSelector.tsx`, `code/ViewerToolbar.tsx`, `commits/CommitList.tsx`, `pr/PullFileTree.tsx` | Pill/badge unification, list-row hover = `surface-hover`, remove remaining fractional alphas, 4-6 px radii on inline chips. |
| `pages/*` (11 files) | Section spacing on the 8 px grid, page headers on `panel`, card shells → `<Panel>`, remove the last 3 `text-[9px]` micro-labels. |

**Verification:** component smoke page? No — verify per route + `bun run build`; contrast check on the 4 text tiers against `#08090a` (must be ≥ 4.5:1 for body, ≥ 3:1 for faint).

### P4 — Accent & code theme (1 commit)
1. Replace violet with indigo everywhere (`bg-accent/20` ×5, `bg-accent/30`, `border-purple-400/20` ×2, `text-purple-400` ×6, `--chart-1`, PR-merged state → `accent`).
2. Add a Shiki theme "granarium-indigo" derived from the same tokens (background `#08090a`, indigo keywords, achromatic strings) so the diff/code viewers stop reading as `github-dark-default` inside a Linear shell. Register in `src/lib/hooks/useCodeTheme.ts`.
3. Update `network/CommitNode.tsx` branch colors to the achromatic + indigo + status set.

### P5 — Light theme parity (1 commit)
Derive `.light` overlays for the new vars, verify the 4 text tiers on `#f7f8f8`, re-check Shiki light theme, and confirm `--chart-*` stays legible. Light mode is the app's second-class citizen today; after this it must pass the same gates.

### P6 — Documentation & guards (1 commit)
1. `docs/design_system.md` — the constraint list from §2, mirrors Linear's DESIGN.md structure so future work reads one file.
2. Update `README.md` §Design and `docs/HANDOVER.md` §7.1 (both already moved to the shipped tokens).
3. Add `scripts/design-lint.ts` (`bun run lint:design`) failing on: hex literals, `text-[`N`px]`, `font-bold|font-extrabold`, `backdrop-blur` outside allowlist, `bg-(white|black)/`, `transition-all`, `rounded-[`. Wire into `package.json`.
4. Delete dead primitives found during the sweep (`ui/select.tsx` lucide usage, `src/APITester.tsx`) if still unused — this also closes HANDOVER item #5.

---

## 4. Sequencing, risk, rollback

```
P0 tokens ──► P1 type ──► P2 surfaces ──► P3 primitives ──► P4 accent/Shiki ──► P5 light ──► P6 docs+lint
   (1)          (2)           (1)             (2)               (1)               (1)          (1)      = 9 commits
```
- P0 is the only broad-stroke change (everything shifts at once). It ships behind a single commit so `git revert` restores the old look exactly.
- P2 removes the mesh gradient and blur — the most visible departure from the current identity. Isolate it in its own commit.
- P3 is file-scoped and mechanical; each file is reviewable alone.
- No routing, data, or cache behaviour changes anywhere in this plan. Runtime risk is CSS-only; the Shiki theme (§P4-2) is the only JS surface touched.
- Estimated effort: **9–12 focused sessions**, ~40 files touched, roughly 600–900 diff lines (mostly class strings).

## 5. Acceptance criteria

- [ ] 0 hardcoded color literals, 0 off-scale `text-[Npx]`, 0 `font-bold`/`font-extrabold`, 0 `transition-all`, `backdrop-blur` only on modal/palette.
- [ ] All 11 routes render in dark and light with the 4 text tiers and 3 surface tiers visible as distinct luminances.
- [ ] Every interactive element meets 3:1 non-text contrast; body text 4.5:1.
- [ ] No element uses blur, glow, or drop shadow for elevation — only luminance steps + hairline borders (+ inset for recessed panels).
- [ ] `bun run build` and `bunx tsc --noEmit --ignoreDeprecations 6.0` clean; `bun run lint:design` green.
- [ ] `docs/design_system.md` matches the implemented tokens exactly.

## 6. Explicitly out of scope

- Layout/routing/IA changes (this is a skin, not a restructure).
- `src/devtools/*` panels beyond token inheritance.
- Mobile navigation (tracked separately in HANDOVER #8).
- Any GraphQL/auth/cache work; the in-flight PR-file streaming change stays untouched.
