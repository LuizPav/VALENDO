const fs = require('fs');
const path = require('path');
const { filterCatalogItems, deduplicateCatalog } = require('./filters');

const KITSU_BASE = 'https://kitsu.io/api/edge';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'kitsu-catalog.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CACHE_VERSION = 4;
const TARGET_CATALOG_SIZE = 180;
const MAX_KITSU_PAGES = 18;

const SEQUEL_REGEX =
  /(\b(season\s*[2-9]|[2-9](nd|rd|th)\s+season|second\s+season|third\s+season|fourth\s+season|final\s+season|part\s*[2-9]|cour\s*[2-9]|book\s*[2-9]|r2)\b|\s+([2-9]|II|III|IV|V)$)/i;

function isLikelySequelSeason(title) {
  return SEQUEL_REGEX.test(String(title || '').trim());
}

const KITSU_HEADERS = {
  Accept: 'application/vnd.api+json',
  'Content-Type': 'application/vnd.api+json',
  'User-Agent': 'AnimeQuiz/1.0'
};

class KitsuService {
  constructor() {
    this.providerName = 'Kitsu';
    this.catalog = [];
    this.episodeCache = new Map(); // animeId -> Array<{ number, title, thumbnailUrl }>
    this.invalidAnimeIds = new Set();
    this.isReady = false;
    this.isLoadingMore = false;
    this.lastError = null;
  }

  async init() {
    if (this._loadDiskCache()) {
      this.isReady = true;
      console.log(`[Kitsu] Loaded ${this.catalog.length} animes from local cache.`);
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        this._fetchRemainingInBackground();
      }
      return;
    }

