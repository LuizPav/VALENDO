const fs = require('fs');
const path = require('path');

const ANISONGDB_URL = 'https://anisongdb.com/api/search_request';
const MEDIA_MIRRORS = [
  'https://naedist.animemusicquiz.com',
  'https://eudist.animemusicquiz.com',
  'https://nawdist.animemusicquiz.com'
];

const CACHE_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(CACHE_DIR, 'openings-cache.json');
const CACHE_VERSION = 1;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

class OpeningService {
  constructor() {
    this.providerName = 'AnisongDB';
    this.animeProvider = null;
    this.openingsCache = new Map(); // animeId -> Array<{ songType, songName, songArtist, audioFile, videoFile, length }>
    this.invalidAnimeIds = new Set();
    this._loadDiskCache();
  }

  setAnimeProvider(provider) {
    this.animeProvider = provider;
  }

  get catalog() {
    return this.animeProvider ? this.animeProvider.catalog : [];
  }

  get isReady() {
    return Boolean(this.animeProvider && this.animeProvider.isReady);
  }

  getAutocompleteList(poolSize = 200) {
    if (!this.animeProvider) return [];
    return this.animeProvider.getAutocompleteList(poolSize);
  }

  getFilteredPool(filters = {}) {
    if (!this.animeProvider) return [];
    return this.animeProvider
      .getFilteredPool(filters)
      .filter((a) => !this.invalidAnimeIds.has(a.id));
  }

  getFilteredCount(filters = {}) {
    return this.getFilteredPool(filters).length;
  }

  _loadDiskCache() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (raw.version !== CACHE_VERSION) return;
      if (!raw.updatedAt || Date.now() - raw.updatedAt > CACHE_TTL_MS) return;
      if (raw.openings && typeof raw.openings === 'object') {
        for (const [id, list] of Object.entries(raw.openings)) {
          if (Array.isArray(list) && list.length > 0) {
            this.openingsCache.set(id, list);
          }
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  _saveDiskCache() {
    try {
      if (!fs.existsSync(CACHE_DIR)) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
      }
      const obj = {};
      for (const [id, list] of this.openingsCache.entries()) {
        obj[id] = list;
      }
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({
          version: CACHE_VERSION,
          updatedAt: Date.now(),
          openings: obj
        }),
        'utf8'
      );
    } catch (err) {
      console.warn('[Openings] Failed to save disk cache:', err.message);
    }
  }

