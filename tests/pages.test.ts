import fs from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEAD_FAILURE_THRESHOLD, STALE_DAYS } from '../scripts/healthcheck';
import {
  DISCLAIMER,
  buildBreadcrumb,
  buildDataset,
  buildItemList,
  sortSitesForDirectory,
} from '../src/lib/ai-export';
import {
  formatRegistryDate,
  loadMunicipalities,
  loadRegistryUpdatedOn,
  loadSites,
} from '../src/lib/data';
import { calculatePrefectureMetrics, formatPercent, formatPopulation } from '../src/lib/metrics';
import AboutPage from '../src/pages/about.astro';
import IndexPage from '../src/pages/index.astro';
import PrefPage, { getStaticPaths } from '../src/pages/pref/[code].astro';
import SitesPage from '../src/pages/sites.astro';
import SubmitPage from '../src/pages/submit.astro';

const municipalities = loadMunicipalities('data/municipalities.csv');
const sites = loadSites('data/sites.yaml');
const prefectures = calculatePrefectureMetrics(sites, municipalities);
// astro check types .astro imports with a `never` props signature; the container needs the factory type.
const prefPage = PrefPage as unknown as AstroComponentFactory;
const indexPage = IndexPage as unknown as AstroComponentFactory;
const sitesPage = SitesPage as unknown as AstroComponentFactory;
const prefCodes = prefectures.map((p) => p.prefCode).sort();

interface MuniProps {
  code5: string;
  name: string;
}
type MuniTopo = Topology<{ municipalities: GeometryCollection<MuniProps> }>;
const props = (g: { properties?: unknown }) => g.properties as MuniProps;

describe('public/geo/municipalities', () => {
  it.each(prefCodes)('%s.topojson has exactly the CSV municipalities', (prefCode) => {
    const topo = JSON.parse(
      fs.readFileSync(`public/geo/municipalities/${prefCode}.topojson`, 'utf-8'),
    ) as MuniTopo;
    const geometries = topo.objects.municipalities.geometries;
    const expected = municipalities
      .filter((m) => m.prefCode === prefCode && m.kind !== 'prefecture')
      .map((m) => `${m.code5}:${m.name}`)
      .sort();

    expect(geometries.map((g) => `${props(g).code5}:${props(g).name}`).sort()).toEqual(expected);
    for (const g of geometries)
      expect(Object.keys(g.properties ?? {}).sort()).toEqual(['code5', 'name']);

    const shapes = feature(topo, topo.objects.municipalities);
    for (const f of shapes.features) {
      expect(['Polygon', 'MultiPolygon']).toContain(f.geometry?.type);
    }
  });

  it('dissolves designated-city wards into the parent city', () => {
    const designated = municipalities.filter((m) => m.kind === 'designated_city');
    expect(designated).toHaveLength(20);
    for (const city of designated) {
      const topo = JSON.parse(
        fs.readFileSync(`public/geo/municipalities/${city.prefCode}.topojson`, 'utf-8'),
      ) as MuniTopo;
      const matches = topo.objects.municipalities.geometries.filter(
        (g) => props(g).code5 === city.code5,
      );
      expect(matches, city.name).toHaveLength(1);
    }
  });
});

