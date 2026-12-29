# Implementation Plan: Scale-to-245 UX, Coverage Clarity, and Municipality Finder (2026-12-29)

## Request

Synthesize the 2026-12-29 UI/UX and content assessment (reviewed across Antigravity, Claude, and Codex) into a concrete implementation plan for the post-245-site state of みらい議会マップ. Prioritize coverage accuracy/transparency, a homepage municipality finder, directory filtering with shareable URLs, recalibrated national map scales, batch-aware recent additions, and mobile ranking access to municipal coverage. No commits, pushes, or deployments without explicit authorization.

## Framing

### 1. What the problem really is
The portal UI was originally designed when the registry held ~20–30 sites. After the 2026-12-27 batch added 164 municipal sites (bringing the registry to 245 entries across 239 unique covered assemblies, with 5 prefectures at 73–100% coverage and 157 entries linked to repos under a single GitHub account), two distinct problems emerged:

1. **Visitors can misread what "coverage" and "unlisted" mean.**
   - 215 of 245 entries have no displayed operator (`operator` / `operator_x`), and 157 of 245 link to repositories under one GitHub account (`Mihoko311`, including 154 of 164 added on 2026-12-27). Without a neutral note explaining that one operator may run multiple sites—and without marking blank operator fields—a 100% prefecture (e.g., 静岡県 35/35) can be misread as 35 independent local teams.
   - `松川村` (`matsukawa-mura`, `status: active`, `counts_for_coverage: false`) is listed as `稼働中` with no exclusion badge on its card, yet appears gray on the Nagano map and under 「まだない市区町村」. Stopped sites (`川崎市`, `東広島市`) are similarly conflated with unlisted municipalities on the map and uncovered list.
   - `静岡県` (35/35, 100% covered) renders an empty `<details><summary>0 市区町村の一覧を表示</summary><ul></ul></details>` accordion.
   - First-time visitors arriving on `/` or `/about/` are never told in one plain sentence what a 「みらい議会」 site actually offers residents.

2. **Finding a municipality and reading the 245-site visualizations no longer scale cleanly.**
   - Residents landing on `/` have no way to search their own municipality directly; searching any of the 1,507 uncovered municipalities on `/sites/` hits a dead-end `"条件に合うサイトはありません。"` with no link to the prefecture page or registration CTA.
   - `/sites/` (245 cards) lacks a prefecture filter (specified in `PLAN.md`), lacks a `停止` (`dead`) status filter chip despite rendering 3 `dead` sites, and drops all filter state on reload or Back navigation.
   - On `/`, the national choropleth color ramp saturates at 40% population coverage (clamping 11 of 25 covered prefectures—山形県 42.4% through 静岡県 100.0%—to the identical maximum color) and 20% municipal coverage (clamping all 5 leading prefectures while 20 of 25 covered prefectures sit at ≤11.9%).
   - "最近追加されたサイト" on `/` displays five villages in 奈良県 from the tail of `data/sites.yaml`, obscuring the 7-prefecture, 164-site 2026-12-27 addition.
   - On mobile (`< 640px`), `RankingTable.astro` hides both `自治体数カバー率` and `都道府県議会`, leaving mobile users with no table access to municipal coverage even when the map above switches to that metric.

### 2. What matters most
1. **Accurate, neutral wording without overclaiming:** Repository ownership alone does not prove who operates a site. Keep all new copy descriptive and verifiable:
   - Blank operator fallback: `運営者情報の掲載なし` (not `運営者未確認`).
   - Coverage metric note: `カバー率は、集計対象の掲載サイトがある市区町村をもとに算出しています。同じ運営者が複数のサイトを運営する場合があります。`
2. **Strict `src/lib/metrics.ts` ownership:** Per `CLAUDE.md`, all coverage math, listing-state classification, and batch/recent-addition aggregation belong in `src/lib/metrics.ts` and must be unit-tested. `.astro` pages and components only consume pre-computed structures and formatted labels.
3. **Zero regression on protected data, routes, SEO contracts, and disclaimer:**
   - Do not touch `data/sites.yaml`, `data/status.json`, `data/municipalities.csv`, `data/candidates.json`, `public/geo/*`, `public/og.*`, `vercel.json`, or `astro.config.mjs`.
   - Preserve exact 51 static HTML routes, trailing-slash canonicals, JSON-LD blocks, public API/llms exports, and footer disclaimer.

