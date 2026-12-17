## Request

User request (2026-12-17, following the AI-optimization audit of `https://mirai-gikai-map.vercel.app/`):
- "ok、lets do them. /conductor-handoff"

Requested scope (from the preceding audit and effort breakdown):
1. Build-time generated `/llms.txt` (and optional `/llms-full.txt`).
2. Build-time generated public JSON API endpoints (`/api/coverage.json` and `/api/sites.json`).
3. Page-specific Schema.org JSON-LD (`Dataset`, `ItemList`, `BreadcrumbList`) with `dateModified`.
4. Fix the stale `"準備中です"` health-check automation description in `src/pages/about.astro` and surface a visible last-updated date (`<time>`).
5. Optional: `og:image` preview card (single static image vs. dynamic per-prefecture PNGs — left open for user decision in Framing).

Baseline at handoff start:
- Checkout: `/Users/ken/antigravity/Mirai_gikai_map`
- Branch: `main`
- Commit: `5390173` (`feat(data): add 26 live sites, mark 4 stopped sites dead, and triage candidates`)
- Working tree: clean (no staged, unstaged, or untracked changes prior to creating this plan file).
- Delivery permission: Not yet granted for commit/push/deploy; keep local until user confirms.

## Framing

### 1. What the problem really is
Mirai Gikai Map is already easy for AI crawlers to read because Astro pre-renders all 51 pages as clean semantic HTML, but it is still designed primarily as a human-browsed website rather than an authoritative, low-friction data source for LLMs, AI search engines (ChatGPT Search, Perplexity, Gemini/AI Overviews), and civic-tech downstream tools.

What the user probably needs beyond the checklist:
- **Single-fetch accuracy:** An AI agent answering "Which Japanese municipalities have みらい議会 sites right now?" or "What is Japan's みらい議会 coverage rate?" should be able to fetch one concise Markdown index (`/llms.txt`) or one JSON snapshot (`/api/coverage.json`, `/api/sites.json`) and get the exact same numbers shown on the HTML pages—without hallucinating from partial HTML scrapes or outdated cached claims.
- **Zero-drift automation:** Because this repo is updated weekly by GitHub Actions bots (`healthcheck.yml` and `discover.yml`) plus periodic registry edits, every new AI-facing surface must be derived automatically at build time from `data/sites.yaml`, `data/status.json`, `data/municipalities.csv`, and `src/lib/metrics.ts`. Anything hand-maintained will go stale within a week.
- **Preservation of project guardrails:** Unofficial disclaimer clarity, Japanese user-facing copy, zero coverage math outside `src/lib/metrics.ts`, and string municipality codes with leading zeros must carry over into every new text, JSON, and JSON-LD output so AI systems never misattribute the portal as an official party or government service.

### 2. What matters most
1. **Single source of truth & consistency across surfaces:** Numbers, status labels, covered vs. dead exclusions, and unofficial disclaimers in `/llms.txt`, `/api/coverage.json`, `/api/sites.json`, JSON-LD, and rendered HTML must all come from `src/lib/data.ts` and `src/lib/metrics.ts` so they can never disagree.
2. **Trustworthy freshness signals:** Surfacing an honest, deterministic `dateModified` / last-updated timestamp (and removing the stale `"準備中です"` claim on `/about`) so LLMs know how current the dataset is and stop repeating outdated facts.
3. **Minimal complexity & zero maintenance overhead:** Pure static build-time generation with no new runtime servers, no fragile external dependencies, and clean test verification alongside existing Vitest and Biome gates.

### 3. Approaches
- **Approach A: Lean static AI-readiness bundle (items 1–4 only, pure Astro static endpoints + JSON-LD + `/about` freshness fix)**
  - *What it includes:* Build-time `/llms.txt` (optionally `/llms-full.txt`), `/api/coverage.json`, `/api/sites.json`, page-specific Schema.org JSON-LD (`WebSite` + `Dataset` + `ItemList` + `BreadcrumbList`) with deterministic `dateModified`, visible last-updated timestamp, and updating the outdated health-check sentence on `/about`.
  - *Trade-offs:* Zero new dependencies, fast builds, tiny diff, directly delivers all machine-readable and GEO/AIO gains. Does not add visual preview cards (`og:image`) for link shares or AI search cards.
- **Approach B: Lean bundle + single static `og:image` card (items 1–4 + 1 static OGP image)**
  - *What it includes:* Everything in Approach A, plus one static site-wide `og:image` (1200×630 PNG) in `public/` wired into `Layout.astro` (`og:image`, `twitter:card="summary_large_image"`).
  - *Trade-offs:* Covers visual citation cards in AI search UIs and social sharing with almost no engineering or build-time cost, while keeping zero new npm dependencies. Trade-off is that all 47 prefecture pages share one generic card rather than per-prefecture stats.
- **Approach C: Full Phase 5 suite (items 1–4 + 48 dynamic build-time per-prefecture OGP PNGs)**
  - *What it includes:* Everything in Approach A plus programmatic SVG→PNG generation (e.g., Satori + resvg + CJK font subset) for `/` and all 47 `/pref/[code]` pages.
  - *Trade-offs:* Best social/search preview richness per prefecture, but significantly heavier: introduces native/WASM image dependencies, CJK font bundling, longer CI builds, and visual regression testing surface.
- **Recommendation:** **Approach B** (or **Approach A** if the user prefers skipping image assets entirely in this pass). It captures ~95% of the AI discoverability and citation value—including rich cards in AI search UIs—with zero new runtime/build dependencies and near-zero maintenance risk. Dynamic 48-image OGP generation is better kept as its own separate task if needed later.

### 4. What could go wrong
- **Coverage math leaking into endpoints:** Writing quick counts or percentages inside `/llms.txt` or `/api/coverage.json` endpoints would violate the core `CLAUDE.md` rule that all coverage math must live in `src/lib/metrics.ts`.
- **Nondeterministic `dateModified` causing noisy diffs or confusing dates:** Using `new Date()` at build time would change `dateModified` on code-only or CSS-only deploys even when data did not change. Deriving freshness deterministically from data timestamps (`sites.yaml` max `added_on`, `status.json` max `last_checked`) is much more truthful—though care is needed to distinguish "site registry last updated" vs. "health check last run."
- **Static endpoint URLs vs. Vercel `cleanUrls: true` and `@astrojs/sitemap`:** File-extension routes (`/llms.txt`, `/api/coverage.json`, `/api/sites.json`) must be verified to emit the exact paths, proper MIME types, and not accidentally pollute `sitemap-index.xml` (or be intentionally excluded if XML sitemaps should list HTML pages only).
- **JSON-LD validity & duplication:** Emitting multiple `<script type="application/ld+json">` tags or merging `@graph` carelessly can break existing tests in `tests/pages.test.ts` (which assert specific `alternateName` / `みらい議会まとめ` strings) or produce invalid Schema.org types (e.g., `Dataset` missing required `name`/`description`, or `BreadcrumbList` using relative URLs instead of absolute canonical URLs).
- **Status & non-coverage semantics in `/api/sites.json` and `/llms.txt`:** The registry currently includes `dead` sites (4) and directory-only non-coverage sites (`matsukawa-mura`, `counts_for_coverage: false`). If JSON or `llms.txt` omits those flags or lumps `dead` sites with `active` sites, an AI agent will miscount active/covered assemblies and contradict the homepage metrics.
- **Unofficial disclaimer omission in machine-readable outputs:** If `/llms.txt` and `/api/*.json` don't clearly carry the unofficial notice, LLMs consuming them directly may present the portal as an official チームみらい or government site.
- **Hardcoded counts or stale wording in docs/tests:** `src/pages/about.astro` already has an outdated `"準備中です"` line, and `PLAN.md` mentions daily health checks (7 consecutive failures) while the actual workflow runs weekly (3 consecutive failures). Updating `/about` copy must match actual `healthcheck.yml` / `healthcheck.ts` behavior, not outdated prose in `PLAN.md`.

### 5. Open questions
1. **OGP image scope:** Do you want **items 1–4 only (Approach A)**, **items 1–4 + one static site-wide `og:image` (Approach B)**, or **dynamic per-prefecture OGP PNGs (Approach C)**?
2. **`/llms.txt` size / split:** Should we provide just a compact `/llms.txt` (overview, latest national summary, key URLs, API links, and either all 67 sites or top links), or both a compact `/llms.txt` index and a complete `/llms-full.txt` listing all 67 sites and 47 prefecture metrics?
3. **JSON API contract stability:** Should `/api/coverage.json` and `/api/sites.json` include all 67 registered entries (including `dead` and `counts_for_coverage: false` with explicit fields so consumers can filter), and should they include CORS headers (`Access-Control-Allow-Origin: *`) in `vercel.json` for browser-based civic-tech consumers?
4. **Delivery:** After review passes, should the session stop with local changes for you to review, or commit and push to `main` (deploying to Vercel)?

### 6. Assumptions about the code
- `astro.config.mjs` uses `output: 'static'`, `@astrojs/sitemap`, and sets `site` from `VERCEL_PROJECT_PRODUCTION_URL` with fallback `https://mirai-gikai-map.vercel.app`. — **CHECKED** (`astro.config.mjs`)
- `vercel.json` enables `"cleanUrls": true` and currently defines no custom headers or rewrites. — **CHECKED** (`vercel.json`)
- `public/robots.txt` allows `User-agent: *` and references `https://mirai-gikai-map.vercel.app/sitemap-index.xml`. — **CHECKED** (`public/robots.txt`)
- `public/` currently contains only `favicon.svg`, `robots.txt`, and `geo/` (no `llms.txt`, no `og.png`). — **CHECKED** (`ls -la public/`)
- `src/pages/` currently contains `index.astro`, `sites.astro`, `about.astro`, `submit.astro`, and `pref/[code].astro` (no `api/` or `llms.txt.ts` routes). — **CHECKED** (`ls -la src/pages/`)
- `src/layouts/Layout.astro` accepts only `title` and `description` props, emits one static `WebSite` JSON-LD block on every page with `alternateName` aliases, sets OG/Twitter text tags with `twitter:card="summary"`, has no `og:image`, and has no `dateModified`. — **CHECKED** (`src/layouts/Layout.astro`)
- `src/pages/pref/[code].astro` renders 47 static routes with visual breadcrumb navigation (`ホーム` → `{prefName}`) and does not emit `BreadcrumbList` JSON-LD. — **CHECKED** (`src/pages/pref/[code].astro`)
- `src/pages/about.astro` line 134 currently says automated status checking is `"準備中です"` and states daily checks, whereas the actual automation already runs weekly. — **CHECKED** (`src/pages/about.astro`, `.github/workflows/healthcheck.yml`, `scripts/healthcheck.ts`)
- `src/lib/data.ts` exports `loadSites`, `loadMunicipalities`, and `loadStatusRecords`, overlaying `data/status.json` statuses onto `data/sites.yaml` (with `building` in `sites.yaml` taking precedence). — **CHECKED** (`src/lib/data.ts`)
- `src/lib/metrics.ts` is the sole authorized place for coverage calculations (`calculateNationalMetrics`, `calculatePrefectureMetrics`, `calculatePrefectureDetail`, `isCoveredStatus`). — **CHECKED** (`src/lib/metrics.ts`, `CLAUDE.md`)
- `tests/pages.test.ts` uses `experimental_AstroContainer` to render pages and verify SEO/metadata strings including `alternateName` and `みらい議会まとめ` on the homepage. — **CHECKED** (`tests/pages.test.ts`, lines 1–120)
- `tests/pages.test.ts` lines 121–135 may contain additional assertions for `/sites` or `/about` that must stay green. — **GUESSED** (only lines 1–120 were read)
- `@astrojs/sitemap` behavior with static `.txt` / `.json` Astro endpoints (whether they are excluded automatically or require a `filter` option in `astro.config.mjs`). — **GUESSED**
- Whether `Astro.site` and static endpoint `Content-Type` headers behave identically in local `astro build` / `dist/` and Vercel production under `cleanUrls: true`. — **GUESSED**

