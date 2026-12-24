## Request

Search Console reported "Alternate page with proper canonical tag" because slashless HTML URLs (/about, /sites, /submit, /pref/XX) return 200 alongside their trailing-slash canonicals (/about/, etc.). Redirect slashless HTML routes permanently (301/308) to their trailing-slash canonicals without breaking /sitemap.xml, /api/*, /llms*.txt, static assets, or query-string CTAs (/submit?pref=XX). No commits, pushes, or deploys without explicit approval.


## Framing

### 1. What the problem really is
The Dec 18 SEO pass already unified internal links, canonicals, and the XML sitemap to trailing-slash URLs (`/about/`, `/sites/`, `/submit/`, `/pref/XX/`), while intentionally leaving Vercel's routing without trailing-slash enforcement. As a result, slashless HTML URLs (`/about`, `/sites`, `/submit`, `/pref/13`) still return HTTP `200` on production with a `<link rel="canonical">` pointing to the trailing-slash twin. Google Search Console therefore flags previously discovered or externally linked slashless URLs as "Alternate page with proper canonical tag."

Google is already consolidating signals via the canonical tag, so this is hygiene rather than a ranking emergency. What the user actually needs is URL-level canonical enforcement—one live `200` URL per HTML page, with slashless HTML variants permanently redirecting to the trailing-slash canonical—without regressing non-HTML endpoints (`/sitemap.xml`, `/api/*`, `/llms*.txt`, static assets), query-string CTAs (`/submit?pref=XX`), or existing test guarantees.

### 2. What matters most
1. **Zero regression on non-HTML routes and query strings:** `/sitemap.xml` (currently redirected to `/sitemap-index.xml`), `/sitemap-index.xml`, `/sitemap-0.xml`, `/robots.txt`, `/api/coverage.json`, `/api/sites.json`, `/llms.txt`, `/llms-full.txt`, `/og.png`, `/favicon.svg`, `/geo/*.topojson`, and `/submit?pref=XX` must continue working with no broken responses, wrong headers, or multi-hop redirect chains.
2. **Real Vercel edge verification:** Local `pnpm build` and Vitest cannot execute Vercel's edge routing rules; only a live Preview or production HTTP check (status codes, `Location` headers, and query-string preservation) proves the redirect configuration actually works as intended.
3. **Minimal, low-risk scope:** Keep the change tightly scoped to routing config and the intentionally affected test assertions, without disturbing Astro page rendering, metrics, or unrelated SEO metadata.

### 3. Approaches
- **Approach A — Explicit HTML-route redirects in `vercel.json` (Recommended):**
  Add permanent redirect rules strictly for the site's four non-root HTML route patterns (`/about`, `/sites`, `/submit`, and `/pref/<code-segment>`) to their trailing-slash equivalents, leaving Vercel's global `trailingSlash` unset.
  - *Trade-offs:* Eliminates any blast radius on `/sitemap.xml`, `/api/*`, `/llms*.txt`, and static assets; allows choosing either literal HTTP `301` or Vercel's `308` (`permanent: true`). Downside: slightly more verbose than a single boolean flag, and any brand-new top-level HTML page added in the future would need its own rule (low maintenance cost because the site's 51-route structure is stable). Also may leave a two-hop chain for legacy `.html` URLs under `cleanUrls: true` (`/about.html` → `/about` → `/about/`), though `.html` URLs are not linked anywhere.
- **Approach B — Global `trailingSlash: true` in `vercel.json` (optionally paired with Astro `trailingSlash: 'always'`):**
  Enable Vercel's global trailing-slash normalization alongside the existing `cleanUrls: true`.
  - *Trade-offs:* Single-line idiomatic Vercel config that automatically covers future HTML pages and avoids `.html` multi-hop chains, returning `308` on slashless paths. Downside: interacts globally with `cleanUrls: true`, custom `redirects`, and `headers`; although Vercel is designed to exempt files with extensions, edge-case behavior for `/sitemap.xml` (a redirect rule rather than a physical file) and query-string forwarding cannot be verified locally and carries higher live-routing risk until tested on Vercel.
- **Approach C — Leave routing unchanged and wait for Google recrawl:**
  Keep `vercel.json` as-is and rely on `<link rel="canonical">` and the Dec 18 trailing-slash internal links.
  - *Trade-offs:* Zero engineering or deployment risk since Google already handles canonicalization properly. Downside: does not satisfy the request to redirect slashless URLs permanently, and external links or direct hits to slashless paths will continue returning `200` and appearing in GSC's excluded report.

**Choice:** **Approach A**, because the site has only four non-root HTML route patterns and several sensitive non-HTML endpoints (`/sitemap.xml` redirect, `/api/*.json`, `/llms*.txt`) whose live Vercel edge behavior cannot be verified before deployment. Approach A delivers the exact redirect behavior requested with zero risk to non-HTML routes. (If the team prefers idiomatic one-line config and is comfortable validating all non-HTML endpoints on a Vercel Preview deployment before merging to `main`, Approach B is a reasonable alternative.)

### 4. What could go wrong
- **Local tests do not test Vercel routing:** `pnpm validate`, `pnpm test`, and `pnpm build` will pass even if a `vercel.json` redirect rule misbehaves on Vercel's edge (e.g., dropping query strings, colliding with `cleanUrls`, or mishandling `/sitemap.xml`).
- **Breaking the Dec 18 `vercel.json` test contract:** The 2026-12-18 plan explicitly required a Vitest test pinning `vercel.json` (exact `redirects` entry and absence of `trailingSlash`). That test will need an intentional, well-justified update rather than accidental weakening.
- **Query-string loss on `/submit?pref=XX`:** Old links or bookmarks to `/submit?pref=13` must redirect to `/submit/?pref=13` with the `pref` parameter preserved; otherwise pre-selected prefecture submission links silently degrade.
- **Redirect loop or Astro container test breakage:** Changing Astro's own `trailingSlash` setting (rather than handling redirects solely at the Vercel edge) could break existing Astro container tests in `tests/pages.test.ts` that deliberately render both slashless and trailing-slash request paths (`/sites` & `/sites/`, `/about` & `/about/`, `/submit` & `/submit/`).
- **Hidden slashless URLs in non-HTML outputs:** Generated endpoints (`/llms.txt`, `/llms-full.txt`, `/api/sites.json`, `/api/coverage.json`) or docs might still emit slashless HTML links if any were missed on Dec 18, which would send crawlers through unnecessary redirects.

### 5. Open questions
1. **Approach A vs. Approach B:** Should we add explicit HTML-only redirect rules in `vercel.json` (Approach A, lowest risk to `/sitemap.xml` and `/api/*`), or enable global `trailingSlash: true` (Approach B, one-line config requiring live verification of all non-HTML endpoints)?
2. **HTTP 301 vs. 308:** Is Vercel's `permanent: true` (HTTP `308`, treated identically to `301` by Google and matching the existing `/sitemap.xml` rule) fine, or do you specifically want literal HTTP `301`?
3. **Verification gate before production:** Do you want to verify live redirect behavior on a Vercel Preview deployment (branch/PR) before pushing to `main`, or verify via `curl -I` immediately after a production deploy on `main`?

### 6. Assumptions about the code
- `CHECKED` (`vercel.json`): Currently sets `cleanUrls: true`, defines one `redirects` entry (`/sitemap.xml` → `/sitemap-index.xml`, `permanent: true`), defines custom CORS/Content-Type `headers` for `/api/(.*)`, `/llms.txt`, and `/llms-full.txt`, and has no `trailingSlash` key.
- `CHECKED` (`astro.config.mjs`): Uses `output: 'static'` and `@astrojs/sitemap()`, with no explicit `trailingSlash` setting.
- `CHECKED` (`src/layouts/Layout.astro`): Main nav and footer links already use trailing slashes (`/`, `/sites/`, `/about/`, `/submit/`); `canonicalUrl` is computed from `Astro.url.pathname` against `siteOrigin(Astro.site)`.
- `CHECKED` (`src/pages/`): Contains `index.astro`, `about.astro`, `sites.astro`, `submit.astro`, `pref/`, `api/`, `llms.txt.ts`, and `llms-full.txt.ts` (51 pre-rendered HTML routes total per `_handoff.md`).
- `CHECKED` (`public/`): Contains `robots.txt`, `favicon.svg`, `og.png`, `og.svg`, and `geo/`.
- `CHECKED` (`tests/pages.test.ts`): Tests main-menu `aria-current="page"` for both slashless and trailing-slash paths (`/sites` & `/sites/`, `/about` & `/about/`, `/submit` & `/submit/`) and asserts trailing-slash links including `/submit/?pref=XX`.
- `CHECKED` (`implementation_plan-20261218-seo-brand.md`): Documents that on 2026-12-18 live Vercel returned `200` on both slashless and trailing-slash routes, internal HTML links were unified to trailing-slash, and a Vitest assertion was added to pin `vercel.json` (one redirect entry, no `trailingSlash`).
- `GUESSED`: Which exact test file holds the `vercel.json` Vitest assertion (not opened; likely `tests/ai-export.test.ts` or a dedicated config test).
- `GUESSED`: Whether `src/lib/ai-export.ts` (`llms.txt`, `llms-full.txt`, `/api/*.json`) emits exclusively trailing-slash URLs for HTML pages (file not opened).
- `GUESSED`: Exact live Vercel edge behavior for `/sitemap.xml` and `/submit?pref=13` under `trailingSlash: true` vs. explicit `redirects` (cannot be tested locally).

## Framing Check

Checked 2026-12-24 against the working tree at `c782961` and against production with `curl`.

**Claims**

- HELD: `vercel.json` (`cleanUrls: true`, one redirect, three header rules, no `trailingSlash`).
- HELD: `astro.config.mjs` (`output: 'static'`, `sitemap()`, no `trailingSlash`).
- HELD: `src/layouts/Layout.astro` (trailing-slash nav/footer links; canonical from `Astro.url.pathname`).
- HELD: `src/pages/` inventory. `dist/` holds 51 HTML files.
- HELD: `public/` inventory.
- HELD: `tests/pages.test.ts` renders slashless and trailing-slash request paths. Those are Astro container tests, unaffected by Vercel routing.
- HELD: the 2026-12-18 plan and its test contract.
- RESOLVED (was GUESSED): the `vercel.json` assertion is in `tests/vercel-config.test.ts`, not `tests/ai-export.test.ts`.
- RESOLVED (was GUESSED): `src/lib/ai-export.ts` emits trailing-slash HTML URLs only (lines 72, 110, 133-135, 258).
- PARTLY WRONG: Neon says local checks cannot say anything about routing. `@vercel/routing-utils` (6.6.6), Vercel's published package for turning `vercel.json` into route rules, runs offline. It shows the generated rules, but it does not prove what the live edge does.

**Production today:** `/about`, `/sites`, `/submit`, `/submit?pref=13` and `/pref/13` return 200, as do their trailing-slash twins. `/sitemap.xml?pref=13&x=a%20b` returns 308 to `/sitemap-index.xml?pref=13&x=a%20b`, so a `redirects` rule already keeps the query string on this project. `/about.html` returns 308 to `/about`. `/index.html` returns 308 to `/`.

**Approach: A (explicit redirects), as Neon chose.** Compiling both options gave these reasons:

- The compiled A rules match only the four slashless patterns. The trailing-slash forms do not match, so they cannot loop.
- With `cleanUrls`, `trailingSlash: true` compiles `/index.html` to `Location: //`. Today it goes correctly to `/`. Whether the edge normalizes this is unknown, so B risks a regression.
- B also adds redirects nobody asked for (`/llms.txt/`, `/api/sites.json/`, `/nope`).
- A's real weakness is that a future HTML page could be added without a rule. A test covers that (AC 4).

**Open questions, decided here:** (1) Approach A. (2) 308 through `permanent: true`: the request allows 301 or 308, and it matches the sitemap rule. (3) Preview or production verification is a delivery choice for the user after review; it does not affect the implementation.

## Goal

Search Console reported "Alternate page with proper canonical tag" because slashless HTML URLs (`/about`, `/sites`, `/submit`, `/pref/XX`) return 200 alongside their trailing-slash canonicals. Redirect slashless HTML routes permanently (301/308) to their trailing-slash canonicals without breaking `/sitemap.xml`, `/api/*`, `/llms*.txt`, static assets, or query-string CTAs (`/submit?pref=XX`). No commits, pushes, or deploys without explicit approval.

## Acceptance Criteria

1. `vercel.json` `redirects` contains exactly these five entries, in this order, each with `permanent: true`:

   | source (parsed JSON value) | destination |
   |---|---|
   | `/sitemap.xml` | `/sitemap-index.xml` |
   | `/about` | `/about/` |
   | `/sites` | `/sites/` |
   | `/submit` | `/submit/` |
   | `/pref/:code(\d{2})` | `/pref/:code/` |

   In the JSON file the backslash is escaped (`\\d`).
2. Everything else in `vercel.json` is unchanged: `$schema`, `cleanUrls: true`, and all three `headers` rules. There is no `trailingSlash` key.
3. `tests/vercel-config.test.ts` still pins the whole `redirects` array and the whole `headers` array with exact equality, plus `cleanUrls: true` and the absence of `trailingSlash`. Partial matchers such as `arrayContaining` or `toContain` do not satisfy this.
4. A test finds every `.astro` page under `src/pages` (recursively), leaves out the root `index.astro`, and fails if any page's route lacks a slashless-to-trailing-slash redirect in `vercel.json`. The page list comes from the filesystem, not from a hard-coded list. The test fails if it finds no pages. Route conversion:
   - Drop `.astro`; a nested `x/index.astro` becomes `/x`.
   - Literal segments must match the rule's `source` exactly.
   - A `[name]` segment matches a `:name` parameter in the same position with the same name, with or without a constraint.
   - The rule's `destination` must be the same route with `:name` kept, plus a trailing `/`, and `permanent` must be `true`.
   - Any other bracket syntax (`[...rest]`, or a mix such as `a-[b]`) makes the test fail with a message naming the file.
5. The offline routing check in Validation exits 0. It simulates the redirect rules compiled from `vercel.json`, and proves only which paths redirect, where to, in how many hops, and with what status: all 47 `/pref/XX` codes redirect in one 308 hop, trailing-slash forms do not redirect, and the sitemap, API, llms, robots, geo and asset paths get no new redirect. It does not prove query handling, response headers, file delivery or 404s. AC 2 covers header configuration, AC 7 covers built files, and AC 9 covers live HTTP behavior.
6. No file under `src/`, `public/`, `data/` or `scripts/` changes, nor do `astro.config.mjs`, `package.json` and `pnpm-lock.yaml`.
7. All five gates pass. The build produces exactly the 51 expected HTML paths, each with one canonical URL in trailing-slash form and the footer disclaimer, and the canonical set equals the sitemap `<loc>` set.
8. `knowledge/log.md` has a new top entry dated 2026-12-24 in the existing format. It states that live redirect behavior is unverified until deployment.
9. **After deployment only (not checkable during implementation):** on the deployed host,
   - `/about`, `/sites`, `/submit` and `/pref/13` return 308 to their trailing-slash forms, which return 200;
   - `/pref/01` and `/pref/47` do the same;
   - `/submit?pref=13` returns 308 to `/submit/?pref=13`, which returns 200, and `/submit?pref=13&x=1` keeps both parameters;
   - in a browser, `/submit?pref=13` ends on a page that shows 東京都 and carries it into the registration link's title;
   - `/sitemap.xml` returns 308 to `/sitemap-index.xml`;
   - `/index.html` returns 308 to `/`, which returns 200;
   - `/llms.txt`, `/llms-full.txt`, `/api/sites.json`, `/api/coverage.json`, `/robots.txt`, `/favicon.svg`, `/og.png`, `/og.svg`, `/sitemap-index.xml`, `/sitemap-0.xml`, `/geo/prefectures.topojson`, `/geo/municipalities/13.topojson` and one real `/_astro/` file taken from the deployed HTML return 200 with no redirect;
   - `/api/*` and `/llms*.txt` keep their CORS and Content-Type headers.

## Baseline

- Checkout: `/Users/ken/antigravity/Mirai_gikai_map`, branch `main`, commit `c782961196c3512bd0721f9ef735eca657697ba0`.
- Existing dirty files: only this plan file (untracked).

## Target Files

- `vercel.json`: four added redirect entries.
- `tests/vercel-config.test.ts`: updated exact pin, plus the page-coverage test.
- `knowledge/log.md`: new entry.
- This plan file: append `## Changes from Plan` and `## Execution Evidence` only. Do not edit existing sections.
- Gitignored scratch: `.claude/scratch/trailing-slash-20261224/` (copy of the routing check and any logs).

## Key Decisions

- **Explicit rules, not `trailingSlash: true`.** See Framing Check.
- **308, not literal 301.** Use `permanent: true` rather than `statusCode`.
- **No query string in any destination.** Vercel appends the incoming query itself; production already does this for the sitemap rule.
- **`\d{2}` for prefecture codes, not a 01-47 range.** An invalid code such as `/pref/99` redirects once and then returns 404, as it does today without the redirect. The simpler pattern is worth that extra hop.
- **No new dependency.** `@vercel/routing-utils` stays outside the repository.
- **Astro's `trailingSlash` stays unset.** This is an edge-routing change only.

## Milestones

1. Baseline recorded before any edit: Git state, all five gates, the built-output check, and the offline check, which must fail against the unmodified `vercel.json`.
2. Config test updated and page-coverage test added; both fail against the old config.
3. `vercel.json` updated; tests and the offline check pass.
4. Log entry added; all gates pass. The entry says independent review is pending and does not describe the work as reviewed or live.

## Validation

Run from the checkout. Dependencies are already installed; no network is needed.

Every command below is required. Run the ones in the same group at the same time, and report each command's own exit code.

- Group 1, concurrently: `pnpm validate`, `pnpm test`, `pnpm lint`, and the offline routing check.
- Then `pnpm typecheck`, then `pnpm build`, one after the other, because both run `astro check` and write to `.astro/`.
- Then the built-output check: `node --import tsx .claude/scratch/seo-brand-20261218/verify-dist.mjs baseline` exits 0. It is read-only and covers the 51 paths, canonicals, sitemap set and disclaimers for AC 7. Use the `baseline` argument both before and after the change.
- Scope check: compare `git status --short --untracked-files=all`, `git diff --name-only` and `git diff --cached --name-only` with the baseline. Only Target Files may differ, and nothing may be staged.

Offline routing check: copy the whole directory `/private/tmp/claude-501/s/696376484686/scratchpad/routing/`, including its `node_modules`, to `.claude/scratch/trailing-slash-20261224/routing/` first. Then run `node .claude/scratch/trailing-slash-20261224/routing/check.cjs vercel.json`. It must exit 0 after the change and 1 before it. If the source directory is gone, stop and report it. To rebuild it, run `npm i --ignore-scripts @vercel/routing-utils@6.6.6` in a scratch directory (this needs network) and simulate the paths listed in AC 5.

None of these proves live edge behavior. AC 9 needs `curl -sI` against a deployment, so record it as NOT RUN.

## Scope and Delivery

- Out of scope: slashless forms of non-HTML paths, trailing-slash variants of files (`/llms.txt/`), `.html` legacy URLs, Astro config, internal links (already canonical), Search Console actions, other documentation.
- Allowed: working-tree edits to the Target Files.
- Not allowed: commit, push, branch, pull request or deploy. Each needs the user's explicit approval. A push to `main` deploys production.

## Risks and Assumptions

- **Two-hop legacy chain, accepted.** `/about.html` and `/about/index.html` go to `/about` and then `/about/`, because `cleanUrls` rules run before `redirects`. The first hop exists today, and nothing on the site links to these URLs.
- **Clients may cache permanent redirects.** A wrong rule is harder to undo, hence the exact pins and the AC 9 check right after deployment.
- **Search Console may not clear.** Slashless URLs should move from "Alternate page with proper canonical tag" to "Page with redirect", which is also a "not indexed" category and is expected. Timing depends on Google's recrawl.
- **Assumption:** the live edge applies the compiled rules as `@vercel/routing-utils` generates them.

## Pushback

**Verdict: PASS WITH CONCERNS.** Approach A is technically sound. I found two blocking issues in the verification plan and five advisory improvements. I would resolve the blockers before implementation.

I confirmed the baseline commit and working tree, inspected the repository instructions and relevant source files, and tested the proposed configuration **in memory without editing any files**. The offline checker passed 74/127 cases against the existing configuration and **127/127 against the proposed configuration**.

Line references to “Plan” below refer to `implementation_plan-20261224-trailing-slash.md`.

1. **BLOCKING — A mandatory acceptance check depends on a temporary file outside the repository.**
   - **Problem:** AC 5 depends on a checker installed in another agent's temporary session directory. The plan provides no recovery procedure if that directory disappears.
   - **Evidence:** Plan:103, 133, 145–152. The checker currently exists at `/private/tmp/claude-501/s/696376484686/scratchpad/routing/check.cjs` and uses `@vercel/routing-utils` 6.6.6. Neither is included in the repository's dependencies or CI workflow.
   - **Consequence:** A later implementation session or independent auditor could be unable to reproduce a mandatory acceptance check. The assertion that no network is needed is contingent on temporary files still existing.
   - **Suggested change:** Include the complete checker source and pinned installation procedure in the plan, with an authorized scratch location under `.claude/scratch/`. Alternatively, make the checker a repository-owned validation tool and explicitly expand the target files.

2. **BLOCKING — The offline checker cannot establish everything AC 5 claims.**
   - **Problem:** The checker establishes redirect matching, destinations and status codes. It cannot establish successful file delivery, response headers, query preservation or actual 404 behavior.
   - **Evidence:** Plan:103, 131–132. `check.cjs:15–28` examines only matching routes containing a status and `Location`. Its expected paths at lines 7–14 contain no query strings. The deployed checks are deferred at Plan:107–113, 155.
   - **Consequence:** A configuration could pass all 127 offline cases while `/submit?pref=13` loses its parameter or an API response has incorrect headers. A missing static file also passes the check because it emits no redirect.
   - **Suggested change:** Rewrite AC 5 to specify exactly what the compiled-route simulation proves. Separate the evidence into configuration preservation, compiled redirect behavior, built-file existence, and deployed HTTP behavior. Allow local implementation acceptance with the deployment gate explicitly **NOT RUN**, while withholding live-routing acceptance.

3. **ADVISORY — The future-page coverage test leaves route conversion underspecified.**
   - **Problem:** AC 4 specifies recursive discovery and positional matching without defining how filesystem paths become Astro routes or how dynamic constraints are validated.
   - **Evidence:** Plan:79, 102. The existing dynamic page obtains concrete codes through `getStaticPaths()` at `src/pages/pref/[code].astro:15–19`. `tests/pages.test.ts:251–255` already verifies the generated set of 47 codes.
   - **Consequence:** A simplistic implementation could interpret `news/index.astro` as `/news/index`, accept an incompatible dynamic constraint, or consider a rule sufficient even when its destination drops a parameter. The exact configuration pin protects today's routes but does not resolve the future-maintenance problem AC 4 addresses.
   - **Suggested change:** Define nested `index.astro` normalization, literal-segment matching, destination preservation and handling of unsupported dynamic syntax. Require the test to fail clearly on unsupported patterns. For the existing prefecture route, verify the concrete generated codes.

4. **ADVISORY — Counting HTML files does not verify canonical alignment.**
   - **Problem:** The goal concerns redirecting to canonical URLs, but the build acceptance criterion checks only that 51 HTML files exist.
   - **Evidence:** Plan:105, 151. `src/layouts/Layout.astro:29–32` creates the canonical URL from the original pathname, while the normalized `currentPath` is separate. The previous SEO plan explicitly compared all built canonicals with sitemap locations at `implementation_plan-20261218-seo-brand.md:328`.
   - **Consequence:** A build could contain 51 HTML files while canonical tags or sitemap locations disagree with the new redirect destinations.
   - **Suggested change:** Verify that the build contains the expected 51 paths, that each HTML page has exactly one matching canonical, and that the sitemap contains the same URL set. I independently checked the existing `dist/` and all 51 currently agree.

5. **ADVISORY — The deployed acceptance matrix misses several expressly protected resources.**
   - **Problem:** AC 9 is narrower than the non-regression requirements established in the framing.
   - **Evidence:** Plan:14, 107–113. The deployed checks omit `/sitemap-0.xml`, municipality-level TopoJSON, generated `/_astro/` assets and `/og.svg`. The municipality map actually fetches `/geo/municipalities/${config.prefCode}.topojson` at `src/components/MunicipalityMap.astro:215`. The submission page consumes `pref` in client-side JavaScript at `src/pages/submit.astro:63–75`.
   - **Consequence:** The deployed checks could pass despite a broken sitemap child, a nonfunctional municipality map or a submission page that fails to display the expected prefecture context.
   - **Suggested change:** Add those resources, using a real generated asset URL. Include `/pref/01` and `/pref/47`, a query containing multiple parameters, and a browser check that `/submit?pref=13` displays 東京都 and preserves it in the registration link. Verify `/` returns 200 after `/index.html` redirects.

6. **ADVISORY — The milestone sequence omits required baseline evidence and independent review.**
   - **Problem:** Milestone 1 records the baseline and failing offline check, but does not specify the repository's full pre-change validation procedure. Milestone 4 adds the log before the independent acceptance review.
   - **Evidence:** Plan:115–118, 136–141. `CLAUDE.md:34–42` calls for baseline gates, page and disclaimer counts, independent audit, repair where necessary, and subsequent documentation updates. `AGENTS.md:15–19` establishes the corresponding Codex role and write boundaries.
   - **Consequence:** Pre-existing failures could be attributed to the implementation, and the log could describe success before the result has been independently accepted.
   - **Suggested change:** Record baseline gates and page/disclaimer counts before editing. Follow the red/green implementation with final checks, independent audit, any authorized repairs and re-audit, then finalize the log and execution evidence. Retain the plan's narrow documentation scope.

7. **ADVISORY — The proposed scope check cannot detect all unauthorized changes.**
   - **Problem:** `git diff --stat` excludes untracked files and does not show staged changes by default. The plan itself is untracked.
   - **Evidence:** Plan:118, 120–125, 153. Current Git status confirms `?? implementation_plan-20261224-trailing-slash.md` as the sole dirty entry.
   - **Consequence:** The scope check could pass despite unexpected new files, staged edits or an unintended rewrite of the original plan. The permitted “execution sections” are also undefined.
   - **Suggested change:** Compare baseline and final `git status --short --untracked-files=all`, staged and unstaged diffs, and the original plan's content. Define append-only execution sections such as Execution Evidence, Changes from Plan, and Remaining Verification.

### What held up

- The baseline is correctly identified as `main` at `c782961196c3512bd0721f9ef735eca657697ba0`.
- The existing exact configuration assertion is correctly identified in `tests/vercel-config.test.ts:5–20`.
- The proposed escaped prefecture pattern compiles correctly, preserves leading zeros and produces the intended destinations for all 47 codes.
- The proposed rules do not match their trailing-slash destinations in the offline simulation.
- The internal links and AI-export URLs examined already use trailing slashes.
- The explicitly accepted extra redirect for `/pref/99` and legacy `.html` chains is consistent with the proposed configuration.

**No implementation changes are necessary to Approach A itself based on this review.** The main revisions concern reproducible validation and the distinction between local and deployed acceptance.

I did not run builds, project test gates, browser checks or live production requests. No files were edited, and the working-tree status remains unchanged.

## Pushback Response

1. ACCEPTED. Validation now has the implementer copy the checker and its installed dependency to `.claude/scratch/trailing-slash-20261224/`, and gives the pinned package version and how to rebuild it. It stays out of the repository: one config file does not justify a new dependency.
2. ACCEPTED. AC 5 now says exactly what the simulation proves and which criteria cover the rest. AC 9 stays NOT RUN until deployment, and live routing is not accepted before then.
3. ACCEPTED. AC 4 now defines nested `index.astro`, literal and dynamic segments, destination preservation, and failure on unsupported syntax. The 47 concrete codes are covered by the offline check and by the existing `getStaticPaths` test.
4. ACCEPTED. AC 7 now requires the exact 51 paths and canonical/sitemap equality. The existing `verify-dist.mjs` from 2026-12-18 checks this.
5. ACCEPTED. AC 9 now includes the missing resources, both ends of the prefecture range, a two-parameter query and a browser check of the submission page.
6. ACCEPTED IN PART. Baseline gates and page/disclaimer checks are now in Milestone 1. REJECTED: moving the log entry to after review. The entry is part of the reviewed diff and must say that review is pending; a fix round can correct it.
7. ACCEPTED. The scope check now covers untracked and staged files, and the plan file is append-only for the implementer.

## Changes from Plan

None

## Execution Evidence

### Checkout and scope

- Checkout `/Users/ken/antigravity/Mirai_gikai_map` on `main`.
- Starting commit and ending commit after Fix Round 1 both resolve to `c782961196c3512bd0721f9ef735eca657697ba0`.
- The baseline had one untracked file, `implementation_plan-20261224-trailing-slash.md`, and no staged or unstaged changes to tracked files. The original plan occupied 30,666 bytes with SHA-256 `47c90554592c8db76d2fd5b89ca5e0ee16cbd6441a1830395fd6538158f0c4cd`.
- At the end of Fix Round 1, the unstaged tracked files are `vercel.json`, `tests/vercel-config.test.ts`, `knowledge/log.md`, `_handoff.md`, and `knowledge/handoff.md`. This plan is the sole untracked file. Fix Round 1 touched the test, log, two handoffs, and this plan. `vercel.json` retains its pre-fix contents. The original plan prefix matches the recorded SHA-256. The staging area is empty.
- Created the gitignored `.claude/scratch/trailing-slash-20261224/routing/` copy, including `a.json`, `b.json`, `check.cjs`, `t.cjs`, `package.json`, `package-lock.json`, and the full `node_modules/` tree. The prescribed gates also refreshed ignored generated output under `.astro/`, `dist/`, and the test cache under `node_modules/.vite/`.
- Scope inspection confirmed the original four target files and the two handoffs approved for finding 4 constitute the entire tracked and untracked change set. Delivery was limited to the local working tree. No commits, pushes, pull requests, branch changes, or deployments occurred.

### Required commands

Commands ran through `rtk proxy`. In both the baseline and final runs, the first four commands ran concurrently, followed in sequence by typecheck, build, and built-output verification.

| Command | Baseline | Final |
|---|---|---|
| `pnpm validate` | Exit 0, 81 registry sites validated | Exit 0, 81 registry sites validated |
| `pnpm test` | Exit 0, 240 tests in 9 files passed | Exit 0, 241 tests in 9 files passed |
| `pnpm lint` | Exit 0, 45 files checked | Exit 0, 45 files checked |
| `node .claude/scratch/trailing-slash-20261224/routing/check.cjs vercel.json` | Exit 1 as expected, 74/127 paths matched | Exit 0, 127/127 paths matched |
| `pnpm typecheck` | Exit 0, no errors, warnings, or hints | Exit 0, no errors, warnings, or hints |
| `pnpm build` | Exit 0, built 51 HTML pages | Exit 0, built 51 HTML pages |
| `node --import tsx .claude/scratch/seo-brand-20261218/verify-dist.mjs baseline` | Exit 0, exact paths, canonicals, sitemap and footer disclaimers verified on 51 pages | Exit 0, same 51-page verification passed |
| `git status --short --untracked-files=all` | Exit 0, only the untracked plan | Exit 0, three unstaged tracked paths and the untracked plan |
| `git diff --name-only` | Exit 0, empty | Exit 0, `knowledge/log.md`, `tests/vercel-config.test.ts`, `vercel.json` |
| `git diff --cached --name-only` | Exit 0, empty | Exit 0, empty |

Both builds emitted Vite's warning about chunks exceeding 500 kB after minification. The warning was present at baseline.

### Fix Round 1 validation

The first four commands ran concurrently through `rtk proxy` on Node 24.22.0. Typecheck, build, and the built-output check followed in sequence. The routing check used the existing scratch copy, which matched its source directory.

| Command | Fix Round 1 result |
|---|---|
| `pnpm validate` | Exit 0, 81 registry sites validated |
| `pnpm test` | Exit 0, 241 tests in 9 files passed |
| `pnpm lint` | Exit 0, 45 files checked |
| `node .claude/scratch/trailing-slash-20261224/routing/check.cjs vercel.json` | Exit 0, 127/127 paths matched |
| `pnpm typecheck` | Exit 0, no errors, warnings, or hints |
| `pnpm build` | Exit 0, built 51 HTML pages with the existing Vite chunk-size warning |
| `node --import tsx .claude/scratch/seo-brand-20261218/verify-dist.mjs baseline` | Exit 0, 51 expected HTML paths, matching canonicals and sitemap locations, and exact footer disclaimers verified |
| `git status --short --untracked-files=all` | Exit 0, baseline paths plus the two approved unstaged handoffs |
| `git diff --name-only` | Exit 0, `_handoff.md`, `knowledge/handoff.md`, `knowledge/log.md`, `tests/vercel-config.test.ts`, and `vercel.json` |
| `git diff --cached --name-only` | Exit 0, empty |

`git diff --check` exited 0. The branch remained `main`. The SHA-256 of `vercel.json` was unchanged from the start of the fix round, and the scope check showed no changes under `src/`.

### Intermediate and supplemental checks

- `mkdir .claude/scratch/trailing-slash-20261224`, `cp -a /private/tmp/claude-501/s/696376484686/scratchpad/routing .claude/scratch/trailing-slash-20261224/routing`, and `diff -qr` between the source and copied trees exited 0. Reading the dependency version with `node -p` exited 0 and reported `@vercel/routing-utils` 6.6.6. `git check-ignore` confirmed the scratch path is ignored.
- `pnpm test tests/vercel-config.test.ts` exited 1 before the configuration edit. The new exact pin and the filesystem-derived coverage test both failed as intended. After the four rules were added, the same command exited 0 with both tests passing. The offline routing command also exited 0 at this stage with 127/127 paths matching.
- `pnpm exec biome check tests/vercel-config.test.ts` first exited 1 on five template-literal style findings. After correcting the string construction, it exited 0.
- A read-only `node --input-type=module -e` check used in-memory TypeScript transpilation and `node:assert` to exercise 12 route helper cases. All passed, including nested indexes, literal matching, parameter names and order, constraints, trailing slashes, and unsupported bracket syntax.
- A read-only `node --input-type=module` check exited 0 after comparing parsed `vercel.json` with `git show HEAD:vercel.json`. The redirect sequence matched exactly and every remaining configuration field matched baseline. The same check found 62 nonempty protected built files, including both sitemaps, API and llms exports, robots, icons, all 48 TopoJSON files, and four assets referenced by `dist/index.html`, including `/_astro/index.B-x95PHM.css`.
- `git rev-parse --abbrev-ref HEAD` and `git rev-parse HEAD` exited 0 and confirmed the ending branch and commit. `git diff --check` exited 0. The tracked diff and the appended plan sections were inspected. A SHA-256 check of the first 30,666 plan bytes exited 0 and matched the baseline.

### Deferred verification

- AC 9 was **NOT RUN**. No deployment was authorized. Live Vercel status and `Location` headers, query preservation, browser submission behavior, file delivery, and response headers remain unverified. The offline simulation establishes which paths redirect, their destination, status, and hop count.
- Independent Review Round 1 returned **PASS WITH CONCERNS**. The local implementation passed and live behavior remained unverified. The fixes below have yet to receive an independent re-review.


## Review Round 1

# Verification: trailing-slash redirects (Mirai_gikai_map)

**Final verdict: PASS WITH CONCERNS**
- **(a) Local implementation: PASS.** AC 1-8 are met, and no critical, major or medium findings.
- **(b) Live behavior: NOT VERIFIED.** The change is not deployed, so AC 9 is unmet and open. This is the main concern. Do not describe the redirects as working in production until AC 9 has been run.

## Checkout and scope
- The branch is `main`, and HEAD is `c782961196c3512bd0721f9ef735eca657697ba0`, the same as the recorded baseline. Remote `main` is at the same commit, so nothing has been committed or pushed.
- **Staged:** none.
- **Unstaged:** `vercel.json`, `tests/vercel-config.test.ts`, `knowledge/log.md`.
- **Untracked:** only the plan file.
- All four are Target Files. The plan's first 30,666 bytes still hash to the SHA-256 in its Execution Evidence. That shows the text matches the implementer's recorded hash; I have no independent copy from before the work.
- My runs changed nothing beyond gitignored output. Mutation tests ran on a copy outside the checkout.

## Findings, by severity
No finding breaks an acceptance criterion. Findings 2-4 are optional.

1. **Concern: live routing is unproven (AC 9).**
   - **Where:** `vercel.json:4-10`
   - **Evidence:** Production still has the old behavior. `/about`, `/sites`, `/submit`, `/submit?pref=13`, `/pref/01`, `/pref/13` and `/pref/47` all return 200 with no redirect.
   - **Impact:** The offline check does not prove edge behavior, and clients may cache a wrong permanent redirect.
   - **Fix:** After an approved Preview or production deploy, run the whole AC 9 list, including the browser check of `/submit?pref=13`.
   - **Supporting evidence:** Production already keeps the query on an existing redirect rule. `/sitemap.xml?pref=13&x=a%20b` returns 308 to `/sitemap-index.xml?pref=13&x=a%20b`. That makes query preservation for `/submit` likely, but does not prove it.

2. **Low: the page-coverage test accepts a conditional redirect.**
   - **Where:** `tests/vercel-config.test.ts:83-88`
   - **Evidence:** In a temp copy I added `news.astro` and a `/news` rule with a `has` header condition. The coverage test passed.
   - **Impact:** None today, because the exact pin in the other test rejects any such rule. It matters only if someone updates the pin to include one.
   - **Fix:** Also require that the rule has no `has` or `missing` key.

3. **Low: the coverage test's idea of a "page" differs from Astro's.** This follows AC 4 as written, so it is a gap in the plan, not an implementation error.
   - **Where:** `tests/vercel-config.test.ts:73-76`
   - **Evidence:** Adding `404.astro` or `_partial.astro` makes the test demand redirects to `/404/` or `/_partial/`. Adding `news.md` passes with no rule.
   - **Impact:** Possible false failures, or a missed page, in future. No such files exist now.
   - **Fix:** When one is first needed, exclude `404.astro` and `_`-prefixed paths, and include `.md`, `.mdx` and `.html` pages.

4. **Low: the test count in the handoff docs is out of date.**
   - **Where:** `_handoff.md:30`, `knowledge/handoff.md:39`
   - **Evidence:** Both say 240 tests; the suite now has 241.
   - **Impact:** Documentation only. The plan put other documentation out of scope, but step 8 of the `CLAUDE.md` pipeline has the builder update handoff files after the audit.
   - **Fix:** Update both counts in the final documentation pass. Update "Independent review is pending" at `knowledge/log.md:10` at the same time, and keep the statement that live behavior is unverified.

## Acceptance criteria

| AC | Result | Evidence |
|---|---|---|
| 1. Five exact redirects | Met | Diff inspected: order, destinations, `permanent: true` and the `\\d{2}` escape are all correct |
| 2. Rest of `vercel.json` unchanged | Met | Parsed comparison with HEAD, leaving out `redirects`, is deep-equal; no `trailingSlash` |
| 3. Exact pins kept | Met | Uses `toEqual` on both whole arrays. Adding `trailingSlash`, removing a header rule or altering a redirect each fails the pin |
| 4. Page-coverage test | Met | 22 mutations on a temp copy. All AC 4 cases behaved as specified: missing rule, nested index, wrong parameter name, dropped parameter, non-permanent, `[...rest]`, `a-[b]`, no pages. Findings 2 and 3 fall outside its wording |
| 5. Offline routing check | Met | Exit 0, 127/127. Against HEAD's config it matches only 74/127, so the check does detect the change. I also read the compiled rules: they are anchored and do not match trailing-slash forms |
| 6. Protected files unchanged | Met | Git status and diffs show none of them |
| 7. Gates and build | Met | See below; 51 exact paths, canonicals equal the sitemap set, disclaimers present |
| 8. Log entry | Met | Top entry dated 2026-12-24 says live behavior is unverified |
| 9. Live behavior | **NOT RUN** | Not deployed |

## Commands I ran
- `pnpm validate`: exit 0, 81 sites
- `pnpm test`: exit 0, 241 tests in 9 files
- `pnpm lint`: exit 0
- `pnpm typecheck`: exit 0, no errors
- `pnpm build`: exit 0, 51 pages
- `verify-dist.mjs baseline`: exit 0
- `git diff --check`: clean

There were no failures and no environment limits. I ran on Node 24, while CI uses Node 22. I did not test on 22.

## Deviations and recorded evidence
- "Changes from Plan: None" is accurate; I found no unrecorded deviations.
- The final results in Execution Evidence match mine. I did not rerun the pre-change gates, the first failing test run, or the 12 one-off helper cases. My mutation tests cover the same helper logic.
- The accepted two-hop `.html` chain is as the plan describes. Today `/about.html` returns 308 to `/about`; after deployment a second hop to `/about/` is expected.

## Next step
The local change is ready for the user's commit and deploy decision. A push to `main` deploys production, so AC 9 should be run right after it, or on a Preview deployment first.

## Fix Round 1

### 2. FIXED

The page-coverage test in `tests/vercel-config.test.ts` now requires the redirect to lack both the `has` and `missing` keys. The exact configuration assertions remain intact.

An in-memory check ran the coverage callback against a clone of the routing config, adding each conditional key in turn to the otherwise matching `/about` redirect. Before the fix, every variant satisfied coverage. After the fix, separate `has` and `missing` header conditions and empty arrays for either key all failed with the coverage assertion for `src/pages/about.astro`. The unconditional control passed both times. Both proof runs exited 0 after checking the expected outcomes. Neither `vercel.json` nor any file under `src/pages/` was modified for the check. The full suite passed with 241 tests.

### 4. FIXED

`_handoff.md` and `knowledge/handoff.md` now report the 241 tests confirmed by `pnpm test`. The 2026-12-24 entry in `knowledge/log.md` names both handoffs, records the original independent review verdict of **PASS WITH CONCERNS** and the local pass, and retains that live redirect behavior remains unverified until deployment.

All required local validation commands exited 0. The fixes have yet to receive an independent re-review. AC 9 remains **NOT RUN**.


## Review Round 2

# Re-check of Fix Round 1: trailing-slash redirects

**Final verdict: PASS WITH CONCERNS**
- **(a) Local implementation: PASS.** Findings 2 and 4 are fixed, with no regressions and no new findings that need work.
- **(b) Live behavior: NOT VERIFIED.** Nothing is deployed and AC 9 is still NOT RUN. This is the only reason the verdict is not a plain PASS.

## Status per finding

| Finding | Status | Evidence |
|---|---|---|
| 1. Live routing unproven | OPEN, waits for deployment | Production `/about` still returns 200. Remote `main` is still at `c782961` |
| 2. Coverage test accepted conditional redirects | **FIXED, confirmed** | `tests/vercel-config.test.ts:86-87` now rejects any rule with its own `has` or `missing` key |
| 3. Test's idea of a "page" differs from Astro's | DEFERRED as decided | Behavior unchanged; no such files exist today |
| 4. Outdated test count in handoff docs | **FIXED, confirmed** | `_handoff.md:30` and `knowledge/handoff.md:39` say 241, which matches the suite |

There are no DISPUTED items.

**Finding 2:** I reran my 22 earlier mutations plus 4 new ones on a copy outside the checkout.
- My original failing case, a `/news` rule with a `has` condition, now fails the coverage test. So do a `missing` condition, an empty `has` array, and a `has` condition added to the existing `/about` rule.
- A page with both a conditional and an unconditional rule still passes, which is correct.
- The other 21 earlier mutations and the unmodified control gave the same results as in round 1.

**Finding 4:** Each handoff file has only that one number changed. The log entry now lists both handoff files, reports the round 1 verdict accurately, and still says live behavior is unverified.

## Scope
- The branch is `main` at `c782961196c3512bd0721f9ef735eca657697ba0`, with nothing staged.
- **Changed files:** the four original Target Files plus the two handoff files the user approved. Nothing under `src/`, `public/`, `data/` or `scripts/` changed.
- `vercel.json` is identical to the version I reviewed in round 1. In the test file, only the two new condition lines differ from that version.
- The plan's original 30,666 bytes still match the recorded hash.

## Validation rerun

| Command | Result |
|---|---|
| `pnpm validate` | Exit 0, 81 sites |
| `pnpm test` | Exit 0, 241 tests in 9 files |
| `pnpm lint` | Exit 0, 45 files |
| Offline routing check | Exit 0, 127/127 |
| `pnpm typecheck` | Exit 0, no errors |
| `pnpm build` | Exit 0, 51 pages |
| `verify-dist.mjs baseline` | Exit 0 |
| `git diff --check` | Clean |

I ran these on Node 24. CI uses Node 22, which I did not test.

## Optional record-keeping note
The plan's "Changes from Plan" section still says "None", although the two handoff files are outside the original Target Files. The user approved them, and Execution Evidence and Fix Round 1 both record them, so this does not need another fix round.

## Next step
The local work is ready for the user's commit and deploy decision. A push to `main` deploys production, so run the full AC 9 list right after it, or on a Preview deployment first.