### 3. Scope Decisions (Synthesized from Antigravity, Claude, and Codex Reviews)

**In scope (this plan):**
1. **Coverage accuracy, listing states, and copy clarity** (`metrics.ts`, `site.ts`, `SiteCard.astro`, `index.astro`, `about.astro`, `pref/[code].astro`, `MunicipalityMap.astro`).
2. **Homepage municipality finder** (`MunicipalityFinder.astro` embedded in `index.astro`, searching all 1,741 municipalities with prefecture disambiguation for the 25 shared names and consistent listing states).
3. **`/sites/` directory filters and shareable URLs** (`sites.astro`: prefecture `<select>`, `停止` chip, URL query sync for `q` / `pref` / `level` / `status`, and helpful zero-match guidance).
4. **National map uneven color ramps + numeric ticks** (`Map.astro`: separate 6-stop uneven scales for population and municipal coverage, avoiding `#2aa693`).
5. **Batch-aware recent additions** (`metrics.ts` + `index.astro`: summary line `2026年12月27日掲載分：7都道府県、164サイト…` plus cross-prefecture sample cards).
6. **Mobile access to municipal coverage in the ranking table** (`RankingTable.astro`: mobile metric switcher + compact prefectural-assembly indicator).

**Explicitly deferred (not in this plan):**
- **Prefecture-page list/card merge:** Cards and the covered-municipality list currently carry different data (stopped/excluded/prefectural cards vs. municipality population). Defer merging until a dedicated layout pass.
- **Phone tap-to-popup on the national map:** `PLAN.md` §8 specifies `"Tap or click a prefecture to open its page."` Keep direct navigation unless `PLAN.md` is explicitly amended.
- **Kagoshima (`46`) `ISLAND_VIEWS` jump buttons:** Real framing improvement (lat span 5.29°), deferred to a small follow-up.
- **Dynamic per-prefecture OGP cards (Phase 5):** Defer until operator transparency copy is live. (Note: static `/og.png` is already wired in `Layout.astro`.)

**Explicitly skipped:**
- **`added_on` cumulative growth chart:** Records registry import dates rather than site launch dates; would mislead by showing a 164-site single-day spike.

---

## Goal

Deliver the six in-scope UX and clarity improvements cleanly across `src/` and `tests/`, keeping all 51 routes, public exports, SEO contracts, and `CLAUDE.md` safeguards intact, verified by all five repository gates plus unit/container tests.

## Baseline

- **Checkout:** `/Users/ken/antigravity/Mirai_gikai_map`, branch `main`
- **Commit:** `a225cfa` (`feat(data): add 164 local sites and triage discovery batch`)
- **Working tree:** Clean before creating this plan file (`git status --short --untracked-files=all` empty).
- **Verified dataset snapshot:**
  - 245 registered sites: 241 `active` (240 coverage-counting + 1 excluded `matsukawa-mura`), 1 `stale` (`nara-pref`), 3 `dead` (`kanagawa-pref`, `kawasaki-shi`, `higashihiroshima-shi`).
  - 239 unique covered assemblies: 5/47 prefectural + 234/1,741 municipal (13.4%, 1,507 uncovered) across 25/47 prefectures; 27.8% population coverage.
  - 2026-12-27 batch: 164 sites across 7 prefectures (愛知県 51, 奈良県 37, 静岡県 35, 宮城県 27, 神奈川県 9, 岐阜県 4, 兵庫県 1).
  - 25 duplicate municipality names across the 1,741 municipalities (e.g., 伊達市 in 北海道 & 福島県, 清水町 in 北海道 & 静岡県).

---

## Target Files & Detailed Changes

### 1. `src/lib/metrics.ts`
Add pure, unit-tested helpers and types (no side effects, no breaking changes to existing exports):
- `export type MunicipalityListingState = 'covered' | 'excluded' | 'inactive' | 'unlisted';`
- `export function getMunicipalityListingState(sites: SiteEntry[]): MunicipalityListingState`:
  - Returns `'covered'` if any site satisfies `countsTowardCoverageNow(s)`.
  - Else returns `'excluded'` if any site has `isCoveredStatus(s.status) && !s.countsForCoverage`.
  - Else returns `'inactive'` if `sites.length > 0` (`dead` or `building`).
  - Else returns `'unlisted'`.