  async _queryAnisongDb(searchTerm, partialMatch = false) {
    const res = await fetch(ANISONGDB_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'AnimeQuiz/1.0'
      },
      body: JSON.stringify({
        anime_search_filter: {
          search: searchTerm,
          partial_match: partialMatch
        },
        opening_filter: true,
        ending_filter: false,
        insert_filter: false
      })
    });

    if (!res.ok) {
      throw new Error(`AnisongDB HTTP ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  }

  _filterMatchingOpenings(rows, anime) {
    const aliasNorms = new Set(
      (anime.aliases || [anime.canonicalTitle])
        .map(normalizeTitle)
        .filter((s) => s.length >= 2)
    );
    const canonicalNorm = normalizeTitle(anime.canonicalTitle);

    const exactMatches = [];
    const looseMatches = [];
    const seenSongs = new Set();

    for (const row of rows) {
      if (!row || !String(row.songType || '').startsWith('Opening')) continue;
      if (row.isDub || row.isRebroadcast) continue;

      const audioFile = typeof row.audio === 'string' && row.audio.trim() ? row.audio.trim() : null;
      const videoFile =
        (typeof row.HQ === 'string' && row.HQ.trim() ? row.HQ.trim() : null) ||
        (typeof row.MQ === 'string' && row.MQ.trim() ? row.MQ.trim() : null);

      if (!audioFile || !videoFile) continue;

      const dedupeKey = `${row.songType}|${row.songName}|${row.songArtist}`.toLowerCase();
      if (seenSongs.has(dedupeKey)) continue;

      const rowNames = [
        row.animeENName,
        row.animeJPName,
        ...(Array.isArray(row.animeAltName) ? row.animeAltName : [])
      ]
        .map(normalizeTitle)
        .filter(Boolean);

      const isExact = rowNames.some((n) => aliasNorms.has(n));
      const isPrefix =
        canonicalNorm.length >= 4 &&
        rowNames.some(
          (n) =>
            n.startsWith(`${canonicalNorm} `) ||
            n === canonicalNorm ||
            canonicalNorm.startsWith(`${n} `)
        );

      const entry = {
        songType: row.songType,
        songName: (row.songName || 'Opening').trim(),
        songArtist: (row.songArtist || '').trim(),
        audioFile,
        videoFile,
        length: Number(row.songLength) || 90
      };

      if (isExact) {
        seenSongs.add(dedupeKey);
        exactMatches.push(entry);
      } else if (isPrefix) {
        seenSongs.add(dedupeKey);
        looseMatches.push(entry);
      }
    }

    return exactMatches.length > 0 ? exactMatches : looseMatches;
  }

  async _fetchOpeningsForAnime(anime) {
    const cached = this.openingsCache.get(anime.id);
    if (cached && cached.length > 0) return cached;

    try {
      // Try exact match on canonicalTitle first
      let rows = await this._queryAnisongDb(anime.canonicalTitle, false);
      let openings = this._filterMatchingOpenings(rows, anime);

      // Fallback to partial match if exact returned nothing (catches franchises with seasons like "Attack on Titan")
      if (openings.length === 0) {
        rows = await this._queryAnisongDb(anime.canonicalTitle, true);
        openings = this._filterMatchingOpenings(rows, anime);
      }

      if (openings.length > 0) {
        this.openingsCache.set(anime.id, openings);
        this._saveDiskCache();
        return openings;
      }
    } catch (err) {
      console.warn(`[Openings] Error searching "${anime.canonicalTitle}":`, err.message);
      return [];
    }

    this.invalidAnimeIds.add(anime.id);
    return [];
  }

  async _resolveReachableUrl(filename) {
    for (const base of MEDIA_MIRRORS) {
      const url = `${base}/${filename}`;
      try {
        const res = await fetch(url, {
          method: 'HEAD',
          headers: { 'User-Agent': 'AnimeQuiz/1.0' }
        });
        if (res.ok) {
          return {
            url,
            contentType:
              res.headers.get('content-type') ||
              (filename.endsWith('.mp3') ? 'audio/mpeg' : 'video/webm')
          };
        }
      } catch {
        // Try next mirror
      }
    }
    return null;
  }

  async getRandomRound(filtersOrPoolSize = {}, excludeIds = new Set(), openingFormat = 'audio') {
    if (!this.animeProvider) {
      throw new Error('Provedor de animes não inicializado.');
    }

    const pool = this.getFilteredPool(filtersOrPoolSize).filter((a) => !excludeIds.has(a.id));

    if (pool.length === 0) {
      throw new Error('Não há animes com openings suficientes disponíveis para esses filtros.');
    }

    const candidates = [...pool].sort(() => Math.random() - 0.5);
    const maxAttempts = Math.min(candidates.length, 12);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const anime = candidates[attempt];
      const openings = await this._fetchOpeningsForAnime(anime);
      if (openings.length === 0) continue;

      const shuffledOps = [...openings].sort(() => Math.random() - 0.5);
      for (const op of shuffledOps.slice(0, 3)) {
        const filename = openingFormat === 'video' ? op.videoFile : op.audioFile;
        const resolved = await this._resolveReachableUrl(filename);
        if (resolved) {
          const isVideo = openingFormat === 'video';
          const opLen = op.length || 90;
          let startOffsetSec = 0;
          if (isVideo && opLen >= 65) {
            const minOffset = 24;
            const maxOffset = Math.min(48, Math.floor(opLen - 32));
            startOffsetSec = minOffset + Math.floor(Math.random() * (maxOffset - minOffset + 1));
          }
          return {
            anime,
            openingFormat: isVideo ? 'video' : 'audio',
            mediaUrl: resolved.url,
            mediaFilename: filename,
            contentType: resolved.contentType,
            songType: op.songType,
            songName: op.songName,
            songArtist: op.songArtist,
            startOffsetSec,
            maxDurationSec: 30,
            seasonNumber: null,
            episodeNumber: null,
            episodeTitle: ''
          };
        }
      }
    }

    throw new Error('Não foi possível encontrar uma opening válida no momento.');
  }
}

module.exports = new OpeningService();
