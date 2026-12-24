const ALLOWED_GENRES = [
  'all',
  'Shounen',
  'Seinen',
  'Shoujo',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Romance',
  'Isekai',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Mystery',
  'Crime',
  'Thriller',
  'Supernatural',
  'Horror'
];

const ALLOWED_POPULARITY_TIERS = ['mainstream', 'popular', 'all', 'underdog'];

function normalizeTitleKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeStrings(values, target = [], seen = new Set()) {
  if (!Array.isArray(values)) return target;
  for (const val of values) {
    if (typeof val !== 'string') continue;
    const clean = val.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      target.push(clean);
    }
  }
  return target;
}

function deduplicateCatalog(items) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const groups = new Map();
  for (const item of items) {
    if (!item) continue;
    const titleKey = normalizeTitleKey(item.canonicalTitle);
    const bucketKey = titleKey ? `title:${titleKey}` : `id:${item.id}`;
    if (!groups.has(bucketKey)) {
      groups.set(bucketKey, [item]);
    } else {
      groups.get(bucketKey).push(item);
    }
  }

  const result = [];
  for (const group of groups.values()) {
    let base = group[0];
    let bestScore = Number(base.popularityScore) || 0;
    for (let i = 1; i < group.length; i++) {
      const candidateScore = Number(group[i].popularityScore) || 0;
      if (candidateScore > bestScore) {
        base = group[i];
        bestScore = candidateScore;
      }
    }

    const aliases = [];
    const seenAliases = new Set();
    dedupeStrings(base.aliases, aliases, seenAliases);

    const genres = [];
    const seenGenres = new Set();
    dedupeStrings(base.genres, genres, seenGenres);

    let year = base.year || 0;
    let posterImage = base.posterImage || null;

    for (const item of group) {
      if (item !== base) {
        dedupeStrings(item.aliases, aliases, seenAliases);
        dedupeStrings(item.genres, genres, seenGenres);
      }
      if (!base.year && item.year) {
        if (!year || item.year < year) {
          year = item.year;
        }
      }
      if (!posterImage && item.posterImage) {
        posterImage = item.posterImage;
      }
    }

    result.push({
      ...base,
      aliases,
      genres,
      year,
      posterImage
    });
  }

  return result;
}

function normalizeFilters(raw = {}) {
  const minYearNum = Math.floor(Number(raw.minYear) || 0);
  const minYear = minYearNum >= 1960 && minYearNum <= 2030 ? minYearNum : 0;

  const genreLookup = new Map(
    ALLOWED_GENRES.filter((g) => g !== 'all').map((g) => [g.toLowerCase(), g])
  );
  const rawGenreList = Array.isArray(raw.genres)
    ? raw.genres
    : raw.genre !== undefined && raw.genre !== null
      ? [raw.genre]
      : [];

  const seenGenres = new Set();
  const genres = [];
  for (const entry of rawGenreList) {
    const clean = String(entry || '').trim().toLowerCase();
    if (!clean || clean === 'all') continue;
    const canonical = genreLookup.get(clean);
    if (canonical && !seenGenres.has(canonical.toLowerCase())) {
      seenGenres.add(canonical.toLowerCase());
      genres.push(canonical);
    }
  }

  const popRaw = String(raw.popularityTier || raw.popularity || 'popular').trim().toLowerCase();
  const popularityTier = ALLOWED_POPULARITY_TIERS.includes(popRaw) ? popRaw : 'popular';

  const seenAnimes = new Set();
  const characterAnimes = [];
  if (Array.isArray(raw.characterAnimes)) {
    for (const entry of raw.characterAnimes) {
      const clean = String(entry || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seenAnimes.has(key)) {
        seenAnimes.add(key);
        characterAnimes.push(clean);
        if (characterAnimes.length >= 30) break;
      }
    }
  }

  return {
    minYear,
    genres,
    genre: genres[0] || 'all',
    popularityTier,
    characterAnimes
  };
}

function filterCatalogItems(items, rawFilters = {}, invalidIds = null) {
  const { minYear, genres, popularityTier, characterAnimes } = normalizeFilters(rawFilters);
  const genreSet = new Set(genres.map((g) => g.toLowerCase()));
  const animeSet = new Set(characterAnimes.map(normalizeTitleKey).filter(Boolean));

  let list = items.filter((item) => {
    if (!item) return false;
    if (invalidIds && invalidIds.has(item.id)) return false;

    if (characterAnimes.length > 0) {
      const sourceKey = normalizeTitleKey(item.sourceAnime);
      if (!sourceKey || !animeSet.has(sourceKey)) return false;
    }

    if (minYear > 0) {
      if (!item.year || item.year < minYear) return false;
    }

    if (genreSet.size > 0) {
      const itemGenres = Array.isArray(item.genres) ? item.genres : [];
      const hasGenre = itemGenres.some((g) => genreSet.has(String(g).toLowerCase()));
      if (!hasGenre) return false;
    }

    return true;
  });

  // Sort by all-time popularity descending (fallback to original index order)
  list = [...list].sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));

  if (characterAnimes.length > 0) {
    return list;
  }

  if (popularityTier === 'mainstream') {
    return list.slice(0, 80);
  }
  if (popularityTier === 'popular') {
    return list.slice(0, 200);
  }
  if (popularityTier === 'underdog') {
    if (list.length > 90) return list.slice(60, 420);
    if (list.length > 20) return list.slice(Math.floor(list.length * 0.4));
    return list;
  }

  return list.slice(0, 500);
}

module.exports = {
  ALLOWED_GENRES,
  ALLOWED_POPULARITY_TIERS,
  normalizeTitleKey,
  deduplicateCatalog,
  normalizeFilters,
  filterCatalogItems
};