- Extend `MunicipalityCoverage` with `listingState: MunicipalityListingState` (computed in `calculatePrefectureDetail` via `getMunicipalityListingState(muniSites)` while keeping `covered: boolean` unchanged).
- Add `export interface MunicipalityFinderItem` and `export function buildMunicipalityFinderData(sites: SiteEntry[], municipalities: Municipality[]): MunicipalityFinderItem[]`:
  - Iterates all 1,741 non-prefecture municipalities (`onlyMunicipal(municipalities)`), sorted by `code5`.
  - Each item includes `code5`, `prefCode`, `prefName`, `name`, `listingState`, and `sites` (municipal sites for that `code5`, with `name`, `url`, `status`, `countsForCoverage`).
- Add `export interface RecentAdditionsSummary` and `export function summarizeRecentAdditions(sites: SiteEntry[], municipalities: Municipality[], limit = 5): RecentAdditionsSummary`:
  - Finds `latestAddedOn` (newest `addedOn`), `latestBatchCount`, `latestBatchPrefectureCount`, and `latestBatchBreakdown` (`{ prefCode, prefName, count }[]` sorted by `count desc, prefCode asc`).
  - Selects `featuredSites`: up to `limit` sites, prioritizing the newest `addedOn` date(s) and round-robin selecting across distinct prefectures (so a multi-prefecture batch shows a cross-prefecture sample rather than 5 entries from one prefecture), breaking ties deterministically by latest file order within each prefecture.
- Add `export function countSitesByPrefecture(sites: SiteEntry[], municipalities: Municipality[]): { prefCode: string; prefName: string; count: number }[]` for the `/sites/` prefecture `<select>` filter (ordered by `prefCode asc`, returning only prefectures with `count > 0`).

### 2. `src/lib/site.ts`
Add shared UI labels and copy constants (no coverage math):
- `export const LISTING_STATE_LABELS = { covered: '集計対象の掲載あり', excluded: '掲載あり（集計対象外）', inactive: '掲載あり（停止・準備中）', unlisted: '掲載なし' } as const;`
- `export const COVERAGE_OPERATOR_NOTE = 'カバー率は、集計対象の掲載サイトがある市区町村をもとに算出しています。同じ運営者が複数のサイトを運営する場合があります。';`
- `export const OPERATOR_UNLISTED_LABEL = '運営者情報の掲載なし';`
- `export const EXCLUDED_BADGE_LABEL = '集計対象外';`

### 3. `src/components/SiteCard.astro`
- When `!site.countsForCoverage`, render `<span class="badge badge-excluded">{EXCLUDED_BADGE_LABEL}</span>` inside `.site-badges` (after level and status badges). Add `.badge-excluded` styling in `Layout.astro` (or `SiteCard.astro`) using `--color-neutral-bg` / `--color-neutral-text` or distinct border so it reads clearly in light and dark modes.
- For the operator line in `.site-links`: always render `運営：`:
  - If `site.operator` or `site.operatorX` exists: keep existing rendering.
  - Otherwise: render `<li class="site-operator">運営：{OPERATOR_UNLISTED_LABEL}</li>`.
- **Do NOT alter** `<h3 class="site-name">` or `<a class="pref-link" href="/pref/${prefCode}/">` (pinned by `tests/pages.test.ts`).

### 4. `src/pages/index.astro` & `src/components/MunicipalityFinder.astro` (new component)
- **Hero copy (`src/pages/index.astro`):**
  - Keep `<h1>{SITE_TITLE}</h1>` unchanged.
  - Update hero `<p>` to explain what 「みらい議会」 sites are while preserving the `tests/pages.test.ts` contract (`/^みらい議会マップは/`, containing `全国`, `まとめ`, `非公式`):
    `みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイト（議会の議案や審議内容をわかりやすく見られる有志のサイト）をまとめた、非公式の一覧です。開設状況と人口カバー率を地図とランキングで可視化しています。`
- **Metric note (`src/pages/index.astro`):**
  - Directly below `<MetricCards metrics={national} />` (next to the `掲載データ更新日` line), render `<p class="metric-disclaimer">{COVERAGE_OPERATOR_NOTE}</p>`.
  - Keep exact `掲載データ更新日：<time datetime={registryUpdatedOn}>{formatRegistryDate(registryUpdatedOn)}</time>` markup intact (pinned by `tests/pages.test.ts`).
