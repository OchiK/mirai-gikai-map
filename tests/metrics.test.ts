import { describe, expect, it } from 'vitest';
import { loadMunicipalities, loadSites } from '../src/lib/data';
import {
  type Municipality,
  type SiteEntry,
  TOTAL_MUNICIPALITIES_NATIONAL,
  TOTAL_PREFECTURES_NATIONAL,
  buildMunicipalityFinderData,
  calculateNationalMetrics,
  calculatePrefectureDetail,
  calculatePrefectureMetrics,
  calculateSiteCounts,
  computeRate,
  countSitesByPrefecture,
  countsTowardCoverageNow,
  formatPercent,
  formatPopulation,
  getCoveredAssemblyCodes,
  getMunicipalityListingState,
  isCoveredStatus,
  positionSites,
  summarizeRecentAdditions,
} from '../src/lib/metrics';

const muni = (
  code5: string,
  prefCode: string,
  population: number,
  kind: Municipality['kind'] = 'city',
): Municipality => ({
  code5,
  code6: `${code5}0`,
  prefCode,
  prefName: `P${prefCode}`,
  name: `M${code5}`,
  kind,
  population,
  populationRefDate: '2026-01-01',
});

const site = (
  id: string,
  assemblyCode5: string,
  status: SiteEntry['status'] = 'active',
  assemblyLevel: SiteEntry['assemblyLevel'] = 'municipal',
  countsForCoverage = true,
): SiteEntry => ({
  id,
  assemblyCode5,
  assemblyLevel,
  name: id,
  url: `https://${id}.example.com`,
  repo: `https://github.com/example/${id}`,
  operator: 'op',
  basedOn: 'fork',
  launchedOn: '2026-06-01',
  addedOn: '2026-09-30',
  status,
  countsForCoverage,
});

// Prefecture 01: 3 municipalities (100/200/700). Prefecture 02: 2 (500/500). Prefecture 03: 1 (300).
const MUNIS: Municipality[] = [
  muni('01000', '01', 1000, 'prefecture'),
  muni('01001', '01', 100),
  muni('01002', '01', 200),
  muni('01003', '01', 700, 'town'),
  muni('02000', '02', 1000, 'prefecture'),
  muni('02001', '02', 500),
  muni('02002', '02', 500, 'village'),
  muni('03000', '03', 300, 'prefecture'),
  muni('03001', '03', 300),
];

describe('status and helpers', () => {
  it('counts every status without excluding directory-only or duplicate entries', () => {
    const entries = [
      site('a', '01001'),
      site('b', '01001', 'stale'),
      site('c', '01002', 'dead'),
      site('d', '01003', 'building'),
      site('topic', '01001', 'active', 'municipal', false),
    ];
    expect(calculateSiteCounts(entries)).toEqual({
      total: 5,
      statuses: { active: 2, stale: 1, dead: 1, building: 1 },
    });
    expect(entries.map(countsTowardCoverageNow)).toEqual([true, true, false, false, false]);
    expect(positionSites(entries).map(({ position }) => position)).toEqual([1, 2, 3, 4, 5]);
    expect(calculateSiteCounts([])).toEqual({
      total: 0,
      statuses: { active: 0, stale: 0, dead: 0, building: 0 },
    });
  });
  it('identifies covered statuses', () => {
    expect(isCoveredStatus('active')).toBe(true);
    expect(isCoveredStatus('stale')).toBe(true);
    expect(isCoveredStatus('dead')).toBe(false);
    expect(isCoveredStatus('building')).toBe(false);
  });

  it('computes rates safely', () => {
    expect(computeRate(10, 100)).toBe(0.1);
    expect(computeRate(0, 100)).toBe(0);
    expect(computeRate(10, 0)).toBe(0);
  });

  it('counts duplicate sites for one assembly once and ignores dead sites', () => {
    const covered = getCoveredAssemblyCodes([
      site('a', '13104'),
      site('b', '13104'),
      site('c', '14100', 'dead'),
    ]);
    expect(covered.size).toBe(1);
    expect(covered.has('13104')).toBe(true);
  });

  it('formats percent and population', () => {
    expect(formatPercent(0.12345)).toBe('12.3%');
    expect(formatPercent(0.5, 0)).toBe('50%');
    expect(formatPercent(0)).toBe('0.0%');
    expect(formatPopulation(1234567)).toBe('1,234,567');
    expect(formatPopulation(0)).toBe('0');
  });

  it('defines national denominators', () => {
    expect(TOTAL_MUNICIPALITIES_NATIONAL).toBe(1741);
    expect(TOTAL_PREFECTURES_NATIONAL).toBe(47);
  });
});