describe('page-specific structured data and freshness', () => {
  const origin = 'https://example.test';
  const registryUpdatedOn = loadRegistryUpdatedOn('data/sites.yaml', 'data/status.json');
  const input = { sites, municipalities, origin, registryUpdatedOn };
  const parseBlocks = (html: string) =>
    [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1]),
    );
  let container: AstroContainer;
  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  async function render(page: unknown, pathname: string, params?: { code: string }) {
    return container.renderToString(page as AstroComponentFactory, {
      request: new Request(`${origin}${pathname}`),
      partial: false,
      params,
    });
  }

  // The container has no configured Astro.site: page URLs must agree with the Layout fallback.
  const productionInput = { ...input, origin: 'https://mirai-gikai-map.vercel.app' };
  it('renders exactly WebSite and Dataset blocks on home, with visible registry date', async () => {
    const html = await render(IndexPage, '/');
    const disclaimer = html.match(/<p\b[^>]*class="disclaimer"[^>]*>([\s\S]*?)<\/p>/)?.[1];
    expect(disclaimer?.trim()).toBe(DISCLAIMER);
    const blocks = parseBlocks(html);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]['@type']).toBe('WebSite');
    expect(blocks[0].alternateName).toEqual([
      'みらい議会まとめ',
      'みらい議会 一覧',
      'みらい議会ポータル',
      '全国みらい議会まとめ',
      '地方版みらい議会まとめ',
    ]);
    expect(blocks[1]).toEqual(buildDataset(productionInput));
    expect(html).toMatch(
      new RegExp(
        `掲載データ更新日：[\\s\\S]*?<time[^>]*datetime="${registryUpdatedOn}"[^>]*>${formatRegistryDate(registryUpdatedOn)}</time>`,
      ),
    );
    for (const value of [
      'property="og:image" content="https://mirai-gikai-map.vercel.app/og.png"',
      'property="og:image:width" content="1200"',
      'property="og:image:height" content="630"',
      'property="og:image:alt"',
      'name="twitter:card" content="summary_large_image"',
      'name="twitter:image" content="https://mirai-gikai-map.vercel.app/og.png"',
    ])
      expect(html).toContain(value);
  });

  it('renders every directory entry in the exact ItemList order', async () => {
    const html = await render(SitesPage, '/sites');
    const blocks = parseBlocks(html);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]['@type']).toBe('WebSite');
    expect(blocks[1]).toEqual(buildItemList(productionInput));
    const names = sortSitesForDirectory(sites).map((s) => s.name);
    expect(blocks[1].itemListElement.map((entry: { name: string }) => entry.name)).toEqual(names);
    const cardNames = [...html.matchAll(/<h3\b[^>]*class="site-name"[^>]*>(.*?)<\/h3>/g)].map(
      (match) => match[1],
    );
    expect(cardNames).toEqual(names);
  });

  it.each(prefectures.map((p) => [p.prefCode, p] as const))(
    'renders parsed breadcrumbs for /pref/%s',
    async (code, p) => {
      const html = await render(PrefPage, `/pref/${code}/`, { code });
      const blocks = parseBlocks(html);
      expect(blocks).toHaveLength(2);
      expect(blocks[0]['@type']).toBe('WebSite');
      expect(blocks[1]).toEqual(buildBreadcrumb(productionInput.origin, code, p.prefName));
      const canonical = `${productionInput.origin}/pref/${code}/`;
      expect(html).toContain(`rel="canonical" href="${canonical}"`);
      expect(blocks[1].itemListElement[1].item).toBe(canonical);
    },
  );

  it('keeps about/submit at one parsed WebSite block and explains all status qualifications', async () => {
    const about = await render(AboutPage, '/about');
    const submit = await render(SubmitPage, '/submit');
    for (const html of [about, submit]) {
      const blocks = parseBlocks(html);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]['@type']).toBe('WebSite');
    }
    const bullet = about.match(/<li[^>]*data-healthcheck-rule[^>]*>([\s\S]*?)<\/li>/)?.[1] ?? '';
    for (const text of [
      '毎週',
      '月曜',
      `${DEAD_FAILURE_THRESHOLD}回`,
      `${STALE_DAYS}日`,
      'リポジトリ',
      'それ未満',
      '前の状態',
      '応答するサイト',
      '更新情報がない場合は応答のみ',
      '手動',
      '自動では変更しません',
      '明らかに運営を終了したサイトなどは、管理者が手動で状態を設定する場合もあります。',
    ])
      expect(bullet).toContain(text);
    expect(bullet).not.toContain('毎日');
    expect(bullet).not.toContain('仕組みを準備中');
    expect(about).toContain(`datetime="${registryUpdatedOn}"`);
    expect(about).toContain(formatRegistryDate(registryUpdatedOn));
    expect(about).toContain(formatRegistryDate(municipalities[0].populationRefDate));
    expect(about).toContain(
      '登録済み項目の編集や人口・自治体情報の変更をすべて示すものではありません',
    );
    for (const path of ['/llms.txt', '/llms-full.txt', '/api/coverage.json', '/api/sites.json'])
      expect(about).toContain(`href="${path}"`);
  });
});

describe('/pref/[code] routes', () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it('generates one static path per prefecture', () => {
    const paths = getStaticPaths();
    expect(paths.map((p) => p.params.code).sort()).toEqual(prefCodes);
    expect(paths).toHaveLength(47);
  });

  it.each(prefectures.map((p) => [p.prefCode, p] as const))(
    'renders /pref/%s with metrics from metrics.ts',
    async (code, p) => {
      const html = await container.renderToString(prefPage, {
        params: { code },
      });
      expect(html).toContain(`<title>${p.prefName} | みらい議会マップ（非公式）</title>`);
      expect(html).toContain(formatPercent(p.populationCoverageRate));
      expect(html).toContain(
        `${formatPopulation(p.coveredPopulation)} / ${formatPopulation(p.totalPopulation)} 人`,
      );
      expect(html).toContain(
        `${p.coveredMunicipalitiesCount} / ${p.totalMunicipalitiesCount} 自治体`,
      );
      expect(html).toMatch(new RegExp(`全国 <strong[^>]*>${p.rank}</strong> 位 / 47`));
      expect(html).toContain(p.hasPrefecturalAssembly ? '開設済' : '未開設');
      expect(html).toContain('data-muni-map-root');
      expect(html).toContain(`/submit?pref=${code}`);
      expect(html).toContain('非公式のポータルサイト');
    },
  );
});

describe('SEO and search metadata', () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it('renders home page with "まとめ" in title, meta description, and keywords', async () => {
    const html = await container.renderToString(indexPage);
    expect(html).toContain(
      '<title>みらい議会マップ | 全国の地方議会サイト一覧・まとめ（非公式）</title>',
    );
    expect(html).toContain('content="みらい議会, みらい議会 まとめ, みらい議会 一覧');
    expect(html).not.toContain(
      'name="keywords" content="みらい議会, みらい議会 まとめ, みらい議会 一覧, 地方議会, 議会AI, チームみらい',
    );
    expect(html).toMatch(/<h1[^>]*>全国の「みらい議会」マップ・まとめ<\/h1>/);
    expect(html).toContain('alternateName');
    expect(html).toContain('みらい議会まとめ');
  });

  it('renders home page with related project link to みらい議会＠全国地方議会', async () => {
    const html = await container.renderToString(indexPage);
    expect(html).toContain('関連プロジェクト');
    expect(html).toContain('https://mirai-gikai-zenkoku.vercel.app/');
    expect(html).toContain('みらい議会＠全国地方議会');
    expect(html).toContain('外部プラットフォーム');
  });

  it('renders sites directory with "掲載一覧・まとめ" in title and h1', async () => {
    const html = await container.renderToString(sitesPage);
    expect(html).toContain('<title>掲載一覧・まとめ | みらい議会マップ（非公式）</title>');
    expect(html).toMatch(/<h1[^>]*>掲載一覧・まとめ<\/h1>/);
  });
});