## Framing Check

Checked by Claude Code (Opus) on 2026-12-17 against `main @ 5390173`. Baseline gates: `pnpm test` 165/165 pass, `pnpm validate` OK (67 sites).

| # | Neon claim | Verdict | Evidence |
|---|---|---|---|
| 1 | `astro.config.mjs`: `output: 'static'`, `@astrojs/sitemap`, `site` from `VERCEL_PROJECT_PRODUCTION_URL` with fallback | HELD | `astro.config.mjs:6-11` |
| 2 | `vercel.json` has `cleanUrls: true`, no headers/rewrites | HELD | `vercel.json` (2 keys only) |
| 3 | `public/robots.txt` allows all, points to sitemap-index | HELD | `public/robots.txt` |
| 4 | `public/` has only `favicon.svg`, `robots.txt`, `geo/` | HELD | `ls public` |
| 5 | `src/pages/` has index/sites/about/submit/pref/[code]; no `api/` or `llms.txt.ts` | HELD | `ls src/pages` |
| 6 | `Layout.astro` takes only `title`/`description`, one static `WebSite` JSON-LD with `alternateName`, `twitter:card="summary"`, no `og:image`, no `dateModified` | HELD | `src/layouts/Layout.astro:13-52,72-87` |
| 7 | `pref/[code].astro` renders 47 routes with visual breadcrumb, no `BreadcrumbList` JSON-LD | HELD | `src/pages/pref/[code].astro:13-17`; no `BreadcrumbList` anywhere in `src/` |
| 8 | `about.astro` says health checks are "準備中です" and "毎日"; actual automation is weekly | HELD | `src/pages/about.astro` 更新について list; `.github/workflows/healthcheck.yml` cron `0 21 * * 0` (weekly, Mon 06:00 JST); `scripts/healthcheck.ts:14` `DEAD_FAILURE_THRESHOLD = 3`, `:15` `STALE_DAYS = 120` |
| 9 | `src/lib/data.ts` exports `loadSites`, `loadMunicipalities`, `loadStatusRecords`; `building` in sites.yaml wins | HELD | `src/lib/data.ts` (`loadSites` last statement) |
| 10 | `src/lib/metrics.ts` is the sole place for coverage math | HELD | `CLAUDE.md` Core Rules; `metrics.ts` header comment |
| 11 | `tests/pages.test.ts` uses `experimental_AstroContainer`, asserts `alternateName` / `みらい議会まとめ` | HELD | `tests/pages.test.ts:2,118-119` |
| 12 | (GUESSED) lines 121–135 hold more assertions | HELD | `:121-134` assert home related-project link and `/sites` title/h1. None touch JSON-LD or OG tags. |
| 13 | (GUESSED) sitemap behavior with `.txt`/`.json` endpoints | UNCHECKABLE without a build. Expected: `@astrojs/sitemap` lists only page routes, so endpoints are excluded. Pinned by an acceptance criterion that greps the built sitemap. |
| 14 | (GUESSED) `Astro.site` / Content-Type parity between local build and Vercel under `cleanUrls` | PARTLY CHECKABLE. `cleanUrls` only strips `.html`. `.txt`/`.json` files are served by extension. Local `dist/` file paths are verifiable. Production MIME types are not verifiable before deploy and are listed as unverified. |

Things Neon did not flag, found during the check:

- **F1 (freshness is subtler than framed).** `scripts/healthcheck.ts:1-5,108-117` rewrites `data/status.json` only when a status or failure count changes. So max `last_checked` is the time of the last check that changed something, not the last weekly run. A label like "最終確認日" based on it would be wrong. Decision: one deterministic data date = the later of max `added_on` (sites.yaml) and max `last_checked` date (status.json), labeled データ更新日. It is never called "最終確認". It is computed by a new helper (not coverage math, so it goes in `src/lib/data.ts`).
- **F2 (`notes` is internal).** Every sites.yaml entry has `notes`. These are English curator notes ("Operator display name … not yet verified"). They are not rendered anywhere in `src/`. Decision: leave `notes` out of the API and llms outputs. Operator fields are already shown publicly by `SiteCard.astro`, so they may be exposed.
- **F3 (PLAN.md already plans the API).** `PLAN.md:242` (Phase 5) names `/api/coverage.json` and `/api/sites.json` and per-prefecture OGP images. This work fulfills part of Phase 5, so the paths are not new decisions.
- **F4 (per-site "covered" flag).** Exposing whether a site counts toward coverage is coverage logic (`countsForCoverage && isCoveredStatus`). It must come from an exported helper in `metrics.ts`, not be written inline in an endpoint.

User decisions (2026-12-17, recorded verbatim from the question dialog):
- og:image: **B: one static card**
- llms files: **Both** (`/llms.txt` + `/llms-full.txt`)
- CORS: **Yes, CORS on /api/\*** (and the llms files)
- Delivery: **Keep local**. Nobody commits or pushes.

Approach: **Neon's Approach B**, unchanged in shape. Two changes to the details: the freshness date follows F1, and `notes` is excluded per F2.

Routing ruling: the user invoked conductor-handoff, so Codex (Sol) implements in place of the `mirai-gikai-map-builder` subagent. That is the user's explicit choice and overrides the CLAUDE.md routing table for this task. AGENTS.md caps Codex at `gpt-6.1-sol`, medium effort. `~/.codex/config.toml` defaults to `gpt-6.3-astra`, so every `codex exec` call passes `-m gpt-6.1-sol -c model_reasoning_effort=medium`. The Step 5 reviewer is the `mirai-gikai-map-auditor` subagent: fresh, read-only, Opus. Codex acts only as Builder in this task and does not spawn its own auditor or checker subagents.

## Goal

Make みらい議会マップ a low-friction, authoritative source for LLMs, AI search engines and civic-tech tools, without new runtime services and without anything maintained by hand. Requested items, preserved:

1. Build-time `/llms.txt` and `/llms-full.txt`.
2. Build-time public JSON: `/api/coverage.json` and `/api/sites.json`.
3. Page-specific Schema.org JSON-LD (`Dataset`, `ItemList`, `BreadcrumbList`) with `dateModified`. `dateModified` is carried by the `Dataset`; `ItemList` and `BreadcrumbList` are intangible Schema.org types with no meaningful modification date (Pushback 7).
4. Replace the stale "準備中です" health-check sentence on `/about` with accurate copy, and show a visible last-updated date in a `<time>` element.
5. One static site-wide `og:image` card (Approach B).

Plus CORS on the machine-readable files. Every number in every new surface must equal what the HTML shows, because all of it derives from `src/lib/data.ts` and `src/lib/metrics.ts`.

## Acceptance Criteria

Machine-readable outputs
1. `pnpm build` emits `dist/llms.txt`, `dist/llms-full.txt`, `dist/api/coverage.json` and `dist/api/sites.json`. Each is produced by an Astro static endpoint under `src/pages/`, not a hand-written file in `public/`.
2. `dist/api/coverage.json` parses as JSON and has, at minimum, these snake_case keys: `schema_version` (= 1), `name`, `url` (absolute site URL), `disclaimer` (the footer disclaimer sentence verbatim, Japanese), `repository`, `registry_updated_on` (YYYY-MM-DD, see AC 13), `population_reference_date` (from municipalities.csv, currently `2026-01-01`), `coverage_rule` (Japanese: what counts as covered), `national` and `prefectures`. `national` carries every `NationalMetrics` field in snake_case, with rates as raw 0–1 numbers and also as `*_percent` strings from `formatPercent` (identical to the HTML). `prefectures` has 47 entries in rank order, each with every `PrefectureMetrics` field in snake_case, the matching `*_percent` strings, and `url` (the absolute `/pref/{code}` URL). `pref_code` is a 2-character string (`"01"`).
3. `dist/api/sites.json` parses as JSON. It has `schema_version` (= 1), `disclaimer`, `registry_updated_on`, `status_labels` (`STATUS_LABELS`), `count` (= number of entries, currently 67) and `sites`. `sites` lists every sites.yaml entry in sites.yaml order, including `dead` and `counts_for_coverage: false` entries. Each entry has `id`, `name`, `url`, `url_alt`, `repo`, `operator`, `operator_x`, `based_on`, `launched_on`, `added_on` (each absent value is `null`), `status` (after the status.json overlay, as `loadSites` returns it), `status_label`, `counts_for_coverage`, `counts_toward_coverage_now` (boolean, from an exported `metrics.ts` helper), and `assembly: { code5, level, name, pref_code, pref_name }` with `code5` as a 5-character string. It also has `pref_page_url`. No entry has a `notes` key.
4. `/llms.txt` follows the llmstxt.org shape: `# みらい議会マップ`, a `>` summary line that includes 非公式, then the disclaimer. It has a short national summary: covered municipal assemblies / total, population coverage %, covered prefectural assemblies / total, registered site count and status breakdown, and `registry_updated_on`. Then come link sections (`## …` with `- [title](absolute url): note`) for the home page, /sites, /about, /submit, both API files and `/llms-full.txt`. All text is Japanese, except fixed proper nouns and URLs.
5. `/llms-full.txt` contains everything in `/llms.txt` plus a 47-row prefecture table in rank order (rank, name, municipal coverage, population coverage, prefectural assembly covered, absolute page URL). It also lists every registered site in **directory order** (see AC 12), with the same membership and values as `/api/sites.json`: name, assembly, prefecture, status label, URL, and **two separate labels**, 集計対象 (`counts_for_coverage`) and 現在カバー率に算入 (`counts_toward_coverage_now`). This keeps an eligible dead site from reading as currently contributing (Pushback 6).
6. Consistency tests: the national and prefecture values in `coverage.json` and the numbers in both llms files equal what `calculateNationalMetrics` / `calculatePrefectureMetrics` + `formatPercent` / `formatPopulation` return for the same data. `sites.json` entries equal `loadSites` output field for field.
6a. Wiring tests (Pushback 3). Tests import each endpoint module's `GET` and call it with a non-default origin (`site: new URL('https://example.test')`). They assert that the Content-Type is correct, that the body equals the builder output for the same inputs, and that every absolute URL uses `https://example.test` (no hardcoded production host). Page tests extract every `<script type="application/ld+json">` from container-rendered HTML and `JSON.parse` each one, with no substring matching on JSON-LD. They assert the block count per page (home 2, /sites 2, /pref 2, /about and /submit 1), the types, the `dateModified` value, `ItemList` length and order against `sortSitesForDirectory`, and `BreadcrumbList` names and URLs. A unit test feeds the JSON-LD serializer a value containing `</script>` and asserts that the output contains no `</script` and still parses to the original value. A post-build check (Validation) compares `dist/api/*.json` and `dist/llms*.txt` to the builder output for the production origin.
7. Determinism: no output uses the wall clock. Two consecutive `pnpm build` runs produce byte-identical `dist/llms.txt`, `dist/llms-full.txt`, `dist/api/*.json`.
8. Built `dist/sitemap-0.xml` lists none of `llms.txt`, `llms-full.txt`, `/api/`. It still lists exactly the 51 HTML pages, and `dist` still contains exactly 51 `index.html` pages.