describe('calculateNationalMetrics', () => {
  it('returns zeros with correct denominators when there are no sites', () => {
    const m = calculateNationalMetrics([], MUNIS);
    expect(m.coveredMunicipalitiesCount).toBe(0);
    expect(m.totalMunicipalitiesCount).toBe(6); // prefecture rows excluded
    expect(m.totalPopulation).toBe(2300); // prefecture populations excluded
    expect(m.municipalCoverageRate).toBe(0);
    expect(m.populationCoverageRate).toBe(0);
    expect(m.totalPrefecturalAssembliesCount).toBe(3);
    expect(m.coveredPrefecturalAssembliesCount).toBe(0);
  });

  it('aggregates count and population, counting multiple sites once', () => {
    const m = calculateNationalMetrics(
      [site('a', '01003'), site('b', '01003', 'stale'), site('c', '02001')],
      MUNIS,
    );
    expect(m.coveredMunicipalitiesCount).toBe(2);
    expect(m.coveredPopulation).toBe(1200);
    expect(m.municipalCoverageRate).toBeCloseTo(2 / 6);
    expect(m.populationCoverageRate).toBeCloseTo(1200 / 2300);
  });

  it('excludes dead and building sites', () => {
    const m = calculateNationalMetrics(
      [site('a', '01001', 'dead'), site('b', '01002', 'building'), site('c', '01003', 'stale')],
      MUNIS,
    );
    expect(m.coveredMunicipalitiesCount).toBe(1);
    expect(m.coveredPopulation).toBe(700);
  });

  it('counts a prefectural assembly separately from municipal totals', () => {
    const m = calculateNationalMetrics([site('p', '01000', 'active', 'prefectural')], MUNIS);
    expect(m.coveredMunicipalitiesCount).toBe(0);
    expect(m.coveredPopulation).toBe(0);
    expect(m.coveredPrefecturalAssembliesCount).toBe(1);
  });

  it('excludes active sites marked as ineligible for coverage', () => {
    const m = calculateNationalMetrics(
      [
        site('municipal-topic', '01001', 'active', 'municipal', false),
        site('pref-topic', '02000', 'active', 'prefectural', false),
      ],
      MUNIS,
    );
    expect(m.coveredMunicipalitiesCount).toBe(0);
    expect(m.coveredPopulation).toBe(0);
    expect(m.coveredPrefecturalAssembliesCount).toBe(0);
  });

  it('does not let prefecture rows leak into municipal math', () => {
    // A municipal-level site pointing at a prefecture code must not cover anything.
    const m = calculateNationalMetrics([site('x', '01000')], MUNIS);
    expect(m.coveredMunicipalitiesCount).toBe(0);
    expect(m.coveredPopulation).toBe(0);
    expect(m.totalMunicipalitiesCount).toBe(6);
  });

  it('ignores an inactive prefectural site', () => {
    const m = calculateNationalMetrics([site('p', '01000', 'dead', 'prefectural')], MUNIS);
    expect(m.coveredPrefecturalAssembliesCount).toBe(0);
  });
});