- **Homepage Municipality Finder (`src/components/MunicipalityFinder.astro`):**
  - Place in a clean card section on `index.astro` (between the metric summary/date and the national map, or directly under the hero so residents can look up their municipality immediately without scrolling past the map).
  - Embed compact precomputed JSON from `buildMunicipalityFinderData(sites, municipalities)` (using a compact dictionary for prefecture names + code5-keyed sites to keep HTML size lean, ~50 KB raw / ~12 KB gzipped).
  - Client-side behavior:
    - `<input type="search">` labeled `自分の市区町村を探す` with placeholder `例：新宿区、伊達市、松川村`.
    - Splits query on half/full-width whitespace; matches case-insensitively against `${prefName} ${name}` (and `code5` if a 5-digit code is typed).
    - Shows up to 12 matches (with `ほか N 件。都道府県名も入力して絞り込めます。` when truncated) in an `aria-live="polite"` region.
    - Every match displays `{prefName} {name}` (disambiguating all 25 duplicate municipality names) and a status badge from `LISTING_STATE_LABELS`:
      - `covered`: direct external site link(s) + `<a href="/pref/${prefCode}/">{prefName}の状況</a>`.
      - `excluded` / `inactive`: site link(s) with status/exclusion tag + `<a href="/pref/${prefCode}/">{prefName}の状況</a>` + `<a href="/submit/?pref=${prefCode}">登録申請</a>`.
      - `unlisted`: `"まだ掲載されていません"` + `<a href="/pref/${prefCode}/">{prefName}の状況</a>` + `<a href="/submit/?pref=${prefCode}">この自治体のサイトを登録申請</a>`.
    - Uses DOM APIs (`createElement` / `textContent`) rather than `innerHTML` so names/URLs are never parsed as HTML.
    - `<noscript>` fallback directing users to `/sites/` and the prefecture table below.
- **Recent Additions (`src/pages/index.astro`):**
  - Replace inline `.sort().slice(0, 5)` with `summarizeRecentAdditions(sites, municipalities, 5)`.
  - Under `<h2>最近追加されたサイト</h2>`, render a summary paragraph when `latestBatchCount > 1`:
    e.g., `${formatRegistryDate(recent.latestAddedOn)}掲載分：${recent.latestBatchPrefectureCount}都道府県、${recent.latestBatchCount}サイト（${topPrefsText}）`
  - Render `recent.featuredSites` (5 cross-prefecture `SiteCard`s) and keep `<p class="all-sites-link"><a href="/sites/">…</a></p>` intact.

### 5. `src/pages/about.astro`
- Add one plain sentence in the opening paragraph explaining what 「みらい議会」 sites let residents see (matching the homepage hero).
- Under `<h2>カバー率の定義</h2>`, add `COVERAGE_OPERATOR_NOTE` explicitly explaining that coverage counts municipalities with eligible listed sites and that a single operator may run multiple sites.
- Clarify that blank operator fields are displayed as `運営者情報の掲載なし` because only names published on each site are recorded.
- **Do NOT alter** `data-healthcheck-rule` bullet wording or the 4 data-reuse links (`/llms.txt`, `/llms-full.txt`, `/api/coverage.json`, `/api/sites.json`) pinned by `tests/pages.test.ts`.

### 6. `src/pages/pref/[code].astro` & `src/components/MunicipalityMap.astro`
- **`src/pages/pref/[code].astro`:**
  - Prefectural site card (`prefecturalSites`): if neither `s.operator` nor `s.operatorX` is set, display `運営：{OPERATOR_UNLISTED_LABEL}`.
  - Update `mapData` passed to `MunicipalityMap` to include `listingState: row.listingState` and per-site `countsForCoverage: s.countsForCoverage`.
  - Update section headings & uncovered list for accuracy:
    - `#covered` heading: `集計対象の掲載サイトがある市区町村（{covered.length}）`.
    - `#uncovered` heading: `集計対象のサイトがない市区町村`.
    - When `uncovered.length === 0` (e.g., `静岡県`): render `<p class="empty" data-all-covered>すべての市区町村に集計対象の掲載サイトがあります。</p>` instead of an empty `<details>` accordion.
    - When `uncovered.length > 0`: inside `<details class="card uncovered">`, for each row in `uncovered`, if `row.sites.length > 0` (`excluded` or `inactive`), render a compact state tag (`集計対象外` or `STATUS_LABELS[s.status]`) and external link(s) to the site(s) right beside the municipality name so `松川村` and `川崎市` are never mislabeled as having no listing.
    - **Test contract guard:** Do NOT add extra `<a href="/submit/?pref=...">` anchors inside `/pref/[code]/` static HTML; `tests/pages.test.ts:266-271` pins exact count (1 when `hasPrefecturalAssembly`, 2 otherwise).