Coverage math rule
9. Every count, rate, rank or covered flag that appears in a new output comes from a function exported by `src/lib/metrics.ts`, never from inline arithmetic or filtering in pages, endpoints or the shared builder module. This includes the per-status site counts and `counts_toward_coverage_now`. New helpers in `metrics.ts` have unit tests in `tests/metrics.test.ts`.

JSON-LD and meta
10. Every page still emits the existing `WebSite` JSON-LD block, unchanged in content. The existing `alternateName` / `みらい議会まとめ` tests pass unmodified. Page-specific blocks are added through a new optional `Layout` prop and emitted as extra `<script type="application/ld+json">` tags. Any `<` in the serialized JSON is escaped as `\u003c`.
11. Home (`/`) adds a `Dataset` block. It has `name`, a Japanese `description` (50–5000 chars, stating it is unofficial), `url`, `dateModified` (= `registry_updated_on`), `isAccessibleForFree: true`, `inLanguage: "ja"`, `spatialCoverage` (Japan), `keywords`, `creator` (an `Organization` named as the volunteer portal, みらい議会マップ（非公式）, never チームみらい), and `distribution`: two `DataDownload` entries with absolute `contentUrl` to the API files and `encodingFormat: "application/json"`. No `license` field, because the data license is undecided.
12. Directory order is one exported function, `sortSitesForDirectory` in `src/lib/ai-export.ts`, holding today's `sites.astro:12-18` comparator unchanged. `sites.astro` uses it instead of its inline sort, so the rendered order does not change. `/sites` adds an `ItemList` of every registered site (dead included; same membership as `sites.json`, whose order stays sites.yaml order) in directory order, with `ListItem` `position` (from 1), `name` and `url`. Each `/pref/[code]` page adds a `BreadcrumbList`: `ホーム` → prefecture name, with absolute URLs. Absolute URLs everywhere use the same site origin as `canonical`.

Freshness and /about
13. A new function in `src/lib/data.ts` (not coverage math), `loadRegistryUpdatedOn(sitesYamlPath, statusJsonPath)`, is called once per page or endpoint, and its result is passed into the builders and pages as `registryUpdatedOn` (Pushback 2). It returns `registry_updated_on`: the later of the max `added_on` in sites.yaml and the max `last_checked` in status.json. `last_checked` is converted to a calendar date in Asia/Tokyo, e.g. `2026-12-17T00:10:00.000Z` → `2026-12-17`, and `2026-12-13T21:00:00Z` → `2026-12-14`. If status.json is missing or empty, the function uses `added_on` alone. If there is no date at all (empty registry and no status records), it throws, which fails the build. Malformed timestamps are already rejected by `loadStatusRecords`. Unit tests cover both timezone cases, the missing-file case and the throw.
14. Home and `/about` show the date visibly in Japanese as `<time datetime="YYYY-MM-DD">YYYY年M月D日</time>`, labeled 掲載データ更新日. Never label it 最終確認 or データ更新日 without the 掲載 qualifier. On `/about`, a sentence next to it says that the date tracks the site registry and health-check results, and that population figures are as of `population_reference_date` (Pushback 4).
15. On `/about`, the 更新について health-check bullet no longer says 準備中 or 毎日. It describes the actual rules from `scripts/healthcheck.ts:51-68` (Pushback 5):
    - Checks run automatically every week (Monday morning, JST).
    - A site becomes 停止 after `DEAD_FAILURE_THRESHOLD` (3) consecutive failed checks. Below that, a failed check keeps the previous status.
    - A site that responds becomes 更新停止 when its known repository has had no push for more than `STALE_DAYS` (120) days. Sites with no known repository are judged on response only.
    - 準備中 is set by hand and is not changed automatically.

    A test renders `/about` and asserts that the health-check bullet contains 毎週, 月曜, `${DEAD_FAILURE_THRESHOLD}回`, `${STALE_DAYS}日` and リポジトリ, using the constants imported from `scripts/healthcheck.ts`. It also asserts that the bullet does not contain 毎日 or 仕組みを準備中. The word 準備中 may appear, because it is the status name.
16. `/about` gains a short section データの再利用 (Japanese). It links `/llms.txt`, `/llms-full.txt`, `/api/coverage.json` and `/api/sites.json`, and says the data is generated at build time from the registry.

og:image
17. `public/og.png` exists, is exactly 1200×630 (`sips -g pixelWidth -g pixelHeight public/og.png`) and is under 300 KB. Its committed source `public/og.svg` (or a path under `scripts/og/`) is in the repo. The card shows only: みらい議会マップ, a Japanese tagline (全国の地方議会「みらい議会」サイトまとめ or similar), and a visible 非公式. It has no counts, percentages or dates (a static image would go stale), no チームみらい logo or name, and no `#2aa693` (`grep -rniI 2aa693 src public` stays 0 matches). Japanese glyphs render correctly, which is checked visually by opening the PNG. If CJK glyphs render as tofu, the implementer stops and reports instead of switching to English text.
18. `Layout.astro` emits `og:image` (absolute URL), `og:image:width` 1200, `og:image:height` 630, `og:image:alt` (Japanese), `twitter:card` = `summary_large_image` and `twitter:image`.

Headers and guardrails
19. `vercel.json` keeps `cleanUrls: true` and adds `headers`. `/api/(.*)` gets `Access-Control-Allow-Origin: *` and `Content-Type: application/json; charset=utf-8`. `/llms.txt` and `/llms-full.txt` get `Access-Control-Allow-Origin: *` and `Content-Type: text/plain; charset=utf-8`. The endpoints also return those Content-Types from their `GET` handlers.
20. The footer disclaimer still appears on all 51 pages. Municipality and prefecture codes stay strings everywhere. `data/municipalities.csv`, `public/geo/*`, `data/sites.yaml` and `data/status.json` are byte-identical to baseline.
21. All five gates pass: `pnpm validate`, `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build`. The test count only grows: the 165 baseline tests stay and none are deleted or weakened.
22. `knowledge/log.md` gets an English entry for this change. `README.md` gets a short section that lists the llms and API URLs.

## Baseline

- Checkout: `/Users/ken/antigravity/Mirai_gikai_map`
- Branch: `main`, commit `5390173`
- Dirty files: only this plan file (untracked). `implementation_plan.md` is an older, committed plan; leave it alone.
- Gates at baseline: `pnpm test` 165 passed (7 files), `pnpm validate` OK (67 sites). Lint, typecheck and build passed per `_handoff.md`; re-record them at start.

## Target Files

- `src/lib/metrics.ts`: new exported helpers for per-status site counts and a per-site "counts toward coverage now" flag. Existing functions are unchanged.
- `src/lib/data.ts`: new data-date function (AC 13).
- `src/lib/ai-export.ts` (new): pure builders that take `{ sites, municipalities, origin, registryUpdatedOn }` (all loaded or computed by the caller), and return the coverage object, the sites object, the llms.txt string, the llms-full.txt string and the JSON-LD objects. No file I/O and no math; they call metrics.ts.
- `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts`, `src/pages/api/coverage.json.ts`, `src/pages/api/sites.json.ts` (new): thin `GET` endpoints that load data, call the builders and set Content-Type.
- `src/layouts/Layout.astro`: optional `jsonLd` prop (array of objects) emitted after the `WebSite` block; og:image and Twitter large-card tags.
- `src/pages/index.astro`: passes the `Dataset` JSON-LD; shows the 掲載データ更新日 `<time>`.
- `src/pages/sites.astro`: passes the `ItemList` JSON-LD.
- `src/pages/pref/[code].astro`: passes the `BreadcrumbList` JSON-LD.
- `src/pages/about.astro`: corrected 更新について copy, the 掲載データ更新日 `<time>`, and the new データの再利用 section.
- `public/og.png` + its SVG source (new).
- `vercel.json`: `headers` block.
- `tests/metrics.test.ts`, `tests/data.test.ts`, `tests/pages.test.ts`, and a new `tests/ai-export.test.ts`: tests for AC 2–7, 9–15 and 18.
- `README.md`, `knowledge/log.md`: documentation.

## Key Decisions

- **One builder module, thin endpoints.** All four outputs and the JSON-LD come from `src/lib/ai-export.ts`, so they cannot disagree, and tests can call the builders without an Astro build.
- **snake_case public JSON** with `schema_version: 1`, matching the on-disk data style. Rates appear twice, as raw 0–1 numbers and as the exact `formatPercent` string the HTML shows, so consumers do not re-round differently.
- **No timestamps from the wall clock.** `registry_updated_on` is data-derived (F1), so a code-only deploy does not move it and builds are reproducible. Its known limit is that a hand edit to an existing sites.yaml entry (URL fix, `building` flip) does not move it; that is accepted.
- **`notes` excluded** from every public output (F2). Operator fields stay, because they are already rendered by `SiteCard.astro`.
- **All registry entries in machine outputs,** with `status` and both coverage flags, so consumers can reproduce the homepage numbers by filtering. The `ItemList` follows the same rule.
- **og:image is a committed static asset,** not generated during `pnpm build`. Rasterize the SVG once with whatever is already available locally. `sharp@0.34.5` sits in `node_modules/.pnpm` only as a transitive dependency, and `rsvg-convert` / ImageMagick are not installed. **No `package.json` or lockfile changes.** If nothing usable can render it, stop and report; the user can supply the PNG.
- **JSON-LD as separate script tags** (not `@graph`), with the existing `WebSite` block first and untouched.
- **Endpoints excluded from the sitemap.** This is expected to be automatic (`@astrojs/sitemap` covers page routes). Add a `filter` to `astro.config.mjs` only if AC 8 fails without one.
- Visible date on home and `/about` only. The footer is not changed.

## Milestones

1. Baseline: record branch, commit, dirty files and all five gate results.
2. `metrics.ts` and `data.ts` helpers with unit tests.
3. `ai-export.ts` builders, the four endpoints, and consistency/determinism tests; `pnpm build` shows the four files and a clean sitemap.
4. Layout JSON-LD prop and og meta; page JSON-LD on home, /sites and /pref; the `/about` copy, date and reuse section; page tests.
5. `public/og.png` and its source, plus the visual check.
6. `vercel.json` headers.
7. README, `knowledge/log.md`, full gates, determinism double-build, evidence.

## Validation

Prerequisite: the dependencies are already installed. Do not run `pnpm install` with changes.

```bash
pnpm validate && pnpm test && pnpm lint && pnpm typecheck && pnpm build
```

Then run one assertion script, `.claude/scratch/verify-ai-export.mjs` (scratch, gitignored, not committed), with `node`. It exits non-zero on the first failure and prints each check:
- The four dist files exist; both JSON files parse. `sites.count === sites.sites.length === 67` and no site has `notes`. `coverage.prefectures.length === 47`, and every `pref_code` / `assembly.code5` is a string of length 2 / 5.
- `dist/sitemap-0.xml` contains no `llms` and no `/api/`. Its `<loc>` set equals exactly the 51 expected routes: `/`, `/sites/`, `/about/`, `/submit/` and `/pref/01/`…`/pref/47/` (match the trailing-slash form the sitemap actually uses).
- The set of `dist/**/index.html` equals the same 51 routes, and each contains the footer disclaimer sentence.
- `public/og.png` is 1200×630 (`sips`) and its byte size is below 307200.
- `grep -rniI 2aa693 src public` has 0 matches, checked by count and not by exit status.
- `git diff --quiet 5390173 -- data public/geo` succeeds.
- Determinism: hash the four dist files, run `pnpm build` again, and **only if it exits 0**, re-hash and require identical hashes.

