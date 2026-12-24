const fs = require('fs');
const path = require('path');
const { filterCatalogItems, deduplicateCatalog } = require('./filters');

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'tmdb-catalog.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CACHE_VERSION = 3;
const TARGET_CATALOG_SIZE = 420;
const MAX_TMDB_PAGES = 25;

const TMDB_GENRE_MAP = {
  10759: ['Action', 'Adventure'],
  35: ['Comedy'],
  18: ['Drama'],
  10765: ['Sci-Fi', 'Fantasy'],
  9648: ['Mystery'],
  80: ['Thriller']
};

class TmdbService {
  constructor(apiKey) {
    this.providerName = 'TMDb';
    this.apiKey = String(apiKey || '').trim();
    this.isBearerToken = this.apiKey.startsWith('eyJ') || this.apiKey.length > 40;
    this.catalog = [];
    this.seasonsCache = new Map(); // animeId -> Array<number>
    this.episodeCache = new Map(); // `${animeId}:s${season}` -> Array<{ seasonNumber, number, title, stillPath }>
    this.invalidAnimeIds = new Set();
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

    const res = await fetch(url.toString(), { headers });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`TMDb HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }
    return res.json();
  }

  async init() {
    if (!this.apiKey) {
      throw new Error('TMDB_API_KEY não configurada.');
    }

    if (this._loadDiskCache()) {
      this.isReady = true;
      console.log(`[TMDb] Loaded ${this.catalog.length} animes from local cache.`);
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        this._fetchRemainingInBackground();
      }
      return;
    }

    console.log('[TMDb] Fetching initial anime catalog from TMDb API...');
    await this._fetchUntilCount(100); // First 100 animes for instant start
    this.isReady = this.catalog.length > 0;
    if (this.isReady) {
      this._saveDiskCache();
      this._fetchRemainingInBackground();
    }
  }

  _loadDiskCache() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return false;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (raw.version !== CACHE_VERSION) return false;
      if (!raw.updatedAt || Date.now() - raw.updatedAt > CACHE_TTL_MS) return false;
      if (!Array.isArray(raw.catalog) || raw.catalog.length < 20) return false;

      this.catalog = deduplicateCatalog(raw.catalog);
      this.nextPageToFetch = Number(raw.nextPageToFetch) || Math.ceil(raw.catalog.length / 20) + 1;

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
      return true;
    } catch {
      return false;
    }
  }

  _saveDiskCache() {
    try {
      if (!fs.existsSync(CACHE_DIR)) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
      }
      const seasonsObj = {};
      for (const [id, list] of this.seasonsCache.entries()) seasonsObj[id] = list;
      const episodesObj = {};
      for (const [key, eps] of this.episodeCache.entries()) episodesObj[key] = eps;

      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({
          version: CACHE_VERSION,
          updatedAt: Date.now(),
          nextPageToFetch: this.nextPageToFetch,
          catalog: this.catalog,
          seasons: seasonsObj,
          episodes: episodesObj
        }),
        'utf8'
      );
    } catch (err) {
      console.warn('[TMDb] Failed to save disk cache:', err.message);
    }
  }

  async _fetchRemainingInBackground() {
    if (this.isLoadingMore) return;
    this.isLoadingMore = true;
    try {
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        await this._fetchUntilCount(TARGET_CATALOG_SIZE);
        if (this._anilistMeta && this._anilistMeta.isReady) {
          this._anilistMeta.enrichCatalog(this.catalog);
        }
        this.catalog = deduplicateCatalog(this.catalog);
        this._saveDiskCache();
        console.log(`[TMDb] Catalog expanded to ${this.catalog.length} unique animes.`);
      }
    } catch (err) {
      console.warn('[TMDb] Background catalog expansion error:', err.message);
    } finally {
      this.isLoadingMore = false;
    }
  }

  async _fetchUntilCount(targetCount) {
    const existingIds = new Set(this.catalog.map((a) => a.id));

    while (this.catalog.length < targetCount && this.nextPageToFetch <= MAX_TMDB_PAGES) {
      const page = this.nextPageToFetch;
      this.nextPageToFetch += 1;

      try {
        const commonParams = {
          with_genres: 16,
          with_original_language: 'ja',
          sort_by: 'vote_count.desc',
          'vote_count.gte': 40,
          include_adult: false,
          page
        };

        const [enRes, ptRes] = await Promise.all([
          this._tmdbFetch('/discover/tv', { ...commonParams, language: 'en-US' }),
          this._tmdbFetch('/discover/tv', { ...commonParams, language: 'pt-BR' })
        ]);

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
          const parsed = this._parseAnime(enItem, ptItem);
          if (parsed) {
            existingIds.add(id);
            this.catalog.push(parsed);
          }
        }
      } catch (err) {
        this.lastError = err.message;
        console.error(`[TMDb] Error fetching discover page=${page}:`, err.message);
        break;
      }
    }

    this.catalog = deduplicateCatalog(this.catalog);
  }

  _parseAnime(enItem, ptItem) {
    if (!enItem || !enItem.id) return null;
    const enName = (enItem.name || '').trim();
    const ptName = (ptItem?.name || '').trim();
    const originalName = (enItem.original_name || '').trim();

    const canonicalTitle = enName || ptName || originalName;
    if (!canonicalTitle) return null;

    const secondaryTitle =
      ptName && ptName.toLowerCase() !== canonicalTitle.toLowerCase() ? ptName : '';

    const rawAliases = [canonicalTitle, enName, ptName, originalName];
    const seen = new Set();
    const aliases = [];
    for (const alias of rawAliases) {
      if (typeof alias !== 'string') continue;
      const clean = alias.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        aliases.push(clean);
      }
    }

    const posterPath = ptItem?.poster_path || enItem.poster_path || null;

    const firstAir = String(enItem.first_air_date || ptItem?.first_air_date || '');
    const yearMatch = firstAir.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;

    const voteCount = Number(enItem.vote_count) || 0;
    const genreSet = new Set();
    if (Array.isArray(enItem.genre_ids)) {
      for (const gid of enItem.genre_ids) {
        for (const mapped of TMDB_GENRE_MAP[gid] || []) {
          genreSet.add(mapped);
        }
      }
    }

    return {
      id: String(enItem.id),
      canonicalTitle,
      englishTitle: secondaryTitle,
      aliases,
      year,
      genres: Array.from(genreSet),
      popularityScore: voteCount * 20,
      posterImage: posterPath ? `${TMDB_IMG_BASE}/w342${posterPath}` : null
    };
  }

  enrichWithAniList(anilistMeta) {
    this._anilistMeta = anilistMeta;
    if (!anilistMeta || !anilistMeta.isReady) return;
    const count = anilistMeta.enrichCatalog(this.catalog);
    if (count > 0) {
      this._saveDiskCache();
      console.log(`[TMDb] Enriched ${count}/${this.catalog.length} animes with AniList genres/popularity.`);
    }
  }

  getPool(poolSize = 150) {
    const valid = this.catalog.filter((a) => !this.invalidAnimeIds.has(a.id));
    return valid.slice(0, Math.min(poolSize, valid.length));
  }

  getFilteredPool(filters = {}) {
    if (typeof filters === 'number') {
      return this.getPool(filters);
    }
    return filterCatalogItems(this.catalog, filters, this.invalidAnimeIds);
  }

  getFilteredCount(filters = {}) {
    return this.getFilteredPool(filters).length;
  }

  getAutocompleteList(poolSize = 150) {
    const valid = this.catalog.filter((a) => !this.invalidAnimeIds.has(a.id));
    const deduped = deduplicateCatalog(valid);
    return deduped.slice(0, Math.min(poolSize, deduped.length)).map((a) => ({
      id: a.id,
      canonicalTitle: a.canonicalTitle,
      englishTitle: a.englishTitle,
      aliases: a.aliases
    }));
  }

  async _getSeasonsForAnime(anime) {
    const cached = this.seasonsCache.get(anime.id);
    if (cached && cached.length > 0) return cached;

    try {
      const details = await this._tmdbFetch(`/tv/${anime.id}`, {
        language: 'pt-BR',
        append_to_response: 'alternative_titles'
      });

      // Merge useful alternative titles (BR, US, JP) into aliases
      const altResults = details?.alternative_titles?.results;
      if (Array.isArray(altResults)) {
        const seen = new Set(anime.aliases.map((x) => x.toLowerCase()));
        for (const alt of altResults) {
          const t = (alt?.title || '').trim();
          if (t && ['BR', 'US', 'JP', 'GB'].includes(alt.iso_3166_1) && !seen.has(t.toLowerCase())) {
            seen.add(t.toLowerCase());
            anime.aliases.push(t);
          }
        }
      }

      const seasons = (Array.isArray(details.seasons) ? details.seasons : [])
        .filter((s) => s.season_number >= 1 && (s.episode_count || 0) > 0)
        .map((s) => s.season_number);

      if (seasons.length > 0) {
        this.seasonsCache.set(anime.id, seasons);
        this._saveDiskCache();
        return seasons;
      }
    } catch (err) {
      console.warn(`[TMDb] Failed fetching details for tv/${anime.id}:`, err.message);
    }

    this.invalidAnimeIds.add(anime.id);
    return [];
  }

  async _getEpisodesForSeason(animeId, seasonNumber) {
    const cacheKey = `${animeId}:s${seasonNumber}`;
    const cached = this.episodeCache.get(cacheKey);
    if (cached && cached.length > 0) return cached;

    try {
      const data = await this._tmdbFetch(`/tv/${animeId}/season/${seasonNumber}`, {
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
      console.warn(`[TMDb] Failed fetching season ${seasonNumber} for tv/${animeId}:`, err.message);
    }

    return [];
  }

  async _downloadStill(stillPath) {
    const sizes = ['w1280', 'w780', 'original'];
    for (const size of sizes) {
      try {
        const res = await fetch(`${TMDB_IMG_BASE}/${size}${stillPath}`, {
          headers: { 'User-Agent': 'AnimeQuiz/1.0' }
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
      throw new Error('Não há animes suficientes disponíveis com os filtros escolhidos.');
    }

    const candidates = [...pool].sort(() => Math.random() - 0.5);
    const maxAttempts = Math.min(candidates.length, 12);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const anime = candidates[attempt];
      const seasons = await this._getSeasonsForAnime(anime);
      if (seasons.length === 0) continue;

      const shuffledSeasons = [...seasons].sort(() => Math.random() - 0.5);
      for (const seasonNumber of shuffledSeasons.slice(0, 2)) {
        const episodes = await this._getEpisodesForSeason(anime.id, seasonNumber);
        if (episodes.length === 0) continue;

        const shuffledEps = [...episodes].sort(() => Math.random() - 0.5);
        for (const ep of shuffledEps.slice(0, 3)) {
          const img = await this._downloadStill(ep.stillPath);
          if (img) {
            return {
              anime,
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

    throw new Error('Não foi possível obter um frame válido da TMDb API no momento.');
  }
}

module.exports = TmdbService;
