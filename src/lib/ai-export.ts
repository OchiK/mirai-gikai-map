/** Pure public exports. Callers load the data and determine the registry date. */
import {
  type Municipality,
  type NationalMetrics,
  type PrefectureMetrics,
  type SiteEntry,
  calculateNationalMetrics,
  calculatePrefectureMetrics,
  calculateSiteCounts,
  countsTowardCoverageNow,
  formatPercent,
  formatPopulation,
  positionSites,
} from './metrics';
import { REPO_URL, SITE_TITLE, STATUS_LABELS } from './site';

export const DEFAULT_ORIGIN = 'https://mirai-gikai-map.vercel.app';
export const DISCLAIMER =
  '当サイトは有志が運営する非公式のポータルサイトです。チームみらい、および各地方議会の公式サービスではなく、これらの団体とは一切関係ありません。';
export const COVERAGE_RULE = `議会の議案を全般的に扱う集計対象サイトが1件以上あり、状態が「${STATUS_LABELS.active}」または「${STATUS_LABELS.stale}」の議会をカバー済みとします。「${STATUS_LABELS.dead}」「${STATUS_LABELS.building}」や特定の委員会・予算・テーマだけを扱うサイトは算入せず、同じ議会の複数サイトは重複して数えません。has_prefectural_assemblyは、都道府県議会のサイトがこの条件を満たし、カバー済みかどうかを示します。`;

export interface ExportInput {
  sites: SiteEntry[];
  municipalities: Municipality[];
  origin: string;
  registryUpdatedOn: string;
}

export function siteOrigin(site?: URL): string {
  return site ? site.toString().replace(/\/$/, '') : DEFAULT_ORIGIN;
}

function absolute(origin: string, path: string): string {
  return new URL(path, origin).href;
}

function commonMetrics(m: NationalMetrics | PrefectureMetrics) {
  return {
    covered_municipalities_count: m.coveredMunicipalitiesCount,
    total_municipalities_count: m.totalMunicipalitiesCount,
    municipal_coverage_rate: m.municipalCoverageRate,
    municipal_coverage_percent: formatPercent(m.municipalCoverageRate),
    covered_population: m.coveredPopulation,
    total_population: m.totalPopulation,
    population_coverage_rate: m.populationCoverageRate,
    population_coverage_percent: formatPercent(m.populationCoverageRate),
  };
}

export function buildCoverage(input: ExportInput) {
  const national = calculateNationalMetrics(input.sites, input.municipalities);
  return {
    schema_version: 1,
    name: SITE_TITLE,
    url: absolute(input.origin, '/'),
    disclaimer: DISCLAIMER,
    repository: REPO_URL,
    registry_updated_on: input.registryUpdatedOn,
    population_reference_date: input.municipalities[0]?.populationRefDate ?? null,
    coverage_rule: COVERAGE_RULE,
    national: {
      ...commonMetrics(national),
      covered_prefectural_assemblies_count: national.coveredPrefecturalAssembliesCount,
      total_prefectural_assemblies_count: national.totalPrefecturalAssembliesCount,
    },
    prefectures: calculatePrefectureMetrics(input.sites, input.municipalities).map((pref) => ({
      pref_code: pref.prefCode,
      pref_name: pref.prefName,
      ...commonMetrics(pref),
      has_prefectural_assembly: pref.hasPrefecturalAssembly,
      rank: pref.rank,
      url: absolute(input.origin, `/pref/${pref.prefCode}/`),
    })),
  };
}

export function buildSites(input: ExportInput) {
  const assemblies = new Map(input.municipalities.map((m) => [m.code5, m]));
  return {
    schema_version: 1,
    disclaimer: DISCLAIMER,
    registry_updated_on: input.registryUpdatedOn,
    status_labels: STATUS_LABELS,
    count: calculateSiteCounts(input.sites).total,
    sites: input.sites.map((site) => {
      const assembly = assemblies.get(site.assemblyCode5);
      if (!assembly) throw new Error(`Unknown assembly: ${site.assemblyCode5}`);
      return {
        id: site.id,
        name: site.name,
        url: site.url,
        url_alt: site.urlAlt ?? null,
        repo: site.repo ?? null,
        operator: site.operator ?? null,
        operator_x: site.operatorX ?? null,
        based_on: site.basedOn,
        launched_on: site.launchedOn ?? null,
        added_on: site.addedOn ?? null,
        status: site.status,
        status_label: STATUS_LABELS[site.status],
        counts_for_coverage: site.countsForCoverage,
        counts_toward_coverage_now: countsTowardCoverageNow(site),
        assembly: {
          code5: site.assemblyCode5,
          level: site.assemblyLevel,
          name: assembly.name,
          pref_code: assembly.prefCode,
          pref_name: assembly.prefName,
        },
        pref_page_url: absolute(input.origin, `/pref/${assembly.prefCode}/`),
      };
    }),
  };
}

/** Preserve the existing directory comparator and leave registry order untouched. */
export function sortSitesForDirectory(sites: SiteEntry[]): SiteEntry[] {
  return [...sites].sort(
    (a, b) =>
      a.assemblyCode5.slice(0, 2).localeCompare(b.assemblyCode5.slice(0, 2)) ||
      (a.assemblyLevel === b.assemblyLevel ? 0 : a.assemblyLevel === 'prefectural' ? -1 : 1) ||
      a.assemblyCode5.localeCompare(b.assemblyCode5) ||
      a.id.localeCompare(b.id),
  );
}