- **`src/components/MunicipalityMap.astro`:**
  - Extend `MunicipalityMapDatum` with `listingState: MunicipalityListingState` and `sites: { name: string; url: string; status: string; countsForCoverage: boolean }[]`.
  - Use a 3-state fill expression on `muni-fill` (still avoiding `#2aa693`):
    - `covered`: `#4f46e5` (dark `#818cf8`)
    - `excluded` or `inactive`: `#cbd5e1` (dark `#475569`) — visually distinct from both covered indigo and unlisted pale slate (`#f1f5f9` / dark `#1e293b`), with distinct border contrast.
    - `unlisted`: `#f1f5f9` (dark `#1e293b`)
  - Update `statusLine(d)` in tooltip and `popupContent(d)` so each state reads accurately (`LISTING_STATE_LABELS[d.listingState]`), and for `excluded` sites append `（集計対象外）` next to the site link in the popup.
  - Update legend to 3 clear swatches: `集計対象の掲載あり` / `掲載あり（対象外・停止）` / `掲載なし`.

### 7. `src/pages/sites.astro`
- Add a prefecture `<select data-filter-pref>` populated from `countSitesByPrefecture(sites, municipalities)` with default `<option value="all">すべての都道府県（{sites.length}件）</option>` and per-prefecture `<option value={p.prefCode}>{p.prefName}（{p.count}件）</option>`.
- Add `{ value: 'dead', label: STATUS_LABELS.dead }` to `statusFilters` (`すべて / 稼働中 / 更新停止 / 停止 / 準備中`).
- Add `data-pref={site.assemblyCode5.slice(0, 2)}` to each `<li>` in `[data-site-list]`.
- Update client script to:
  - Filter by `q`, `pref`, `level`, and `status`.
  - Initialize state from `URLSearchParams(window.location.search)` (`q`, `pref`, `level`, `status`), validating against available options.
  - Sync state back to the URL via `window.history.replaceState(null, '', nextUrl)` on change (omitting empty `q` and `'all'` values so the default URL stays `/sites/`).
  - Keep existing `<p class="empty" data-empty hidden>` and add a helpful hint linking to `/` (`トップページの市区町村検索`) and `/submit/` (`登録申請`).
- **Do NOT alter** initial SSR card order (`sortSitesForDirectory(sites)`), `ItemList` JSON-LD, `<h3 class="site-name">`, `<a class="pref-link">`, or `p.submit-hint` (all pinned by `tests/pages.test.ts`).

### 8. `src/components/Map.astro`
- Replace the saturated 5-stop color scale (`pop` max 40%, `muni` max 20%) with a 6-color sequential, colorblind-friendly ramp (no `#2aa693`):
  - `RAMP = ['#fef3c7', '#fcd34d', '#fb923c', '#f43f5e', '#c026d3', '#581c87']` (verify contrast & distinguishability in light and dark themes; distinct `0%` gray `#e2e8f0` / `#334155`).
  - `STOPS`:
    - `pop: [0, 0.05, 0.15, 0.40, 0.75, 1.0]`
    - `muni: [0, 0.02, 0.05, 0.12, 0.40, 1.0]`
- Render numeric tick labels directly beneath/aligned with the 6-swatch legend ramp (`0%`, `5%`, `15%`, `40%`, `75%`, `100%` for `pop`; `0%`, `2%`, `5%`, `12%`, `40%`, `100%` for `muni`), updating dynamically when switching metrics.
- Keep `click` on `pref-fill` navigating directly to `/pref/${code}/` per `PLAN.md` §8.

### 9. `src/components/RankingTable.astro`
- Preserve the desktop 5-column table and sorting behavior unchanged.
- For mobile (`< 640px`), add a compact segmented control above the table (`人口カバー率` / `自治体数カバー率`) that toggles a `data-mobile-metric="pop" | "muni"` attribute on `[data-ranking]`:
  - When `pop` (default): shows rank, prefecture, population coverage (`th/td.col-pop`) and hides municipal coverage (`th/td.col-muni`).
  - When `muni`: shows rank, prefecture, municipal coverage (`th/td.col-muni`) and hides population coverage (`th/td.col-pop`).
  - Clicking the mobile toggle also allows sorting by the newly visible column's header button as usual.
