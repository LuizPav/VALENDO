const fs = require('fs');
const path = require('path');
const { filterCatalogItems, normalizeTitleKey } = require('./filters');

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const JIKAN_TOP_CHARS_ENDPOINT = 'https://api.jikan.moe/v4/top/characters';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'anilist-characters.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const JIKAN_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes so Render retries AniList promptly
const CACHE_VERSION = 3;
const TARGET_CATALOG_SIZE = 500;
const INITIAL_BATCH_SIZE = 150;
const PER_PAGE = 50;
const MAX_PAGES = 14;
const MAX_RETRIES = 4;
const PAGE_PACING_MS = 650;
const JIKAN_PAGES = 4;
const JIKAN_PACING_MS = 450;
const REQUEST_TIMEOUT_MS = 12000;
const RETRY_BOOT_DELAY_MS = 45_000;
const IMPORTANT_TAGS = new Set(['Shounen', 'Seinen', 'Shoujo', 'Josei', 'Isekai']);

const CHARACTERS_QUERY = `
  query ($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        hasNextPage
      }
      characters(sort: FAVOURITES_DESC) {
        id
        name {
          first
          middle
          last
          full
          userPreferred
          native
          alternative
        }
        image {
          large
        }
        favourites
        media(sort: POPULARITY_DESC, type: ANIME, perPage: 1) {
          nodes {
            seasonYear
            startDate {
              year
            }
            genres
            tags {
              name
              rank
            }
            title {
              romaji
              english
            }
          }
        }
      }
    }
  }
`;

const ANIME_CHARACTERS_QUERY = `
  query ($search: String) {
    Media(search: $search, type: ANIME) {
      title { english romaji }
      seasonYear
      startDate { year }
      genres
      tags { name rank }
      characters(sort: FAVOURITES_DESC, perPage: 25) {
        nodes {
          id
          name { first middle last full userPreferred native alternative }
          image { large }
          favourites
        }
      }
    }
  }
`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getRetryDelayMs(res, attempt) {
  const retryHeader = Number(res?.headers?.get?.('retry-after'));
  if (Number.isFinite(retryHeader) && retryHeader > 0) {
    return Math.min(15, Math.max(1, retryHeader)) * 1000;
  }
  const backoffTable = [2000, 4000, 8000, 12000];
  return backoffTable[Math.min(attempt, backoffTable.length - 1)];
}

class AniListCharacterService {
  constructor() {
    this.providerName = 'AniList';
    this.catalog = [];
    this.invalidIds = new Set();
    this.nextPageToFetch = 1;
    this.isReady = false;
    this.isLoadingMore = false;
    this.lastError = null;
    this._initPromise = null;
    this._retryTimer = null;
    this._usingFallback = false;
    this._fetchedAnimeNames = new Set();
  }

  _characterKey(char) {
    if (!char) return '';
    const nameKey = normalizeTitleKey(char.canonicalTitle);
    const animeKey = normalizeTitleKey(char.sourceAnime || '');
    return `${nameKey}|${animeKey}`;
  }

  _deduplicateCatalog() {
    const byId = new Map();
    const byCharKey = new Map();

    for (const item of this.catalog) {
      if (!item || !item.id || !item.canonicalTitle) continue;
      const score = Number(item.favourites ?? item.popularityScore) || 0;

      const existingById = byId.get(item.id);
      if (existingById) {
        const existingScore = Number(existingById.favourites ?? existingById.popularityScore) || 0;
        if (score <= existingScore) continue;
      }

      const key = this._characterKey(item);
      const existingByKey = key ? byCharKey.get(key) : null;
      if (existingByKey && existingByKey.id !== item.id) {
        const existingScore = Number(existingByKey.favourites ?? existingByKey.popularityScore) || 0;
        if (score <= existingScore) continue;
        byId.delete(existingByKey.id);
      }

      byId.set(item.id, item);
      if (key) byCharKey.set(key, item);
    }

    this.catalog = Array.from(byId.values());
  }

