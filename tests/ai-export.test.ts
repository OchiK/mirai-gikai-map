import type { APIContext } from 'astro';
import { describe, expect, it } from 'vitest';
import {
  DISCLAIMER,
  buildCoverage,
  buildDataset,
  buildItemList,
  buildLlms,
  buildLlmsFull,
  buildSites,
  buildWebSite,
  serializeJsonLd,
  sortSitesForDirectory,
} from '../src/lib/ai-export';
import { loadMunicipalities, loadRegistryUpdatedOn, loadSites } from '../src/lib/data';
import {
  calculateNationalMetrics,
  calculatePrefectureMetrics,
  calculateSiteCounts,
  countsTowardCoverageNow,
  formatPercent,
  formatPopulation,
} from '../src/lib/metrics';
import { SITE_TITLE, STATUS_LABELS } from '../src/lib/site';
import { GET as coverageGET } from '../src/pages/api/coverage.json';
import { GET as sitesGET } from '../src/pages/api/sites.json';
import { GET as fullGET } from '../src/pages/llms-full.txt';
import { GET as llmsGET } from '../src/pages/llms.txt';

const input = {
  sites: loadSites('data/sites.yaml'),
  municipalities: loadMunicipalities('data/municipalities.csv'),
  origin: 'https://example.test',
  registryUpdatedOn: loadRegistryUpdatedOn('data/sites.yaml', 'data/status.json'),
};
const snake = (value: object) =>
  Object.fromEntries(
    Object.entries(value).map(([key, val]) => [
      key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`),
      val,
    ]),
  );

describe('public export consistency', () => {
  it('exports every national and ranked prefecture metric with identical formatting', () => {
    const coverage = buildCoverage(input);
    const n = calculateNationalMetrics(input.sites, input.municipalities);
    expect(coverage.national).toEqual({
      ...snake(n),
      municipal_coverage_percent: formatPercent(n.municipalCoverageRate),
      population_coverage_percent: formatPercent(n.populationCoverageRate),
    });
    expect(coverage.population_reference_date).toBe('2026-01-01');
    expect(coverage.registry_updated_on).toBe(input.registryUpdatedOn);
    expect(coverage.disclaimer).toBe(DISCLAIMER);
    expect(coverage.coverage_rule).toContain(
      `状態が「${STATUS_LABELS.active}」または「${STATUS_LABELS.stale}」`,
    );
    expect(coverage.coverage_rule).toContain(
      `「${STATUS_LABELS.dead}」「${STATUS_LABELS.building}」`,
    );
    expect(coverage.coverage_rule).toContain(
      'has_prefectural_assemblyは、都道府県議会のサイトがこの条件を満たし、カバー済みかどうかを示します。',
    );
    const prefs = calculatePrefectureMetrics(input.sites, input.municipalities);
    expect(coverage.prefectures).toHaveLength(47);
    expect(coverage.prefectures).toEqual(
      prefs.map((p) => ({
        ...snake(p),
        municipal_coverage_percent: formatPercent(p.municipalCoverageRate),
        population_coverage_percent: formatPercent(p.populationCoverageRate),
        url: `${input.origin}/pref/${p.prefCode}/`,
      })),
    );
  });

  it('exports every registry field and status overlay in registry order, omitting private notes', () => {
    const result = buildSites(input);
    expect(result.count).toBe(input.sites.length);
    expect(result.status_labels).toEqual(STATUS_LABELS);
    expect(result.sites).toEqual(
      input.sites.map((s) => {
        const m = input.municipalities.find((m) => m.code5 === s.assemblyCode5);
        return {
          id: s.id,
          name: s.name,
          url: s.url,
          url_alt: s.urlAlt ?? null,
          repo: s.repo ?? null,
          operator: s.operator ?? null,
          operator_x: s.operatorX ?? null,
          based_on: s.basedOn,
          launched_on: s.launchedOn ?? null,
          added_on: s.addedOn ?? null,
          status: s.status,
          status_label: STATUS_LABELS[s.status],
          counts_for_coverage: s.countsForCoverage,
          counts_toward_coverage_now: countsTowardCoverageNow(s),
          assembly: {
            code5: s.assemblyCode5,
            level: s.assemblyLevel,
            name: m?.name,
            pref_code: m?.prefCode,
            pref_name: m?.prefName,
          },
          pref_page_url: `${input.origin}/pref/${m?.prefCode}/`,
        };
      }),
    );
    expect(result.sites.some((s) => s.status === 'dead')).toBe(true);
    expect(result.sites.some((s) => !s.counts_for_coverage)).toBe(true);
    expect(result.sites.every((s) => !('notes' in s))).toBe(true);
  });

  it('gives both text files the national values and every full-text row in directory order', () => {
    const compact = buildLlms(input);
    const full = buildLlmsFull(input);
    const n = calculateNationalMetrics(input.sites, input.municipalities);
    for (const text of [compact, full]) {
      expect(text.startsWith('# みらい議会マップ\n\n>')).toBe(true);
      for (const value of [
        DISCLAIMER,
        `${n.coveredMunicipalitiesCount} / ${formatPopulation(n.totalMunicipalitiesCount)}`,
        formatPercent(n.municipalCoverageRate),
        formatPercent(n.populationCoverageRate),
        `${formatPopulation(n.coveredPopulation)} / ${formatPopulation(n.totalPopulation)}`,
        `${n.coveredPrefecturalAssembliesCount} / ${n.totalPrefecturalAssembliesCount}`,
        input.registryUpdatedOn,
      ])
        expect(text).toContain(value);
      for (const [status, count] of Object.entries(calculateSiteCounts(input.sites).statuses))
        expect(text).toContain(`${STATUS_LABELS[status as keyof typeof STATUS_LABELS]} ${count}件`);
      for (const path of [
        '/',
        '/sites/',
        '/about/',
        '/submit/',
        '/api/coverage.json',
        '/api/sites.json',
        '/llms-full.txt',
      ])
        expect(text).toContain(`](${input.origin}${path})`);
    }
    expect(full.startsWith(compact)).toBe(true);
    expect(full).toContain('| 都道府県議会サイト |');
    for (const p of calculatePrefectureMetrics(input.sites, input.municipalities))
      expect(full).toContain(
        `| ${p.rank} | ${p.prefName} | ${p.coveredMunicipalitiesCount} / ${p.totalMunicipalitiesCount}（${formatPercent(p.municipalCoverageRate)}） | ${formatPercent(p.populationCoverageRate)} | ${p.hasPrefecturalAssembly ? 'あり' : 'なし'} | ${input.origin}/pref/${p.prefCode}/ |`,
      );
    const lines = full
      .split('\n')
      .filter((line) => line.startsWith('- [') && line.includes('現在カバー率に算入'));
    expect(lines).toEqual(
      sortSitesForDirectory(input.sites).map((s) => {
        const m = input.municipalities.find((m) => m.code5 === s.assemblyCode5);
        return `- [${s.name}](${s.url}): 議会：${m?.name}（${s.assemblyLevel === 'prefectural' ? '都道府県議会' : '市区町村議会'}）、都道府県：${m?.prefName}、状態：${STATUS_LABELS[s.status]}、集計対象：${s.countsForCoverage ? 'はい' : 'いいえ'}、現在カバー率に算入：${countsTowardCoverageNow(s) ? 'はい' : 'いいえ'}`;
      }),
    );
  });

  it('builds the exact site-level WebSite object with the same root URL as Dataset', () => {
    const website = buildWebSite(input.origin);
    expect(website).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_TITLE,
      alternateName: [
        'Mirai Gikai Map',
        'みらい議会まとめ',
        'みらい議会 一覧',
        '全国みらい議会まとめ',
        '地方版みらい議会まとめ',
      ],
      url: `${input.origin}/`,
      inLanguage: 'ja',
      description:
        'みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトの開設状況とリンクをまとめた、有志による非公式ポータルです。',
    });
    expect(website.url).toBe(buildDataset(input).url);
  });

  it('builds a free unofficial Dataset without deciding a license', () => {
    const dataset = buildDataset(input);
    expect(dataset.dateModified).toBe(input.registryUpdatedOn);
    expect(dataset.description.length).toBeGreaterThanOrEqual(50);
    expect(dataset.description.length).toBeLessThanOrEqual(5000);
    expect(dataset.description).toContain('非公式');
    expect(dataset.creator).toEqual({
      '@type': 'Organization',
      name: 'みらい議会マップ（非公式）',
    });
    expect(dataset).not.toHaveProperty('license');
    expect(dataset.isAccessibleForFree).toBe(true);
    expect(dataset.inLanguage).toBe('ja');
    expect(dataset.distribution.map((d) => d.contentUrl)).toEqual([
      `${input.origin}/api/coverage.json`,
      `${input.origin}/api/sites.json`,
    ]);
  });

  it('does not mutate registry order and uses contiguous ItemList positions', () => {
    const ids = input.sites.map((s) => s.id);
    const ordered = sortSitesForDirectory(input.sites);
    expect(input.sites.map((s) => s.id)).toEqual(ids);
    expect(buildItemList(input).itemListElement).toEqual(
      ordered.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: s.url })),
    );
  });

  it('escapes script-ending data without changing parsed values', () => {
    const value = { name: 'unsafe </script><script>alert(1)</script>' };
    const serialized = serializeJsonLd(value);
    expect(serialized.toLowerCase()).not.toContain('</script');
    expect(serialized).toContain('\\u003c');
    expect(JSON.parse(serialized)).toEqual(value);
  });

  it.each([
    [coverageGET, buildCoverage, 'application/json'],
    [sitesGET, buildSites, 'application/json'],
    [llmsGET, buildLlms, 'text/plain'],
    [fullGET, buildLlmsFull, 'text/plain'],
  ] as const)('wires GET to the builder with a nondefault origin', async (get, builder, mime) => {
    const response = await get({ site: new URL(input.origin) } as APIContext);
    expect(response.headers.get('Content-Type')).toBe(`${mime}; charset=utf-8`);
    const expected = builder(input);
    const body = await response.text();
    expect(body).toBe(typeof expected === 'string' ? expected : JSON.stringify(expected));
    // Registry/repository URLs are external; every portal-owned URL follows the supplied origin.
    expect(body).not.toContain('https://mirai-gikai-map.vercel.app');
    expect(body).toContain(input.origin);
  });
});
