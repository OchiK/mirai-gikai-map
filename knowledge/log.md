# Knowledge Log: Mirai Gikai Map

All modifications, creations, and updates to the knowledge documents within this repository are recorded here in reverse-chronological order.

---

### [2026-12-29] - Replace Prefecture-Page Site Cards with a Grouped Index
- **Action**: Replaced the card grid under 「〇〇の掲載サイト」 on `/pref/[code]/` with a compact index grouped as 都道府県議会, 市 (or 特別区), and 町・村, because long card lists were hard to scan (maintainer decision). Headings count sites; a municipality with several sites lists each link under one name; badges appear only for exceptions. Operator, repository, and URL stay on `/sites/`, linked with the prefecture filter. Links keep the 「（外部サイト）」 screen-reader text. The municipality map's label now promises only listing status in the lists below, since the index omits population. Removed the unused `onPrefecturePage` prop from `SiteCard.astro` and amended `PLAN.md`.
- **Files Modified**: `src/components/PrefectureSiteIndex.astro` (new), `src/components/{SiteCard,MunicipalityMap}.astro`, `src/pages/pref/[code].astro`, `tests/pages.test.ts`, `PLAN.md`, `_handoff.md`, `knowledge/handoff.md`, `knowledge/log.md`.
- **Validation**: All five gates passed (258/258 tests, 51 pages). All 245 links matched the source data in the correct group; `/` and `/sites/` content is unchanged. Checked with browser emulation at phone and desktop widths; a real phone remains unchecked.

### [2026-12-29] - Merge the Covered-Municipality List into Prefecture-Page Site Cards
- **Action**: Removed the 「集計対象の掲載サイトがある市区町村」 list from `/pref/[code]/`, which duplicated the site cards (maintainer decision; supersedes the deferral in `implementation_plan-20261229-ux-clarity-finder.md`). Site headings now show the site count, for example 「静岡県の掲載サイト（36件）」. On prefecture pages only, municipal cards show the municipality and its population, and cards no longer link to the page they are on. The collapsed 「集計対象のサイトがない市区町村」 list is unchanged. Added a regression test covering all 47 pages and amended `PLAN.md` §8.
- **Files Modified**: `src/components/SiteCard.astro`, `src/pages/pref/[code].astro`, `tests/pages.test.ts`, `PLAN.md`, `_handoff.md`, `knowledge/handoff.md`, `knowledge/log.md`.
- **Validation**: All five gates passed (258/258 tests, 51 pages). All 245 cards matched the source data; `/`, `/sites/`, `/about/`, and `/submit/` render unchanged. Checked in a desktop browser at desktop and phone widths, dark mode only; light mode and a real phone remain unchecked.
- **Delivery**: Committed as `38e8edd` and pushed to `main` on 2026-12-29; CI passed and the live 静岡県 page shows the new layout.

### [2026-12-29] - Review Fixes for the Municipality Finder, Coverage Wording, Map Popup, and Mobile Ranking
- **Action**: Applied the fixes from the independent review of the entry below. Moved finder matching into `src/lib/finder.ts`: prefecture plus name works without a space, ヶ/ケ are equivalent, designated-city wards resolve to their city with an explanatory message, and exact matches rank first. Replaced the remaining 「みらい議会がある」 metric-card notes and the national map's 「未開設」 legend label with 「集計対象の掲載」 wording. The prefecture map popup now shows the start-a-site link only for unlisted municipalities. The mobile ranking toggle sorts by the selected metric. Also fixed two earlier issues: clicking another municipality while a map popup is open now moves the popup instead of closing it, and a prefectural assembly whose only site is stopped or excluded (神奈川県) shows its listing state and link instead of 「未開設」.
- **Files Modified**: `src/lib/finder.ts` (new), `tests/finder.test.ts` (new), `src/components/{MunicipalityFinder,MetricCards,Map,MunicipalityMap,RankingTable}.astro`, `src/lib/metrics.ts`, `src/pages/pref/[code].astro`, `tests/metrics.test.ts`, `tests/pages.test.ts`, `knowledge/log.md`, `_handoff.md`, `knowledge/handoff.md`.
- **Validation**: All five gates passed (257/257 tests, 51 pages). Checked in a desktop browser, including phone-size and dark-mode emulation; a real phone remains unchecked.
- **Delivery**: Local working-tree changes only; no commit, push, or deployment.

