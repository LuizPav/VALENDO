const fs = require('fs');
const path = require('path');
const { filterCatalogItems, deduplicateCatalog } = require('./filters');

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CACHE_VERSION = 1;
const TARGET_CATALOG_SIZE = 320;
const INITIAL_BATCH = 80;
const MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 12000;

const TV_GENRE_MAP = {
  10759: ['Action', 'Adventure'],
  35: ['Comedy'],
  18: ['Drama'],
  10765: ['Sci-Fi', 'Fantasy'],
  9648: ['Mystery'],
  80: ['Crime', 'Thriller'],
  10768: ['Drama'],
  10751: ['Comedy']
};

const MOVIE_GENRE_MAP = {
  28: ['Action'],
  12: ['Adventure'],
  35: ['Comedy'],
  18: ['Drama'],
  14: ['Fantasy'],
  878: ['Sci-Fi'],
  10749: ['Romance'],
  9648: ['Mystery'],
  53: ['Thriller'],
  27: ['Horror'],
  80: ['Crime']
};

class TmdbMediaService {
  constructor(apiKey, mediaType = 'series') {
    this.mediaType = mediaType === 'movie' ? 'movie' : 'series';
    this.providerName = this.mediaType === 'movie' ? 'TMDb Filmes' : 'TMDb Séries';
    this.cacheFile = path.join(
      CACHE_DIR,
      this.mediaType === 'movie' ? 'tmdb-movies.json' : 'tmdb-series.json'
    );
    this.apiKey = String(apiKey || '').trim();
    this.isBearerToken = this.apiKey.startsWith('eyJ') || this.apiKey.length > 40;
    this.catalog = [];
    this.seasonsCache = new Map(); // seriesId -> Array<number>
    this.episodeCache = new Map(); // `${seriesId}:s${season}` -> Array<{ seasonNumber, number, title, stillPath }>
    this.imagesCache = new Map(); // movieId -> Array<string> (textless backdrop paths)
    this.invalidIds = new Set();
    this.nextPageToFetch = 1;
    this.isReady = false;
    this.isLoadingMore = false;
    this.lastError = null;
  }

  async _tmdbFetch(endpointPath, params = {}) {
    const url = new URL(`${TMDB_BASE}${endpointPath}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }

    const headers = {
      Accept: 'application/json',
      'User-Agent': 'AnimeQuiz/1.0'
    };

    if (this.isBearerToken) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    } else {
      url.searchParams.set('api_key', this.apiKey);
    }

    const res = await fetch(url.toString(), {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`${this.providerName} HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }
    return res.json();
  }

  async init() {
    if (!this.apiKey) {
      throw new Error('TMDB_API_KEY não configurada.');
    }

    if (this._loadDiskCache()) {
      this.isReady = true;
      console.log(`[${this.providerName}] Loaded ${this.catalog.length} items from local cache.`);
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        this._fetchRemainingInBackground();
      }
      return;
    }

