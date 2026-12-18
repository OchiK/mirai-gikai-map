# Implementation Plan: SEO brand-signal and hygiene pass (2026-12-18)

## Request
Assess and selectively implement the repository-side SEO/discoverability improvements from the 2026-12-18 "みらい議会マップを見つけやすくする手立て" report that genuinely add value on top of commit `c572d7b`, without adding low-value bloat or breaking unofficial-disclaimer/metrics rules. Exclude non-repo actions (GSC manual re-index, Shinjuku repo anchor edit, external outreach). No commits, pushes, or deployments without explicit authorization.

## Framing

### 1. What the problem really is
The site is already indexed, statically rendered by Astro, and freshly outfitted with `llms.txt`, JSON APIs, `og:image`, and `Dataset`/`ItemList`/`BreadcrumbList` JSON-LD (commit `c572d7b`). Its remaining discoverability weakness for the exact query `みらい議会マップ` is mostly external (stale Google crawl cache and scarce exact-name external anchor text). Inside this repo, the real problem is not "missing SEO basics" but **brand-signal consistency and hygiene**: the homepage `<h1>` splits the site name, the sitewide `WebSite` JSON-LD leaks per-page descriptions onto subpages and carries a colliding `alternateName` (`みらい議会ポータル`), `/sitemap.xml` returns 404, and internal navigation links vs. canonical/sitemap URLs differ on trailing slashes.

### 2. What matters most
1. **Unambiguous, consistent brand signals for `みらい議会マップ`** across `<title>`, homepage `<h1>`, `og:site_name`, and `WebSite` JSON-LD without sacrificing visibility for `みらい議会 まとめ` or blurring the unofficial boundary with `チームみらい` or `mirai-gikai-portal.vercel.app`.
2. **Zero regression on existing tests, `metrics.ts` ownership, and the unofficial disclaimer**: any live counts placed in meta descriptions or lead copy must come from `src/lib/metrics.ts`, and intentional test contract changes in `tests/pages.test.ts` must be deliberate rather than accidental.
3. **High signal-to-noise restraint**: skip cargo-cult SEO additions (duplicative FAQ prose, unnecessary `robots.txt` bot enumerations) that create maintenance surface without measurable search/AI impact.

### 3. Approaches
- **Approach A — Minimal Brand & Hygiene Pass (Recommended):**
  Align homepage `<h1>` to `みらい議会マップ` (retaining `全国` and `まとめ` in the hero subtitle/lead, starting with `みらい議会マップは…`), scope `WebSite` JSON-LD cleanly to the homepage (with trailing-slash root URL, cleaned `alternateName` removing `みらい議会ポータル` and adding `Mirai Gikai Map`, and optional `Organization`/`publisher` linking `REPO_URL`), add a 301 redirect `/sitemap.xml` → `/sitemap-index.xml` in `vercel.json`, update the homepage meta description to lead with `みらい議会マップ` + live `metrics.ts` counts (~80–110 Japanese chars), and verify/resolve trailing-slash canonical consistency between nav links, `vercel.json`, and `sitemap-0.xml`. Skip `/about/` FAQ duplication and `robots.txt` bot lists.
  - *Trade-off:* Lowest bloat and maintenance cost; requires intentional updates to `tests/pages.test.ts` (which currently pins the old `<h1>`, sitewide `WebSite` block, and exact `alternateName` array).
- **Approach B — Full Report Parity (adds `/about/` FAQ + `FAQPage` JSON-LD + explicit `robots.txt` AI search bot rules):**
  Everything in Approach A plus an answer-first FAQ section with `FAQPage` JSON-LD on `/about/` and explicit `OAI-SearchBot`/`PerplexityBot`/`Claude-SearchBot` allow blocks in `public/robots.txt`.
  - *Trade-off:* Checks every box in the external report, but duplicates prose already in `about.astro`, adds schema Google no longer awards rich results for, and adds bot-name boilerplate in `robots.txt` that `User-agent: *` already covers.
- **Approach C — No Repo Changes (Operational/Outreach Only):**
  Keep commit `c572d7b` untouched and focus solely on GSC re-indexing, Shinjuku anchor text, and community outreach.
  - *Trade-off:* Zero engineering cost and avoids touching `<h1>` keyword phrasing, but leaves the subpage `WebSite` JSON-LD description bug, the `みらい議会ポータル` `alternateName` collision, and `/sitemap.xml` 404 unfixed.

**Choice:** Approach A, because it fixes real defects we verified in the built output while rejecting the low-value additions.

### 4. What could go wrong
- **Breaking existing SEO regression tests:** `tests/pages.test.ts` explicitly asserts the current homepage `<h1>`, sitewide `WebSite` JSON-LD on `/`, `/sites`, `/pref/[code]`, `/about`, and `/submit`, and the exact 5-element `alternateName` array. Any intentional change here must be reconciled with why those assertions were originally written.
- **Keyword loss on `みらい議会 まとめ`:** Moving `全国` and `まとめ` out of `<h1>` could slightly soften non-brand matching if they are dropped from the hero copy rather than kept right below `<h1>` and in `<title>`.
- **Trailing-slash redirect loops or canonical mismatch on Vercel:** `vercel.json` has `"cleanUrls": true` without an explicit `trailingSlash` setting, while `Layout.astro` nav links omit trailing slashes (`/about`, `/sites`, `/submit`) and `dist/sitemap-0.xml` + built canonicals include trailing slashes (`/about/`, `/sites/`, `/submit/`). Changing this carelessly without checking live Vercel redirect behavior can create redirect chains or canonical mismatches.
- **Dirty working tree:** `git status` shows uncommitted edits/deletions in `.codex/` and `AGENTS.md` that must be preserved untouched.

