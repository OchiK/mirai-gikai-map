# Session State: Mirai Gikai Map (みらい議会マップ)
**Date:** 2026-12-29

## 1. Objective Context
Build, verify, automate, and deploy an unofficial civic-tech portal (みらい議会マップ) tracking and visualizing the rollout of local assembly AI "みらい議会" instances across Japan. The portal covers all 47 prefectures and 1,741 municipal assemblies with population and assembly coverage calculations.

## 2. Global Rules & Mental Model
- **Astro SSG Static Architecture**: 51 pre-rendered static routes (`/`, `/sites`, `/about`, `/submit`, and 47 `/pref/[code]` pages).
- **Zero Math in Page Components**: All population coverage, municipal coverage, and ranking logic are strictly calculated inside `src/lib/metrics.ts`. Pages only consume formatted values.
- **Master Data Immutability**: Never manually edit `data/municipalities.csv` or `public/geo/*`. Always regenerate via `scripts/build-municipalities.ts`, `scripts/build-geo.ts`, and `scripts/build-municipalities-geo.ts`.
- **String Prefecture & Municipality Codes**: Nationwide municipal and prefecture codes are always 5-digit strings (`"01100"`, `"13104"`) with leading zeros preserved.
- **Dynamic Liveness**: `src/lib/data.ts` merges `data/status.json` dynamically into `SiteEntry.status` at build time without modifying `data/sites.yaml`.
- **Unofficial Disclaimer**: Keep the unofficial disclaimer in the global footer of every page, with links to the upstream national Diet site (`https://gikai.team-mir.ai/`) and data source attributions.

## 3. File Map (What Changed & Why)
- `src/pages/index.astro`: Home page with plain site explanation, headline metrics bar with operator-concentration note, `MunicipalityFinder.astro` (1,741 municipalities), interactive MapLibre choropleth with uneven 6-stop ramps and numeric ticks, sortable 47-prefecture ranking table with mobile metric switcher, and batch-aware recent additions.
- `src/pages/pref/[code].astro`: Dynamic detail route for each of the 47 prefectures featuring 3-state municipality-level MapLibre choropleth (`covered` / `excluded` or `inactive` / `unlisted`), a grouped site index (`PrefectureSiteIndex.astro`) with site counts in the headings, a collapsed list of municipalities without a coverage-counting site (completion message at 100% coverage), and CTA.
- `src/pages/sites.astro`: Searchable and filterable directory of all 245 registered local assembly sites with prefecture `<select>`, `停止` (`dead`) chip, URL query sync (`q`, `pref`, `level`, `status`), and zero-match hints.
- `src/pages/about.astro` & `src/pages/submit.astro`: Methodology (including operator-concentration and unlisted-operator notes), data citations, inclusion criteria, and issue template submission.
- `src/components/MunicipalityFinder.astro`: Client-side lookup over all 1,741 municipal assemblies with prefecture disambiguation and listing states.
- `src/components/SiteCard.astro`: Displays `集計対象外` badge when `countsForCoverage === false` and `運営者情報の掲載なし` when no operator is listed. Used on `/` and `/sites/`; prefecture pages use `PrefectureSiteIndex.astro`.
- `src/components/PrefectureSiteIndex.astro`: Compact links grouped as `都道府県議会`, `市` (or `特別区`), and `町・村`, 1–4 columns by width. Shows badges only for exceptions, lists multiple sites under one municipality name, and links to `/sites/?pref=XX` for operator, repository, and URL.
- `src/components/Map.astro` & `src/components/MunicipalityMap.astro`: Client-side MapLibre GL JS islands with TopoJSON boundary rendering, cooperative gestures, island jump buttons, and dark mode support.
- `public/geo/prefectures.topojson`: Optimized national prefecture boundaries (<240 KB).
- `public/geo/municipalities/*.topojson`: 47 per-prefecture municipality boundary files with designated-city wards dissolved into parent cities.
- `scripts/healthcheck.ts` & `.github/workflows/healthcheck.yml`: Weekly site liveness and repo activity checker bot writing `data/status.json`.
- `scripts/discover.ts` & `.github/workflows/discover.yml`: Weekly fork and repository discovery crawler writing `data/candidates.json` and managing GitHub issues.
- `data/sites.yaml`: 245 registered local assembly sites (241 coverage-counting sites with `status.json` overlay [240 `active` + 1 `stale`: 奈良県, which healthcheck flipped from `dead` to `stale` on 2026-12-21] across 239 unique covered assemblies: 5/47 prefectural + 234/1,741 municipal [13.4%] in 25/47 prefectures, 27.8% population coverage [34,347,605 / 123,767,642]; plus 3 `dead` sites: 神奈川県, 川崎市, 東広島市; plus 1 directory-only AI-interview site for 松川村). Newly added on 2026-12-27: 164 municipal sites from discovery batch `d7461b1` (161 Bucket 1 ready + `numazu-shi-2`, `toyone-mura`, `tenkawa-mura`). Previously added on 2026-12-23: 横浜市 (`yokohama-shi`, issue #5). Previously added on 2026-12-21: 13 active sites (登米市, 東松島市, 米沢市, 鶴岡市, 福島市, いわき市, 笠間市, 草加市, 越谷市, 松戸市, 生駒市, 北九州市, 女川町).
- `astro.config.mjs`, `vercel.json`, `public/robots.txt`: Production deployment config for Vercel with automatic XML sitemap (`@astrojs/sitemap`) and robots.txt.
- `README.md`, `LICENSE`, `.github/pull_request_template.md`: Open-source standards, MIT license, live CI badges, and PR guidelines.

## 4. Pending Blockers & Known Issues
- None. Full test suite (258 tests), Biome linter, TypeScript check, and static build pass cleanly with 0 errors.
- `implementation_plan-20261229-ux-clarity-finder.md` is committed and on `origin/main` (`8f02347`). The follow-up prefecture-page list/card merge is pushed and live (`38e8edd`, CI passed); light mode and a real phone remain unchecked for it.
- Production is live on Vercel at `https://mirai-gikai-map.vercel.app/` (site code as of `38e8edd`).
- Site ownership is verified on Google Search Console with `sitemap-index.xml` active.
- Phase 5 optional extras (OGP social preview cards, public JSON API `/api/coverage.json`) remain available for future sessions if desired.

## 5. Next Step Prompt

> **Prompt for Next Agent:**
> "Read `_handoff.md` and `PLAN.md` to re-hydrate context. The core project (Phases 0 through 4) is 100% complete and deployed live at https://mirai-gikai-map.vercel.app/. If continuing, consult Section 10 of PLAN.md to implement Phase 5 optional extras (dynamic OGP image card generation for social sharing, or public JSON API endpoints at `/api/coverage.json` and `/api/sites.json`)."