- Inside the prefecture name cell (`th.pref-name`), render a mobile-only compact badge `<span class="badge badge-yes mobile-pref-badge">県議会</span>` (hidden on desktop `>= 640px` where the dedicated `都道府県議会` column is visible) when `p.hasPrefecturalAssembly` is true, so mobile visitors never lose prefectural-assembly visibility.

### 10. Tests & Documentation
- **`tests/metrics.test.ts`**: Add unit tests covering:
  - `getMunicipalityListingState` (`covered`, `excluded`, `inactive`, `unlisted`, plus mixed active + dead / active + excluded precedence).
  - `calculatePrefectureDetail` populating `listingState` accurately.
  - `buildMunicipalityFinderData` covering all 1,741 municipalities, preserving leading-zero codes, and disambiguating shared names (e.g., `伊達市`).
  - `summarizeRecentAdditions` batch counts, prefecture breakdown, and cross-prefecture sampling on both synthetic data and live `data/sites.yaml` (asserting 2026-12-27 has 7 prefectures, 164 sites, and featured sites span >1 prefecture).
  - `countSitesByPrefecture` ordering and counts.
- **`tests/pages.test.ts`**: Add/update Astro container assertions verifying:
  - Homepage hero still passes brand/SEO checks AND contains the plain explanation, `COVERAGE_OPERATOR_NOTE`, municipality finder markup/JSON (1,741 entries), and 2026-12-27 batch summary (`7都道府県` / `164サイト`).
  - `SiteCard` shows `集計対象外` for `matsukawa-mura` and `運営者情報の掲載なし` for entries lacking operator metadata.
  - `/pref/22/` (静岡県) renders `data-all-covered` and NO empty `<details class="card uncovered">`.
  - `/pref/20/` (長野県) shows `matsukawa-mura` marked as `集計対象外` inside the non-covering list and `listingState: 'excluded'` in `data-muni-map-config`.
  - `/pref/14/` (神奈川県) marks `kawasaki-shi` as `listingState: 'inactive'` in `data-muni-map-config`.
  - `/sites/` includes `[data-filter-pref]` and `data-filter-status="dead"` while preserving exact `ItemList` order and card count.
  - `Map.astro` config emits 6 stops (`pop` ending at `1`, `muni` ending at `1`) and 6 ramp colors (none `#2aa693`).
  - `RankingTable.astro` includes mobile metric toggle and `.mobile-pref-badge`.
- **`knowledge/log.md`**, **`_handoff.md`**, **`knowledge/handoff.md`**: Update after implementation and audit (noting that live browser/phone visual verification remains manual until deployed/previewed).

---

## Milestones

