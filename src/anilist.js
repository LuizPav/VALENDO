const fs = require('fs');
const path = require('path');
const { filterCatalogItems } = require('./filters');

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'anilist-characters.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CACHE_VERSION = 3;
const TARGET_CATALOG_SIZE = 500;
const PER_PAGE = 50;
const MAX_PAGES = 14;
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

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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
  }

  async init() {
    if (this._loadDiskCache()) {
      this.isReady = true;
      console.log(`[AniList] Loaded ${this.catalog.length} characters from local cache.`);
      if (this.catalog.length < TARGET_CATALOG_SIZE) {
        this._fetchRemainingInBackground();
      }
      return;
    }

    console.log('[AniList] Fetching initial anime characters via GraphQL...');
    await this._fetchUntilCount(150); // First 3 pages (~150 chars) for fast startup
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
      if (!Array.isArray(raw.catalog) || raw.catalog.length < 30) return false;

      this.catalog = raw.catalog;
      this.nextPageToFetch = Number(raw.nextPageToFetch) || Math.ceil(raw.catalog.length / PER_PAGE) + 1;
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
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({
          version: CACHE_VERSION,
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
        await this._fetchUntilCount(TARGET_CATALOG_SIZE);
        this._saveDiskCache();
        console.log(`[AniList] Character catalog expanded to ${this.catalog.length} characters.`);
      }
    } catch (err) {
      console.warn('[AniList] Background expansion error:', err.message);
    } finally {
      this.isLoadingMore = false;
    }
  }

  async _graphqlFetch(page) {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'AnimeQuiz/1.0'
      },
      body: JSON.stringify({
        query: CHARACTERS_QUERY,
        variables: { page, perPage: PER_PAGE }
      })
    });

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after')) || 3;
      await sleep(retryAfter * 1000);
      throw new Error('AniList rate limit (429)');
    }

    if (!res.ok) {
      throw new Error(`AniList HTTP ${res.status}`);
    }

    const json = await res.json();
    if (Array.isArray(json.errors) && json.errors.length > 0) {
      throw new Error(json.errors[0].message || 'AniList GraphQL error');
    }

    return json.data?.Page;
  }

  async _fetchUntilCount(targetCount) {
    const existingIds = new Set(this.catalog.map((c) => c.id));

    while (this.catalog.length < targetCount && this.nextPageToFetch <= MAX_PAGES) {
      const page = this.nextPageToFetch;
      this.nextPageToFetch += 1;

      try {
        const pageData = await this._graphqlFetch(page);
        const items = Array.isArray(pageData?.characters) ? pageData.characters : [];
        if (items.length === 0) break;

        for (const item of items) {
          const parsed = this._parseCharacter(item);
          if (parsed && !existingIds.has(parsed.id)) {
            existingIds.add(parsed.id);
            this.catalog.push(parsed);
          }
        }

        if (!pageData?.pageInfo?.hasNextPage) break;
        if (this.catalog.length < targetCount) {
          await sleep(400); // Gentle pacing to respect AniList rate limits
        }
      } catch (err) {
        this.lastError = err.message;
        console.error(`[AniList] Error fetching page=${page}:`, err.message);
        break;
      }
    }
  }

  _parseCharacter(item) {
    if (!item || !item.id) return null;
    const fullName = (item.name?.userPreferred || item.name?.full || '').trim();
    if (!fullName) return null;

    const imageUrl = (item.image?.large || '').trim();
    if (!imageUrl || !imageUrl.startsWith('http') || imageUrl.includes('default.jpg')) {
      return null;
    }

    const mediaNode = Array.isArray(item.media?.nodes) ? item.media.nodes[0] : null;
    const sourceAnime = (
      mediaNode?.title?.english ||
      mediaNode?.title?.romaji ||
      ''
    ).trim();

    // Only keep characters with an associated anime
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
      englishTitle: sourceAnime, // Displayed as disambiguation subtitle in dropdown & reveal
      sourceAnime,
      aliases, // Strictly character names/nicknames so players can't search by anime name
      year,
      genres: Array.from(genreSet),
      popularityScore: favourites,
      imageUrl,
      posterImage: imageUrl,
      favourites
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
        headers: { 'User-Agent': 'AnimeQuiz/1.0' }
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