### 5. Open questions
1. **Homepage `<h1>`:** Do you want `<h1>` changed to exact `みらい議会マップ` (moving `全国の地方議会「みらい議会」まとめ…` into the hero lead), or kept as `全国の「みらい議会」マップ・まとめ` to favor broader `まとめ` queries?
2. **`WebSite` `alternateName` & scope:** Should `WebSite` JSON-LD be homepage-only (per Google's Site Names docs, fixing the Tokyo-description leak on subpages), and should `'みらい議会ポータル'` be removed from `alternateName` to avoid colliding with `mirai-gikai-portal.vercel.app`?
3. **`/about/` FAQ & `robots.txt`:** Confirm whether to skip the `/about/` `FAQPage` block and explicit AI-bot `robots.txt` stanzas (Approach A) or include either one (Approach B).
4. **Full handoff vs. direct lightweight pass:** Given the small code scope, confirm whether to run the full Codex pushback/execution/audit loop.

### 6. Assumptions about the code
- `CHECKED` (`src/layouts/Layout.astro`): Emits `<link rel="canonical">`, `og:site_name` (`SITE_TITLE`), `google-site-verification`, default Japanese meta description (~89 chars), and a `WebSite` JSON-LD block on every page using `Layout.astro` with `alternateName` containing `'みらい議会ポータル'` and `description` bound to each page's own description prop.
- `CHECKED` (`src/lib/site.ts`): Defines `SITE_TITLE = 'みらい議会マップ'` and `REPO_URL = 'https://github.com/OchiK/mirai-gikai-map'`.
- `CHECKED` (`src/pages/index.astro`): Renders `<h1>全国の「みらい議会」マップ・まとめ</h1>`, passes `Dataset` JSON-LD via `<Layout jsonLd={[dataset]}>`, and links to `みらい議会＠全国地方議会`.
- `CHECKED` (`src/pages/about.astro`): Already opens with a definition of `みらい議会マップ`, unofficial disclaimer, and explicit distinction from `みらい議会（国会版）`; has no Q&A FAQ section or `FAQPage` JSON-LD.
- `CHECKED` (`src/lib/ai-export.ts`): `buildDataset` already includes `creator: { '@type': 'Organization', name: 'みらい議会マップ（非公式）' }`.
- `CHECKED` (`astro.config.mjs`): Uses `process.env.VERCEL_PROJECT_PRODUCTION_URL` with fallback `https://mirai-gikai-map.vercel.app` (not `VERCEL_URL`) and `@astrojs/sitemap`.
- `CHECKED` (`public/robots.txt`): Contains `User-agent: *`, `Allow: /`, and `Sitemap: https://mirai-gikai-map.vercel.app/sitemap-index.xml`.
- `CHECKED` (`vercel.json`): Sets `"cleanUrls": true` and custom CORS/Content-Type headers for `/api/*`, `/llms.txt`, `/llms-full.txt`; has no `/sitemap.xml` redirect and no explicit `trailingSlash` setting.
- `CHECKED` (`dist/sitemap-0.xml` and `dist/pref/13/index.html`): Built sitemap uses trailing slashes (`/about/`, `/sites/`, `/submit/`, `/pref/01/`–`47/`) with no `<lastmod>`; built `/pref/13/index.html` confirms the `WebSite` JSON-LD carries Tokyo's description.
- `CHECKED` (`tests/pages.test.ts`): Explicitly asserts the current homepage `<h1>`, sitewide `WebSite` JSON-LD on `/`, `/sites`, `/pref/[code]`, `/about`, and `/submit`, the 5-item `alternateName` list, and exactly 1 JSON-LD block on `/about` and `/submit`.
- `CHECKED` (`_handoff.md`): Records that GSC ownership is verified and `sitemap-index.xml` is active.
- `GUESSED` (unverified live/external): Live Vercel HTTP behavior for `/about` vs. `/about/` (status code / redirect target), Vercel AI Bot Protection setting, current GSC Coverage/Performance data, and external site contents (`miraigikai-shinjuku-web.vercel.app`, `mirai-gikai-portal.vercel.app`, `note.com`).

## Framing Check

Baseline at check time: `/Users/ken/antigravity/Mirai_gikai_map`, branch `main`, HEAD `c572d7b61b93b66f48eb0781de1892b589f48421`. Pre-existing dirty files (not ours, must be preserved): ` D .codex/agents/mirai_gikai_map_auditor.toml`, ` D .codex/agents/mirai_gikai_map_builder.toml`, ` D .codex/agents/mirai_gikai_map_checker.toml`, ` M .codex/config.toml`, ` M AGENTS.md`. No untracked files.

- HELD — `Layout.astro`: canonical = `new URL(Astro.url.pathname, siteUrl)`; `og:site_name` = `SITE_TITLE`; `WebSite` block emitted on every page with `description: description` (the page prop) and the 5-item `alternateName` including `みらい議会ポータル`. `url: siteUrl` has no trailing slash (`siteOrigin()` strips it), while `Dataset.url` uses `absolute(origin,'/')` → trailing slash, so the two root URLs disagree today.
- HELD — `site.ts` `SITE_TITLE`, `REPO_URL`.
- HELD — `index.astro` h1, `jsonLd={[dataset]}`, related-project link. Hero lead currently: 「全国各地の地方議会ごとに立ち上がった「みらい議会」サイトを一覧でまとめ…」. Index already computes `national` via `calculateNationalMetrics`.
- HELD — `ai-export.ts` `buildDataset.creator`.
- HELD — `astro.config.mjs`, `public/robots.txt`, `vercel.json`.
- HELD — `dist/pref/13/index.html` WebSite block carries 「東京都の「みらい議会」開設状況です。人口カバー率 24.1%、7 / 62 自治体。」 — the leak is real.
- HELD — `tests/pages.test.ts`: lines 103–131 (home: 2 blocks, WebSite first, exact alternateName array), 133–145 (/sites: 2 blocks, WebSite first), 147–160 (/pref: 2 blocks, WebSite first), 162–169 (/about,/submit: exactly 1 block, WebSite), 242–254 (home title, h1 regex).
- UNCHECKABLE here — `about.astro` opening copy (not re-read in detail; not touched by this plan) and `_handoff.md` GSC claim (operational, not needed).
- RESOLVED (was GUESSED) — Live Vercel behavior, checked with `curl` on 2026-12-18: `/about`, `/about/`, `/sites`, `/sites/`, `/pref/13`, `/pref/13/` all return **200 with no redirect**; `/sitemap.xml` → **404**; `/sitemap-index.xml` → 200. Live `/about` serves `canonical` = `https://mirai-gikai-map.vercel.app/about/`. So canonicals are already consistent (always trailing slash); the only inconsistency is internal hrefs (`/sites`, `/about`, `/submit`, `/pref/${code}`, `/submit?pref=`) pointing at the non-canonical slashless twin. Additional slashless internal links Neon did not list: `SiteCard.astro:27`, `RankingTable.astro:42`, `index.astro:71`, `sites.astro:105`, `Layout.astro:131` (footer), `pref/[code].astro:29` (`ctaHref`).
- UNCHECKABLE — Vercel AI Bot Protection setting, GSC data, external sites. Out of scope.

Approach: **A**, as Neon proposed, with one narrowing on trailing slashes: fix internal hrefs to the canonical trailing-slash form and do **not** add `trailingSlash` to `vercel.json` (both variants already 200 with a correct canonical; adding a platform redirect is untestable locally and changes live routing for `/api/*` neighbours for little gain). Open questions 1–4 go to the user before the spec is written.

### User rulings on open questions (2026-12-18)
1. Homepage `<h1>` becomes exactly `みらい議会マップ`; 全国/まとめ move into the hero lead.
2. `WebSite` JSON-LD becomes homepage-only, with a fixed site-level description; `みらい議会ポータル` is removed from `alternateName` and `Mirai Gikai Map` is added.
3. Skip the `/about/` FAQ / `FAQPage` JSON-LD and explicit AI-bot `robots.txt` stanzas.
4. Run the full conductor loop (Codex pushback → Codex implementation → fresh Opus review).

### Routine decisions made by Opus
- No `publisher`/`Organization` node on `WebSite` (restraint; `Dataset.creator` already names the operator).
- No `trailingSlash` key in `vercel.json` (see Framing Check). Internal links are fixed instead.
- Homepage meta description carries live counts, formatted with `formatPercent` from `metrics.ts` exactly like `/pref/[code]` already does; no arithmetic in the page.
- `/sitemap.xml` uses a Vercel `redirects` entry with `permanent: true` (Vercel answers 308; Google treats 301/308 the same).

## Goal
Implement Approach A on top of `c572d7b`: make the brand name `みらい議会マップ` the unambiguous site signal (homepage `<h1>`, hero lead, homepage meta description, homepage-only `WebSite` JSON-LD with corrected `alternateName` and root URL), stop leaking per-page descriptions into a sitewide `WebSite` block, make `/sitemap.xml` reach the sitemap, and make internal links point to the canonical trailing-slash URLs. Keep the unofficial disclaimer, `metrics.ts` ownership, and all other behavior intact. Exclude GSC/outreach/external repo actions, `/about/` FAQ, `FAQPage`, and `robots.txt` changes. No commits, pushes, or deployments.

## Acceptance Criteria
1. The rendered home page (`/`) contains exactly one `<h1>`, whose text content is exactly `みらい議会マップ`.
2. The home hero lead paragraph (the first `<p>` after the `<h1>` inside `.hero`) begins with `みらい議会マップは` and contains both `全国` and `まとめ` and `非公式`.
3. The home `<title>` is unchanged: `みらい議会マップ | 全国の地方議会サイト一覧・まとめ（非公式）`.
4. The home `<meta name="description">` begins with `みらい議会マップは`, contains `まとめ` and `非公式`, contains the national population coverage rate as rendered by `formatPercent(national.populationCoverageRate)` and the string `${coveredMunicipalitiesCount} / ${totalMunicipalitiesCount} 自治体` from `calculateNationalMetrics`, and its length is between 70 and 120 characters (JS `.length`) with the current data. `og:description` and `twitter:description` equal it.
5. No arithmetic producing a rate, percentage, or rank is added outside `src/lib/metrics.ts` (only calls to `calculateNationalMetrics` / `formatPercent` / existing metric fields).
6. A new exported builder `buildWebSite(origin: string)` in `src/lib/ai-export.ts` returns exactly:
   `{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_TITLE, alternateName: ['Mirai Gikai Map', 'みらい議会まとめ', 'みらい議会 一覧', '全国みらい議会まとめ', '地方版みらい議会まとめ'], url: <origin + '/'>, inLanguage: 'ja', description: <fixed site-level Japanese string that contains みらい議会マップ and 非公式 and does not mention any prefecture> }`.
   No other keys. `url` ends with `/` and equals `Dataset.url`.
7. `alternateName` nowhere in `src/` contains `みらい議会ポータル` (`grep -rn 'みらい議会ポータル' src` returns nothing).
8. `src/layouts/Layout.astro` no longer emits any `WebSite` block itself; it emits only the blocks passed in `jsonLd`. Parsed JSON-LD per page:
   - `/` → exactly 2 blocks: `[buildWebSite(origin), buildDataset(...)]`, in that order, deep-equal.
   - `/sites` → exactly 1 block, deep-equal `buildItemList(...)`.
   - `/pref/[code]` (all 47) → exactly 1 block, deep-equal `buildBreadcrumb(...)`.
   - `/about`, `/submit` → 0 `application/ld+json` blocks.
   - No page other than `/` contains `"@type":"WebSite"`.
9. `vercel.json` stays valid JSON, keeps `cleanUrls: true` and every existing `headers` entry unchanged, and gains a `redirects` array containing exactly one entry `{ "source": "/sitemap.xml", "destination": "/sitemap-index.xml", "permanent": true }`. No `trailingSlash` key is added. A vitest asserts this.
10. Every internal link to an HTML page uses the canonical trailing-slash form: nav (`/`, `/sites/`, `/about/`, `/submit/`), footer `/about/`, `index.astro` `/sites/`, `sites.astro` `/submit/`, `SiteCard.astro` and `RankingTable.astro` `/pref/${code}/`, `pref/[code].astro` `ctaHref` = `/submit/?pref=${code}` (used by both CTA anchors and passed to `MunicipalityMap`), and the national map click handler in `src/components/Map.astro` (~L256) navigates to `/pref/${code}/`. Two-digit codes keep their leading zero (`/pref/01/`). Links to `/llms.txt`, `/llms-full.txt`, `/api/*.json`, `/favicon.svg`, `/og.png` are not changed.
    - Negative check after `pnpm build`: `grep -rhoE 'href="/(sites|about|submit|pref/[0-9]{2})(["?])' dist '--include=*.html'` prints nothing, and `grep -rn '/pref/\${code}`' src/components/Map.astro` shows the trailing-slash form.
    - Positive checks in tests: rendered home contains `href="/sites/"`, `href="/pref/01/"` (ranking) ; rendered `/sites` contains `href="/submit/"` and at least one `href="/pref/NN/"` from SiteCard; rendered `/pref/01/` and `/pref/13/` contain `href="/submit/?pref=01"` / `href="/submit/?pref=13"` exactly (both CTA anchors) and the MunicipalityMap config carries the same `ctaHref`.
11. Inside `nav[aria-label="メインメニュー"]` only: rendering `/` marks exactly ホーム; `/sites/` and `/sites` mark exactly 掲載一覧; `/about/` and `/about` mark exactly このサイトについて; `/submit/` and `/submit` mark exactly 登録申請; `/pref/13/` marks none. The prefecture breadcrumb's own `aria-current="page"` in `pref/[code].astro` is preserved. Covered by tests that extract the main-menu `<nav>` before asserting.
12. Canonical URLs are unchanged, judged on built output: after `pnpm build`, the set of `<link rel="canonical" href>` values across all 51 `dist/**/*.html` equals the set of `<loc>` values in `dist/sitemap-0.xml` (all non-root end in `/`; root = origin + `/`). The existing container canonical test for `/pref/[code]` still passes. Container tests do not need to assert canonicals for slashless request paths.
13. On all 51 built pages the footer `.disclaimer` text equals `DISCLAIMER` exactly and `og:site_name` is `みらい議会マップ`. `public/robots.txt`, `src/pages/about.astro`, `src/pages/llms*.ts`, `src/pages/api/*` show no diff, the only `ai-export.ts` change is the added `buildWebSite`, and the generated `dist/llms.txt`, `dist/llms-full.txt`, `dist/api/coverage.json`, `dist/api/sites.json` have identical SHA-256 hashes to a baseline build taken in Milestone 0 from the same data.
14. `tests/pages.test.ts` assertions that pinned the old contract (old h1 regex at ~L251, the 5-item alternateName with ポータル at ~L110–116, WebSite-first expectations at ~L109/138/154/168, `toHaveLength(2)` for /sites and /pref, `toHaveLength(1)` for /about and /submit, and the `/submit?pref=${code}` expectation at ~L229 for all 47 prefectures) are deliberately updated to the new contract above — not deleted. Each edited assertion still checks something specific.
15. `pnpm validate`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` all pass; build still emits 51 HTML pages.
16. Pre-existing dirty files (`.codex/agents/*.toml` deletions, `.codex/config.toml`, `AGENTS.md`) are untouched: same `git status` lines and identical SHA-256 of `.codex/config.toml` and `AGENTS.md` versus Milestone 0. No commit, push, or deploy.

## Baseline
- Checkout: `/Users/ken/antigravity/Mirai_gikai_map`
- Branch: `main`; commit `c572d7b61b93b66f48eb0781de1892b589f48421`
- Pre-existing dirty (preserve): ` D .codex/agents/mirai_gikai_map_auditor.toml`, ` D .codex/agents/mirai_gikai_map_builder.toml`, ` D .codex/agents/mirai_gikai_map_checker.toml`, ` M .codex/config.toml`, ` M AGENTS.md`. Untracked: this plan file only.

## Target Files
- `src/lib/ai-export.ts` — add `buildWebSite(origin)` (AC 6).
- `src/layouts/Layout.astro` — remove the built-in `WebSite` block; nav/footer hrefs to trailing slash; `aria-current` comparison normalized so it still works (AC 8, 10, 11).
- `src/pages/index.astro` — `<h1>みらい議会マップ</h1>`; new hero lead; pass `description` built from `calculateNationalMetrics` + `formatPercent`; `jsonLd={[buildWebSite(origin), dataset]}`; `/sites/` link (AC 1, 2, 4, 8, 10).
- `src/pages/sites.astro` — `/submit/` link.
- `src/pages/pref/[code].astro` — CTA `/submit/?pref=${code}`.
- `src/components/SiteCard.astro`, `src/components/RankingTable.astro` — `/pref/${code}/`.
- `src/components/Map.astro` — click navigation to `/pref/${code}/`.
- `vercel.json` — `redirects` entry (AC 9).
- `tests/pages.test.ts` — update pinned contract; add aria-current, WebSite-only-on-home, description, h1/lead tests (AC 1–4, 8, 11, 14).
- `tests/ai-export.test.ts` — `buildWebSite` exact-shape test (AC 6).
- A vitest (new `tests/vercel-config.test.ts` or inside an existing file) for AC 9.
- `knowledge/log.md` — one dated entry describing the change (project convention). README only if it states JSON-LD/page facts that became wrong.

## Key Decisions
- `WebSite` built in `ai-export.ts` next to `buildDataset`/`buildItemList`/`buildBreadcrumb` so it is unit-testable and uses the same `absolute(origin,'/')` root URL as `Dataset`. Layout becomes a pure carrier of `jsonLd`.
- Fixed `WebSite.description` (site-level, mentions 非公式); suggested text: 「全国の地方議会ごとに立ち上がった「みらい議会」サイトの開設状況とリンクをまとめた、有志による非公式ポータル「みらい議会マップ」です。」 Codex may adjust wording within AC 6.
- Suggested hero lead: 「みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトの一覧・まとめです（非公式）。開設状況と人口カバー率を地図とランキングで可視化しています。」
- Suggested meta description shape: 「みらい議会マップは、全国の地方議会の「みらい議会」サイトをまとめた非公式ポータルです。人口カバー率 {pct}、{covered} / {total} 自治体。都道府県別ランキングと地図で確認できます。」 Must satisfy AC 4 length bounds.
- Layout default `description` stays as is (used only when a page passes none).
- `alternateName`: brand romanization first, then existing Japanese variants minus ポータル. `みらい議会マップ` itself is `name`, not repeated.
- The header brand span keeps `みらい議会マップ`; duplicate visible text with the new h1 is acceptable.
- Tests compare built JSON-LD against the exported builders (existing pattern), with `productionInput.origin`.

## Milestones
0. Baseline: run the five gates on the untouched tree and record results; record SHA-256 of `.codex/config.toml`, `AGENTS.md`, and of the four generated exports from a baseline `pnpm build`; record the 51-page canonical/sitemap sets. Store scratch output under `.claude/scratch/` (gitignored), not in tracked files.
1. `buildWebSite` + its unit test.
2. Layout stops emitting `WebSite`; index passes it; hero h1/lead/description updated.
3. Internal hrefs to trailing slash + aria-current fix.
4. `vercel.json` redirect + test.
5. `tests/pages.test.ts` contract updates and new assertions.
6. Run all gates, build, AC 10/12/13 checks, page count; update `knowledge/log.md`.
7. Stop. The independent fresh-Opus review is run by the conducting Claude session afterwards; Codex does not spawn reviewers/auditors itself.

## Validation
Prerequisite: dependencies installed (`pnpm install` already done; do not change the lockfile).
```
pnpm validate && pnpm test && pnpm lint && pnpm typecheck && pnpm build
find dist -name '*.html' | wc -l                                   # expect 51
grep -rhoE 'href="/(sites|about|submit|pref/[0-9]{2})(["?])' dist '--include=*.html'; echo "exit=$?"   # expect no lines, exit=1
grep -rl '"@type":"WebSite"' dist '--include=*.html'                # expect only dist/index.html
grep -rn 'みらい議会ポータル' src; echo "exit=$?"                     # expect exit=1
node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8'))"
shasum -a 256 dist/llms.txt dist/llms-full.txt dist/api/coverage.json dist/api/sites.json   # compare with Milestone 0
shasum -a 256 .codex/config.toml AGENTS.md                          # compare with Milestone 0
git status --porcelain
```
For AC 12 and AC 13 (canonical set == sitemap set; disclaimer and og:site_name on all 51 pages), write a small throwaway Node script under `.claude/scratch/` that parses `dist` and exits non-zero on any mismatch; record its output. Grep exit 1 means "no match" (expected), exit 2 means an error.

Live redirect behavior of `/sitemap.xml` can only be checked after a deploy; record it as unverified.

## Scope and Delivery
- In scope: the Target Files above.
- Out of scope: `public/robots.txt`, `about.astro` content, FAQ/`FAQPage`, `trailingSlash` config, `astro.config.mjs`, data files (`data/*`, `public/geo/*`), GSC, external repos, outreach.
- Do not touch `.codex/`, `AGENTS.md`, or other pre-existing dirty files.
- No `git commit`, `git push`, deploy, or `pnpm healthcheck`/`pnpm discover`. The user commits.

## Risks and Assumptions
- Removing `WebSite` from subpages: Google's site-name docs want it on the home page only; no loss expected.
- Slight loss of `まとめ` in `<h1>`; mitigated by `<title>`, lead, meta description, `/sites` h1 `掲載一覧・まとめ`.
- Meta description length depends on live counts; AC 4 bounds leave headroom for digit growth.
- Vercel `redirects` with `cleanUrls: true`: `/sitemap.xml` is not a cleanUrls target (no `.html`), so no conflict expected; verified only post-deploy.
- Astro container tests render with request URLs like `/sites`; for AC 11 tests, render with trailing-slash paths and also verify slashless still marks correctly if the normalization supports both.

## Pushback

**Verdict: NOT READY — 3 BLOCKING and 6 ADVISORY objections.**

Approach A is sound overall. The main problems are an incomplete inventory of affected code and acceptance checks that would either fail unnecessarily or let regressions through.

## BLOCKING

1. **The plan misses an existing test that will fail for all 47 prefectures.**

   - **Evidence:** `tests/pages.test.ts:212–230` explicitly expects `/submit?pref=${code}`. AC 10 changes that URL to `/submit/?pref=${code}`, but AC 14 and the test-file instructions omit this assertion.
   - **Consequence:** An otherwise correct implementation will produce 47 failing test cases.
   - **Suggested change:** Add `tests/pages.test.ts:229` to AC 14. Require an exact assertion on the new CTA `href`, preserving the two-digit prefecture code and query parameter.

2. **The interactive map is missing from the trailing-slash scope.**

   - **Evidence:** `src/components/Map.astro:254–258` navigates through `window.location.href = \`/pref/${code}\``. The file is absent from Target Files (plan lines 117–128). AC 10's HTML grep cannot detect this JavaScript navigation.
   - **Consequence:** Clicking a prefecture on the national map will continue to open the noncanonical URL even when every proposed validation check passes.
   - **Suggested change:** Add `Map.astro` to Target Files and AC 10. Require `/pref/${code}/` for map navigation, with explicit verification for a leading-zero code such as `01` and an ordinary code such as `13`.

3. **The validation commands fail in the project's actual shell.**

   - **Evidence:** Plan lines 157–158 use unquoted `--include=*.html`. I reproduced `zsh:1: no matches found: --include=*.html` in this checkout. Quoting the argument works.
   - **Consequence:** Both checks fail before grep executes. An executor inspecting only stdout could mistake the first failure for a successful absence check. Additionally, grep returns exit code 1 for an expected absence.
   - **Suggested change:** Quote `'--include=*.html'`, prefix commands with `rtk` as required, and distinguish expected no-match status from execution errors. Prefer an assertion-based artifact verifier that exits successfully only when every expected condition holds.

## ADVISORY

4. **The negative link check cannot establish that the correct links exist.**

   - **Evidence:** AC 10 (line 104) only rejects selected slashless patterns. `src/components/SiteCard.astro:25–30`, `src/components/RankingTable.astro:42`, and `src/pages/pref/[code].astro:124,138,204` generate links whose destinations matter. `src/components/MunicipalityMap.astro:183` also consumes the CTA through JavaScript.
   - **Consequence:** Deleted links, wrong prefecture destinations, doubled slashes, or dropped query parameters could pass the grep.
   - **Suggested change:** Supplement the negative check with positive assertions comparing rendered destinations against the expected route and source prefecture code. Verify both ordinary CTA anchors and the municipality-map configuration.

5. **The canonical acceptance criterion conflates container rendering with static output.**

   - **Evidence:** `src/layouts/Layout.astro:29–31` normalizes `currentPath` for navigation but constructs the canonical directly from `Astro.url.pathname`. `tests/pages.test.ts:135,163–164` supplies slashless request paths. AC 12 requires trailing-slash canonicals everywhere.
   - **Consequence:** A new container test using the existing slashless requests would fail even though the static build is correct. Conversely, the existing prefecture-only canonical test cannot establish consistency across all routes.
   - **Suggested change:** Define AC 12 against built HTML. Compare the complete set of 51 canonical URLs with the sitemap locations and expected routes. Test navigation normalization separately with both request forms.

   I independently confirmed that the existing `dist/` contains 51 HTML pages and that its canonical URL set currently matches all 51 sitemap locations.

6. **The proposed navigation test needs to distinguish two navigation regions.**

   - **Evidence:** `src/layouts/Layout.astro:103–115` contains the main navigation. `src/pages/pref/[code].astro:53–58` contains a separate breadcrumb navigation with its own legitimate `aria-current="page"`. AC 11 says `/pref/13/` marks none.
   - **Consequence:** A document-wide assertion for zero current-page markers would fail, or an executor could remove a valid breadcrumb accessibility attribute to satisfy it.
   - **Suggested change:** Scope assertions to `nav[aria-label="メインメニュー"]`. Require exactly one correct current item on the four main routes, zero on prefecture routes, and preservation of the prefecture breadcrumb marker. Make both slash variants mandatory for the main navigation tests.

7. **AC 13 promises output preservation without validating the outputs.**

   - **Evidence:** Plan line 107 proposes `git diff --stat` as evidence that the two LLM text files and JSON APIs remain unchanged. All four endpoints depend on `src/lib/ai-export.ts`, which is explicitly being modified. The exact disclaimer assertion currently covers only the homepage (`tests/pages.test.ts:103–106`). The prefecture test checks a substring (`:230`).
   - **Consequence:** A shared-helper regression could change generated exports without changing endpoint source files. A missing disclaimer or incorrect `og:site_name` on another route could also escape detection.
   - **Suggested change:** Compare before-and-after hashes of all four generated exports under identical build inputs. Check the exact footer disclaimer and `og:site_name` across all 51 built pages.

8. **The retained `alternateName` values deserve a stronger justification against the branding goal.**

   - **Evidence:** AC 6 and Key Decisions (lines 94 and 136) retain `みらい議会 一覧`, `全国みらい議会まとめ`, and `地方版みらい議会まとめ`. [Google's site-name documentation](https://developers.google.com/search/docs/appearance/site-names) describes `alternateName` as alternative names Google may select when the preferred name is unavailable.
   - **Consequence:** Generic search phrases remain eligible alternative display names, which weakens the stated objective of establishing an unambiguous brand.
   - **Suggested change:** Reconsider whether these are genuine alternative names. My preference is to retain `Mirai Gikai Map` and any independently established Japanese aliases, while preserving descriptive keywords in visible copy and metadata. This requires a plan ruling because AC 6 currently fixes the exact array.

9. **The milestones omit a reproducible baseline and an explicit independent-review gate.**

   - **Evidence:** Plan lines 140–161 begin implementation immediately and end with validation and logging. Line 76 records a user ruling for a fresh review. `AGENTS.md:15–21` and `CLAUDE.md:31–42` establish baseline, preservation, implementation, and independent-verification responsibilities. `git status --porcelain` cannot establish that already-modified files retained their original contents.
   - **Consequence:** Pre-existing failures could be attributed to this change, protected files could be altered without changing their Git status, and the agreed review loop could be omitted.
   - **Suggested change:** Add milestone 0 for baseline gates, protected-file hashes, generated-output evidence and route inventory. Add a final independent-review milestone covering every acceptance criterion and any Changes from Plan. Explicitly distinguish the requested fresh Opus review from Codex's configured Auditor role.

## Review boundary

I confirmed the stated branch, commit, dirty-file inventory, existing JSON-LD structure, metrics interfaces, layout behavior, relevant tests and existing build artifacts.

The review was read-only. **No files were edited, no builds or test suites were run, and no deployment or live routing verification was performed.** The working-tree status remained unchanged.
## Pushback Response

1. ACCEPTED — AC 14 now names the `/submit?pref=${code}` expectation (~L229); AC 10 requires exact positive assertions on `/submit/?pref=NN` for both CTA anchors and the MunicipalityMap config.
2. ACCEPTED — `src/components/Map.astro` added to Target Files and AC 10 (click navigation to `/pref/${code}/`).
3. ACCEPTED (quoting and exit-code semantics) — Validation now quotes `'--include=*.html'` and states grep exit 1 = expected no-match, 2 = error; AC 12/13 use a throwaway scratch verifier that exits non-zero on mismatch. The `rtk` prefix is Codex's own global shell convention, not a plan requirement; Codex may apply it.
4. ACCEPTED — AC 10 adds positive rendered-href assertions (nav, ranking, SiteCard, CTAs incl. leading-zero `01` and `13`, MunicipalityMap `ctaHref`).
5. ACCEPTED — AC 12 is now judged on built output (51 canonicals == sitemap `<loc>` set); container tests need not assert canonicals for slashless requests.
6. ACCEPTED — AC 11 scoped to `nav[aria-label="メインメニュー"]`, both slash variants required, breadcrumb `aria-current` preserved.
7. ACCEPTED — AC 13 now requires disclaimer + `og:site_name` on all 51 built pages and identical SHA-256 of the four generated exports versus a Milestone 0 baseline build.
8. REJECTED — The user explicitly ruled on `alternateName` (drop `みらい議会ポータル`, add `Mirai Gikai Map`, keep the rest; see "User rulings" #2). Reopening which generic aliases stay is a product decision outside this pass; Opus will surface it to the user as a possible follow-up rather than change AC 6.
9. ACCEPTED — Milestone 0 (baseline gates, protected-file hashes, export hashes, canonical/sitemap inventory) and Milestone 7 (stop; fresh-Opus review is run by the conducting session, Codex spawns no reviewer/auditor) added; AC 16 now uses hashes, not only `git status`.

## Changes from Plan

- **Milestone order.** Milestones 1 and 4 paired the new builder and redirect with their tests. The related source and configuration edits were made together, followed by the associated tests, so the test changes could target the complete rendered behavior. This affected the eight source files, `vercel.json`, and the three test files listed below. The baseline preceded all edits, and final validation covered the same acceptance criteria.

## Execution Evidence

### Checkout and files

- Checkout `/Users/ken/antigravity/Mirai_gikai_map`, branch `main`. Starting commit `c572d7b61b93b66f48eb0781de1892b589f48421`. Ending commit after Fix Round 1 `c572d7b61b93b66f48eb0781de1892b589f48421`. The changes remain unstaged in the working tree, as required by Scope and Delivery.
- Baseline `git status --porcelain` listed exactly the five protected changes below and `?? implementation_plan-20261218-seo-brand.md`. The staged diff was empty. The baseline status, staged and unstaged diffs, and original plan snapshot are in `.claude/scratch/seo-brand-20261218/`.
- All task-edited repository files appear below as unstaged modifications or untracked files. The plan was already untracked. `tests/vercel-config.test.ts` is the new test file allowed by Target Files. README contained no affected structured-data or sitemap claims.
- Fix Round 1 touched only `src/pages/index.astro`, `knowledge/log.md`, and `implementation_plan-20261218-seo-brand.md`. The full task inventory below also includes the earlier implementation files. Round 1 scratch evidence is in `.claude/scratch/seo-brand-20261218/fix-round-1/`.
- Scratch files under `.claude/scratch/seo-brand-20261218/` include `branch.txt`, `head.txt`, `plan-before.md`, `verify-dist.mjs`, `baseline-{status.txt,staged.diff,unstaged.diff,gates.txt,data.sha256,exports.sha256,protected.sha256,routes.json}`, `baseline-{validate,test,lint,typecheck,build}.log`, `final-{test,lint,typecheck,build}.log`, `final-routes.json`, `test-diagnostic.log`, and `test-preflight.log`. Validation regenerated ignored `dist/` and Astro build caches.

Final `rtk proxy git status --porcelain` returned exit 0. The five protected lines match the baseline. `rtk proxy git diff --cached --exit-code` also returned 0.

```text
 D .codex/agents/mirai_gikai_map_auditor.toml
 D .codex/agents/mirai_gikai_map_builder.toml
 D .codex/agents/mirai_gikai_map_checker.toml
 M .codex/config.toml
 M AGENTS.md
 M knowledge/log.md
 M src/components/Map.astro
 M src/components/RankingTable.astro
 M src/components/SiteCard.astro
 M src/layouts/Layout.astro
 M src/lib/ai-export.ts
 M src/pages/index.astro
 M src/pages/pref/[code].astro
 M src/pages/sites.astro
 M tests/ai-export.test.ts
 M tests/pages.test.ts
 M vercel.json
?? implementation_plan-20261218-seo-brand.md
?? tests/vercel-config.test.ts
```

### Baseline and implementation gates before Review Round 1

| Command | Baseline on untouched checkout | Final |
| --- | --- | --- |
| `rtk pnpm validate` | Initial sandboxed `rtk proxy pnpm validate` exited 1 with `listen EPERM` on the local `tsx` IPC socket. Approved rerun exited 0 with 67 sites checked. | Approved run exited 0 with 67 sites checked. |
| `rtk proxy pnpm test` | Exit 0, 230 tests in 8 files. | Exit 0, 240 tests in 9 files. |
| `rtk proxy pnpm lint` | Exit 0, 44 files checked. | Exit 0, 45 files checked. |
| `rtk proxy pnpm typecheck` | Exit 0, zero Astro diagnostics across 36 files and `tsc --noEmit` succeeded. | Exit 0, zero Astro diagnostics across 37 files and `tsc --noEmit` succeeded. |
| `rtk proxy pnpm build` | Exit 0, 51 HTML pages and sitemap generated. | Exit 0, 51 HTML pages and sitemap generated. |

Final gates ran in the listed order. Both builds reported the existing Vite warning for a minified chunk larger than 500 kB. During preflight, tests caught a malformed assertion regex and incorrect assumptions about rendered HTML. Lint flagged formatting in two files. These were fixed before the final runs. The final hero assertion also checks the literal paragraph opening without trimming leading whitespace.

### Built output and preservation before Review Round 1

| Command | Result |
| --- | --- |
| `rtk proxy find dist -name '*.html' \| rtk proxy wc -l` | Exit 0, 51. |
| `rtk proxy grep -rhoE 'href="/(sites\|about\|submit\|pref/[0-9]{2})(["?])' dist '--include=*.html'` | Exit 1, expected no slashless href matches. |
| `rtk proxy grep -rl '"@type":"WebSite"' dist '--include=*.html'` | Exit 0, `dist/index.html` only. |
| `rtk proxy grep -rn 'みらい議会ポータル' src` | Exit 1, expected no matches. |
| `rtk proxy node -e "JSON.parse(require('fs').readFileSync('vercel.json','utf8'))"` | Exit 0. The config test pins the exact redirect and original headers, `cleanUrls`, and absence of `trailingSlash`. |
| `rtk proxy shasum -a 256 dist/llms.txt dist/llms-full.txt dist/api/coverage.json dist/api/sites.json` | Exit 0. The four output hashes match the baseline. |
| `rtk proxy shasum -a 256 .codex/config.toml AGENTS.md` | Exit 0. Both hashes match the baseline. |
| `rtk proxy shasum -a 256 --check` against `baseline-exports.sha256`, `baseline-protected.sha256`, and `baseline-data.sha256` | All three commands exited 0. The four exports, two protected files, and three build input data files matched. |
| `rtk proxy node --import tsx .claude/scratch/seo-brand-20261218/verify-dist.mjs baseline` and the same command with `final` | Both exited 0. Canonicals and sitemap locations match across all 51 pages and match the baseline. Every page has the exact footer disclaimer and Open Graph site name. Final mode checked the hero opening, 91-character meta description, structured-data placement, and trailing-slash HTML links. |
| `rtk proxy cmp .claude/scratch/seo-brand-20261218/baseline-routes.json .claude/scratch/seo-brand-20261218/final-routes.json` | Exit 0, identical canonical and sitemap inventories. |
| `rtk proxy git diff --check` | Exit 0. Inspected the source, configuration, tests, and knowledge log changes. |
| `rtk proxy git diff --exit-code -- public/robots.txt src/pages/about.astro 'src/pages/llms*.ts' src/pages/api astro.config.mjs data public/geo pnpm-lock.yaml` | Exit 0, no diff. The only change in `ai-export.ts` is the `buildWebSite` addition. The page uses the existing metrics and formatting calls. |

The literal AC 10 pattern with the closing backtick directly after the code looks for the old path. The positive source check included the new slash.

```text
rtk proxy grep -rnF '/pref/${code}`' src/components/Map.astro
# Exit 1, no matches.
rtk proxy grep -rnF '/pref/${code}/`' src/components/Map.astro
# Exit 0, the canonical navigation assignment is at line 257.
```

The scratch verifier exercised the source click callback with stubbed browser objects, actual geography properties, and the built map configuration. It asserted `/pref/01/` and `/pref/13/`, including the leading zero. Vitest checked rendered navigation and current-page markers, the ranking and SiteCard destinations, exact registration links, and the matching MunicipalityMap configuration on all 47 prefecture pages. A browser map interaction was not exercised.

### Validation after Fix Round 1

- `pnpm validate`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` all exited 0. Validation checked 67 sites, Vitest passed 240 tests in 9 files, lint checked 45 files, and Astro reported zero diagnostics across 37 files. The build emitted 51 HTML pages and both sitemap files. Vite repeated the existing warning about a minified chunk larger than 500 kB.
- Counted 51 HTML files. The slashless-link and removed-alias greps each exited 1 with no matches. The `WebSite` grep found only `dist/index.html`. `vercel.json` parsed successfully and the map destination still includes the canonical trailing slash.
- The scratch verifier passed on all 51 pages. Canonical and sitemap inventories matched Milestone 0, with exact footer disclaimers and Open Graph site names throughout. It also checked internal links, JSON-LD placement, and the map callback with stubbed browser objects. The built homepage description is now 94 characters, contains `57 / 1741 自治体で開設。`, and matches `og:description` and `twitter:description`.
- The four public export hashes, the three data input hashes, and both protected file hashes matched Milestone 0. Git status matched the pre-fix inventory, the staged diff was empty, and `git diff --check` passed. The excluded source and data paths had no diff.

### Delivery limits

Local implementation and validation are complete. No commit, push, deployment, health check, discovery, Search Console action, or external repository work was performed. The live `/sitemap.xml` response remains unverified until deployment. The fresh Opus review belongs to the conducting session under Milestone 7.

## Review Round 1

Reviewer: fresh Opus general-purpose subagent (did not plan or implement).

**Verdict: PASS WITH CONCERNS.** All 16 acceptance criteria hold on the reviewer's own runs. The concerns are three minor items (a log-format deviation and two small Japanese copy issues) plus checks that can't be done locally.

### What was checked
- Repo state: branch `main`, HEAD `c572d7b61b93b66f48eb0781de1892b589f48421`. Nothing staged, no commits.
- Pre-existing dirty files (`.codex/agents/*.toml` deletions, `.codex/config.toml`, `AGENTS.md`) unchanged; SHA-256 matches the implementer's baseline (`8ef61a2e…`, `1d825a9c…`). Excluded from the review.
- Diff reviewed: all 12 task files (8 source, `vercel.json`, 2 test files incl. new `tests/vercel-config.test.ts`, `knowledge/log.md`).
- Independent baseline: HEAD exported with `git archive` into the reviewer's scratchpad, built there, compared with the working-tree build, copy deleted. Nothing in the repo changed.

### Gates (run by the reviewer)
| Command | Result |
| --- | --- |
| `pnpm validate` | exit 0, 67 sites |
| `pnpm test` | 9 files, 240 tests passed |
| `pnpm lint` | 45 files, clean |
| `pnpm typecheck` | 0 errors, 0 warnings, 0 hints |
| `pnpm build` | 51 pages built |

No environment problems. healthcheck/discover not run.

### Findings (most severe first; nothing critical or major)
1. **Minor: log entry format.** `knowledge/log.md:7-10` uses plain bullets; earlier entries use `**Action**:` / `**Files**:` fields (see the 2026-12-17 entry). Fix: rewrite with those fields and list the 12 touched files.
2. **Minor (copy): hero lead.** `src/pages/index.astro:47` 「…サイトの一覧・まとめです（非公式）。」 — the bracketed note after です reads like an afterthought. Suggested: 「みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトをまとめた、有志による非公式の一覧です。開設状況と人口カバー率を地図とランキングで可視化しています。」 (still satisfies AC2).
3. **Minor (copy): meta description fragment.** `src/pages/index.astro:32` renders 「人口カバー率 12.3%、57 / 1741 自治体。」; "57 / 1741 自治体" doesn't say what is counted. Matches existing `/pref/[code]` style, so optional. Possible fix: 「…57 / 1741 自治体で開設。」 (keeps AC4 substring and length bounds).
4. **Not verifiable locally (expected):** live 308 for `/sitemap.xml` needs a deploy; map click not tested in a browser — source check: `Map.astro:257` sends to `/pref/${code}/`, and `pref_code` in `public/geo/prefectures.topojson` is a string (`"01"`), so the leading zero is kept.
5. **Open product question:** alternateName still includes generic phrases (`みらい議会 一覧`, `全国みらい議会まとめ`, `地方版みらい議会まとめ`); pushback #8 was rejected under the user's ruling. Raise with the user as a follow-up.

Other Japanese copy is natural, accurate and clearly unofficial (h1 「みらい議会マップ」; WebSite description 「みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトの開設状況とリンクをまとめた、有志による非公式ポータルです。」).

**Deviations:** the only recorded one (milestone order) had no effect. HTML diff of HEAD build vs new build found nothing unrecorded: only home meta/og/twitter descriptions, the WebSite block (home only), h1 and lead, and trailing-slash links changed. Canonical URLs byte-identical between builds.

### Acceptance criteria
| AC | Evidence | Result |
| --- | --- | --- |
| 1 | Single h1 「みらい議会マップ」 (`<h1>{SITE_TITLE}</h1>`); test asserts one h1 | PASS |
| 2 | Lead starts 「みらい議会マップは」, contains 全国, まとめ, 非公式 | PASS |
| 3 | `<title>` unchanged in HTML diff and asserted in a test | PASS |
| 4 | Description 91 chars, starts みらい議会マップは, contains 12.3% and 「57 / 1741 自治体」; og/twitter identical | PASS |
| 5 | `index.astro` only calls `calculateNationalMetrics`/`formatPercent`; no new arithmetic | PASS |
| 6 | `ai-export.ts:192-209` exact keys; `url` = `absolute(origin,'/')`; exact-equality test incl. equals `Dataset.url`; no prefecture in description | PASS |
| 7 | `grep -rn 'みらい議会ポータル' src` exit 1 | PASS |
| 8 | JSON-LD blocks 2 / 1 / 1×47 / 0 / 0; only `dist/index.html` has WebSite; tests compare against builders | PASS |
| 9 | `vercel.json` adds only `redirects`; no `trailingSlash`; `vercel-config.test.ts` pins redirect, headers, `cleanUrls` | PASS |
| 10 | Slashless-link grep on dist exit 1; positive tests for nav, `/pref/01/`, SiteCard, `/submit/`, CTA for all 47, `MunicipalityMap ctaHref`; `Map.astro:257` trailing slash | PASS |
| 11 | Main-menu-only tests, both slash forms; `/pref/13/` keeps breadcrumb `aria-current` | PASS |
| 12 | Canonical set == sitemap set on 51 pages; identical to HEAD build | PASS |
| 13 | Disclaimer and `og:site_name` exact on 51 pages; four export hashes match independent HEAD build; no diff in robots/about/llms/api/astro.config/data/lockfile | PASS |
| 14 | Old assertions updated, not deleted | PASS |
| 15 | Five gates pass; 51 pages | PASS |
| 16 | Pre-existing dirty files same status and hashes; nothing staged/committed | PASS |

## Fix Round 1

1. **FIXED** — Rewrote the 2026-12-18 entry in `knowledge/log.md` using the existing **Action** and **Files** fields. The file list covers all 12 implementation paths, the log itself, and this plan. Checked the list against Git status after excluding the five protected baseline paths. `git diff --check` passed.
2. **FIXED** — Used the reviewer's suggested hero lead in `src/pages/index.astro`, describing the site as a volunteer-run unofficial directory. The existing page test and built-output check passed AC 2. The lead begins with `みらい議会マップは` and contains `全国`, `まとめ`, and `非公式`.
3. **FIXED** — Added `で開設` to the metrics-derived municipality count in `src/pages/index.astro`. The built description contains `57 / 1741 自治体で開設。` and is 94 characters within AC 4's 70–120 bounds. The built Open Graph and Twitter descriptions match. The existing page test checks the required substring, length bounds, and metadata equality, and passed unchanged.

All five validation commands and the built-output and preservation checks passed as recorded in Execution Evidence. The live redirect and map interaction in a browser remain unverified.

## Review Round 2

Reviewer: same Opus review subagent as Round 1, re-checking Fix Round 1 only.

**Verdict: PASS.** All three findings in Fix Round 1 are fixed and nothing regressed. None were disputed. Findings 4 (deploy/browser checks) and 5 (user product decision) were out of scope for this round.

1. **Log format: FIXED.** `knowledge/log.md:7-10` now uses `**Action**:` / `**Files**:` plus `**Delivery**:`. Files list matches the 12 task paths in `git status` plus the log and the plan. `git diff --check` exits 0.
2. **Hero lead: FIXED.** `src/pages/index.astro:47`: 「みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトをまとめた、有志による非公式の一覧です。開設状況と人口カバー率を地図とランキングで可視化しています。」 Natural, clearly unofficial; AC 2 holds on the built page. Caveat: まとめ now appears only in the verb まとめた; still meets AC 2 as written, and the noun remains in `<title>`, meta description and the `/sites` h1.
3. **Meta description: FIXED.** Built: 「みらい議会マップは、全国の地方議会の「みらい議会」サイトをまとめた非公式ポータルです。人口カバー率 12.3%、57 / 1741 自治体で開設。都道府県別ランキングと地図で確認できます。」 94 chars; og/twitter identical; contains `formatPercent` value and 「57 / 1741 自治体」; AC 4 holds; no new arithmetic.

| Check | Result |
| --- | --- |
| `pnpm test` | 9 files, 240 passed |
| `pnpm lint` | clean |
| `pnpm typecheck` | 0 errors |
| `pnpm build` | 51 pages |
| Slashless internal links in `dist` | none (grep exit 1) |
| Test files | untouched this round |
| Pre-existing dirty files | same status lines; hashes unchanged (`8ef61a2e…`, `1d825a9c…`) |
| Staging/commits | none |