    console.log(`[${this.providerName}] Fetching initial catalog from TMDb API...`);
    await this._fetchUntilCount(INITIAL_BATCH);
    this.isReady = this.catalog.length > 0;
    if (this.isReady) {
      this._saveDiskCache();
      this._fetchRemainingInBackground();
    }
  }

  _loadDiskCache() {
    try {
      if (!fs.existsSync(this.cacheFile)) return false;
      const raw = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
      if (raw.version !== CACHE_VERSION) return false;
      if (!raw.updatedAt || Date.now() - raw.updatedAt > CACHE_TTL_MS) return false;
      if (!Array.isArray(raw.catalog) || raw.catalog.length < 20) return false;

      this.catalog = deduplicateCatalog(raw.catalog);
      this.nextPageToFetch = Number(raw.nextPageToFetch) || Math.ceil(this.catalog.length / 20) + 1;

      if (raw.seasons && typeof raw.seasons === 'object') {
        for (const [id, list] of Object.entries(raw.seasons)) {
          if (Array.isArray(list) && list.length > 0) this.seasonsCache.set(id, list);
        }
      }
      if (raw.episodes && typeof raw.episodes === 'object') {
        for (const [key, eps] of Object.entries(raw.episodes)) {
          if (Array.isArray(eps) && eps.length > 0) this.episodeCache.set(key, eps);
        }
      }
      if (raw.images && typeof raw.images === 'object') {
        for (const [id, paths] of Object.entries(raw.images)) {
          if (Array.isArray(paths) && paths.length > 0) this.imagesCache.set(id, paths);
        }
      }
      return this.catalog.length > 0;
    } catch {
      return false;
    }
  }

  _saveDiskCache() {
    try {
      if (!fs.existsSync(CACHE_DIR)) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
      }
      const payload = {
        version: CACHE_VERSION,
        updatedAt: Date.now(),
        nextPageToFetch: this.nextPageToFetch,
        catalog: this.catalog
      };

      if (this.mediaType === 'series') {
        const seasonsObj = {};
        for (const [id, list] of this.seasonsCache.entries()) seasonsObj[id] = list;
        const episodesObj = {};
        for (const [key, eps] of this.episodeCache.entries()) episodesObj[key] = eps;
        payload.seasons = seasonsObj;
        payload.episodes = episodesObj;
      } else {
        const imagesObj = {};
        for (const [id, paths] of this.imagesCache.entries()) imagesObj[id] = paths;
        payload.images = imagesObj;
      }

      fs.writeFileSync(this.cacheFile, JSON.stringify(payload), 'utf8');
    } catch (err) {
      console.warn(`[${this.providerName}] Failed to save disk cache:`, err.message);
    }
  }

  async _fetchRemainingInBackground() {
    if (this.isLoadingMore) return;
    this.isLoadingMore = true;
    try {
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        await this._fetchUntilCount(TARGET_CATALOG_SIZE);
        this.catalog = deduplicateCatalog(this.catalog);
        this._saveDiskCache();
        console.log(`[${this.providerName}] Catalog expanded to ${this.catalog.length} unique items.`);
      }
    } catch (err) {
      console.warn(`[${this.providerName}] Background catalog expansion error:`, err.message);
    } finally {
      this.isLoadingMore = false;
    }
  }

  async _fetchUntilCount(targetCount) {
    const existingIds = new Set(this.catalog.map((a) => a.id));
    const isMovie = this.mediaType === 'movie';
    const endpoint = isMovie ? '/discover/movie' : '/discover/tv';

    while (this.catalog.length < targetCount && this.nextPageToFetch <= MAX_PAGES) {
      const page = this.nextPageToFetch;

      try {
        const commonParams = {
          without_genres: 16,
          sort_by: 'vote_count.desc',
          'vote_count.gte': isMovie ? 500 : 150,
          include_adult: false,
          page
        };

        const [enRes, ptRes] = await Promise.all([
          this._tmdbFetch(endpoint, { ...commonParams, language: 'en-US' }),
          this._tmdbFetch(endpoint, { ...commonParams, language: 'pt-BR' })
        ]);
        this.nextPageToFetch += 1;

        const enItems = Array.isArray(enRes.results) ? enRes.results : [];
        const ptMap = new Map();
        for (const item of Array.isArray(ptRes.results) ? ptRes.results : []) {
          ptMap.set(String(item.id), item);
        }

        if (enItems.length === 0) break;

        for (const enItem of enItems) {
          const id = String(enItem.id);
          if (existingIds.has(id)) continue;
          const ptItem = ptMap.get(id);
          const parsed = isMovie
            ? this._parseMovie(enItem, ptItem)
            : this._parseSeries(enItem, ptItem);
          if (parsed) {
            existingIds.add(id);
            this.catalog.push(parsed);
          }
        }

        this.catalog = deduplicateCatalog(this.catalog);
      } catch (err) {
        this.lastError = err.message;
        console.error(`[${this.providerName}] Error fetching discover page=${page}:`, err.message);
        break;
      }
    }
  }

  _buildAliases(values) {
    const seen = new Set();
    const aliases = [];
    for (const alias of values) {
      if (typeof alias !== 'string') continue;
      const clean = alias.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        aliases.push(clean);
      }
    }
    return aliases;
  }

  _mapGenres(genreIds, genreMap) {
    const genreSet = new Set();
    if (Array.isArray(genreIds)) {
      for (const gid of genreIds) {
        for (const mapped of genreMap[gid] || []) {
          genreSet.add(mapped);
        }
      }
    }
    return Array.from(genreSet);
  }

  _parseSeries(enItem, ptItem) {
    if (!enItem || !enItem.id) return null;
    const enName = (enItem.name || '').trim();
    const ptName = (ptItem?.name || '').trim();
    const originalName = (enItem.original_name || '').trim();

    const canonicalTitle = enName || ptName || originalName;
    if (!canonicalTitle) return null;

    const secondaryTitle =
      ptName && ptName.toLowerCase() !== canonicalTitle.toLowerCase() ? ptName : '';

    const aliases = this._buildAliases([canonicalTitle, enName, ptName, originalName]);
    const posterPath = ptItem?.poster_path || enItem.poster_path || null;

    const firstAir = String(enItem.first_air_date || ptItem?.first_air_date || '');
    const yearMatch = firstAir.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    const voteCount = Number(enItem.vote_count) || 0;

    return {
      id: String(enItem.id),
      canonicalTitle,
      englishTitle: secondaryTitle,
      aliases,
      year,
      genres: this._mapGenres(enItem.genre_ids, TV_GENRE_MAP),
      popularityScore: voteCount * 20,
      posterImage: posterPath ? `${TMDB_IMG_BASE}/w342${posterPath}` : null
    };
  }

  _parseMovie(enItem, ptItem) {
    if (!enItem || !enItem.id) return null;
    const enTitle = (enItem.title || '').trim();
    const ptTitle = (ptItem?.title || '').trim();
    const originalTitle = (enItem.original_title || '').trim();

    const canonicalTitle = enTitle || ptTitle || originalTitle;
    if (!canonicalTitle) return null;

    const secondaryTitle =
      ptTitle && ptTitle.toLowerCase() !== canonicalTitle.toLowerCase() ? ptTitle : '';

    const aliases = this._buildAliases([canonicalTitle, enTitle, ptTitle, originalTitle]);
    const posterPath = ptItem?.poster_path || enItem.poster_path || null;
    const backdropPath = enItem.backdrop_path || ptItem?.backdrop_path || null;

    const releaseDate = String(enItem.release_date || ptItem?.release_date || '');
    const yearMatch = releaseDate.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    const voteCount = Number(enItem.vote_count) || 0;

    return {
      id: String(enItem.id),
      canonicalTitle,
      englishTitle: secondaryTitle,
      aliases,
      year,
      genres: this._mapGenres(enItem.genre_ids, MOVIE_GENRE_MAP),
      popularityScore: voteCount * 20,
      posterImage: posterPath ? `${TMDB_IMG_BASE}/w342${posterPath}` : null,
      backdropPath
    };
  }

  getPool(poolSize = 150) {
    const valid = this.catalog.filter((a) => !this.invalidIds.has(a.id));
    return valid.slice(0, Math.min(poolSize, valid.length));
  }

  getFilteredPool(filters = {}) {
    if (typeof filters === 'number') {
      return this.getPool(filters);
    }
    return filterCatalogItems(this.catalog, filters, this.invalidIds);
  }

  getFilteredCount(filters = {}) {
    return this.getFilteredPool(filters).length;
  }

  getAutocompleteList(poolSize = 150) {
    return deduplicateCatalog(this.getPool(poolSize)).map((a) => ({
      id: a.id,
      canonicalTitle: a.canonicalTitle,
      englishTitle: a.englishTitle,
      aliases: a.aliases
    }));
  }

  async _getSeasonsForSeries(item) {
    const cached = this.seasonsCache.get(item.id);
    if (cached && cached.length > 0) return cached;

    try {
      const details = await this._tmdbFetch(`/tv/${item.id}`, {
        language: 'pt-BR',
        append_to_response: 'alternative_titles'
      });

      const altResults = details?.alternative_titles?.results;
      if (Array.isArray(altResults)) {
        const seen = new Set(item.aliases.map((x) => x.toLowerCase()));
        for (const alt of altResults) {
          const t = (alt?.title || '').trim();
          if (t && ['BR', 'US', 'JP', 'GB'].includes(alt.iso_3166_1) && !seen.has(t.toLowerCase())) {
            seen.add(t.toLowerCase());
            item.aliases.push(t);
          }
        }
      }

      const seasons = (Array.isArray(details.seasons) ? details.seasons : [])
        .filter((s) => s.season_number >= 1 && (s.episode_count || 0) > 0)
        .map((s) => s.season_number);

      if (seasons.length > 0) {
        this.seasonsCache.set(item.id, seasons);
        this._saveDiskCache();
        return seasons;
      }
    } catch (err) {
      console.warn(`[${this.providerName}] Failed fetching details for tv/${item.id}:`, err.message);
    }

    this.invalidIds.add(item.id);
    return [];
  }

  async _getEpisodesForSeason(seriesId, seasonNumber) {
    const cacheKey = `${seriesId}:s${seasonNumber}`;
    const cached = this.episodeCache.get(cacheKey);
    if (cached && cached.length > 0) return cached;

    try {
      const data = await this._tmdbFetch(`/tv/${seriesId}/season/${seasonNumber}`, {
        language: 'pt-BR'
      });

      const episodes = (Array.isArray(data.episodes) ? data.episodes : [])
        .filter((ep) => typeof ep.still_path === 'string' && ep.still_path.startsWith('/'))
        .map((ep) => ({
          seasonNumber,
          number: ep.episode_number || 1,
          title: (ep.name || '').trim(),
          stillPath: ep.still_path
        }));

      if (episodes.length > 0) {
        this.episodeCache.set(cacheKey, episodes);
        this._saveDiskCache();
        return episodes;
      }
    } catch (err) {
      console.warn(`[${this.providerName}] Failed fetching season ${seasonNumber} for tv/${seriesId}:`, err.message);
    }

    return [];
  }

  async _getTextlessBackdropsForMovie(item) {
    const cached = this.imagesCache.get(item.id);
    if (cached && cached.length > 0) return cached;

    try {
      const data = await this._tmdbFetch(`/movie/${item.id}/images`, {
        include_image_language: 'null'
      });

      const backdrops = Array.isArray(data?.backdrops) ? data.backdrops : [];
      const textless = backdrops.filter(
        (b) => b && b.iso_639_1 === null && typeof b.file_path === 'string' && b.file_path.startsWith('/')
      );
      const hiRes = textless.filter((b) => (Number(b.width) || 0) >= 1000);
      const chosen = (hiRes.length > 0 ? hiRes : textless).map((b) => b.file_path);

      if (chosen.length > 0) {
        this.imagesCache.set(item.id, chosen);
        this._saveDiskCache();
        return chosen;
      }
    } catch (err) {
      console.warn(`[${this.providerName}] Failed fetching images for movie/${item.id}:`, err.message);
    }

    // Fallback to backdropPath ONLY if textless array is completely empty (never posters with text)
    if (typeof item.backdropPath === 'string' && item.backdropPath.startsWith('/')) {
      return [item.backdropPath];
    }

    this.invalidIds.add(item.id);
    return [];
  }

  async _downloadImage(imagePath) {
    const sizes = ['w1280', 'w780', 'original'];
    for (const size of sizes) {
      try {
        const res = await fetch(`${TMDB_IMG_BASE}/${size}${imagePath}`, {
          headers: { 'User-Agent': 'AnimeQuiz/1.0' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || 'image/jpeg';
        if (!contentType.startsWith('image/')) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 1500) {
          return { buffer: buf, contentType };
        }
      } catch {
        // try next size
      }
    }
    return null;
  }

  async getRandomRound(filtersOrPoolSize = {}, excludeIds = new Set()) {
    const pool = this.getFilteredPool(filtersOrPoolSize).filter((a) => !excludeIds.has(a.id));
    if (pool.length === 0) {
      const noun = this.mediaType === 'movie' ? 'filmes' : 'séries';
      throw new Error(`Não há ${noun} suficientes disponíveis com os filtros escolhidos.`);
    }

    const candidates = [...pool].sort(() => Math.random() - 0.5);
    const maxAttempts = Math.min(candidates.length, 12);

    if (this.mediaType === 'movie') {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const item = candidates[attempt];
        const paths = await this._getTextlessBackdropsForMovie(item);
        if (paths.length === 0) continue;

        const shuffledPaths = [...paths].sort(() => Math.random() - 0.5);
        for (const backdropPath of shuffledPaths.slice(0, 3)) {
          const img = await this._downloadImage(backdropPath);
          if (img) {
            return {
              anime: item,
              releaseYear: item.year,
              seasonNumber: null,
              episodeNumber: null,
              episodeTitle: '',
              imageBuffer: img.buffer,
              contentType: img.contentType
            };
          }
        }
      }
      throw new Error('Não foi possível obter um backdrop válido de filme da TMDb API no momento.');
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const item = candidates[attempt];
      const seasons = await this._getSeasonsForSeries(item);
      if (seasons.length === 0) continue;

      const shuffledSeasons = [...seasons].sort(() => Math.random() - 0.5);
      for (const seasonNumber of shuffledSeasons.slice(0, 2)) {
        const episodes = await this._getEpisodesForSeason(item.id, seasonNumber);
        if (episodes.length === 0) continue;

        const shuffledEps = [...episodes].sort(() => Math.random() - 0.5);
        for (const ep of shuffledEps.slice(0, 3)) {
          const img = await this._downloadImage(ep.stillPath);
          if (img) {
            return {
              anime: item,
              seasonNumber: ep.seasonNumber,
              episodeNumber: ep.number,
              episodeTitle: ep.title,
              imageBuffer: img.buffer,
              contentType: img.contentType
            };
          }
        }
      }
    }

    throw new Error('Não foi possível obter um frame válido de série da TMDb API no momento.');
  }
}

module.exports = TmdbMediaService;