Record the script's full output in Execution Evidence.

Use the scratchpad or `.claude/scratch/` instead of `/tmp` if it is writable. Not verifiable locally: production response headers on Vercel (CORS, charset) and how AI crawlers or social cards actually render. List these as unverified.

## Scope and Delivery

- Local working-tree changes only. **No commit, no push, no deploy.** A push to `main` deploys production. The user reviews and commits.
- Do not run `pnpm healthcheck` or `pnpm discover`, which can overwrite committed data or open GitHub issues.
- Do not edit `data/*`, `public/geo/*`, generator scripts, `PLAN.md`, `CLAUDE.md`, `AGENTS.md`, `.claude/` (except new files under the gitignored `.claude/scratch/`), or GitHub workflows.
- No new npm dependencies and no `package.json` or lockfile changes.
- Out of scope: per-prefecture OGP images (Approach C), a data license decision, the stale health-check prose in `PLAN.md` (it says daily and 7 failures; left for a separate docs pass), and robots.txt changes.

## Risks and Assumptions

- **CJK rendering for og.png** may fail with the tools at hand. Mitigation: stop and report (AC 17).
- **`last_checked` lags the true last run** (F1). `registry_updated_on` is the latest registry addition or recorded health-check change, not a complete modification date. Population or municipality data changes and hand edits to existing sites.yaml entries do not move it. It is labeled and documented accordingly (Pushback 4).
- **Vercel header behavior** for static `.txt`/`.json` with `cleanUrls` is assumed and verifiable only after deploy.
- **`Astro.site` in endpoints.** Endpoints must build absolute URLs from the same origin logic as `Layout.astro` (`Astro.site`, fallback `https://mirai-gikai-map.vercel.app`). On Vercel this follows `VERCEL_PROJECT_PRODUCTION_URL`.
- **Sitemap exclusion** of endpoints is assumed automatic; AC 8 tests it.
- **Test container rendering:** the new Layout prop must keep `experimental_AstroContainer` rendering working for all existing page tests.

## Pushback

1. **BLOCKING — The planned reviewer conflicts with repository instructions.**  
   **Problem:** The plan specifies an Opus auditor.  
   **Evidence:** [Plan line 114](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:114) conflicts with [AGENTS.md line 33](/Users/ken/antigravity/Mirai_gikai_map/AGENTS.md:33), which requires GPT-6.1 Sol at medium for Codex auditing. AGENTS.md also reserves writes for the Builder.  
   **Consequence:** Following the plan’s routing would violate the current project instructions.  
   **Suggested change:** Specify the current project agents, models, fresh-context audit, and write boundaries explicitly.

2. **BLOCKING — The pure builders lack an input needed to calculate freshness.**  
   **Problem:** Builders receive sites, municipalities, and origin, but must produce `data_updated_on`, which also depends on status-record timestamps.  
   **Evidence:** [Plan line 175](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:175) specifies those inputs and prohibits file I/O. AC 13 requires `last_checked`; [data.ts line 146](/Users/ken/antigravity/Mirai_gikai_map/src/lib/data.ts:146) shows that `loadSites()` discards that timestamp.  
   **Consequence:** The implementer must invent an interface, read files inside supposedly pure builders, or calculate an incomplete date.  
   **Suggested change:** Add an explicit `dataUpdatedOn` argument, computed once through the data helper and passed consistently to builders and pages. Specify empty-input and invalid-date behavior.

3. **BLOCKING — Validation does not adequately connect tested builders to delivered files.**  
   **Problem:** Correct builder tests could coexist with incorrectly wired endpoints or malformed rendered JSON-LD.  
   **Evidence:** [Plan line 189](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:189) emphasizes testing builders without a build. The built-artifact check at [line 216](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:216) checks only counts and absence of `notes`. Existing metadata tests use substring assertions ([pages.test.ts line 108](/Users/ken/antigravity/Mirai_gikai_map/tests/pages.test.ts:108)).  
   **Consequence:** Wrong statuses, rates, dates, origins, or JSON-LD relationships could survive the stated checks.  
   **Suggested change:** Require assertions against the actual built JSON/text files and parsed JSON-LD scripts: complete normalized records, metrics, dates, URLs, block counts, and HTML agreement. Include a synthetic `</script>` value to exercise escaping and a nondefault origin to expose hardcoding.

4. **ADVISORY — The freshness label promises more than its inputs establish.**  
   **Problem:** The plan acknowledges existing-site edits as a limitation, but also ignores changes to population data and municipality metadata, even though these change exported metrics.  
   **Evidence:** AC 13 uses only `added_on` and `last_checked` ([plan line 149](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:149)); coverage calculations depend on municipality populations ([metrics.ts line 135](/Users/ken/antigravity/Mirai_gikai_map/src/lib/metrics.ts:135)). The risk section nevertheless calls the result “the latest date the data changed.”  
   **Consequence:** Materially changed datasets can retain an old visible date and `dateModified`.  
   **Suggested change:** Define this explicitly as a registry/status-derived date and disclose its limitations in public copy, or choose a deterministic modification source covering all dataset inputs. Do not describe it as a complete modification date.

5. **ADVISORY — The replacement health-check explanation omits status-rule exceptions.**  
   **Problem:** AC 15 describes stopping and staleness as unconditional transitions.  
   **Evidence:** [healthcheck.ts line 65](/Users/ken/antigravity/Mirai_gikai_map/scripts/healthcheck.ts:65) preserves `building`, retains previous status below the failure threshold, and applies staleness only after a successful response with known repository activity. [Line 82](/Users/ken/antigravity/Mirai_gikai_map/scripts/healthcheck.ts:82) also reuses previous repository timestamps when fresh retrieval fails.  
   **Consequence:** The corrected explanation can still misdescribe actual behavior. Tests checking only `3回` and `120日` would pass.  
   **Suggested change:** Qualify the copy for manually managed preparation status, reachable sites, and available repository information; test those qualifications and the weekly schedule.

6. **ADVISORY — Ordering and coverage wording need separate contracts.**  
   **Problem:** “Matching `sites.json`” could encourage reuse of registry order for the directory JSON-LD, while the directory has a different order. The full-text listing also leaves “whether it counts toward coverage” ambiguous between eligibility and current contribution.  
   **Evidence:** AC 3 requires YAML order; AC 12 requires rendered directory order. [sites.astro line 12](/Users/ken/antigravity/Mirai_gikai_map/src/pages/sites.astro:12) sorts by prefecture, assembly level, code, and ID. AC 3 exports two distinct coverage flags, but AC 5 names only one coverage description.  
   **Consequence:** JSON-LD positions can disagree with visible cards, and an eligible dead site can be described as currently contributing.  
   **Suggested change:** State that API matching means membership and values, specify a shared directory ordering rule, and require both eligibility and current-contribution labels in the full listing.

7. **ADVISORY — The JSON-LD acceptance criteria do not fully match the Goal.**  
   **Problem:** The Goal requests page-specific JSON-LD “with `dateModified`,” but only the homepage Dataset has a freshness requirement.  
   **Evidence:** [Plan line 122](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:122) versus AC 11–12 at [line 145](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:145).  
   **Consequence:** An implementation can satisfy every detailed criterion while leaving directory and prefecture freshness unspecified.  
   **Suggested change:** Clarify whether freshness belongs only to the Dataset. If other pages need it, specify the appropriate page-level structured-data objects and tests.

8. **ADVISORY — Several validation commands can give misleading results.**  
   **Problem:** The validation block does not reliably enforce all its stated expectations.  
   **Evidence:** [Plan lines 217–223](/Users/ken/antigravity/Mirai_gikai_map/implementation_plan-20261217-ai-optimization.md:217): zero-match `grep` returns a nonzero exit status; page counts do not verify exact route membership; PNG size is unchecked; and the second build is separated from hashing by `;`, allowing comparison after a failed build.  
   **Consequence:** Automation can reject a correct result or accept incomplete evidence and leftover artifacts.  
   **Suggested change:** Use explicit assertions for exact routes, sitemap membership, PNG dimensions and byte size, and protected-file hashes. Make determinism comparison conditional on both builds succeeding.

No files were changed. I checked the repository instructions, plan, loaders, metrics, pages, components, tests, workflow, configuration, and installed sitemap implementation. Builds and tests were not run because they can write files.

## Pushback Response