1. **Baseline check:** Record `git status`, `git log -n 1`, and run all five gates (`pnpm validate`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`) before any edits.
2. **Metrics & shared constants (Workstream 1 foundation):** Implement new helpers in `src/lib/metrics.ts`, constants in `src/lib/site.ts`, and unit tests in `tests/metrics.test.ts`.
3. **Accuracy, listing states, and copy (Workstream 1 UI):** Update `SiteCard.astro`, `about.astro`, `pref/[code].astro`, `MunicipalityMap.astro`, and homepage hero/metric note.
4. **Finder & `/sites/` filters (Workstream 2):** Create `MunicipalityFinder.astro`, wire into `index.astro`, and add prefecture filter, `停止` chip, and URL query sync to `sites.astro`.
5. **Map scales, batch summary, and mobile ranking (Workstream 3):** Update `Map.astro`, homepage recent additions in `index.astro`, and `RankingTable.astro`.
6. **Test suite & five gates:** Add container tests in `tests/pages.test.ts`; run all five gates plus built-output check (51 HTML pages, canonicals, disclaimers, no `#2aa693`, no math in pages).
7. **Independent audit & docs:** Run fresh-context audit, apply any required fixes, then update `knowledge/log.md` and handoff docs.

---

## Acceptance Criteria

1. **Coverage & operator clarity:**
   - Homepage near `MetricCards` and `/about/` both display `COVERAGE_OPERATOR_NOTE`.
   - `SiteCard` displays `運営：運営者情報の掲載なし` when `operator` and `operatorX` are absent, and displays `集計対象外` badge when `countsForCoverage === false`.
   - Homepage hero and `/about/` intro explain what 「みらい議会」 sites are in one plain sentence while keeping existing brand/SEO assertions green.
2. **Municipality listing states:**
   - `src/lib/metrics.ts` classifies every municipality as `covered | excluded | inactive | unlisted`; pages/components do not recompute coverage logic.
   - `/pref/20/` distinguishes `松川村` as `掲載あり（集計対象外）` on both map data and non-covering list; `/pref/14/` distinguishes `川崎市` as `掲載あり（停止・準備中）`.
   - `/pref/22/` (静岡県) renders `すべての市区町村に集計対象の掲載サイトがあります。` with no empty `<details>` element.
3. **Municipality finder on `/`:**
   - Searches all 1,741 municipalities, displays `{prefName} {name}` for disambiguation (including all 25 duplicate names), surfaces listing state, and provides direct site links (when present) plus `/pref/[code]/` and `/submit/?pref=[code]` links (when uncovered/unlisted).
4. **`/sites/` directory filters:**
   - Supports prefecture `<select>`, `停止` (`dead`) status chip, assembly level, and keyword search simultaneously.
   - Syncs active filters to URL query parameters (`q`, `pref`, `level`, `status`) and restores them on page load; invalid query values degrade safely to `'all'`.
5. **Map scales & recent additions:**
   - National map uses separate 6-stop uneven scales (`pop`: 0/5/15/40/75/100%, `muni`: 0/2/5/12/40/100%) with visible numeric tick labels and distinct 0% gray; `#2aa693` never appears.
   - Homepage recent additions displays the latest batch summary (`2026年12月27日掲載分：7都道府県、164サイト…`) and 5 cross-prefecture featured cards.
6. **Mobile ranking:**
   - On viewports `< 640px`, users can toggle between `人口カバー率` and `自治体数カバー率`, sort the visible metric, and see which prefectures have a prefectural assembly site.
7. **Protected invariants & gates:**
   - `data/*`, `public/geo/*`, `public/og.*`, `vercel.json`, `astro.config.mjs`, and `src/lib/ai-export.ts` are untouched.
   - `pnpm validate`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` all exit 0; `dist/` contains exactly 51 HTML pages with intact canonicals, sitemap match, and unofficial footer disclaimers.
8. **Manual / post-deploy verification (explicitly tracked separately):**
   - Desktop and mobile browser spot-check of `/` (finder interaction, map legend/colors, mobile ranking toggle), `/sites/?pref=23&status=active` (URL restore + Back button), `/pref/20/`, `/pref/22/`, and `/pref/14/` in light and dark mode.

---

## Validation Commands

Run from `/Users/ken/antigravity/Mirai_gikai_map`:

- Group 1 (concurrent): `pnpm validate`, `pnpm test`, `pnpm lint`
- Group 2 (sequential, since both invoke `astro check`): `pnpm typecheck && pnpm build`
- Scope & safety checks:
  - `git status --short --untracked-files=all` (only intended target files changed; no protected files touched)
  - Verify 51 HTML pages built in `dist/` and unofficial disclaimer count = 51
  - Grep `src/` for `#2aa693` (must be 0 matches)

---

## Risks & Pitfalls

1. **`tests/pages.test.ts` exact CTA count on `/pref/[code]/`:** Lines 266–271 assert exact counts of `<a href="/submit/?...">` links (`1` or `2`). Do not add extra static `/submit/?pref=` links inside `pref/[code].astro`.
2. **Homepage hero regex in `tests/pages.test.ts`:** Lines 289–292 require the hero `<p>` to start with `みらい議会マップは` and contain `全国`, `まとめ`, and `非公式`.
3. **Inline JSON payload size on `/`:** Keep `MunicipalityFinder.astro`'s embedded JSON compact (prefecture lookup table + tuple array for the 1,741 municipalities + sparse map for covered/listed `code5` entries) so `dist/index.html` stays fast on mobile.
4. **XSS hygiene in client scripts:** Both `MunicipalityFinder.astro` and `MunicipalityMap.astro` must construct all dynamic DOM nodes with `document.createElement` and `textContent`, never `innerHTML`.
5. **Local checks do not prove mobile rendering:** Automated Vitest + Astro container tests prove HTML structure, data payloads, and logic, not visual layout or touch interactions on a phone; keep manual browser/mobile verification explicitly marked until run.

---

## Scope & Delivery

- **Allowed during execution:** Working-tree edits to the Target Files listed above.
- **Not allowed without explicit authorization:** Commits, pushes, PRs, deployments, or edits to `data/*`, `public/geo/*`, `vercel.json`, or `PLAN.md`.