export function buildLlms(input: ExportInput): string {
  const coverage = buildCoverage(input);
  const n = coverage.national;
  const counts = calculateSiteCounts(input.sites);
  const links = [
    ['ホーム', '/', '全国の開設状況と都道府県ランキング'],
    ['掲載一覧', '/sites/', 'すべての登録サイト'],
    ['このサイトについて', '/about/', '算出方法・出典・掲載データ更新日の範囲'],
    ['登録申請', '/submit/', '掲載基準と申請方法'],
    ['カバー率 JSON API', '/api/coverage.json', '全国・都道府県別の指標'],
    ['掲載サイト JSON API', '/api/sites.json', '停止・集計対象外を含む登録簿'],
    ['完全版', '/llms-full.txt', '全都道府県の指標と全掲載サイト'],
  ];
  return [
    `# ${SITE_TITLE}`,
    '',
    '> 全国の地方議会「みらい議会」サイトの開設状況をまとめた非公式ポータルです。',
    '',
    DISCLAIMER,
    '',
    '## 全国の状況',
    '',
    `カバー済み市区町村議会：${n.covered_municipalities_count} / ${formatPopulation(n.total_municipalities_count)}（${n.municipal_coverage_percent}）`,
    `人口カバー率：${n.population_coverage_percent}（${formatPopulation(n.covered_population)} / ${formatPopulation(n.total_population)}人）`,
    `カバー済み都道府県議会：${n.covered_prefectural_assemblies_count} / ${n.total_prefectural_assemblies_count}`,
    `登録サイト：${counts.total}件（${Object.entries(counts.statuses)
      .map(([status, count]) => `${STATUS_LABELS[status as keyof typeof STATUS_LABELS]} ${count}件`)
      .join('、')}）`,
    `掲載データ更新日（registry_updated_on）：${input.registryUpdatedOn}`,
    '掲載データ更新日は登録簿への追加と記録された稼働確認結果に基づきます。登録済み項目の編集や人口・自治体情報の変更をすべて示すものではありません。',
    `人口基準日：${coverage.population_reference_date}`,
    COVERAGE_RULE,
    '',
    '## ページとデータ',
    '',
    ...links.map(([title, path, note]) => `- [${title}](${absolute(input.origin, path)}): ${note}`),
    '',
  ].join('\n');
}

export function buildLlmsFull(input: ExportInput): string {
  const coverage = buildCoverage(input);
  const sites = new Map(buildSites(input).sites.map((site) => [site.id, site]));
  return [
    buildLlms(input),
    '## 都道府県別の状況',
    '',
    '| 順位 | 都道府県 | 自治体数カバー率 | 人口カバー率 | 都道府県議会サイト | ページ |',
    '| --- | --- | --- | --- | --- | --- |',
    ...coverage.prefectures.map(
      (p) =>
        `| ${p.rank} | ${p.pref_name} | ${p.covered_municipalities_count} / ${p.total_municipalities_count}（${p.municipal_coverage_percent}） | ${p.population_coverage_percent} | ${p.has_prefectural_assembly ? 'あり' : 'なし'} | ${p.url} |`,
    ),
    '',
    '## 掲載サイト',
    '',
    ...sortSitesForDirectory(input.sites).map((entry) => {
      const site = sites.get(entry.id);
      if (!site) throw new Error(`Missing public site: ${entry.id}`);
      return `- [${site.name}](${site.url}): 議会：${site.assembly.name}（${site.assembly.level === 'prefectural' ? '都道府県議会' : '市区町村議会'}）、都道府県：${site.assembly.pref_name}、状態：${site.status_label}、集計対象：${site.counts_for_coverage ? 'はい' : 'いいえ'}、現在カバー率に算入：${site.counts_toward_coverage_now ? 'はい' : 'いいえ'}`;
    }),
    '',
  ].join('\n');
}

export function buildWebSite(origin: string) {
  return {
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
    url: absolute(origin, '/'),
    inLanguage: 'ja',
    description:
      'みらい議会マップは、全国の地方議会ごとに立ち上がった「みらい議会」サイトの開設状況とリンクをまとめた、有志による非公式ポータルです。',
  };
}

export function buildDataset(input: ExportInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: SITE_TITLE,
    description:
      '全国の地方議会ごとに立ち上がった「みらい議会」サイトの登録簿と、全国・都道府県別の自治体数および人口カバー率を公開する非公式データセットです。有志が管理しており、チームみらいや各地方議会の公式サービスではありません。',
    url: absolute(input.origin, '/'),
    dateModified: input.registryUpdatedOn,
    isAccessibleForFree: true,
    inLanguage: 'ja',
    spatialCoverage: { '@type': 'Place', name: '日本' },
    keywords: ['みらい議会', '地方議会', 'カバー率', '自治体', 'シビックテック'],
    creator: { '@type': 'Organization', name: 'みらい議会マップ（非公式）' },
    distribution: ['/api/coverage.json', '/api/sites.json'].map((path) => ({
      '@type': 'DataDownload',
      contentUrl: absolute(input.origin, path),
      encodingFormat: 'application/json',
    })),
  };
}

export function buildItemList(input: ExportInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: positionSites(sortSitesForDirectory(input.sites)).map(
      ({ site, position }) => ({
        '@type': 'ListItem',
        position,
        name: site.name,
        url: site.url,
      }),
    ),
  };
}

export function buildBreadcrumb(origin: string, prefCode: string, prefName: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: absolute(origin, '/') },
      {
        '@type': 'ListItem',
        position: 2,
        name: prefName,
        item: absolute(origin, `/pref/${prefCode}/`),
      },
    ],
  };
}

export function serializeJsonLd(value: object): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