  async init(deferBackground = false) {
    if (this._initPromise) {
      return this._initPromise;
    }

    const run = async () => {
      if (this._loadDiskCache()) {
        this.isReady = this.catalog.length > 0;
        console.log(`[AniList] Loaded ${this.catalog.length} characters from local cache (source=${this._usingFallback ? 'jikan' : 'anilist'}).`);
        if (!deferBackground && this.catalog.length < TARGET_CATALOG_SIZE) {
          this._fetchRemainingInBackground();
        }
        return;
      }

      console.log('[AniList] Fetching initial anime characters via GraphQL...');
      await this._fetchUntilCount(INITIAL_BATCH_SIZE);

      if (this.catalog.length === 0) {
        console.warn('[AniList] Primary GraphQL returned 0 characters; attempting Jikan v4 fallback...');
        await this._fetchFromJikanFallback();
      }

      this._deduplicateCatalog();
      this.isReady = this.catalog.length > 0;

      if (this.isReady) {
        this._saveDiskCache();
        if (!deferBackground && this.catalog.length < TARGET_CATALOG_SIZE) {
          this._fetchRemainingInBackground();
        }
      } else {
        this._scheduleRetry();
      }
    };

    this._initPromise = run().finally(() => {
      this._initPromise = null;
    });

    return this._initPromise;
  }

  startBackgroundExpansion() {
    if (this.catalog.length < TARGET_CATALOG_SIZE) {
      this._fetchRemainingInBackground();
    }
  }