### [2026-12-29] - Scale-to-245 UX, Coverage Clarity, and Municipality Finder
- **Action**: Implemented `implementation_plan-20261229-ux-clarity-finder.md` across `src/` and `tests/` to address the post-245-site UI/UX and transparency gaps. Added pure, unit-tested helpers in `src/lib/metrics.ts` (`getMunicipalityListingState`, `buildMunicipalityFinderData`, `summarizeRecentAdditions`, `countSitesByPrefecture`) and shared Japanese labels in `src/lib/site.ts`. Added the neutral operator-concentration note (`COVERAGE_OPERATOR_NOTE`) near homepage metrics and on `/about/`, `運営者情報の掲載なし` fallback for blank operator fields, `集計対象外` badge on `SiteCard.astro`, and a plain one-sentence explanation of 「みらい議会」 sites in the hero and `/about/`. Updated `/pref/[code]/` and `MunicipalityMap.astro` to distinguish `covered`, `excluded`, `inactive`, and `unlisted` states (including `松川村` and `川崎市`) and replaced the empty accordion on 100%-covered `静岡県` (`/pref/22/`) with a completion message. Added `MunicipalityFinder.astro` on `/` (1,741 municipalities with prefecture disambiguation for shared names), upgraded `/sites/` with prefecture `<select>`, `停止` (`dead`) chip, URL query sync (`q`, `pref`, `level`, `status`), and zero-match hints. Recalibrated `Map.astro` to separate 6-stop uneven ramps with numeric tick labels (`pop`: 0/5/15/40/75/100%, `muni`: 0/2/5/12/40/100%), summarized the 2026-12-27 batch (`7都道府県、164サイト`) with round-robin cross-prefecture featured cards, and added a mobile metric switcher plus compact `県議会` badge to `RankingTable.astro`.
- **Files Modified**: `src/lib/metrics.ts`, `src/lib/site.ts`, `src/layouts/Layout.astro`, `src/components/SiteCard.astro`, `src/components/MunicipalityFinder.astro` (new), `src/components/MunicipalityMap.astro`, `src/components/Map.astro`, `src/components/RankingTable.astro`, `src/pages/index.astro`, `src/pages/about.astro`, `src/pages/pref/[code].astro`, `src/pages/sites.astro`, `tests/metrics.test.ts`, `tests/pages.test.ts`, `implementation_plan-20261229-ux-clarity-finder.md` (new), `knowledge/log.md`, `_handoff.md`, `knowledge/handoff.md`.
- **Validation**: `pnpm validate` (245 sites), `pnpm test` (250/250 passed), `pnpm lint` (46 files clean), `pnpm typecheck` (0 errors), `pnpm build` (51 pages built; canonicals match `sitemap-0.xml`; 51/51 disclaimers intact; 0 `#2aa693` matches in `src/`; `dist/index.html` 144,979 bytes). Protected files (`data/*`, `public/geo/*`, `public/og.*`, `vercel.json`, `astro.config.mjs`, `src/lib/ai-export.ts`) untouched.
- **Delivery**: Local working-tree changes on `main` only; no commit, push, or deployment. Live browser/phone visual verification (light/dark modes, finder interaction, map legend/colors, `/sites/` URL restore + Back button, mobile ranking toggle) remains manual.

