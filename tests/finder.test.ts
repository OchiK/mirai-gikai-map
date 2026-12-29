import { describe, expect, it } from 'vitest';
import { loadMunicipalities, loadSites } from '../src/lib/data';
import { searchMunicipalities } from '../src/lib/finder';
import { buildMunicipalityFinderData } from '../src/lib/metrics';

const entries = buildMunicipalityFinderData(
  loadSites('data/sites.yaml'),
  loadMunicipalities('data/municipalities.csv'),
);
const names = (query: string) =>
  searchMunicipalities(entries, query).matches.map((m) => `${m.prefName}${m.name}`);

describe('searchMunicipalities', () => {
  it('finds every municipality by name and by prefecture plus name without a space', () => {
    for (const e of entries) {
      const byName = searchMunicipalities(entries, e.name).matches;
      expect(byName.slice(0, 12).some((m) => m.code5 === e.code5)).toBe(true);
      expect(searchMunicipalities(entries, e.prefName + e.name).matches[0]?.code5).toBe(e.code5);
    }
  });

  it('accepts half- and full-width spaces and either term order', () => {
    for (const query of ['愛知県 名古屋市', '愛知県　名古屋市', '名古屋市 愛知']) {
      expect(names(query)[0]).toBe('愛知県名古屋市');
    }
  });

  it('puts exact matches first', () => {
    expect(names('津市')[0]).toBe('三重県津市');
    expect(names('津市').length).toBeGreaterThan(12);
  });

  it('treats ヶ and ケ as the same character', () => {
    expect(names('龍ヶ崎市')).toEqual(['茨城県龍ケ崎市']);
    expect(names('茅ケ崎市')).toEqual(names('茅ヶ崎市'));
    expect(names('茅ケ崎市')).toHaveLength(1);
  });

  it('resolves a designated-city ward to its city and flags the fallback', () => {
    for (const query of ['横浜市青葉区', '横浜市 青葉区', '神奈川県横浜市青葉区']) {
      const result = searchMunicipalities(entries, query);
      expect(result.matches.map((m) => m.code5)).toEqual(['14100']);
      expect(result.wardFallback).toBe(true);
    }
    expect(searchMunicipalities(entries, '新宿区').wardFallback).toBe(false);
  });

  it('keeps shared names together, matches codes, and returns nothing for blanks or misses', () => {
    expect(names('伊達市')).toEqual(['北海道伊達市', '福島県伊達市']);
    expect(names('13104')).toEqual(['東京都新宿区']);
    expect(names('　 ')).toEqual([]);
    expect(names('存在しない市')).toEqual([]);
  });
});
