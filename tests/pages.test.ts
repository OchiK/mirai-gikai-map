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
  buildWebSite,
  sortSitesForDirectory,
} from '../src/lib/ai-export';
import {
  formatRegistryDate,
  loadMunicipalities,
  loadRegistryUpdatedOn,
  loadSites,
} from '../src/lib/data';
import {
  calculateNationalMetrics,
  calculatePrefectureMetrics,
  formatPercent,
  formatPopulation,
} from '../src/lib/metrics';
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

describe('page routes, structured data, and freshness', () => {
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
    expect(blocks[0]).toEqual(buildWebSite(productionInput.origin));
    expect(blocks[0].alternateName).toEqual([
      'Mirai Gikai Map',
      'みらい議会まとめ',
      'みらい議会 一覧',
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
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual(buildItemList(productionInput));
    const sortedSites = sortSitesForDirectory(sites);
    const names = sortedSites.map((s) => s.name);
    expect(blocks[0].itemListElement.map((entry: { name: string }) => entry.name)).toEqual(names);
    const cardNames = [...html.matchAll(/<h3\b[^>]*class="site-name"[^>]*>(.*?)<\/h3>/g)].map(
      (match) => match[1],
    );
    expect(cardNames).toEqual(names);
    const cardLinks = [...html.matchAll(/<a class="pref-link" href="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(cardLinks.length).toBeGreaterThan(0);
    expect(cardLinks).toEqual(sortedSites.map((s) => `/pref/${s.assemblyCode5.slice(0, 2)}/`));
    expect(html).toMatch(
      /<p class="submit-hint"[^>]*>[^<]*<a href="\/submit\/"[^>]*>登録申請<\/a>/,
    );
  });

  it.each(prefectures.map((p) => [p.prefCode, p] as const))(
    'renders parsed breadcrumbs for /pref/%s',
    async (code, p) => {
      const html = await render(PrefPage, `/pref/${code}/`, { code });
      const blocks = parseBlocks(html);
      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toEqual(buildBreadcrumb(productionInput.origin, code, p.prefName));
      const canonical = `${productionInput.origin}/pref/${code}/`;
      expect(html).toContain(`rel="canonical" href="${canonical}"`);
      expect(blocks[0].itemListElement[1].item).toBe(canonical);
    },
  );

  it('omits JSON-LD from about/submit and explains all status qualifications', async () => {
    const about = await render(AboutPage, '/about');
    const submit = await render(SubmitPage, '/submit');
    for (const html of [about, submit]) {
      const blocks = parseBlocks(html);
      expect(blocks).toHaveLength(0);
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

  it.each([
    ['/', IndexPage, 'ホーム'],
    ['/sites/', SitesPage, '掲載一覧'],
    ['/sites', SitesPage, '掲載一覧'],
    ['/about/', AboutPage, 'このサイトについて'],
    ['/about', AboutPage, 'このサイトについて'],
    ['/submit/', SubmitPage, '登録申請'],
    ['/submit', SubmitPage, '登録申請'],
    ['/pref/13/', PrefPage, undefined],
  ] as const)('sets the main-menu current page for %s', async (path, page, currentLabel) => {
    const html = await render(page, path, page === PrefPage ? { code: '13' } : undefined);
    const menu = html.match(/<nav\b[^>]*aria-label="メインメニュー"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    expect(menu).toBeDefined();
    const links = [...(menu ?? '').matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
    expect(links.map(([, attrs]) => attrs.match(/\bhref="([^"]*)"/)?.[1])).toEqual([
      '/',
      '/sites/',
      '/about/',
      '/submit/',
    ]);
    expect(
      links
        .filter(([, attrs]) => attrs.includes('aria-current="page"'))
        .map(([, , label]) => label.trim()),
    ).toEqual(currentLabel ? [currentLabel] : []);
    if (page === PrefPage) {
      const breadcrumb = html.match(
        /<nav\b[^>]*aria-label="パンくずリスト"[^>]*>([\s\S]*?)<\/nav>/,
      )?.[1];
      expect(breadcrumb).toMatch(/<li aria-current="page"[^>]*>東京都<\/li>/);
    }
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
      const expectedCta = `/submit/?pref=${code}`;
      const ctaLinks = [...html.matchAll(/<a\b[^>]*\shref="(\/submit\/\?[^"]*)"/g)].map(
        (match) => match[1],
      );
      expect(ctaLinks).toEqual(
        p.hasPrefecturalAssembly ? [expectedCta] : [expectedCta, expectedCta],
      );
      const mapConfig = html.match(
        /<script\b[^>]*data-muni-map-config[^>]*>([\s\S]*?)<\/script>/,
      )?.[1];
      expect(JSON.parse(mapConfig ?? '{}')).toHaveProperty('ctaHref', expectedCta);
      expect(html).toContain('非公式のポータルサイト');
    },
  );
});

describe('SEO and search metadata', () => {
  let container: AstroContainer;

  beforeAll(async () => {
    container = await AstroContainer.create();
  });

  it('renders the home brand, summary metadata, and canonical destination links', async () => {
    const html = await container.renderToString(indexPage);
    expect(html).toContain(
      '<title>みらい議会マップ | 全国の地方議会サイト一覧・まとめ（非公式）</title>',
    );
    expect(html).toContain('content="みらい議会, みらい議会 まとめ, みらい議会 一覧');
    expect(html).not.toContain(
      'name="keywords" content="みらい議会, みらい議会 まとめ, みらい議会 一覧, 地方議会, 議会AI, チームみらい',
    );
    const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
    expect(headings.map((match) => match[1])).toEqual(['みらい議会マップ']);
    const lead = html.match(
      /<section class="hero"[^>]*>\s*<h1[^>]*>[^<]*<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/,
    )?.[1];
    expect(lead).toMatch(/^みらい議会マップは/);
    for (const term of ['全国', 'まとめ', '非公式']) expect(lead).toContain(term);

    const national = calculateNationalMetrics(sites, municipalities);
    const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    expect(description).toMatch(/^みらい議会マップは/);
    for (const term of [
      'まとめ',
      '非公式',
      formatPercent(national.populationCoverageRate),
      `${national.coveredMunicipalitiesCount} / ${national.totalMunicipalitiesCount} 自治体`,
    ])
      expect(description).toContain(term);
    expect(description.length).toBeGreaterThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(120);
    expect(html.match(/<meta property="og:description" content="([^"]*)"/)?.[1]).toBe(description);
    expect(html.match(/<meta name="twitter:description" content="([^"]*)"/)?.[1]).toBe(description);

    expect(html).toMatch(/<p class="all-sites-link"[^>]*>\s*<a href="\/sites\/"/);
    expect(html).toMatch(
      /<th scope="row" class="pref-name"[^>]*>\s*<a href="\/pref\/01\/"[^>]*>北海道/,
    );
    expect(html).toMatch(/<a href="\/about\/"[^>]*>データ出典・算出方法<\/a>/);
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