### [2026-12-27] - Sync Discovery d7461b1, Register 164 Local Sites & Triage Candidate Queue
- **Action**: Fast-forwarded local `main` to `origin/main` (`d7461b1`, including PR #6 `33bafe2` and the 175-candidate Discovery run). Following the read-only double-check report (`.claude/scratch/discovery-double-check-20261227.md`) and maintainer approval of all rulings, registered 164 municipal sites (`added_on: 2026-12-27`, `status: active`, `counts_for_coverage: true`): 161 Bucket 1 ready sites (宮城 27, 神奈川 9, 岐阜 4, 静岡 34, 愛知 50, 奈良 36, 兵庫 1 [`himeji-shi` as `based_on: independent` Neon build]) plus 3 approved Bucket 2 sites (`numazu-shi-2` [second instance for 沼津市, `22203`], `toyone-mura` [all 27 vote results unconfirmed], `tenkawa-mura` [13 June bills only]). Added 164 matching initial `active` records to `data/status.json` in exact 1:1 key order with `data/sites.yaml` (245 entries). In `data/candidates.json`, pruned the 164 registered repos and rejected 5 non-assembly repos (`tomato-hida/kyozai`, `ogukazu7627-sys/setagaya-yosan`, `ogukazu7627-sys/setagaya-keiyaku`, `ogukazu7627-sys/setagaya-shisetsu`, `ogukazu7627-sys/ogukazu7627-sys`), leaving 73 candidates (67 pre-existing + 6 kept: `miraiouen20250508-ship-it/mirai-gikai-oi`, `Mihoko311/mirai-gikai-tobishima`, `Mihoko311/mirai-gikai-kota`, `Mihoko311/mirai-gikai-nakatsugawa`, `iine-matsudo/mirai-gikai-matsudo-fork`, `390akina-afk/mirai-gikai-nagi`) and 20 rejected.
- **Coverage (`src/lib/metrics.ts`)**: Total registered sites increased from 81 to 245 (241 coverage-counting [240 `active` + 1 `stale`: `nara-pref`], 3 `dead` [`kanagawa-pref`, `kawasaki-shi`, `higashihiroshima-shi`], 1 directory-only [`matsukawa-mura`]). Unique covered assemblies: 76 -> 239 (5/47 prefectural + 234/1,741 municipal [13.4%] in 25/47 prefectures). Population coverage: 22,000,718 -> 34,347,605 / 123,767,642 (17.8% -> 27.8%). Key prefectures: 静岡県 35/35 (100.0%, rank 1/47), 愛知県 52/54 (96.3%, 99.4% pop, rank 2/47), 宮城県 34/35 (97.1%, 94.1% pop, rank 3/47), 神奈川県 27/33 (81.8%, 77.0% pop, rank 4/47), 奈良県 38/39 (97.4%, 73.3% pop, rank 5/47), 岐阜県 5/42 (42.5% pop, rank 10/47), 兵庫県 3/41 (18.7% pop, rank 13/47).
- **Files Modified**: `data/sites.yaml` (245 entries), `data/status.json` (245 records, 1:1 key order), `data/candidates.json` (73 candidates, 20 rejected), `README.md`, `_handoff.md`, `knowledge/handoff.md`, `knowledge/log.md`.
- **Open Notes**: 43 Aichi official sources were behind bot protection during automated checking (spot-check 1–2 manually before pushing); 4 operator-side defects logged in the double-check report (`大井町` shifted fields, `松島町` 29/55 bills citing 404 PDF, `橿原市` 25/75 December bills citing 404 PDF, copied hero alt text on most 岐阜・奈良・静岡・愛知 sites).
- **Delivery**: Local working-tree changes on `main` only; no commit, push, or deployment.

### [2026-12-24] - Redirect slashless HTML routes to canonical URLs
- **Action**: Added permanent Vercel redirects for `/about`, `/sites`, `/submit`, and two-digit prefecture paths. Kept the sitemap redirect and response header rules. Extended the configuration tests to pin the redirects and require coverage for each non-root Astro page.
- **Files**: `vercel.json`, `tests/vercel-config.test.ts`, `_handoff.md`, `knowledge/handoff.md`, `knowledge/log.md`, and `implementation_plan-20261224-trailing-slash.md`.
- **Delivery**: Local working-tree changes only. Independent review round 1 returned **PASS WITH CONCERNS**. The local implementation passed. Live redirect behavior remains unverified until deployment.

### [2026-12-23] - Add Yokohama City (Issue #5)
- **Action**: Verified issue #5 (`OchiK/mirai-gikai-map#5`, `https://mirai-gikai-yokohama.vercel.app/` HTTP 200 with 横浜市会 bills Reiwa 1–8 and unofficial disclaimer; public fork `https://github.com/yasumorishima/mirai-gikai`, default branch `yokohama/develop`, pushed `2026-12-23T01:37:29Z`). Registered `yokohama-shi` (`assembly_code5: "14100"`, `launched_on: 2026-12-14`, `added_on: 2026-12-23`, `operator: YM`, `status: active`) in `data/sites.yaml` and inserted its initial active record in `data/status.json` matching `data/sites.yaml` order 1:1. Pruned `yasumorishima/mirai-gikai` from `data/candidates.json` (67 candidates, 15 rejected unchanged). Total registered sites increased from 80 to 81. With the current `data/status.json` overlay (which records `nara-pref` as `stale` since the 2026-12-21 health check), coverage is 77 counting sites (76 `active` + 1 `stale`) across 76 unique covered assemblies: 5/47 prefectural + 71/1,741 municipal (4.1%) in 25/47 prefectures, 17.8% population coverage (22,000,718 / 123,767,642); plus 3 `dead` sites (`kanagawa-pref`, `kawasaki-shi`, `higashihiroshima-shi`) and 1 directory-only site (`matsukawa-mura`). Kanagawa (`14`) is now 18/33 municipalities (54.5%), 6,015,722 / 9,194,723 population (65.4%), rank 1/47.
- **Files Modified**:
  - `data/sites.yaml`: Added `yokohama-shi` (81 sites total).
  - `data/status.json`: Added initial active record for `yokohama-shi` (81 records total).
  - `data/candidates.json`: Pruned `yasumorishima/mirai-gikai` (67 candidates, 15 rejected).
  - `README.md`, `_handoff.md`, `knowledge/handoff.md`: Updated registered site count to 81 and coverage metrics.
- **Delivery**: Local working-tree changes only; no commit, push, or issue closure.

### [2026-12-21] - Add 13 Active Sites (Issues #3 & #4 + Discovery) & Triage Candidates
- **Action**: Fast-forwarded `origin/main` discovery commit `4f71fa6`. Verified and registered 13 new active municipal sites (`added_on: 2026-12-21`): 12 cities (登米市 `tome-shi`, 東松島市 `higashimatsushima-shi`, 米沢市 `yonezawa-shi`, 鶴岡市 `tsuruoka-shi`, 福島市 `fukushima-shi`, いわき市 `iwaki-shi`, 笠間市 `kasama-shi` via issue #3, 草加市 `soka-shi`, 越谷市 `koshigaya-shi`, 松戸市 `matsudo-shi`, 生駒市 `ikoma-shi`, 北九州市 `kitakyushu-shi` via issue #4) and 1 town (女川町 `onagawa-cho`). Recorded initial active statuses in `data/status.json` matching `data/sites.yaml` order 1:1. Pruned 12 registered repos and rejected 2 repos (`mirai-gikai-kasama-city/mirai-gikai-kasama-city`, `yasumorishima/yasumorishima`) in `data/candidates.json`. Total registered sites increased from 67 to 80 (75 active coverage-counting sites across 74 unique covered assemblies: 4/47 prefectural + 70/1,741 municipal [4.0%] in 25/47 prefectures, 14.7% population coverage [18,247,403 / 123,767,642]; plus 4 `dead` sites and 1 directory-only site).
- **Files Modified**:
  - `data/sites.yaml`: Added 13 active sites (80 sites total).
  - `data/status.json`: Added 13 initial active records (80 records total).
  - `data/candidates.json`: Pruned 12 registered repos and appended 2 rejected repos (68 candidates, 15 rejected).
  - `README.md`, `_handoff.md`, `knowledge/handoff.md`: Updated registered site count to 80, test count to 240, and coverage metrics.
- **Delivery**: Local working-tree changes only; no commit, push, or issue closure.

### [2026-12-18] - Align site branding and canonical navigation
- **Action**: Aligned the home heading with the site name, described the site as a volunteer-run unofficial directory in the lead, and clarified what the municipality count measures in the coverage metadata. Scoped `WebSite` JSON-LD to the homepage and retained page-specific structured data. Aligned internal links and map navigation with trailing-slash canonicals and added a permanent sitemap redirect in Vercel.
- **Files**: `src/components/Map.astro`, `src/components/RankingTable.astro`, `src/components/SiteCard.astro`, `src/layouts/Layout.astro`, `src/lib/ai-export.ts`, `src/pages/index.astro`, `src/pages/pref/[code].astro`, `src/pages/sites.astro`, `tests/ai-export.test.ts`, `tests/pages.test.ts`, `tests/vercel-config.test.ts`, `vercel.json`, `knowledge/log.md`, and `implementation_plan-20261218-seo-brand.md`.
- **Delivery**: Local working-tree changes only. All five gates passed, all 51 canonical URLs matched the sitemap, and the footer disclaimers and public exports were preserved. The live Vercel redirect remains unverified.

### [2026-12-17] - Add static machine-readable exports and page metadata
- **Action**: Added build-time llms summaries and JSON APIs, page-specific Dataset/ItemList/BreadcrumbList JSON-LD, a registry-derived date, accurate weekly health-check copy, data reuse links, and one static Japanese OGP card. Public exports omit internal notes and distinguish coverage eligibility from current contribution. Added Vercel CORS/MIME rules and consistency, endpoint wiring, structured-data, and artifact checks.
- **Files**: `src/lib/{metrics,data,ai-export}.ts`, four static endpoint modules, `src/layouts/Layout.astro`, home/directory/prefecture/about pages, `public/og.{svg,png}`, `vercel.json`, the four affected test files, and `README.md`.
- **Delivery**: Local working-tree changes only; no commit, push, or deployment. Production headers and crawler/social-card rendering remain unverified.

### [2026-12-17T09:15:00+09:00] - Sync Bot Updates, Mark 4 Stopped Sites Dead, Add 26 Live Sites & Triage Candidates
- **Action**: Synced `origin/main` bot commits `4c7f0bb`, `e6ae1dc` (discovery), and `8a2f9f6` (health check). Marked 4 stopped sites as `status: dead` in `data/sites.yaml` and `data/status.json`: `kanagawa-pref` (HTTP 404, 4 failures), `kawasaki-shi` (HTTP 404, 4 failures), `higashihiroshima-shi` (HTTP 503, confirmed persistent 503 on both primary and alt URLs), and `nara-pref` (marked `dead` per maintainer ruling despite HTTP 200; note weekly `healthcheck.yml` will re-evaluate HTTP 200 as `stale` unless a manual-override mechanism is added later). Verified HTTP 200 live deployments and registered 26 new sites (`added_on: 2026-12-17`): 2 prefectural (宮城県 `miyagi-pref`, 長野県 `nagano-pref`), 18 cities (石狩市 `ishikari-shi`, 仙台市 `sendai-shi`, 塩竈市 `shiogama-shi`, 名取市 `natori-shi`, 多賀城市 `tagajo-shi`, 山形市 `yamagata-shi`, 郡山市 `koriyama-shi`, 平塚市 `hiratsuka-shi`, 秦野市 `hadano-shi`, 厚木市 `atsugi-shi`, 大和市 `yamato-shi`, 伊勢原市 `isehara-shi`, 海老名市 `ebina-shi`, 座間市 `zama-shi`, 南足柄市 `minamiashigara-shi`, 綾瀬市 `ayase-shi`, 高山市 `takayama-shi`, 加古川市 `kakogawa-shi`), and 6 towns/villages (陸別町 `rikubetsu-cho`, 箱根町 `hakone-machi`, 真鶴町 `manazuru-machi`, 湯河原町 `yugawara-machi`, 愛川町 `aikawa-machi`, 清川村 `kiyokawa-mura`). Pruned 12 registered repos and rejected `hidetanaami-tech/mirai-gikai-template` in `data/candidates.json`; kept `kuwaenokibou-san/mirai-gikai` and `tadashinji1983-bot/mirai-gikai` (no live site yet). Total registered sites increased from 41 to 67 (62 active coverage-counting sites across 61 unique covered assemblies: 4/47 prefectural + 57/1,741 municipal [3.27%] in 23/47 prefectures, 12.28% population coverage [15,195,630 / 123,767,642]; plus 4 `dead` sites and 1 directory-only site).
- **Files Modified**:
  - `data/sites.yaml`: Marked 4 sites `dead` and added 26 live sites (67 sites total).
  - `data/status.json`: Updated `nara-pref` and `higashihiroshima-shi` to `dead` and added initial active records for all 26 new sites (67 records total).
  - `data/candidates.json`: Pruned 12 registered repos and appended `hidetanaami-tech/mirai-gikai-template` to `rejected`.
  - `README.md`, `_handoff.md`, `knowledge/handoff.md`: Updated registered site count to 67 and coverage figures.

### [2026-12-07T08:00:00+09:00] - Add 7 Sites, Backfill Nara Repo & Candidate Triage
- **Action**: Synced `origin/main` bot commit `8730184` (discovery). Verified and registered 6 coverage-counting sites (大分県 `oita-pref`, 高崎市 `takasaki-shi`, 太田市 `ota-shi`, 逗子市 `zushi-shi`, 東広島市 `higashihiroshima-shi`, 八代市 `yatsushiro-shi`) and 1 directory-only AI-interview site (松川村 `matsukawa-mura` with `counts_for_coverage: false`). Deliberately excluded bulk provisional `muse.ai` pages (`暫定公開・運営者募集中`) linked from `Doppelar/yoshiokacho`. Backfilled `repo` for `nara-pref` (`shinya-chigita/mirai-gikai-nara`). Recorded initial active statuses in `data/status.json`. Pruned 4 newly registered repos (`kanshakangekiamearashi-cloud/mirai-gikai`, `sakusakucoding/zushi-mirai-gikai`, `yoshiharumatsumoto-newtral/mirai-gikai-matsukawa`, `shiosasa/mirai-gikai-oitapref`) and rejected 3 non-site repos (`shiosasa/mirai-gikai-template`, `bakumon-mirai/local-mirai-gikai-sim`, `shiosasa/mirai-gikai-portal`) in `data/candidates.json`. Total registered sites increased from 34 to 41 (40 coverage-counting sites across 39 unique covered assemblies in 19/47 prefectures, plus 1 directory-only site).
- **Files Modified**:
  - `data/sites.yaml`: Added 7 sites and backfilled `repo` for `nara-pref` (41 sites total).
  - `data/status.json`: Added initial active status for the 7 new sites and updated `repo_pushed_at` for `nara-pref`.
  - `data/candidates.json`: Pruned 4 registered repos and appended 3 rejected repos to `rejected`.
  - `README.md`, `_handoff.md`, `knowledge/handoff.md`: Updated registered site count to 41.

### [2026-11-30T15:23:00+09:00] - Weekly Update Check & Candidate Triage
- **Action**: Synced `origin/main` bot commits `5c178a5` (discovery) and `2025adf` (health check). Rejected false-positive candidates `Sugar731-sato/tenjo-ai-interview` (unrelated AI interview fork) and `bakumon-mirai/local-mirai-gikai` (generic base template, not a running service). Skipped registering `yoshiharumatsumoto-newtral/mirai-gikai-matsukawa` (user could not access) and kept it alongside WIP candidates `kanshakangekiamearashi-cloud/mirai-gikai` and `sakusakucoding/zushi-mirai-gikai` in `data/candidates.json`. Left 404 entries `kanagawa-pref` and `kawasaki-shi` (2 consecutive failures in `data/status.json`) for the healthcheck bot to continue tracking. Total registered sites remains 34.
- **Files Modified**:
  - `data/candidates.json`: Removed 2 rejected repos from `candidates` and appended them to `rejected`.

### [2026-11-23T15:45:00+09:00] - Add 前橋市 Site & Candidate Triage
- **Action**: Verified and registered the newly launched site for 前橋市 (Gunma Maebashi City, 10201) created by `Doppelar` (`https://muse.ai/s/mirai-gikai-maebashi-shi-xixn6oxd5kh9cxk/-YH3T0WZJ_7GYS7hQleRGRScO5wr2f5wo-B1GayEiW4`, verified HTTP 200, title 「みらい議会＠前橋市」). Recorded initial health status in `data/status.json` and pruned `Doppelar/mirai-gikai-maebashi` from `data/candidates.json`. Rejected false-positive candidate `shichuanlongma233-lab/ai-interview` (unrelated multilingual AI interview tool). Total registered sites increased from 33 to 34 (33 unique covered assemblies across 18/47 prefectures).
- **Files Modified**:
  - `data/sites.yaml`: Added `maebashi-shi` (10201).
  - `data/status.json`: Added initial status for `maebashi-shi`.
  - `data/candidates.json`: Pruned `Doppelar/mirai-gikai-maebashi` and added `shichuanlongma233-lab/ai-interview` to rejected list.
  - `_handoff.md`, `knowledge/handoff.md`, `README.md`: Updated registered site count to 34.

### [2026-11-16T08:11:00+09:00] - Register 6 Local Sites & Backfill 2 Repo Links
- **Action**: Pulled remote discovery commit `0dc1f7e` and registered 6 newly confirmed municipal sites (君津市 `kimitsu-shi`, 相模原市 2nd site `sagamihara-shi-2`, 小諸市 `komoro-shi`, 宝塚市 `takarazuka-shi`, 吉岡町 `yoshioka-machi`, 遠賀町 `onga-machi`), bringing total registered sites from 27 to 33 across 32 covered assemblies (29/1,741 municipalities and 3/47 prefectural assemblies) in 18/47 prefectures (newly covering 群馬県, 千葉県, 長野県, and 兵庫県). Backfilled `repo` URLs for `tokorozawa-shi` (`kenisehu/mirai-gikai-tokorozawa`) and `nagoya-shi` (`Syogo-Suganoya/mirai-gikai-nagoya`). Updated `data/status.json`, pruned the 5 registered candidate repos from `data/candidates.json`, and rejected `queria-io/dataset-mirai-gikai` (national Diet open-data export).
- **Files Modified**:
  - `data/sites.yaml`: Added 6 sites and backfilled 2 `repo` links (33 sites total).
  - `data/status.json`: Added initial active status for the 6 new sites and updated `repo_pushed_at` for `tokorozawa-shi` and `nagoya-shi`.
  - `data/candidates.json`: Pruned the 5 newly registered repos and rejected `queria-io/dataset-mirai-gikai`.
  - `_handoff.md`, `knowledge/handoff.md`, `README.md`: Updated registered site count to 33 and test count to 165.

### [2026-11-09T07:45:00+09:00] - Add 唐津市 Site (みらい議会＠唐津市)
- **Action**: Verified and registered the newly launched production site for 唐津市 (Saga Karatsu City, 41202) operated by シビックテック唐津 (`https://civictech-karatsu.org/mirai-gikai`, verified 200). Recorded initial health status in `data/status.json` and pruned `civictech-karatsu/mirai-gikai-karatsu` from `data/candidates.json`. Total registered sites increased from 26 to 27, marking the first site in Saga Prefecture (prefecture coverage now 15/47).
- **Files Modified**:
  - `data/sites.yaml`: Added `karatsu-shi` (41202).
  - `data/status.json`: Added initial status for `karatsu-shi`.
  - `data/candidates.json`: Pruned `civictech-karatsu/mirai-gikai-karatsu`.
  - `_handoff.md`: Updated registered site count to 27.

### [2026-11-02T09:50:00+09:00] - Add 墨田区 Site (みらい議会＠墨田区)
- **Action**: Verified and registered the newly launched production site for 墨田区 (Tokyo Sumida City, 13107) operated by assembly member 井上ひろき (`https://mirai-gikai-sumida.gorisan.info/`, verified 200). Recorded initial health status in `data/status.json` and pruned `h-inoue1209/mirai-gikai-sumida` from `data/candidates.json`. Total registered sites increased from 25 to 26.
- **Files Modified**:
  - `data/sites.yaml`: Added `sumida-ku` (13107).
  - `data/status.json`: Added initial status for `sumida-ku`.
  - `data/candidates.json`: Pruned `h-inoue1209/mirai-gikai-sumida`.
  - `_handoff.md`: Updated registered site count to 26.

### [2026-10-23T09:49:00+09:00] - Update 大分市 Site URL to Canonical Web Domain (Issue #2)
- **Action**: The operator (`shiosasa`) reported in issue #2 that `https://mirai-gikai-oitacity-web.vercel.app/` is now live and requested unifying the URL to this canonical `-web` domain (verified 200). Updated `oita-shi` in `data/sites.yaml`.
- **Files Modified**:
  - `data/sites.yaml`: Updated `oita-shi` `url`.

### [2026-10-21T12:20:00+09:00] - Update 大分市 Site URL (Issue #2)
- **Action**: The operator (`shiosasa`) reported in issue #2 that the 大分市 site moved from Google Apps Script to Vercel. Updated `oita-shi` to the new URL (`https://mirai-gikai-oitacity-wxga.vercel.app/`, verified 200, title 「みらいぎかいっち＠大分市」). Kept the normalized `name`. The repo's GitHub homepage field (`mirai-gikai-oitacity-web.vercel.app`) returns 404 and was not used.
- **Files Modified**:
  - `data/sites.yaml`: Updated `oita-shi` `url` and `notes`.

### [2026-10-18T10:03:00+09:00] - Add Related Project Link to みらい議会＠全国地方議会
- **Action**: Added a "関連プロジェクト" callout section to the home page linking to the nationwide multi-assembly reader platform `みらい議会＠全国地方議会` (`https://mirai-gikai-zenkoku.vercel.app/`).
- **Files Modified**:
  - `src/lib/site.ts`: Added `ZENKOKU_GIKAI_URL`.
  - `src/pages/index.astro`: Added related projects section with badge and responsive styling.
  - `tests/pages.test.ts`: Added automated test for related project link rendering.

### [2026-10-11T05:50:00+09:00] - Add Kuwana & Tachikawa Sites, Backfill Repositories, Candidate Triage
- **Action**: Registered two new live sites (桑名市 and 立川市), bringing total to 23 sites. Backfilled verified GitHub source repositories for 5 existing sites (沼津市, 田川市, 大分市, 石垣市, 葉山町). Triaged candidate queue and rejected 5 false positives.
- **Files Modified**:
  - `data/sites.yaml`: Added `kuwana-shi` (24205) and `tachikawa-shi` (13202); updated `repo` field for 5 existing sites.
  - `data/candidates.json`: Pruned registered entries, added false positives to `rejected`.
  - `README.md`, `_handoff.md`, `knowledge/handoff.md`: Updated site count from 21 to 23.

### [2026-10-01T20:45:00+09:00] - SEO Optimization for "みらい議会 まとめ"
- **Action**: Enhanced SEO metadata, titles, descriptions, headings, structured data (Schema.org JSON-LD), and on-page directory search for "みらい議会 まとめ" queries.
- **Files Modified**:
  - `src/layouts/Layout.astro`: Updated homepage fallback `<title>` to include "まとめ", added meta `keywords`, canonical URL, full OGP and Twitter meta tags, and Schema.org `WebSite` JSON-LD with `alternateName` including "みらい議会まとめ".
  - `src/pages/index.astro`: Updated hero `<h1>` and description copy to "全国の「みらい議会」マップ・まとめ".
  - `src/pages/sites.astro`: Updated title, `<h1>`, and intro lead to "掲載一覧・まとめ", and improved on-page filter to handle generic "まとめ" search query.
  - `src/pages/about.astro`: Added "まとめ" context to description and intro copy.
  - `tests/pages.test.ts`: Added automated test suite for SEO metadata verification.

### [2026-10-01T12:55:00+09:00] - Initial Knowledge Bundle & Project Handover
- **Action**: Created in-project OKF bundle (`knowledge/`).
- **Files Added**:
  - `knowledge/handoff.md`: Snapshot of project state following completion of Phases 0 through 4 and production deployment to Vercel.
  - `knowledge/index.md`: Catalog of knowledge concepts.
  - `knowledge/log.md`: Changelog.