describe('calculatePrefectureMetrics', () => {
  it('ranks by population coverage, then municipal coverage, then prefecture code', () => {
    const munis = [
      ...MUNIS,
      muni('04000', '04', 100, 'prefecture'),
      muni('04001', '04', 100),
      muni('04002', '04', 100),
      muni('05000', '05', 100, 'prefecture'),
      muni('05001', '05', 100),
      muni('05002', '05', 100),
    ];
    const sites = [
      site('a', '01003'), // pref 01: 700/1000 = 0.7, 1/3
      site('b', '02001'), // pref 02: 500/1000 = 0.5, 1/2
      site('c', '03001'), // pref 03: 300/300 = 1.0
      site('d', '04001'), // pref 04: 100/200 = 0.5, 1/2 -> ties with 02 on both
    ];
    const result = calculatePrefectureMetrics(sites, munis);
    expect(result.map((p) => p.prefCode)).toEqual(['03', '01', '02', '04', '05']);
    expect(result.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('breaks population ties by municipal coverage', () => {
    const munis = [
      muni('06001', '06', 100),
      muni('06002', '06', 100),
      muni('06003', '06', 200),
      muni('07001', '07', 200),
      muni('07002', '07', 200),
    ];
    // 06: 200/400 pop = 0.5, 2/3 munis. 07: 200/400 pop = 0.5, 1/2 munis.
    const result = calculatePrefectureMetrics(
      [site('a', '06001'), site('b', '06002'), site('c', '07001')],
      munis,
    );
    expect(result.map((p) => p.prefCode)).toEqual(['06', '07']);
  });

  it('places a zero-coverage prefecture at the bottom with correct denominators', () => {
    const result = calculatePrefectureMetrics([site('a', '03001')], MUNIS);
    // 01 and 02 both have zero coverage; the code-asc tie-break puts 01 second and 02 last.
    expect(result.map((p) => p.prefCode)).toEqual(['03', '01', '02']);
    const zero = result[1];
    expect(zero.rank).toBe(2);
    expect(zero.coveredMunicipalitiesCount).toBe(0);
    expect(zero.totalMunicipalitiesCount).toBe(3);
    expect(zero.totalPopulation).toBe(1000);
    const last = result[2];
    expect(last.rank).toBe(3);
    expect(last.municipalCoverageRate).toBe(0);
    expect(last.populationCoverageRate).toBe(0);
  });

  it('flags prefectural assemblies without touching rates', () => {
    const result = calculatePrefectureMetrics([site('p', '02000', 'stale', 'prefectural')], MUNIS);
    const p02 = result.find((p) => p.prefCode === '02');
    expect(p02?.hasPrefecturalAssembly).toBe(true);
    expect(p02?.coveredMunicipalitiesCount).toBe(0);
    expect(p02?.populationCoverageRate).toBe(0);
    expect(result.find((p) => p.prefCode === '01')?.hasPrefecturalAssembly).toBe(false);
  });

  it('counts each municipality once per prefecture with duplicate sites', () => {
    const result = calculatePrefectureMetrics(
      [site('a', '01001'), site('b', '01001'), site('c', '01001', 'stale')],
      MUNIS,
    );
    expect(result.find((p) => p.prefCode === '01')?.coveredMunicipalitiesCount).toBe(1);
  });

  it('keeps an ineligible active site out of prefecture metrics', () => {
    const result = calculatePrefectureMetrics(
      [site('topic-only', '01001', 'active', 'municipal', false)],
      MUNIS,
    );
    const p01 = result.find((p) => p.prefCode === '01');
    expect(p01?.coveredMunicipalitiesCount).toBe(0);
    expect(p01?.coveredPopulation).toBe(0);
  });
});

describe('calculatePrefectureDetail', () => {
  it('returns undefined for an unknown prefecture', () => {
    expect(calculatePrefectureDetail('99', [], MUNIS)).toBeUndefined();
  });

  it('splits municipalities into covered and uncovered using the shared coverage rules', () => {
    const detail = calculatePrefectureDetail(
      '01',
      [
        site('a', '01003'),
        site('b', '01003', 'stale'),
        site('c', '01001', 'building'),
        site('d', '01002', 'active', 'municipal', false),
        site('e', '02001'),
      ],
      MUNIS,
    );
    expect(detail?.covered.map((r) => r.municipality.code5)).toEqual(['01003']);
    expect(detail?.uncovered.map((r) => r.municipality.code5)).toEqual(['01001', '01002']);
    expect(detail?.covered[0]?.sites.map((s) => s.id)).toEqual(['a', 'b']);
    expect(detail?.covered[0]?.listingState).toBe('covered');
    // Non-covering sites are still listed for their municipality.
    expect(detail?.uncovered[0]?.sites.map((s) => s.id)).toEqual(['c']);
    expect(detail?.uncovered.map((r) => r.listingState)).toEqual(['inactive', 'excluded']);
    expect(detail?.sites.map((s) => s.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(detail?.municipalities).toHaveLength(3);
  });

  it('matches calculatePrefectureMetrics for counts and rank', () => {
    const sites = [site('a', '01003'), site('b', '02001')];
    const detail = calculatePrefectureDetail('02', sites, MUNIS);
    const metrics = calculatePrefectureMetrics(sites, MUNIS).find((p) => p.prefCode === '02');
    expect(detail?.metrics).toEqual(metrics);
    expect(detail?.covered.length).toBe(metrics?.coveredMunicipalitiesCount);
  });

  it('lists only active/stale eligible prefectural sites as the prefectural assembly', () => {
    const detail = calculatePrefectureDetail(
      '01',
      [
        site('p1', '01000', 'active', 'prefectural'),
        site('p2', '01000', 'dead', 'prefectural'),
        site('p3', '01000', 'active', 'prefectural', false),
      ],
      MUNIS,
    );
    expect(detail?.prefecturalSites.map((s) => s.id)).toEqual(['p1']);
    expect(detail?.otherPrefecturalSites.map((s) => s.id)).toEqual(['p2', 'p3']);
    expect(detail?.prefecturalListingState).toBe('covered');
    expect(detail?.metrics.hasPrefecturalAssembly).toBe(true);
    expect(detail?.covered).toHaveLength(0);
  });

  it('classifies a stopped prefectural site as inactive and no site as unlisted', () => {
    const stopped = [site('p', '01000', 'dead', 'prefectural')];
    expect(calculatePrefectureDetail('01', stopped, MUNIS)?.prefecturalListingState).toBe(
      'inactive',
    );
    expect(calculatePrefectureDetail('01', [], MUNIS)?.prefecturalListingState).toBe('unlisted');
  });
});

describe('generated data files', () => {
  it('municipalities.csv has the published national denominators', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    const m = calculateNationalMetrics([], munis);
    expect(m.totalMunicipalitiesCount).toBe(TOTAL_MUNICIPALITIES_NATIONAL);
    expect(m.totalPrefecturalAssembliesCount).toBe(TOTAL_PREFECTURES_NATIONAL);
    expect(calculatePrefectureMetrics([], munis)).toHaveLength(47);
  });

  it('keeps codes as leading-zero strings', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    expect(munis.find((x) => x.name === '札幌市')?.code5).toBe('01100');
  });

  it('every seeded site resolves against the CSV', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    const codes = new Set(munis.map((x) => x.code5));
    const sites = loadSites('data/sites.yaml');
    expect(sites.length).toBeGreaterThan(0);
    for (const s of sites) expect(codes.has(s.assemblyCode5)).toBe(true);
  });
});

describe('listing state, finder, recent batch, and prefecture counts', () => {
  it('classifies listing states with covered > excluded > inactive > unlisted precedence', () => {
    expect(getMunicipalityListingState([])).toBe('unlisted');
    expect(getMunicipalityListingState([site('d', '01001', 'dead')])).toBe('inactive');
    expect(getMunicipalityListingState([site('b', '01001', 'building')])).toBe('inactive');
    expect(
      getMunicipalityListingState([
        site('d', '01001', 'dead'),
        site('e', '01001', 'active', 'municipal', false),
      ]),
    ).toBe('excluded');
    expect(
      getMunicipalityListingState([
        site('s', '01001', 'stale', 'municipal', false),
        site('d', '01001', 'dead'),
      ]),
    ).toBe('excluded');
    expect(
      getMunicipalityListingState([
        site('e', '01001', 'active', 'municipal', false),
        site('d', '01001', 'dead'),
        site('c', '01001', 'stale'),
      ]),
    ).toBe('covered');
  });

  it('builds finder data for all 1,741 municipalities with leading zeros and duplicate names', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    const sites = loadSites('data/sites.yaml');
    const finder = buildMunicipalityFinderData(sites, munis);
    expect(finder).toHaveLength(TOTAL_MUNICIPALITIES_NATIONAL);
    expect(finder[0]?.code5).toBe('01100');

    const dates = finder.filter((item) => item.name === '伊達市');
    expect(dates.map((item) => `${item.prefName}:${item.code5}`).sort()).toEqual([
      '北海道:01233',
      '福島県:07213',
    ]);

    expect(finder.find((item) => item.code5 === '20482')?.listingState).toBe('excluded');
    expect(finder.find((item) => item.code5 === '14130')?.listingState).toBe('inactive');
    expect(finder.find((item) => item.code5 === '13104')?.listingState).toBe('covered');
    // Prefectural sites never appear under municipal finder entries.
    expect(finder.some((item) => item.code5 === '13000')).toBe(false);
  });

  it('summarizes recent additions round-robin across prefectures', () => {
    const empty = summarizeRecentAdditions([], MUNIS);
    expect(empty.latestAddedOn).toBe('');
    expect(empty.latestBatchCount).toBe(0);
    expect(empty.featuredSites).toEqual([]);

    const synthetic = [
      { ...site('old', '03001'), addedOn: '2026-10-01' },
      { ...site('p1-a', '01001'), addedOn: '2026-11-01' },
      { ...site('p1-b', '01002'), addedOn: '2026-11-01' },
      { ...site('p1-c', '01003'), addedOn: '2026-11-01' },
      { ...site('p2-a', '02001'), addedOn: '2026-11-01' },
    ];
    const summary = summarizeRecentAdditions(synthetic, MUNIS, 5);
    expect(summary.latestAddedOn).toBe('2026-11-01');
    expect(summary.latestBatchCount).toBe(4);
    expect(summary.latestBatchPrefectureCount).toBe(2);
    expect(summary.latestBatchBreakdown).toEqual([
      { prefCode: '01', prefName: 'P01', count: 3 },
      { prefCode: '02', prefName: 'P02', count: 1 },
    ]);
    expect(summary.featuredSites.map((s) => s.id)).toEqual(['p1-c', 'p2-a', 'p1-b', 'p1-a', 'old']);
  });

  it('summarizes the live 2026-12-27 batch across 7 prefectures and 164 sites', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    const sites = loadSites('data/sites.yaml');
    const summary = summarizeRecentAdditions(sites, munis, 5);
    expect(summary.latestAddedOn).toBe('2026-12-27');
    expect(summary.latestBatchCount).toBe(164);
    expect(summary.latestBatchPrefectureCount).toBe(7);
    expect(summary.featuredSites).toHaveLength(5);
    const featuredPrefs = new Set(summary.featuredSites.map((s) => s.assemblyCode5.slice(0, 2)));
    expect(featuredPrefs.size).toBe(5);
  });

  it('counts registered sites by prefecture in ascending prefCode order', () => {
    const munis = loadMunicipalities('data/municipalities.csv');
    const sites = loadSites('data/sites.yaml');
    const counts = countSitesByPrefecture(sites, munis);
    expect(counts.reduce((acc, row) => acc + row.count, 0)).toBe(sites.length);
    expect(counts.every((row) => row.count > 0)).toBe(true);
    const codes = counts.map((row) => row.prefCode);
    expect(codes).toEqual([...codes].sort());
    expect(counts.find((row) => row.prefCode === '23')).toEqual({
      prefCode: '23',
      prefName: '愛知県',
      count: 52,
    });
  });
});
