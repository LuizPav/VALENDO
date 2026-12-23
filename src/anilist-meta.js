const fs = require('fs');
const path = require('path');

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'anilist-anime-meta.json');
const CACHE_VERSION = 1;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const TARGET_PAGES = 10; // 10 * 50 = 500 top all-time popular TV/ONA anime
const PER_PAGE = 50;

const IMPORTANT_TAGS = new Set(['Shounen', 'Seinen', 'Shoujo', 'Josei', 'Isekai']);

const ANIME_META_QUERY = `
  query ($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        hasNextPage
      }
      media(sort: POPULARITY_DESC, type: ANIME, format_in: [TV, ONA], isAdult: false) {
        id
        popularity
        seasonYear
        startDate {
          year
        }
        title {
          romaji
          english
          native
        }
        synonyms
        genres
        tags {
          name
          rank
        }
      }
    }
  }
`;

function normalizeTitleKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class AniListMetaService {
  constructor() {
    this.entries = [];
    this.titleIndex = new Map(); // normalized title -> entry (highest popularity wins)
    this.isReady = false;
  }

  async init() {
    if (this._loadDiskCache()) {
      this._buildIndex();
      this.isReady = true;
      console.log(`[AniListMeta] Loaded ${this.entries.length} anime metadata records from cache.`);
      return;
    }

    console.log('[AniListMeta] Fetching anime genres, tags & popularity from AniList...');
    for (let page = 1; page <= TARGET_PAGES; page++) {
      try {
        const res = await fetch(ANILIST_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'User-Agent': 'AnimeQuiz/1.0'
          },
          body: JSON.stringify({
            query: ANIME_META_QUERY,
            variables: { page, perPage: PER_PAGE }
          })
        });

        if (res.status === 429) {
          const retry = Number(res.headers.get('retry-after')) || 3;
          await sleep(retry * 1000);
          page -= 1;
          continue;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const json = await res.json();
        const pageData = json.data?.Page;
        const nodes = Array.isArray(pageData?.media) ? pageData.media : [];
        if (nodes.length === 0) break;

        for (const m of nodes) {
          const parsed = this._parseMedia(m);
          if (parsed) this.entries.push(parsed);
        }

        if (!pageData?.pageInfo?.hasNextPage) break;
        if (page < TARGET_PAGES) await sleep(350);
      } catch (err) {
        console.warn(`[AniListMeta] Page ${page} error:`, err.message);
        break;
      }
    }

    if (this.entries.length > 0) {
      this._buildIndex();
      this._saveDiskCache();
      this.isReady = true;
      console.log(`[AniListMeta] Indexed ${this.entries.length} anime metadata records.`);
    }
  }

  _parseMedia(m) {
    if (!m || !m.id) return null;
    const year = Number(m.seasonYear || m.startDate?.year) || 0;
    const popularity = Number(m.popularity) || 0;

    const genres = new Set(Array.isArray(m.genres) ? m.genres : []);
    if (Array.isArray(m.tags)) {
      for (const t of m.tags) {
        if (t && IMPORTANT_TAGS.has(t.name) && (Number(t.rank) || 0) >= 40) {
          genres.add(t.name);
        }
      }
    }

    const titles = [];
    for (const t of [
      m.title?.english,
      m.title?.romaji,
      m.title?.native,
      ...(Array.isArray(m.synonyms) ? m.synonyms : [])
    ]) {
      if (typeof t === 'string' && t.trim()) titles.push(t.trim());
    }

    return {
      id: m.id,
      year,
      popularity,
      genres: Array.from(genres),
      titles
    };
  }

  _buildIndex() {
    this.titleIndex.clear();
    // Sort highest popularity first so Season 1 / flagship entry takes priority
    const sorted = [...this.entries].sort((a, b) => b.popularity - a.popularity);
    for (const entry of sorted) {
      for (const title of entry.titles) {
        const key = normalizeTitleKey(title);
        if (key && key.length >= 2 && !this.titleIndex.has(key)) {
          this.titleIndex.set(key, entry);
        }
      }
    }
  }

  findMatch(anime) {
    if (!this.isReady || !anime) return null;
    const candidates = [
      anime.canonicalTitle,
      anime.englishTitle,
      ...(Array.isArray(anime.aliases) ? anime.aliases : [])
    ];

    for (const name of candidates) {
      const key = normalizeTitleKey(name);
      if (key && this.titleIndex.has(key)) {
        return this.titleIndex.get(key);
      }
    }
    return null;
  }

  enrichCatalog(catalog) {
    if (!this.isReady || !Array.isArray(catalog)) return 0;
    let matched = 0;

    for (const anime of catalog) {
      const meta = this.findMatch(anime);
      if (!meta) continue;
      matched += 1;

      if (!anime.year && meta.year) {
        anime.year = meta.year;
      }

      if (meta.popularity > (anime.popularityScore || 0)) {
        anime.popularityScore = meta.popularity;
      }

      const genreSet = new Set(Array.isArray(anime.genres) ? anime.genres : []);
      for (const g of meta.genres) genreSet.add(g);
      anime.genres = Array.from(genreSet);

      // Merge romaji / english titles into aliases for better autocomplete matching
      const aliasSet = new Set((anime.aliases || []).map((a) => a.toLowerCase()));
      for (const t of meta.titles.slice(0, 4)) {
        if (!aliasSet.has(t.toLowerCase())) {
          aliasSet.add(t.toLowerCase());
          anime.aliases.push(t);
        }
      }
    }

    return matched;
  }

  _loadDiskCache() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return false;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (raw.version !== CACHE_VERSION) return false;
      if (!raw.updatedAt || Date.now() - raw.updatedAt > CACHE_TTL_MS) return false;
      if (!Array.isArray(raw.entries) || raw.entries.length < 50) return false;
      this.entries = raw.entries;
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
          entries: this.entries
        }),
        'utf8'
      );
    } catch (err) {
      console.warn('[AniListMeta] Failed to save cache:', err.message);
    }
  }
}

module.exports = new AniListMetaService();
