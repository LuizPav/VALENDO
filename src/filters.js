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
  'Thriller',
  'Supernatural',
  'Horror'
];

const ALLOWED_POPULARITY_TIERS = ['mainstream', 'popular', 'all', 'underdog'];

function normalizeFilters(raw = {}) {
  const minYearNum = Math.floor(Number(raw.minYear) || 0);
  const minYear = minYearNum >= 1960 && minYearNum <= 2030 ? minYearNum : 0;

  const genreRaw = String(raw.genre || 'all').trim();
  const matchedGenre = ALLOWED_GENRES.find((g) => g.toLowerCase() === genreRaw.toLowerCase()) || 'all';

  const popRaw = String(raw.popularityTier || raw.popularity || 'popular').trim().toLowerCase();
  const popularityTier = ALLOWED_POPULARITY_TIERS.includes(popRaw) ? popRaw : 'popular';

  return {
    minYear,
    genre: matchedGenre,
    popularityTier
  };
}

function filterCatalogItems(items, rawFilters = {}, invalidIds = null) {
  const { minYear, genre, popularityTier } = normalizeFilters(rawFilters);
  const genreLower = genre.toLowerCase();

  let list = items.filter((item) => {
    if (!item) return false;
    if (invalidIds && invalidIds.has(item.id)) return false;

    if (minYear > 0) {
      if (!item.year || item.year < minYear) return false;
    }

    if (genre !== 'all') {
      const genres = Array.isArray(item.genres) ? item.genres : [];
      const hasGenre = genres.some((g) => String(g).toLowerCase() === genreLower);
      if (!hasGenre) return false;
    }

    return true;
  });

  // Sort by all-time popularity descending (fallback to original index order)
  list = [...list].sort((a, b) => (b.popularityScore || 0) - (a.popularityScore || 0));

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
  normalizeFilters,
  filterCatalogItems
};