1. **REJECTED.** AGENTS.md's routing governs how Codex delegates among its own subagents. It does not override the user's explicit choice of the conductor-handoff workflow, where review belongs to a fresh Claude session. CLAUDE.md (Claude's routing) names the Opus `mirai-gikai-map-auditor` for exactly this fresh-context, read-only audit. The write boundary is consistent: Codex is the only writer (Builder role), and the auditor is read-only. Clarified in Framing Check → Routing ruling: Codex spawns no auditor or checker of its own.
2. **ACCEPTED.** Builders now take `registryUpdatedOn` explicitly. `loadRegistryUpdatedOn(sitesYamlPath, statusJsonPath)` in `data.ts` computes it, and it is passed to builders and pages. Empty-input (throw) and missing-status behavior are specified, and malformed timestamps are already rejected by `loadStatusRecords`. Revised: AC 13, Target Files.
3. **ACCEPTED.** Added AC 6a: endpoint `GET` wiring tests with a non-default origin, parsed (not substring) JSON-LD tests with exact block counts, an escaping test using a value that contains `</script>`, and a post-build comparison of dist files against builder output. Revised: AC 6a, Validation.
4. **ACCEPTED.** The field is now `registry_updated_on`, and the visible label is 掲載データ更新日. /about explains its scope and that population follows `population_reference_date`. The Risks wording no longer calls it a complete modification date. A complete content hash or date across all inputs was considered and rejected: the CSV has no edit date, and git dates are not available in every build context. Revised: AC 2, 3, 13, 14; Risks.
5. **ACCEPTED.** The /about copy must state the actual rules: weekly on Monday JST; 停止 after 3 consecutive failures, keeping the previous status below that; 更新停止 only for responding sites with a known repository; 準備中 set by hand. The test asserts 毎週, 月曜, 3回, 120日 and リポジトリ, and the absence of 毎日 / 仕組みを準備中. Revised: AC 15.
6. **ACCEPTED.** `sortSitesForDirectory` is one shared function, holding the current `sites.astro` comparator unchanged, and is used by /sites, its `ItemList` and `llms-full.txt`. `sites.json` keeps sites.yaml order; "matching" now means membership and values. `llms-full.txt` carries both 集計対象 and 現在カバー率に算入. Revised: AC 5, 12.
7. **ACCEPTED (as a clarification).** `dateModified` belongs to the `Dataset` only. `ItemList` and `BreadcrumbList` are Schema.org Intangibles, and adding `WebPage` wrappers just to carry a date would add surface without value. The Goal is reworded to say so. Revised: Goal item 3.
8. **ACCEPTED.** Validation is now one assertion script with exact route sets (not counts), the sitemap `<loc>` set, PNG dimensions and byte size, a count-based grep, a protected-file diff, and a determinism comparison gated on the second build's exit status. Revised: Validation.

## Changes from Plan

1. **Additional helpers within the planned files.** Original: add date loading in `data.ts` and status counts/current-coverage helpers in `metrics.ts`. Replacement: also export `formatRegistryDate` from `src/lib/data.ts` and `positionSites` from `src/lib/metrics.ts`. Reason: share Japanese date presentation and keep the one-based ItemList position calculation out of the pure builders. Affected files: those two libraries, their tests, the home/about pages and `src/lib/ai-export.ts`. Effect: AC 9, 12 and 14 remain intact; no acceptance criterion changed.

2. **Routing deviation, then correction.** Original: the main Codex session implements, with a later independent fresh Claude Opus audit. Earlier in this execution, the main session interpreted the then-active project instructions as requiring a project Builder and delegated implementation to `mirai_gikai_map_builder`. That agent inherited the global settings then read as `gpt-6.3-astra`, medium; it did not use the plan's Sol override. A later attempt to start the new shared `builder` role failed with `unknown agent_type 'builder'` and did no work. The user then explicitly confirmed that the main session is the Builder and that the independent audit belongs to fresh Claude Opus. Replacement: the main session inspected the work, strengthened the visible-directory-order test, reran all validation and completed this evidence, without any further agent delegation or model-change command. Reason: honor the user's explicit task-specific routing clarification. Affected files: no agent/configuration file was edited by this implementation; this plan records the deviation. Effect: implementation checks were rerun in the main session; independent audit is pending outside this session and is not claimed here.

3. **Preservation evidence for external instruction changes.** Original: preserve the initial dirty files unchanged. During execution the user externally updated `AGENTS.md` and removed the three project agent TOMLs. Replacement: retain the original non-overwriting backup, record the externally supplied state separately, and assert that this implementation leaves that state untouched. Reason: restoring the initial versions would overwrite the user's external work. Affected evidence files: `.claude/scratch/external-instructions-snapshot.json`, `.claude/scratch/verify-ai-export.mjs`, and this plan. Effect: no product acceptance criterion changed; the protected data/geometry/package/lock/config assertions remain mandatory. `AGENTS.md`, `.codex/config.toml` and `.codex/agents/*` are external changes, not implementation edits.

4. **Documentation and local evidence details.** Original: README lists the four machine-readable URLs; one gitignored artifact assertion script records validation. Replacement: retain that section, remove the README's now-stale fixed 165-test count, and add gitignored validation-result/inventory files plus an attempted gate-driver script. Reason: avoid stale documentation, keep real outputs reviewable, and enumerate generated/backup artifacts. Affected files: `README.md`, this plan and the scratch files listed below. The driver hit a sandbox IPC restriction; the five prescribed gates were instead run directly, without changing their definitions. Effect: AC 21–22 and the Validation requirements are preserved.

All planned product target files were implemented. No planned product file was omitted; no product file outside Target Files was added. No sitemap filter was needed, because the exact-route check passed with `astro.config.mjs` unchanged. Milestones were completed with overlapping implementation of helpers, endpoints and pages before final verification; no intermediate build is presented as final acceptance. The Goal, Acceptance Criteria, Scope and Delivery, and accepted pushback decisions are unchanged.

## Execution Evidence

### Fix Round 1 update (2026-12-17)

- Checkout and branch: `/Users/ken/antigravity/Mirai_gikai_map`, `main`. Round starting and ending commit: `5390173415b9ca08fd751436259bf42542873cb0`, unchanged. No commit, push or deploy. The main session performed all work; no subagent was spawned and no model setting was changed.
- The entire preceding implementation and external instruction/configuration work was already dirty at round start. Non-overwriting round backup: `.claude/scratch/backups/20261217-095907-fix-round-1/`. It contains `status.txt`, `commit.txt`, a SHA-256 manifest of tracked and nonignored untracked files (including deleted paths as null), and before-state copies of the six source/test/documentation targets, this plan, and the artifact verifier.
- Round-touched delivery files: `README.md`, `src/lib/ai-export.ts`, `src/layouts/Layout.astro`, `src/pages/about.astro`, `tests/ai-export.test.ts`, `tests/pages.test.ts`, and this plan. These are a subset of the original implementation inventory below. Round-touched scratch files: `.claude/scratch/verify-ai-export.mjs`, `.claude/scratch/ai-export-determinism-build.log`, `.claude/scratch/og-fix-round-1.png`, and the new backup directory. Builds regenerated ignored `dist/` and cache outputs.
- Compared with the round manifest, only those seven delivery files changed. Existing dirty/untracked state is preserved; the staged/unstaged/untracked path inventory remains the same as the preceding implementation. `AGENTS.md`, `.codex/`, `data/`, `public/geo/`, `package.json`, the lockfile, and both OGP source assets are byte-identical to the round baseline (deleted instruction files remain deleted).
- All five gates ran again: `rtk pnpm validate` exit 0 (67 sites); `rtk pnpm test` exit 0 (230 tests in 8 files); `rtk pnpm lint` exit 0 (44 files); `rtk pnpm typecheck` exit 0; `rtk pnpm build` exit 0 (36 checked files, no diagnostics; 51 HTML pages and four exports). Lint initially reported two formatting differences in the edited TypeScript; these were corrected with apply_patch and lint passed on rerun. The existing 1,054.88 kB map chunk warning remains. `rtk git diff --check` passed.
- `rtk proxy node .claude/scratch/verify-ai-export.mjs` exit 0. Its second `rtk pnpm build` exited 0 before hashes were compared. The verifier now asserts exact sitemap paths without slash normalization, exported page URL equality with built canonicals/sitemap, all 47 breadcrumbs, and exact footer text equality with `DISCLAIMER` across all 51 pages. No existing assertion was removed or weakened.
- README's rasterization command was exercised with only the destination changed to `.claude/scratch/og-fix-round-1.png`. `sharp@0.34.5` with `.png({palette:true})` reproduced `public/og.png` byte for byte: 18,024 bytes, SHA-256 `5c51e10e56ed98003dcf01bb7e55f15a6fb49edbe8224eadf21d15a8c4814924`. The public PNG was not rewritten. Font availability remains an explicit reproduction prerequisite.
- This is implementation self-check evidence. Independent re-review, Node 22 execution, Vercel response/redirect behavior, and real social-card/browser rendering remain unverified; no deployment evidence is claimed.

Full round artifact-verifier output (supersedes earlier export hashes):

```text
PASS all four dist files byte-match builders for configured production origin
PASS JSON parses: 67 complete sites, no notes, 47 prefectures, string codes
PASS sitemap exact 51 HTML routes; no machine endpoints
PASS dist exact 51 HTML routes; disclaimer and parsed WebSite block on every page
PASS exported page URLs and all 47 breadcrumbs equal built canonical and sitemap URLs; footer equals DISCLAIMER
PASS parsed Dataset/ItemList/all 47 BreadcrumbLists, directory order, dates and national/prefecture HTML metrics agree
PASS sips PNG dimensions 1200×630; 18024 bytes < 307200
PASS forbidden color grep match count 0
PASS protected data/geo byte-identical; package/lock/astro config unchanged
EXTERNAL CHANGE preserved AGENTS.md: 66daef18b2c4203a09dc04ae9211314cf43d9464c9deea3a5f56a7d3c73c36b9 -> 1d825a9cad49b07ec8db754081fdd38367ed23ca1d4a4e46c13aeb3639016fc3
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_builder.toml: 0caed6442408a7bb61f34003ecd1e456897d1c2eac4e187e024663ef50ab194d -> deleted externally
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_checker.toml: 2b1c6ba4e6aec6ec71a673896c43530ab0a3c19fda4e8214dac039504bdc6a25 -> deleted externally
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_auditor.toml: 4d390c5031d7060f98b37a2dc2c3c00ceda6d77e36a4fda910a676c3816dd079 -> deleted externally
PASS second rtk pnpm build exit 0 (full output: .claude/scratch/ai-export-determinism-build.log)
PASS deterministic SHA-256 llms.txt: 1094a46d7c3540e7480b6a8eabc75f77d07364043373f1374ad786572132c03c
PASS deterministic SHA-256 llms-full.txt: dd423e4c51cf0b40a1a9275a82400a3014504c118f33f421c7a2ae7debc0dffc
PASS deterministic SHA-256 api/coverage.json: 7364a9068df62b46563c68b0cec566cb034a8a47c1e4347352c237ad128381ac
PASS deterministic SHA-256 api/sites.json: c31cacd444d3d25f184009474b60ca2472792565a1bf4fb656d9e2f361c68396
PASS all artifact assertions completed
```

### Actual baseline, preservation and delivery

- Checkout: `/Users/ken/antigravity/Mirai_gikai_map`.
- Branch at start and finish: `main`.
- Starting commit: `5390173415b9ca08fd751436259bf42542873cb0`.
- Ending commit: `5390173415b9ca08fd751436259bf42542873cb0` (unchanged; no commit, push or deploy).
- Actual pre-edit dirty state, correcting the older Baseline section: modified `AGENTS.md`, `.codex/config.toml`, `.codex/agents/mirai_gikai_map_builder.toml`, `.codex/agents/mirai_gikai_map_checker.toml`, and `.codex/agents/mirai_gikai_map_auditor.toml`; this plan was untracked. These instruction/configuration changes were pre-existing and external, not ours. The three TOMLs were subsequently deleted externally and `AGENTS.md` changed externally; they were not restored or edited by this implementation.
- Non-overwriting original backup: `.claude/scratch/backups/20261217-093549-ai-export/`, including `status.txt`, `commit.txt`, the original plan, dirty instruction/configuration files and affected current files. `manifest.json` records original SHA-256 values. The backup contains 93 files; the inventory below enumerates them.
- The final artifact script checked every protected baseline data/geo hash and `git diff --quiet 5390173 -- data public/geo`. It also checked `package.json`, `pnpm-lock.yaml`, `astro.config.mjs`, and the externally supplied instruction-state snapshot. All passed. No dependency installation, generator, healthcheck or discovery command was run.
- `PLAN.md`, `CLAUDE.md`, `implementation_plan.md`, workflows, `robots.txt` and existing `.claude/` instructions were not edited. Scratch writes are under the permitted gitignored `.claude/scratch/` subtree.
- This is Builder implementation evidence and self-review, not an independent audit verdict. The fresh Claude Opus audit is left to the conductor as explicitly requested.

### Every implementation file touched

Modified/new product, test, documentation and plan files:

```text
README.md
knowledge/log.md
src/layouts/Layout.astro
src/lib/metrics.ts
src/lib/data.ts
src/lib/ai-export.ts
src/pages/index.astro
src/pages/sites.astro
src/pages/pref/[code].astro
src/pages/about.astro
src/pages/llms.txt.ts
src/pages/llms-full.txt.ts
src/pages/api/coverage.json.ts
src/pages/api/sites.json.ts
public/og.svg
public/og.png
vercel.json
tests/metrics.test.ts
tests/data.test.ts
tests/pages.test.ts
tests/ai-export.test.ts
implementation_plan-20261217-ai-optimization.md
```

Authorized scratch/evidence writes:

- `.claude/scratch/backups/20261217-093549-ai-export/**`: the non-overwriting backup and manifest.
- `.claude/scratch/verify-ai-export.mjs`: new artifact verification script.
- `.claude/scratch/external-instructions-snapshot.json`: preservation snapshot, including externally deleted files as null.
- `.claude/scratch/ai-export-determinism-build.log`: the artifact script's second-build output, updated by each execution of that new script.
- `.claude/scratch/final-ai-validation.mjs`: attempted gate driver; it stopped at the first failing sandboxed validation and did not claim later gates ran.
- `.claude/scratch/ai-export-final-HLPZ7y/validate.log` and `results.json`: that failed driver's real output/result.
- `.claude/scratch/ai-export-final-results.json`: final test/lint/typecheck/build/artifact tool output, including completion results for yielded commands. The direct final validate result is recorded in the command table below.
- `.claude/scratch/ai-export-artifact-inventory.json`: enumerates 116 generated `dist/` files, 4 `.astro/` files present after validation, and all 93 backup files. Builds may regenerate ignored outputs and caches; these are not delivery source files.
- Older `.claude/scratch/{validate,test,lint,typecheck,build}.log` files were only read. They report an older 21-site/164-test run and are **not evidence for this execution**.

### Command results

All shell commands used the `rtk` prefix. Repeated independent source/instruction reads used `rtk read` or `rtk proxy sed`; successful reads returned 0. They covered the complete plan (including Framing, Framing Check, Pushback and Pushback Response), repository instructions, loaders/metrics, pages/layout, tests, workflow, healthcheck implementation and configuration. The failed reads and diagnostics are recorded separately below.

Baseline gates were run before product editing and recorded at that point by the earlier Builder:

| Command | Real result at baseline |
| --- | --- |
| `rtk git status --short --branch` | 0; `main...origin/main`, with the actual dirty files listed above. |
| `rtk git rev-parse HEAD` | 0; starting commit shown above. |
| `rtk pnpm validate` | 0; 67 registered sites validated. |
| `rtk pnpm test` | 0; 165 tests in 7 files passed. |
| `rtk pnpm lint` | 0; 38 files checked. |
| `rtk pnpm typecheck` | 0. |
| `rtk pnpm build` | 0; 51 pages, with the existing Vite chunk-size warning. |

Final gates were rerun directly in the main session after the README and directory-order-test corrections:

| Command | Real final result |
| --- | --- |
| `rtk pnpm validate` | 0; 67 sites validated. The approved direct command ran outside the sandbox after the IPC failure below. |
| `rtk pnpm test` | 0; 230 tests in 8 files passed (149 page, 26 metrics, 10 export, 8 data, and the unchanged other suites). All original 165 tests remain; no original assertion was removed or weakened. |
| `rtk pnpm lint` | 0; 44 files checked, no fixes applied. |
| `rtk pnpm typecheck` | 0; RTK reported TypeScript compilation completed. |
| `rtk pnpm build` | 0; Astro check: 36 files, 0 errors/warnings/hints; static build: 51 HTML pages and all four endpoint files. Vite still warns about the existing 1,054.88 kB map-related chunk exceeding 500 kB. |
| `rtk proxy node .claude/scratch/verify-ai-export.mjs` | 0; complete output below. This includes a second `rtk pnpm build` that exited 0 before hash comparison. |
| `rtk proxy git diff --check` | 0; no whitespace errors. |
| `rtk proxy git status --short --untracked-files=all` | 0; remaining dirty files listed below. |
| `rtk git rev-parse HEAD` | 0; ending commit unchanged. |
| `rtk git branch --show-current` | 0; `main`. |
| `rtk proxy git diff --quiet 5390173 -- data public/geo package.json pnpm-lock.yaml astro.config.mjs PLAN.md CLAUDE.md implementation_plan.md .github public/robots.txt` | 0; final protected-path comparison unchanged. |
| `rtk proxy node -e` final original-plan/presence assertions | 0; original plan is preserved verbatim as a prefix, and Changes from Plan / Execution Evidence each occur exactly once. |
| `rtk proxy rg -n '^## Changes from Plan\|^## Execution Evidence' implementation_plan-20261217-ai-optimization.md` | 0; both appended section headings found. |

Additional checks and unsuccessful iterations (not represented as passing):

| Command/action | Real result |
| --- | --- |
| First implementation `rtk pnpm lint` | 1; 10 formatting/import-order errors. |
| `rtk pnpm exec biome check --write` restricted to the 17 authorized touched code/test/config files | 0; fixed 8 files. The subsequent lint passed; no whole-repository auto-fix was used. |
| First `rtk proxy node .claude/scratch/verify-ai-export.mjs` | 1 at the initial instruction-hash assertion after the preceding artifact checks passed. It detected external instruction edits. The script was corrected to assert protected product inputs unchanged while separately preserving/reporting the user's external state. Final runs passed. |
| `diff -u` of original/current AGENTS (under RTK) | 1 signaled observed differences, not a product check failure. |
| Initial instruction SHA inventory (under RTK) | 1 because a project agent TOML had been deleted externally. The replacement snapshot handles missing external files explicitly; nothing was restored. |
| `rtk read src/lib/types.ts src/lib/metrics.ts src/lib/data.ts` | 1 because `types.ts` does not exist; the other two files were read successfully. |
| `rtk grep -n 'Mirai_gikai_map\\|ai-optimization' /Users/ken/.codex/memories/MEMORY.md` | 1, no relevant memory matches; no memory-derived project fact was used. |
| `rtk ls .claude/scratch/backups/20261217-093549-ai-export/.claude` | 1; that subdirectory does not exist. No evidence was inferred from it. |
| `rtk proxy node .claude/scratch/final-ai-validation.mjs` | 1; first nested `rtk pnpm validate` failed with `listen EPERM` at the local tsx IPC pipe. The driver stopped; the remaining commands in it did not run. Its log/result files preserve the failure. |
| Escalated retry of that driver | Tool request rejected with `approval request failed`; no process exit result and no successful run claimed. Required gates were subsequently run as direct, already-approved `rtk pnpm` commands. |
| Direct `rtk pnpm validate/test/lint/typecheck/build` with the approved pnpm escalation prefix | All exited 0, individually, as shown above. No alternate gate implementation or package-script edit was used. |
| Main-session `rtk proxy node -e` static assertions | 0; the original `const structuredData` WebSite object source equals its original backup exactly; all three Vercel rules have the requested CORS/MIME values and `cleanUrls` remains true. |
| `rtk proxy node -e` recursive evidence inventory | 0; output saved by apply_patch to `.claude/scratch/ai-export-artifact-inventory.json`. |
| One-time local SVG rasterization using the already-installed sharp 0.34.5 (earlier Builder) | Produced `public/og.png`; no dependency files changed. Exact inline command text was not retained in the handoff, so no command transcript is claimed for it. Dimensions, size and visual result were independently checked below. |
| `view_image(public/og.png)` | Opened successfully. Japanese title, tagline and visible 非公式 render clearly, without tofu or clipping; no counts, percentages, dates, party name or logo appear. |

The main session inspected the tracked diff, all new endpoint/builder/test/SVG files, existing tests and the artifact assertion script. The directory comparator is unchanged; APIs retain registry order, while the visible directory, ItemList and full text share directory order. Pure builders contain no file I/O or coverage arithmetic. The main-session page test was strengthened to compare actual rendered card headings, so the order assertion cannot accidentally succeed by reading the JSON-LD block.

### Full final artifact-script output

```text
PASS all four dist files byte-match builders for configured production origin
PASS JSON parses: 67 complete sites, no notes, 47 prefectures, string codes
PASS sitemap exact 51 HTML routes; no machine endpoints
PASS dist exact 51 HTML routes; disclaimer and parsed WebSite block on every page
PASS parsed Dataset/ItemList/all 47 BreadcrumbLists, directory order, dates and national/prefecture HTML metrics agree
PASS sips PNG dimensions 1200×630; 18024 bytes < 307200
PASS forbidden color grep match count 0
PASS protected data/geo byte-identical; package/lock/astro config unchanged
EXTERNAL CHANGE preserved AGENTS.md: 66daef18b2c4203a09dc04ae9211314cf43d9464c9deea3a5f56a7d3c73c36b9 -> 1d825a9cad49b07ec8db754081fdd38367ed23ca1d4a4e46c13aeb3639016fc3
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_builder.toml: 0caed6442408a7bb61f34003ecd1e456897d1c2eac4e187e024663ef50ab194d -> deleted externally
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_checker.toml: 2b1c6ba4e6aec6ec71a673896c43530ab0a3c19fda4e8214dac039504bdc6a25 -> deleted externally
EXTERNAL CHANGE preserved .codex/agents/mirai_gikai_map_auditor.toml: 4d390c5031d7060f98b37a2dc2c3c00ceda6d77e36a4fda910a676c3816dd079 -> deleted externally
PASS second rtk pnpm build exit 0 (full output: .claude/scratch/ai-export-determinism-build.log)
PASS deterministic SHA-256 llms.txt: 7f3d0ffe86b6b78818db74167bdd05f7d9ee771bfba84c53439ae62d1132e17c
PASS deterministic SHA-256 llms-full.txt: a15ddfe2c45a708e567727bf662025f750c9a08347e3c05517f525478ca2f9ac
PASS deterministic SHA-256 api/coverage.json: 665f21d798d0caf9686d7e9f320cd1083316af5752fc39f1d38312e445c7518c
PASS deterministic SHA-256 api/sites.json: e18b7af1ac765ae3955d1e24c00a44ca5bf85850ca417caa970e1e693c1341e2
PASS all artifact assertions completed
```

The script invokes `rtk proxy sips -g pixelWidth -g pixelHeight public/og.png` (1200 × 630; 18,024 bytes, below 307,200), counts `rtk proxy grep -rniI 2aa693 src public` output lines (0 matches; grep's expected no-match status is not treated as failure), and runs `rtk proxy git diff --quiet 5390173 -- data public/geo` (0). Its second-build log is retained at the path above. Hashes are compared only after that build returns 0.

### Acceptance-criterion self-check

| Criteria | Local evidence |
| --- | --- |
| AC 1–3 | Four Astro endpoint modules; complete field-for-field API unit tests, non-default-origin GET wiring, built byte parity; 67 sites and 47 ranked prefectures, string codes and no notes. |
| AC 4–6, 6a | Compact/full Japanese text tests, every prefecture row and directory entry, separate eligibility/current flags; endpoint Content-Type/body/origin tests; parsed container and built JSON-LD, exact block counts and script-ending escape round-trip. |
| AC 7–8 | Conditional second successful build followed by four identical SHA-256 values; exact 51 HTML/sitemap routes, no machine endpoints in sitemap. |
| AC 9 | New counts/current flags/positions come from tested metrics helpers. No new coverage calculation is in endpoints, pages or builders. Existing metric functions are unchanged. |
| AC 10–12 | Original WebSite object source unchanged; serializer escapes less-than characters; Dataset fields and no license; directory comparator shared unchanged; all 47 parsed breadcrumb blocks and canonical-origin agreement. |
| AC 13–14 | Tokyo-date rollover, missing/empty status and no-date/error unit cases; data-derived date and Japanese time elements on home/about; freshness limitations and separate population date disclosed. |
| AC 15–16 | Copy compared with healthcheck constants/logic and Monday-JST workflow; rendered tests assert every qualification and all four reuse links. |
| AC 17–18 | SVG and PNG present locally for review; sips/byte-size check and opened PNG visual check passed; OGP/Twitter metadata tests pass. Source is not committed because delivery explicitly prohibits a commit. |
| AC 19 | GET tests verify MIME/charset; static assertions verify CORS/MIME rules and cleanUrls. Production response behavior remains unverified. |
| AC 20 | All 51 footers checked; protected data/geo hashes and baseline diff pass; string codes preserved. |
| AC 21–22 | All five final gates pass; 230 tests, original tests retained; English knowledge-log entry and README URLs present. |

No acceptance criterion was weakened or rewritten to accommodate the implementation. Locally testable requirements pass this Builder's checks. This does not replace the independent audit.

### Remaining dirty files

Final source state remains intentionally uncommitted. `git status --short --untracked-files=all` reports:

```text
 D .codex/agents/mirai_gikai_map_auditor.toml
 D .codex/agents/mirai_gikai_map_builder.toml
 D .codex/agents/mirai_gikai_map_checker.toml
 M .codex/config.toml
 M AGENTS.md
 M README.md
 M knowledge/log.md
 M src/layouts/Layout.astro
 M src/lib/data.ts
 M src/lib/metrics.ts
 M src/pages/about.astro
 M src/pages/index.astro
 M src/pages/pref/[code].astro
 M src/pages/sites.astro
 M tests/data.test.ts
 M tests/metrics.test.ts
 M tests/pages.test.ts
 M vercel.json
?? implementation_plan-20261217-ai-optimization.md
?? public/og.png
?? public/og.svg
?? src/lib/ai-export.ts
?? src/pages/api/coverage.json.ts
?? src/pages/api/sites.json.ts
?? src/pages/llms-full.txt.ts
?? src/pages/llms.txt.ts
?? tests/ai-export.test.ts
```

The first five entries are the user's external instruction/configuration work, not ours. Ignored backups, scratch evidence, `dist/` and `.astro/` do not appear in this status; they are accounted for above and in the artifact inventory.

### Unverified and pending

- Vercel production CORS/Content-Type/charset behavior under cleanUrls: not deployed or queried for this local change.
- AI crawler indexing/citation behavior and actual social-card rendering/cache refresh: not exercised.
- Native browser/mobile interaction, accessibility behavior and live external site availability were not newly exercised. Container-rendered and built HTML checks do not prove those runtime states.
- CI, production deployment and independent fresh Claude Opus audit: not run by this session. The conductor owns the audit.
- No network installation or remote publication was required. No commit, push, deploy, healthcheck, discovery, external message or global configuration edit was performed.


## Review Round 1

Reviewer: `mirai-gikai-map-auditor` (fresh context, read-only, Claude Opus), 2026-12-17. Report reproduced verbatim:

**Verdict: PASS WITH CONCERNS.** I found no critical or major defects. AC 1–22, 6a and the accepted Pushback items 2–8 have independent evidence. The concerns are five minor findings, a delivery hazard, and checks that can't be run locally (listed at the end).

**Branch and scope.** The checkout is on branch `main` at HEAD `5390173`, with no new commits and nothing staged. Everything is unstaged or untracked:
- **Modified (10):** README.md, knowledge/log.md, src/layouts/Layout.astro, src/lib/data.ts, src/lib/metrics.ts, src/pages/{about,index,sites}.astro, src/pages/pref/[code].astro, tests/{data,metrics,pages}.test.ts, vercel.json.
- **Untracked:** src/lib/ai-export.ts, src/pages/llms.txt.ts, src/pages/llms-full.txt.ts, src/pages/api/{coverage,sites}.json.ts, tests/ai-export.test.ts, public/og.png, public/og.svg, and the plan file.
- **Not judged:** AGENTS.md, .codex/config.toml and .codex/agents/* were excluded as external changes. Their diffs contain no trace of this work (no llms, ai-export, og or coverage strings). I can't prove the implementation never opened them. I can only say the content shows no implementation edits.
- **Protected paths:** `git diff --stat 5390173 -- data public/geo package.json pnpm-lock.yaml astro.config.mjs PLAN.md CLAUDE.md implementation_plan.md .github public/robots.txt .claude` is empty.

### Gates (run by me)

All five gates pass locally on Node v25:
- `pnpm validate`: 67 sites OK.
- `pnpm test`: 230 passed in 8 files.
- `pnpm lint`: 44 files, clean.
- `pnpm typecheck`: 0 errors.
- `pnpm build`: exit 0, 51 pages. A second `pnpm build` also exited 0.
- **Determinism:** after both builds, the four dist files have identical SHA-256 hashes, and they match the hashes in Execution Evidence (llms.txt `7f3d0ffe…`, llms-full.txt `a15ddfe2…`, coverage.json `665f21d7…`, sites.json `e18b7af1…`).
- **Builder match:** a tsx script in my scratchpad compared all four dist files to the builder output for the production origin. All four are byte-equal.
- **Timezone:** `loadRegistryUpdatedOn` still returns 2026-12-17 under `TZ=America/Los_Angeles`.
- **Test deletions:** none of the original tests were deleted or weakened. The test diffs remove only import lines.

I did not run `.claude/scratch/verify-ai-export.mjs`, because it rewrites a scratch log. I reproduced its checks by hand instead.

### Findings (most severe first)

There are no critical or major findings.

1. **Minor: breadcrumb and API URLs use a different form from the built canonical and sitemap URLs.**
   - **Where:** `src/lib/ai-export.ts:240`, `:73` and `:111`; test at `tests/pages.test.ts` (new breadcrumb block).
   - **Evidence:** the built `dist/pref/01/index.html` has `rel="canonical" href="https://mirai-gikai-map.vercel.app/pref/01/"`, and the sitemap uses `/pref/01/`. The BreadcrumbList on the same page has `"item":"https://mirai-gikai-map.vercel.app/pref/01"`. `coverage.json` `prefectures[].url`, `sites.json` `pref_page_url`, and the llms links (`/sites`, `/about`) also have no trailing slash.
   - **Why the test misses it:** the new test asserts `rel="canonical" href="${origin}/pref/${code}"` with no slash. That passes only because the container request has no trailing slash, so it checks a setting that differs from the built output.
   - **AC 12:** it requires only "the same site origin as canonical", and the origin does match. This is not an AC failure.
   - **Impact:** structured-data URLs and canonical URLs disagree for search engines. Whether Vercel redirects between the two forms can't be verified locally.
   - **Fix:** emit the slash form the build actually uses for page URLs, or set an explicit `trailingSlash` policy. Make the page test assert the built canonical form.

2. **Minor: the new /about health-check copy contradicts the current status of `nara-pref`.**
   - **Where:** `src/pages/about.astro:140` and `data/status.json` (`nara-pref`).
   - **The copy says:** 「3回連続で確認に失敗すると「停止」とし…「準備中」は手動で設定し」.
   - **The data says:** `"http": 200, "consecutive_failures": 0, "status": "dead"`. It was set to dead by hand per an earlier maintainer ruling (knowledge/log.md, 2026-12-17T09:15 entry).
   - **Impact:** the site displays 停止 while the public rule says 停止 only follows 3 failures. The next weekly run will also flip it to 更新停止, because `repo_pushed_at` is 2026-06-16, more than 120 days ago.
   - **Not an implementation error:** the copy accurately describes `scripts/healthcheck.ts:51-68`, as AC 15 requires. The conflict is between that copy and an older data override. I'm reporting it, not resolving it.
   - **Fix:** needs a human decision, either a manual-override note in the copy or a resolution of the nara-pref override.

3. **Minor: the "都道府県議会 あり/なし" label is ambiguous in llms-full.txt and coverage.json.**
   - **Where:** `src/lib/ai-export.ts:71` and `:175/179`.
   - **Evidence:** the value is `hasPrefecturalAssembly`, which `metrics.ts:204` defines as `coveredPrefCodes.has(prefCode)`, i.e. whether the prefectural assembly is covered. llms-full prints the column 「都道府県議会」 with あり/なし. An LLM may read 「東京都 … 都道府県議会 なし」 as "Tokyo has no prefectural assembly".
   - **Mitigation:** this mirrors the existing HTML label in `RankingTable.astro:28,50`, and AC 2 requires snake_case field names. AC 5 calls the column "prefectural assembly covered".
   - **Fix:** relabel the column in llms-full as 都道府県議会カバー or 都道府県議会サイト, with あり/なし. Optionally document the JSON field in `coverage_rule`.

4. **Minor: two values are defined twice and could drift.**
   - **Origin fallback:** `src/lib/ai-export.ts:17,30-32` (`DEFAULT_ORIGIN`, `siteOrigin`) duplicates `src/layouts/Layout.astro:30-32` (`siteUrl` fallback literal). The two currently agree.
   - **Status labels:** `COVERAGE_RULE` (`ai-export.ts:21`) hardcodes 「稼働中」「更新停止」「停止」「準備中」. /about builds the same text from `STATUS_LABELS`.
   - **Disclaimer:** `DISCLAIMER` (`ai-export.ts:18-19`) is a copy of the footer text in `Layout.astro:128`. It is verbatim today, but a footer edit wouldn't update the APIs, and no test compares the two.
   - **Fix:** have Layout use `siteOrigin(Astro.site)` and the `DISCLAIMER` constant, and build `COVERAGE_RULE` from `STATUS_LABELS`.

5. **Minor: the og.png build can't be reproduced.**
   - **Where:** `public/og.svg:5`.
   - **Evidence:** the SVG uses `font-family="Hiragino Sans, Noto Sans CJK JP, sans-serif"`, so the output depends on locally installed fonts. Execution Evidence says the exact sharp command "was not retained".
   - **Impact:** regenerating the PNG on another machine may produce different results or tofu.
   - **Fix:** record the one-line rasterization command (README or a comment in the SVG). The PNG itself is fine (see AC 17).

**Delivery hazard (not a code defect).** Tracked files import untracked ones: `Layout.astro:2` and three pages import `src/lib/ai-export.ts`. If the user commits only the modified files, the build on `main` breaks and so does the Vercel deploy. All untracked files must be committed together. AC 17's "committed source" (`public/og.svg`) is met only once the user commits.

**Process note: Codex model.** Part of the implementation ran on `gpt-6.3-astra`, not the plan's `gpt-6.1-sol`. I audited every changed code path directly, and nothing in the code depends on which model wrote it. This has no effect on the code.

**Known contradictions this change touches:**
- **Resolved:** `about.astro` 準備中/毎日. Old line 134 said 「毎日自動で確認し…仕組みを準備中です」; the new line 140 gives weekly / 3 failures / 120 days.
- **Still open, out of scope per the plan:** PLAN §9 still says daily and 7 failures. The code says weekly and `DEAD_FAILURE_THRESHOLD = 3`.
- **Test count:** the README count was removed (previously 「165件」). The actual count is now 230; the plan baseline was 165, and my briefing's October baseline was 164.

### Recorded deviations

1. **Extra helpers `formatRegistryDate` (data.ts) and `positionSites` (metrics.ts):** acceptable. Both are tested, and `positionSites` keeps the `index + 1` arithmetic in metrics.ts.
2. **Routing deviation:** a process note only (see above).
3. **External-change preservation:** consistent with what I observed.
4. **README count removed and scratch evidence files added:** acceptable.

**Unrecorded deviations:**
- Layout's existing WebSite block now goes through `serializeJsonLd` instead of `JSON.stringify`. The output is identical because the content has no `<`, and the built WebSite JSON keeps the same fields. This is harmless, and it is how AC 10 asks for `<` to be escaped.

### Acceptance-criteria evidence

| AC | Result | Evidence |
|---|---|---|
| 1 | Met | The four dist files exist and come from `src/pages/` endpoints; none are in `public/`. |
| 2 | Met | coverage.json has every required key. `national` and `prefectures` carry every metrics field in snake_case plus `*_percent` strings. There are 47 prefectures in rank order. `pref_code` values are strings. |
| 3 | Met | count 67 = 67 entries, in sites.yaml order (`miyagi-pref` first). All `code5` values are length-5 strings. The `notes` key is absent everywhere, and every entry has the same key set. |
| 4 | Met | dist/llms.txt has the heading, a `>` line with 非公式, the disclaimer, the national summary (57 / 1,741, 12.3%, 4 / 47, 67 sites with the status breakdown), the registry date and all 7 links. |
| 5 | Met | There are 47 table rows and 67 site rows in directory order, each with separate 集計対象 and 現在カバー率に算入 labels. A dead eligible site reads 「はい / いいえ」. The column label is ambiguous (finding 3). |
| 6 / 6a | Met | Consistency tests, GET tests on example.test (Content-Type, body and origin), parsed JSON-LD block counts (home 2, sites 2, all 47 pref pages 2, about/submit 1), a `</script>` escape round-trip, and a dist-vs-builder byte match (mine). |
| 7 | Met | Two builds gave identical hashes. No wall-clock use (`new Date` only parses `last_checked`). |
| 8 | Met | The sitemap has exactly 51 locs (`/`, `/about/`, `/sites/`, `/submit/` and 47 pref pages), with no llms or api entries. dist has 51 `index.html` files. |
| 9 | Met | Counts, flags and positions come from metrics.ts helpers, which have tests. ai-export, the endpoints and the pages contain no arithmetic. |
| 10 | Met | The WebSite object source is unchanged and the original tests are untouched. JSON-LD is passed in via the `jsonLd` prop, and `<` is escaped. |
| 11 | Met | The Dataset has every required field, the creator is みらい議会マップ（非公式）, and there is no license field. |
| 12 | Met | `sortSitesForDirectory` has the same comparator as before. The ItemList order matches the rendered cards. Breadcrumbs use the same origin as canonical; the path form differs (finding 1). |
| 13 | Met | Date = max(`added_on`, Tokyo date of `last_checked`) = 2026-12-17, which is correct. Tests cover both TZ examples, the missing/empty status file, and the throw. |
| 14 | Met | Home and /about show `<time datetime="2026-12-17">2026年12月17日</time>` labeled 掲載データ更新日. The scope sentence and the population reference date are present. |
| 15 | Met | The copy matches `healthcheck.ts:51-68` and the cron `0 21 * * 0` (Monday 06:00 JST). The test uses the imported constants. Finding 2 concerns the data, not the copy. |
| 16 | Met | The データの再利用 section links all four files. |
| 17 | Met (pending commit) | 1200×630, 18,024 bytes. I opened it visually: 非公式, みらい議会マップ and the tagline render clearly, with no counts, dates, party name or tofu. The `2aa693` grep finds 0 matches. |
| 18 | Met | The og:image tags (absolute URL, 1200/630, alt) and `summary_large_image` / `twitter:image` are present. |
| 19 | Met locally | vercel.json keeps `cleanUrls` and adds the three header rules. The GET handlers return the right Content-Types. Production behavior is not verified. |
| 20 | Met | The disclaimer is on 51/51 pages, codes are strings, and the protected data/geo files are unchanged. |
| 21 | Met | All five gates pass, and the count grew from 165 to 230. |
| 22 | Met | There is an English knowledge/log.md entry and a README section. |

### Not checked

- **Vercel production behavior:** CORS and Content-Type headers, and whether URLs with and without a trailing slash are served or redirected. These can only be checked after a deploy.
- **Node 22:** I ran everything on Node v25. CI (`ci.yml`, Node 22) runs test and build, so the Tokyo-date tests would catch an ICU format difference there, but I didn't run Node 22.
- **`.claude/scratch/verify-ai-export.mjs`:** not executed, because it writes a scratch log. I reproduced its checks by hand.
- **Real-world rendering:** how social cards and AI crawlers display the site, and browser/mobile/accessibility behavior of the new `<time>` lines.
- **Implementation edits to external files:** content-only evidence (see Branch and scope).

## Fix Round 1

1. **FIXED — Page URL consistency.** `src/lib/ai-export.ts` now emits `/pref/{code}/` in BreadcrumbList, coverage JSON, sites JSON and full-text rows, and `/sites/`, `/about/`, `/submit/` in both llms files. File endpoints retain their extensions. `tests/ai-export.test.ts` asserts those exact forms; `tests/pages.test.ts` renders slash-form prefecture requests and directly compares breadcrumb URLs with canonical URLs. The artifact verifier independently compares all 47 built page canonicals, sitemap URLs and API/breadcrumb URLs, plus llms links. Tests and both builds passed.

2. **FIXED — Manual status qualification, copy only.** Added exactly one short Japanese sentence to the existing `/about` health-check bullet in `src/pages/about.astro`: 「明らかに運営を終了したサイトなどは、管理者が手動で状態を設定する場合もあります。」 Extended the existing health-check test in `tests/pages.test.ts` to assert that full sentence while preserving all prior assertions. Tests passed. No data or health-check implementation changed; the existing manual data override and future bot behavior remain outside this copy-only ruling.

3. **FIXED — Prefectural site coverage meaning.** `src/lib/ai-export.ts` labels the llms-full column 「都道府県議会サイト」 with あり/なし, and `coverage_rule` explicitly defines `has_prefectural_assembly` as whether a prefectural assembly site meets the coverage conditions. The JSON key and coverage calculations are unchanged. `tests/ai-export.test.ts` asserts both the new heading and field explanation and retains complete metric/row comparisons. Tests and built byte-parity checks passed.

4. **FIXED — Shared origin, disclaimer and status labels.** Layout imports and uses `siteOrigin(Astro.site)` and `DISCLAIMER` from `ai-export.ts`; `COVERAGE_RULE` interpolates `STATUS_LABELS`. `tests/pages.test.ts` compares the rendered footer text exactly with `DISCLAIMER`, and the artifact verifier repeats this on every built page. Export tests assert all four status labels in the coverage rule. Tests, lint, typecheck and artifact checks passed.

5. **FIXED — Reproducible rasterization command.** `README.md` records the exact one-line sharp SVG-to-PNG command, including `.png({palette:true})`, the installed version/path and font prerequisites. Running the command to scratch reproduced the existing 18,024-byte PNG exactly (hash in Execution Evidence). Neither `public/og.svg` nor `public/og.png` was changed.

All five findings are addressed; none is disputed. The five gates and artifact verifier, including the gated determinism double build, passed. Scope and acceptance criteria were preserved. Local implementation checks pass; independent re-review and remote delivery remain separate.

## Review Round 2

Reviewer: the same `mirai-gikai-map-auditor` (read-only, Claude Opus), re-checking Fix Round 1. Report reproduced verbatim:

**Verdict: PASS WITH CONCERNS.** All five Round 1 findings are fixed and nothing is disputed. I found one small new problem in the README, and the same production and Node 22 checks remain unverified.

**Gates, rerun on Node v25 at HEAD `5390173` with the work still uncommitted:**
- validate, test (230/230, 8 files), lint, typecheck and two builds all pass.
- The four dist files have identical hashes across both builds.
- My builder comparison script (`/private/tmp/claude-501/s/690272951255/scratchpad/cmp.ts`) shows all four dist files byte-equal to the builder output.

### Per-finding status

| # | Status | What I checked |
|---|---|---|
| 1 Trailing-slash URLs | FIXED | On `dist/pref/13/index.html`, the canonical and the BreadcrumbList item are both `https://mirai-gikai-map.vercel.app/pref/13/`. In `coverage.json`, `prefectures[].url` and `pref_page_url` in `sites.json` now end in `/`. The `/sites/`, `/about/` and `/submit/` links in `llms.txt` match the sitemap form. The `.json` and `.txt` endpoints keep their extensions. |
| 2 Manual-override note | FIXED, as ruled (copy only) | `src/pages/about.astro:140` adds 「明らかに運営を終了したサイトなどは、管理者が手動で状態を設定する場合もあります。」 and a test asserts it (`tests/pages.test.ts:183`). Data is unchanged. The nara-pref data, and the fact that the next weekly run will flip it to 更新停止, are unchanged and out of scope per the ruling. |
| 3 Ambiguous column label | FIXED, as ruled | The `llms-full` header is now 「都道府県議会サイト」 (`ai-export.ts:174`). `coverage_rule` explains `has_prefectural_assembly`, and the dist output shows it. The JSON key is unchanged. Tests are at `tests/ai-export.test.ts:62,144`. |
| 4 Duplicated constants | FIXED | `Layout.astro:2,30,125` uses `siteOrigin(Astro.site)` and `{DISCLAIMER}`. `COVERAGE_RULE` builds its text from `STATUS_LABELS`. The footer disclaimer appears on 51/51 built pages, and a test compares it exactly (`tests/pages.test.ts:106`). The WebSite JSON-LD content is unchanged (`url` is still `https://mirai-gikai-map.vercel.app`, and the `alternateName` list is intact). |
| 5 og.png recipe | FIXED, with a note (new finding R1 below) | README now records a sharp command and the fonts it needs. `public/og.svg` and `public/og.png` are unchanged: still untracked, sha256 `5c51e10e…`. I did not rerun the command myself, because it writes to `public/og.png`. |

### Regression checks

- **Sitemap:** exactly 51 `<loc>` entries, none of them llms or `/api/` URLs.
- **Pages:** dist still has 51 `index.html` files.
- **Protected paths:** `data`, `public/geo`, `package.json`, `pnpm-lock.yaml`, `astro.config.mjs`, `PLAN.md`, `CLAUDE.md`, `.github` and `robots.txt` show no diff against `5390173`.
- **Tests:** the only lines removed from tests are two import lines. The count stays at 230 because the fixes extended existing tests rather than adding new ones.
- **Coverage math:** none was added outside `metrics.ts`.

### New finding

**R1 (minor). The README recipe only works on the implementer's machine.**
- **Where:** `README.md:35`.
- **Problem:** the command starts with `rtk proxy node -e '…'`. `rtk` is a local wrapper at `/Users/ken/.local/bin/rtk`, not a project tool, and the command also hard-codes the pnpm-internal path `node_modules/.pnpm/sharp@0.34.5/...`. It is also the only recipe and writes straight over `public/og.png`.
- **Impact:** another contributor or CI can't run it as written.
- **Fix:** drop the `rtk proxy` prefix, so it reads `node -e '…'`, and add a note that it overwrites `public/og.png`.

### Carried over (unchanged)

- **Delivery:** the tracked files import the untracked ones (`ai-export.ts`, the endpoints, `og.*`). All of them must be committed together, or the build on `main` breaks.
- **PLAN §9:** still says daily and 7 failures, against the code's weekly and 3. This is out of scope.

### Not checked

- Vercel production behaviour: CORS and Content-Type headers, and whether URLs with and without the trailing slash are served or redirected.
- A Node 22 run. CI covers this through `ci.yml`, but I ran everything locally on v25.
- Running the README sharp command, because it writes to `public/og.png`.
- How social cards and AI crawlers actually render the pages.

## Close

2026-12-17: The user accepted the result as-is after Review Round 2 (PASS WITH CONCERNS). No second fix round: finding R1 (the README rasterization command is prefixed with the local `rtk` wrapper) stays open by the user's choice. Nothing was committed, pushed or deployed. Delivery is the user's call.