  _scheduleRetry() {
    if (this._retryTimer) return;
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (this.catalog.length === 0) {
        console.log('[AniList] Running scheduled recovery retry...');
        this.init(false).catch((err) => {
          console.warn('[AniList] Recovery retry error:', err.message);
        });
      }
    }, RETRY_BOOT_DELAY_MS);
    if (typeof this._retryTimer.unref === 'function') {
      this._retryTimer.unref();
    }
  }

  async ensureReady() {
    if (this.catalog.length > 0) {
      this.isReady = true;
      return true;
    }

    if (this._initPromise) {
      await this._initPromise;
      return this.catalog.length > 0;
    }

    await this.init(false);
    return this.catalog.length > 0;
  }

  _loadDiskCache() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return false;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (raw.version !== CACHE_VERSION) return false;
      const isFallback = raw.source === 'jikan';
      const maxAge = isFallback ? JIKAN_CACHE_TTL_MS : CACHE_TTL_MS;
      if (!raw.updatedAt || Date.now() - raw.updatedAt > maxAge) return false;
      if (!Array.isArray(raw.catalog) || raw.catalog.length < 30) return false;

      this.catalog = raw.catalog;
      this._usingFallback = isFallback;
      this._deduplicateCatalog();
      this.nextPageToFetch = Number(raw.nextPageToFetch) || (isFallback ? 1 : Math.ceil(this.catalog.length / PER_PAGE) + 1);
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
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({
          version: CACHE_VERSION,
          source: this._usingFallback ? 'jikan' : 'anilist',
          updatedAt: Date.now(),
          nextPageToFetch: this.nextPageToFetch,
          catalog: this.catalog
        }),
        'utf8'
      );
    } catch (err) {
      console.warn('[AniList] Failed to save disk cache:', err.message);
    }
  }

  async _fetchRemainingInBackground() {
    if (this.isLoadingMore) return;
    this.isLoadingMore = true;
    try {
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        const before = this.catalog.length;
        await this._fetchUntilCount(TARGET_CATALOG_SIZE);
        this._deduplicateCatalog();
        if (this.catalog.length > before) {
          this.isReady = true;
          this._saveDiskCache();
        }
        console.log(`[AniList] Character catalog expanded to ${this.catalog.length} characters.`);
      }
    } catch (err) {
      console.warn('[AniList] Background expansion error:', err.message);
    } finally {
      this.isLoadingMore = false;
    }
  }

  async _graphqlPost(query, variables = {}) {
    let lastErr = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      let res = null;
      try {
        res = await fetch(ANILIST_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'User-Agent': 'AnimeQuiz/1.0'
          },
          body: JSON.stringify({ query, variables }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
      } catch (err) {
        lastErr = err;
        if (attempt < MAX_RETRIES) {
          const delay = getRetryDelayMs(null, attempt);
          console.warn(`[AniList] Network error (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${Math.round(delay / 1000)}s:`, err.message);
          await sleep(delay);
          continue;
        }
        throw new Error(`AniList network error: ${err.message}`);
      }

      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        lastErr = new Error(`AniList HTTP ${res.status}`);
        if (attempt < MAX_RETRIES) {
          const delay = getRetryDelayMs(res, attempt);
          console.warn(`[AniList] HTTP ${res.status} (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${Math.round(delay / 1000)}s...`);
          await sleep(delay);
          continue;
        }
        throw new Error(res.status === 429 ? 'AniList rate limit (429)' : `AniList HTTP ${res.status}`);
      }

      if (!res.ok) {
        throw new Error(`AniList HTTP ${res.status}`);
      }

      const json = await res.json();
      if (Array.isArray(json.errors) && json.errors.length > 0) {
        const msg = json.errors[0].message || 'AniList GraphQL error';
        throw new Error(msg);
      }

      return json.data;
    }

    throw lastErr || new Error('AniList request failed');
  }

  async _graphqlFetch(page) {
    const data = await this._graphqlPost(CHARACTERS_QUERY, { page, perPage: PER_PAGE });
    return data?.Page;
  }

  async _fetchUntilCount(targetCount) {
    while (this.catalog.length < targetCount && this.nextPageToFetch <= MAX_PAGES) {
      const page = this.nextPageToFetch;

      try {
        const pageData = await this._graphqlFetch(page);
        this.nextPageToFetch += 1;

        const items = Array.isArray(pageData?.characters) ? pageData.characters : [];
        if (items.length === 0) break;

        let added = 0;
        for (const item of items) {
          const parsed = this._parseCharacter(item);
          if (parsed) {
            this.catalog.push(parsed);
            added += 1;
          }
        }

        if (added > 0) {
          this._usingFallback = false;
          this._deduplicateCatalog();
        }

        if (!pageData?.pageInfo?.hasNextPage) break;
        if (this.catalog.length < targetCount) {
          await sleep(PAGE_PACING_MS);
        }
      } catch (err) {
        this.lastError = err.message;
        console.error(`[AniList] Error fetching page=${page}:`, err.message);
        break;
      }
    }
  }

  async _fetchFromJikanFallback() {
    let loaded = 0;

    for (let page = 1; page <= JIKAN_PAGES; page++) {
      let json = null;
      for (let attempt = 0; attempt <= 2; attempt++) {
        try {
          const res = await fetch(`${JIKAN_TOP_CHARS_ENDPOINT}?page=${page}`, {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'AnimeQuiz/1.0'
            },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
          });

          if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
            if (attempt < 2) {
              await sleep(getRetryDelayMs(res, attempt));
              continue;
            }
            throw new Error(`Jikan HTTP ${res.status}`);
          }

          if (!res.ok) {
            throw new Error(`Jikan HTTP ${res.status}`);
          }

          json = await res.json();
          break;
        } catch (err) {
          this.lastError = err.message;
          if (attempt === 2) {
            console.warn(`[AniList] Jikan fallback page=${page} error:`, err.message);
          } else {
            await sleep(1000 * (attempt + 1));
          }
        }
      }

      const items = Array.isArray(json?.data) ? json.data : [];
      if (items.length === 0) break;

      for (const item of items) {
        const parsed = this._parseJikanCharacter(item);
        if (parsed) {
          this.catalog.push(parsed);
          loaded += 1;
        }
      }

      if (page < JIKAN_PAGES) {
        await sleep(JIKAN_PACING_MS);
      }
    }

    if (loaded > 0) {
      this._usingFallback = true;
      this._deduplicateCatalog();
      console.log(`[AniList] Jikan v4 fallback loaded ${this.catalog.length} characters.`);
    }
    this.isReady = this.catalog.length > 0;
  }

  _parseJikanCharacter(item) {
    if (!item || !item.mal_id) return null;
    const fullName = String(item.name || '').trim();
    if (!fullName) return null;

    const imageUrl = String(
      item.images?.jpg?.image_url || item.images?.webp?.image_url || ''
    ).trim();
    if (
      !imageUrl ||
      !imageUrl.startsWith('http') ||
      imageUrl.includes('questionmark') ||
      imageUrl.includes('apple-touch-icon')
    ) {
      return null;
    }

    const sourceAnime = (
      Array.isArray(item.anime) && item.anime[0]?.anime?.title
        ? String(item.anime[0].anime.title)
        : 'Personagens Populares'
    ).trim() || 'Personagens Populares';

    const rawAliases = [
      fullName,
      ...(Array.isArray(item.nicknames) ? item.nicknames : []),
      item.name_kanji
    ];

    const seen = new Set();
    const aliases = [];
    for (const alias of rawAliases) {
      if (typeof alias !== 'string') continue;
      const clean = alias.trim();
      if (!clean || clean.length < 2) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        aliases.push(clean);
      }
    }

    const favourites = Number(item.favorites) || 0;

    return {
      id: `jikan-${item.mal_id}`,
      canonicalTitle: fullName,
      englishTitle: sourceAnime,
      sourceAnime,
      aliases,
      year: 0,
      genres: [],
      popularityScore: favourites,
      imageUrl,
      posterImage: imageUrl,
      favourites
    };
  }

  _buildCharacterRecord(item, mediaNode) {
    if (!item || !item.id) return null;
    const fullName = (item.name?.userPreferred || item.name?.full || '').trim();
    if (!fullName) return null;

    const imageUrl = (item.image?.large || '').trim();
    if (!imageUrl || !imageUrl.startsWith('http') || imageUrl.includes('default.jpg')) {
      return null;
    }

    const sourceAnime = (
      mediaNode?.title?.english ||
      mediaNode?.title?.romaji ||
      ''
    ).trim();

    if (!sourceAnime) return null;

    const reversedOrder = [item.name?.last, item.name?.middle, item.name?.first]
      .filter((s) => typeof s === 'string' && s.trim())
      .join(' ')
      .trim();
    const fullWithMiddle = [item.name?.first, item.name?.middle, item.name?.last]
      .filter((s) => typeof s === 'string' && s.trim())
      .join(' ')
      .trim();

    const rawAliases = [
      fullName,
      item.name?.full,
      fullWithMiddle,
      reversedOrder,
      ...(Array.isArray(item.name?.alternative) ? item.name.alternative : []),
      item.name?.native
    ];

    const seen = new Set();
    const aliases = [];
    for (const alias of rawAliases) {
      if (typeof alias !== 'string') continue;
      const clean = alias.trim();
      if (!clean || clean.length < 2) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        aliases.push(clean);
      }
    }

    const year = Number(mediaNode?.seasonYear || mediaNode?.startDate?.year) || 0;
    const genreSet = new Set(Array.isArray(mediaNode?.genres) ? mediaNode.genres : []);
    if (Array.isArray(mediaNode?.tags)) {
      for (const t of mediaNode.tags) {
        if (t && IMPORTANT_TAGS.has(t.name) && (Number(t.rank) || 0) >= 40) {
          genreSet.add(t.name);
        }
      }
    }
    const favourites = Number(item.favourites) || 0;

    return {
      id: String(item.id),
      canonicalTitle: fullName,
      englishTitle: sourceAnime,
      sourceAnime,
      aliases,
      year,
      genres: Array.from(genreSet),
      popularityScore: favourites,
      imageUrl,
      posterImage: imageUrl,
      favourites
    };
  }

  _parseCharacter(item) {
    if (!item || !item.id) return null;
    const mediaNode = Array.isArray(item.media?.nodes) ? item.media.nodes[0] : null;
    return this._buildCharacterRecord(item, mediaNode);
  }

  getAvailableAnimes() {
    const counts = new Map();
    for (const c of this.catalog) {
      if (!c || this.invalidIds.has(c.id)) continue;
      const name = String(c.sourceAnime || '').trim();
      if (!name || name === 'Personagens Populares') continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }

    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  async fetchCharactersForAnime(animeTitle) {
    const cleanTitle = String(animeTitle || '').trim();
    if (!cleanTitle) return 0;

    try {
      const data = await this._graphqlPost(ANIME_CHARACTERS_QUERY, { search: cleanTitle });
      const mediaNode = data?.Media;
      const nodes = Array.isArray(mediaNode?.characters?.nodes) ? mediaNode.characters.nodes : [];
      if (!mediaNode || nodes.length === 0) return 0;

      const existingIds = new Set(this.catalog.map((c) => c.id));
      const existingKeys = new Set(this.catalog.map((c) => this._characterKey(c)));
      let added = 0;

      for (const node of nodes) {
        const parsed = this._buildCharacterRecord(node, mediaNode);
        if (!parsed) continue;
        const key = this._characterKey(parsed);
        if (existingIds.has(parsed.id) || existingKeys.has(key)) continue;

        existingIds.add(parsed.id);
        existingKeys.add(key);
        this.catalog.push(parsed);
        added += 1;
      }

      if (added > 0) {
        this._deduplicateCatalog();
        this.isReady = this.catalog.length > 0;
        this._saveDiskCache();
      }
      return added;
    } catch (err) {
      this.lastError = err.message;
      console.warn(`[AniList] fetchCharactersForAnime("${cleanTitle}") error:`, err.message);
      return 0;
    }
  }

  async ensureAnimesLoaded(animeNames = []) {
    if (!Array.isArray(animeNames) || animeNames.length === 0) {
      return { loaded: [], available: this.getAvailableAnimes() };
    }

    const countsByKey = new Map();
    for (const c of this.catalog) {
      if (!c || this.invalidIds.has(c.id)) continue;
      const key = normalizeTitleKey(c.sourceAnime || '');
      if (!key) continue;
      countsByKey.set(key, (countsByKey.get(key) || 0) + 1);
    }

    const uniqueNames = [];
    const seen = new Set();
    for (const raw of animeNames) {
      const clean = String(raw || '').trim();
      if (!clean) continue;
      const key = normalizeTitleKey(clean);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      uniqueNames.push({ name: clean, key });
    }

    const toFetch = uniqueNames
      .filter((entry) => (countsByKey.get(entry.key) || 0) < 8 && !this._fetchedAnimeNames.has(entry.key))
      .slice(0, 3);

    const loaded = [];
    for (let i = 0; i < toFetch.length; i++) {
      const entry = toFetch[i];
      this._fetchedAnimeNames.add(entry.key);
      const added = await this.fetchCharactersForAnime(entry.name);
      if (added > 0) {
        loaded.push(entry.name);
      }
      if (i < toFetch.length - 1) {
        await sleep(PAGE_PACING_MS);
      }
    }

    return {
      loaded,
      available: this.getAvailableAnimes()
    };
  }

  getPool(poolSize = 200) {
    const valid = this.catalog.filter((c) => !this.invalidIds.has(c.id));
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

  getAutocompleteList(poolSize = 200) {
    return this.getPool(poolSize).map((c) => ({
      id: c.id,
      canonicalTitle: c.canonicalTitle,
      englishTitle: c.englishTitle,
      aliases: c.aliases
    }));
  }

  async _downloadImage(url) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AnimeQuiz/1.0' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1500) return null;
      return { buffer: buf, contentType };
    } catch {
      return null;
    }
  }

  async getRandomRound(filtersOrPoolSize = {}, excludeIds = new Set()) {
    const pool = this.getFilteredPool(filtersOrPoolSize).filter((c) => !excludeIds.has(c.id));
    if (pool.length === 0) {
      throw new Error('Não há personagens suficientes disponíveis com os filtros escolhidos.');
    }

    const candidates = [...pool].sort(() => Math.random() - 0.5);
    const maxAttempts = Math.min(candidates.length, 10);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const char = candidates[attempt];
      const img = await this._downloadImage(char.imageUrl);
      if (img) {
        return {
          anime: char,
          sourceAnime: char.sourceAnime,
          favourites: char.favourites,
          seasonNumber: null,
          episodeNumber: null,
          episodeTitle: '',
          imageBuffer: img.buffer,
          contentType: img.contentType
        };
      }
      this.invalidIds.add(char.id);
    }

    throw new Error('Não foi possível baixar a imagem do personagem na AniList API.');
  }
}

module.exports = new AniListCharacterService();
