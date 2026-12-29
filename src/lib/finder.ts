/** Text matching for the homepage municipality finder. No coverage math lives here. */

export interface FinderEntry {
  code5: string;
  prefName: string;
  name: string;
}

export interface FinderSearchResult<T> {
  matches: T[];
  /** True when a designated-city ward was typed and its parent city is shown instead. */
  wardFallback: boolean;
}

/** Folds full-width characters, letter case, and the ヶ/ケ spelling variants. */
export function normalizeFinderText(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/ヶ/g, 'ケ');
}

/** 0 = exact name, 1 = name prefix, 2 = other match. Undefined when any term misses. */
function matchRank(entry: FinderEntry, terms: string[]): number | undefined {
  const pref = normalizeFinderText(entry.prefName);
  const name = normalizeFinderText(entry.name);
  const full = pref + name;
  let rank = 2;
  for (const term of terms) {
    const matched =
      pref.includes(term) ||
      name.includes(term) ||
      full.startsWith(term) ||
      entry.code5.startsWith(term);
    if (!matched) return undefined;
    if (name === term || full === term) rank = 0;
    else if (name.startsWith(term)) rank = Math.min(rank, 1);
  }
  return rank;
}

/** Best matches first; entries of equal rank keep their input (code) order. */
export function searchMunicipalities<T extends FinderEntry>(
  entries: T[],
  query: string,
): FinderSearchResult<T> {
  const terms = normalizeFinderText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return { matches: [], wardFallback: false };

  const matches = entries
    .map((entry) => ({ entry, rank: matchRank(entry, terms) }))
    .filter((r): r is { entry: T; rank: number } => r.rank !== undefined)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.entry);
  if (matches.length > 0) return { matches, wardFallback: false };

  // Wards of designated cities have no assembly, so "横浜市青葉区" resolves to 横浜市.
  const city = terms.join('').match(/^(.+市).+区$/)?.[1];
  const parents = city ? entries.filter((entry) => matchRank(entry, [city]) === 0) : [];
  return { matches: parents, wardFallback: parents.length > 0 };
}