    console.log('[Kitsu] Fetching initial anime catalog from Kitsu API...');
    await this._fetchUntilCount(60); // First 60 unique animes so server is playable immediately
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
      if (Array.isArray(raw.catalog) && raw.catalog.length >= 20) {
        this.catalog = deduplicateCatalog(raw.catalog);
        this.nextPageToFetch = Number(raw.nextPageToFetch) || Math.ceil(raw.catalog.length / 20);
      } else {
        return false;
      }
      if (raw.episodes && typeof raw.episodes === 'object') {
        for (const [id, eps] of Object.entries(raw.episodes)) {
          if (Array.isArray(eps) && eps.length > 0) {
            this.episodeCache.set(id, eps);
          }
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
      const episodesObj = {};
      for (const [id, eps] of this.episodeCache.entries()) {
        episodesObj[id] = eps;
      }
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({
          version: CACHE_VERSION,
          updatedAt: Date.now(),
          nextPageToFetch: this.nextPageToFetch || 0,
          catalog: this.catalog,
          episodes: episodesObj
        }),
        'utf8'
      );
    } catch (err) {
      console.warn('[Kitsu] Failed to save disk cache:', err.message);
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
        console.log(`[Kitsu] Catalog expanded to ${this.catalog.length} unique animes.`);
      }
    } catch (err) {
      console.warn('[Kitsu] Background catalog expansion error:', err.message);
    } finally {
      this.isLoadingMore = false;
    }
  }

  async _fetchUntilCount(targetCount) {
    const existingIds = new Set(this.catalog.map((a) => a.id));
    if (typeof this.nextPageToFetch !== 'number') this.nextPageToFetch = 0;

    while (this.catalog.length < targetCount && this.nextPageToFetch < MAX_KITSU_PAGES) {
      const offset = this.nextPageToFetch * 20;
      this.nextPageToFetch += 1;
      const url = `${KITSU_BASE}/anime?sort=popularityRank&filter[subtype]=TV&page[limit]=20&page[offset]=${offset}`;
      try {
        const res = await fetch(url, { headers: KITSU_HEADERS });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} on ${url}`);
        }
        const json = await res.json();
        const items = Array.isArray(json.data) ? json.data : [];
        if (items.length === 0) break;

        for (const item of items) {
          const parsed = this._parseAnime(item);
          if (parsed && !existingIds.has(parsed.id)) {
            existingIds.add(parsed.id);
            this.catalog.push(parsed);
          }
        }
      } catch (err) {
        this.lastError = err.message;
        console.error(`[Kitsu] Error fetching page offset=${offset}:`, err.message);
        break;
      }
    }

    this.catalog = deduplicateCatalog(this.catalog);
  }

  _parseAnime(item) {
    if (!item || !item.id || !item.attributes) return null;
    const attr = item.attributes;
    if (attr.nsfw) return null;

    const canonicalTitle = (attr.canonicalTitle || '').trim();
    if (!canonicalTitle) return null;
    if (isLikelySequelSeason(canonicalTitle)) return null;
    if (attr.titles?.en && isLikelySequelSeason(attr.titles.en)) return null;

    const englishRaw = (attr.titles?.en || attr.titles?.en_us || '').trim();
    const englishTitle =
      englishRaw && englishRaw.toLowerCase() !== canonicalTitle.toLowerCase()
        ? englishRaw
        : '';

    const rawAliases = [
      canonicalTitle,
      attr.titles?.en,
      attr.titles?.en_us,
      attr.titles?.en_jp,
      ...(Array.isArray(attr.abbreviatedTitles) ? attr.abbreviatedTitles : [])
    ];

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

    const startStr = String(attr.startDate || '');
    const yearMatch = startStr.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 0;
    const rank = Number(attr.popularityRank) || 9999;

    return {
      id: String(item.id),
      canonicalTitle,
      englishTitle,
      aliases,
      year,
      genres: [],
      popularityScore: Math.max(1, 200000 - rank * 10),
      episodeCount: Number(attr.episodeCount) || 12,
      popularityRank: rank,
      posterImage:
        attr.posterImage?.medium ||
        attr.posterImage?.small ||
        attr.posterImage?.original ||
        null
    };
  }

  enrichWithAniList(anilistMeta) {
    if (!anilistMeta || !anilistMeta.isReady) return;
    const count = anilistMeta.enrichCatalog(this.catalog);
    if (count > 0) {
      this._saveDiskCache();
      console.log(`[Kitsu] Enriched ${count}/${this.catalog.length} animes with AniList genres/popularity.`);
    }
  }

  getPool(poolSize = 120) {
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

  getAutocompleteList(poolSize = 120) {
    const valid = this.catalog.filter((a) => !this.invalidAnimeIds.has(a.id));
    const deduped = deduplicateCatalog(valid);
    return deduped.slice(0, Math.min(poolSize, deduped.length)).map((a) => ({
      id: a.id,
      canonicalTitle: a.canonicalTitle,
      englishTitle: a.englishTitle,
      aliases: a.aliases
    }));
  }

  async _fetchEpisodesForAnime(anime) {
    const cached = this.episodeCache.get(anime.id);
    if (cached && cached.length >= 6) {
      return cached;
    }

    const maxOffset = Math.max(0, Math.min((anime.episodeCount || 12) - 20, 120));
    const randomOffset = maxOffset > 0 ? Math.floor(Math.random() * (maxOffset + 1)) : 0;

    let episodes = await this._queryEpisodesBatch(anime.id, randomOffset);

    // Fallback to offset 0 if random offset returned no thumbnails
    if (episodes.length === 0 && randomOffset > 0) {
      episodes = await this._queryEpisodesBatch(anime.id, 0);
    }

    if (episodes.length > 0) {
      const merged = new Map();
      for (const ep of cached || []) merged.set(ep.number, ep);
      for (const ep of episodes) merged.set(ep.number, ep);
      const list = Array.from(merged.values());
      this.episodeCache.set(anime.id, list);
      this._saveDiskCache();
      return list;
    }

    if (cached && cached.length > 0) return cached;

    this.invalidAnimeIds.add(anime.id);
    return [];
  }

  async _queryEpisodesBatch(animeId, offset) {
    const url = `${KITSU_BASE}/anime/${animeId}/episodes?page[limit]=20&page[offset]=${offset}`;
    try {
      const res = await fetch(url, { headers: KITSU_HEADERS });
      if (!res.ok) return [];
      const json = await res.json();
      const items = Array.isArray(json.data) ? json.data : [];

      return items
        .map((ep) => {
          const attr = ep.attributes || {};
          const thumb =
            attr.thumbnail?.original ||
            attr.thumbnail?.large ||
            attr.thumbnail?.medium ||
            null;
          if (!thumb || typeof thumb !== 'string' || !thumb.startsWith('http')) {
            return null;
          }
          return {
            number: attr.number || attr.relativeNumber || 1,
            title: (attr.canonicalTitle || attr.titles?.en || attr.titles?.en_jp || '').trim(),
            thumbnailUrl: thumb
          };
        })
        .filter(Boolean);
    } catch (err) {
      console.warn(`[Kitsu] Failed fetching episodes for anime ${animeId}:`, err.message);
      return [];
    }
  }

  async _downloadImage(url) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AnimeQuiz/1.0' }
      });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) return null;
      const arrayBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.length < 1500) return null;
      return { buffer, contentType };
    } catch {
      return null;
    }
  }

  async getRandomRound(filtersOrPoolSize = {}, excludeIds = new Set()) {
    const pool = this.getFilteredPool(filtersOrPoolSize).filter((a) => !excludeIds.has(a.id));
    if (pool.length === 0) {
      throw new Error('Não há animes suficientes disponíveis com os filtros escolhidos.');
    }

    // Shuffle candidates
    const candidates = [...pool];
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    const maxAttempts = Math.min(candidates.length, 12);
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const anime = candidates[attempt];
      const episodes = await this._fetchEpisodesForAnime(anime);
      if (episodes.length === 0) continue;

      // Shuffle episodes to pick a random valid thumbnail
      const shuffledEps = [...episodes].sort(() => Math.random() - 0.5);
      for (const ep of shuffledEps.slice(0, 3)) {
        const img = await this._downloadImage(ep.thumbnailUrl);
        if (img) {
          return {
            anime,
            episodeNumber: ep.number,
            episodeTitle: ep.title,
            imageBuffer: img.buffer,
            contentType: img.contentType
          };
        }
      }
    }

    throw new Error('Não foi possível obter um frame válido da Kitsu API no momento.');
  }
}

module.exports = new KitsuService();
