'use strict';

const fs = require('fs');
const path = require('path');
const {
  DLE_THEMES,
  DLE_THEME_MAP,
  ONEPIECE_ENRICHMENT,
  chapterToOnePieceArc,
  OP_AFFILIATION_PT,
  OP_RACE_PT,
  NARUTO_NATURE_PT,
  debutToNarutoArc,
  POKEMON_TYPE_PT,
  POKEMON_COLOR_PT,
  POKEMON_HABITAT_PT,
  DB_RACE_PT,
  DB_AFFILIATION_PT,
  DB_PLANET_PT,
  GENRE_PT,
  GENDER_PT,
  STATUS_PT,
  AOT_ENRICHMENT,
  MHA_ENRICHMENT,
  BLACKCLOVER_ENRICHMENT,
  DEMONSLAYER_STYLE_MAP,
  GENERAL_ANIME_SOURCES
} = require('./dle-data');

const CACHE_FILE = path.join(__dirname, '..', 'data', 'dle-cache.json');
const CACHE_VERSION = 9;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const ANILIST_ENDPOINT = 'https://graphql.anilist.co';

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCase(str) {
  return String(str || '')
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function translateGender(raw) {
  const k = normalizeKey(raw);
  if (!k) return 'Desconhecido';
  if (k === 'male' || k === 'boy' || k === 'man' || k === 'homem' || k === 'masculino') return 'Homem';
  if (k === 'female' || k === 'girl' || k === 'woman' || k === 'mulher' || k === 'feminino') return 'Mulher';
  if (k.includes('non binary') || k.includes('other') || k.includes('outro')) return 'Outro';
  if (k.includes('genderless') || k.includes('none')) return 'Sem gênero';
  return GENDER_PT[k] || 'Desconhecido';
}

function translateStatus(raw, defaultValue = 'Desconhecido') {
  const k = normalizeKey(raw);
  if (!k) return defaultValue;
  if (k.includes('dead') || k.includes('deceased') || k.includes('mort')) return 'Morto';
  if (k.includes('alive') || k.includes('vivant') || k.includes('vivo')) return 'Vivo';
  if (k.includes('incapacit')) return 'Incapacitado';
  return STATUS_PT[k] || defaultValue;
}

function parseDragonBallKi(raw) {
  const s = String(raw || '').trim();
  if (!s || /unknown|desconhecido/i.test(s)) return null;
  const mults = {
    thousand: 1e3,
    million: 1e6,
    billion: 1e9,
    trillion: 1e12,
    quadrillion: 1e15,
    quintillion: 1e18,
    sextillion: 1e21,
    septillion: 1e24,
    octillion: 1e27,
    googolplex: 1e33
  };
  const m = s.match(/([\d.,]+)\s*([a-zA-Z]+)?/);
  if (!m) return null;
  const unit = (m[2] || '').toLowerCase();
  const hasUnit = Boolean(mults[unit]);
  let numStr = m[1];
  if (hasUnit) {
    numStr = numStr.replace(/,/g, '.');
    const parts = numStr.split('.');
    if (parts.length > 2) numStr = parts.slice(0, -1).join('') + '.' + parts[parts.length - 1];
  } else {
    numStr = numStr.replace(/[.,]/g, '');
  }
  const base = Number(numStr);
  if (!Number.isFinite(base)) return null;
  return base * (mults[unit] || 1);
}

function formatCompactNumber(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '?';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e24) return `${(val / 1e24).toFixed(1).replace(/\.0$/, '')}Sp`;
  if (abs >= 1e21) return `${(val / 1e21).toFixed(1).replace(/\.0$/, '')}Sx`;
  if (abs >= 1e18) return `${(val / 1e18).toFixed(1).replace(/\.0$/, '')}Qi`;
  if (abs >= 1e15) return `${(val / 1e15).toFixed(1).replace(/\.0$/, '')}Qa`;
  if (abs >= 1e12) return `${(val / 1e12).toFixed(1).replace(/\.0$/, '')}T`;
  if (abs >= 1e9) return `${(val / 1e9).toFixed(1).replace(/\.0$/, '')} bi`;
  if (abs >= 1e6) return `${(val / 1e6).toFixed(1).replace(/\.0$/, '')} mi`;
  if (abs >= 1e3) return `${(val / 1e3).toFixed(1).replace(/\.0$/, '')} mil`;
  return String(Math.round(val));
}

function formatBounty(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '?';
  if (val === 0) return 'Sem recompensa';
  return `฿ ${formatCompactNumber(val)}`;
}

function formatHeightMeters(cm) {
  if (cm === null || cm === undefined || !Number.isFinite(Number(cm))) return '?';
  const totalCm = Math.round(Number(cm));
  const meters = Math.floor(totalCm / 100);
  const rem = String(totalCm % 100).padStart(2, '0');
  return `${meters}m${rem}`;
}

function cleanArray(val, limit = 3) {
  const arr = Array.isArray(val) ? val : val ? [val] : [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const clean = String(raw || '')
      .replace(/\(.*?\)/g, '')
      .trim();
    if (!clean || clean === 'Unknown' || clean === 'None') continue;
    const key = normalizeKey(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

function formatValueForCell(val, col) {
  if (col.type === 'ordinal') {
    return val && typeof val === 'object' ? String(val.label || '?') : '?';
  }
  if (Array.isArray(val)) {
    return val.length > 0 ? val.join(', ') : 'Nenhum';
  }
  if (val === null || val === undefined || val === '') return '?';
  if (col.type === 'number') {
    if (col.format === 'bounty') return formatBounty(val);
    if (col.format === 'height_m') return formatHeightMeters(val);
    if (col.format === 'compact') return formatCompactNumber(val);
    if (col.prefix) return `${col.prefix}${val}`;
    if (col.unit) {
      const formatted = Number.isInteger(val) ? String(val) : Number(val.toFixed(1));
      return `${formatted}${col.unit}`;
    }
    return String(val);
  }
  return String(val);
}

async function fetchJsonWithTimeout(url, opts = {}, timeoutMs = 14000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Valendo/1.0 (multiplayer-dle)',
        ...(opts.headers || {})
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAniListMediaCharacters(mediaId, page = 1, perPage = 40) {
  const query = `
    query ($id: Int, $page: Int, $perPage: Int) {
      Media(id: $id, type: ANIME) {
        id
        title { romaji english }
        startDate { year }
        genres
        characters(sort: [FAVOURITES_DESC], page: $page, perPage: $perPage) {
          edges {
            role
            node {
              id
              name { full native alternative }
              image { large }
              gender
              favourites
            }
          }
        }
      }
    }
  `;
  const data = await fetchJsonWithTimeout(
    ANILIST_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: { id: mediaId, page, perPage } })
    },
    15000
  );
  return data?.data?.Media || null;
}

function invertJikanName(raw) {
  const s = String(raw || '').trim();
  if (!s.includes(',')) return s;
  const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.length === 2 ? `${parts[1]} ${parts[0]}` : s;
}

async function fetchJikanAnimeCharacters(malId) {
  const data = await fetchJsonWithTimeout(
    `https://api.jikan.moe/v4/anime/${malId}/characters`,
    {},
    12000
  );
  return Array.isArray(data?.data) ? data.data : [];
}

async function fetchAniListGeneralPage(page = 1, perPage = 25) {
  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: POPULARITY_DESC) {
          id
          title { romaji english }
          seasonYear
          genres
          studios(isMain: true) {
            nodes { name }
          }
          characters(sort: FAVOURITES_DESC, perPage: 10) {
            edges {
              role
              node {
                id
                name { full alternative }
                gender
                favourites
                image { large }
              }
            }
          }
        }
      }
    }
  `;
  const data = await fetchJsonWithTimeout(
    ANILIST_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: { page, perPage } })
    },
    16000
  );
  return data?.data?.Page?.media || [];
}

function findEnrichment(map, node) {
  const candidates = [
    node?.name?.full,
    ...(Array.isArray(node?.name?.alternative) ? node.name.alternative : [])
  ];
  for (const name of candidates) {
    const key = normalizeKey(name);
    if (key && map[key]) return map[key];
  }
  return null;
}

class DleService {
  constructor() {
    this.providerName = 'DLE Multi-API';
    this.themes = {}; // themeId -> { updatedAt, items: [] }
    this.loadingPromises = new Map();
    this.lastError = null;
    this.isReady = false;
    this.isLoadingMore = false;
  }

  _loadCache() {
    try {
      if (!fs.existsSync(CACHE_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
      if (!raw || raw.version !== CACHE_VERSION || typeof raw.themes !== 'object') {
        console.log('[DLE] Cache version upgraded — rebuilding themes.');
        return;
      }
      for (const t of DLE_THEMES) {
        const entry = raw.themes[t.id];
        if (entry && Array.isArray(entry.items) && entry.items.length > 0) {
          this.themes[t.id] = entry;
        }
      }
      this.isReady = Object.values(this.themes).some((e) => e.items.length > 0);
    } catch (err) {
      console.warn('[DLE] Failed to read disk cache:', err.message);
    }
  }

  _saveCache() {
    try {
      fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({ version: CACHE_VERSION, themes: this.themes }),
        'utf8'
      );
    } catch (err) {
      console.warn('[DLE] Failed to save disk cache:', err.message);
    }
  }

  init(deferBackground = true) {
    this._loadCache();
    const readyCount = Object.values(this.themes).filter((e) => e.items.length > 0).length;
    if (readyCount > 0) {
      console.log(`[DLE] Loaded ${readyCount}/${DLE_THEMES.length} themes from local cache.`);
    }

    const now = Date.now();
    const staleThemes = DLE_THEMES.filter((t) => {
      const entry = this.themes[t.id];
      return !entry || !entry.items.length || now - (entry.updatedAt || 0) > CACHE_TTL_MS;
    });

    if (staleThemes.length === 0) return Promise.resolve();

    const runAll = async () => {
      this.isLoadingMore = true;
      try {
        const nonAniList = staleThemes.filter(
          (t) => !['aot', 'mha', 'blackclover', 'general'].includes(t.id)
        );
        const aniListOnes = staleThemes.filter((t) =>
          ['aot', 'mha', 'blackclover', 'general'].includes(t.id)
        );
        await Promise.allSettled(nonAniList.map((t) => this.ensureThemeLoaded(t.id, true)));
        for (const t of aniListOnes) {
          await this.ensureThemeLoaded(t.id, true).catch(() => null);
          await new Promise((r) => setTimeout(r, 350));
        }
      } finally {
        this.isLoadingMore = false;
      }
    };

    if (deferBackground) {
      setTimeout(() => {
        runAll().catch((err) => console.warn('[DLE] Background load error:', err.message));
      }, 250);
      return Promise.resolve();
    }
    return runAll();
  }

  async ensureThemeLoaded(themeId = 'all', forceRefresh = false) {
    if (themeId === 'all' || !themeId) {
      const readyThemes = DLE_THEMES.filter((t) => (this.themes[t.id]?.items?.length || 0) >= 8);
      if (readyThemes.length >= 2 && !forceRefresh) return readyThemes.length;
      const results = await Promise.allSettled(
        DLE_THEMES.map((t) => this.ensureThemeLoaded(t.id, false))
      );
      return results.filter((r) => r.status === 'fulfilled' && r.value > 0).length;
    }

    const existing = this.themes[themeId];
    if (
      !forceRefresh &&
      existing &&
      Array.isArray(existing.items) &&
      existing.items.length >= 8 &&
      Date.now() - (existing.updatedAt || 0) < CACHE_TTL_MS
    ) {
      return existing.items.length;
    }

    if (this.loadingPromises.has(themeId)) {
      return this.loadingPromises.get(themeId);
    }

    const promise = (async () => {
      try {
        let items = [];
        switch (themeId) {
          case 'onepiece':
            items = await this._fetchOnePiece();
            break;
          case 'naruto':
            items = await this._fetchNaruto();
            break;
          case 'pokemon':
            items = await this._fetchPokemon();
            break;
          case 'dragonball':
            items = await this._fetchDragonBall();
            break;
          case 'demonslayer':
            items = await this._fetchDemonSlayer();
            break;
          case 'aot':
            items = await this._fetchAttackOnTitan();
            break;
          case 'mha':
            items = await this._fetchMyHeroAcademia();
            break;
          case 'blackclover':
            items = await this._fetchBlackClover();
            break;
          case 'general':
            items = await this._fetchGeneralAnime();
            break;
          default:
            return 0;
        }
        if (items.length > 0) {
          this.themes[themeId] = { updatedAt: Date.now(), items };
          this.isReady = true;
          this._saveCache();
          console.log(`[DLE] Theme "${themeId}" ready with ${items.length} characters.`);
          return items.length;
        }
        return this.themes[themeId]?.items?.length || 0;
      } catch (err) {
        this.lastError = `[${themeId}] ${err.message}`;
        console.warn(`[DLE] Failed to fetch theme "${themeId}":`, err.message);
        return this.themes[themeId]?.items?.length || 0;
      } finally {
        this.loadingPromises.delete(themeId);
      }
    })();

    this.loadingPromises.set(themeId, promise);
    return promise;
  }

  async _fetchOnePiece() {
    const base = 'https://www.onepieceapi.com/api/characters';
    const urls = [
      `${base}?hasDevilFruit=true&limit=100&page=1`,
      `${base}?hasDevilFruit=true&limit=100&page=2`,
      `${base}?haki=observation&limit=100&page=1`,
      `${base}?haki=observation&limit=100&page=2`,
      `${base}?haki=armament&limit=100&page=1`,
      `${base}?haki=armament&limit=100&page=2`,
      `${base}?haki=conqueror&limit=100&page=1`,
      `${base}?q=Nami&limit=5`,
      `${base}?q=Franky&limit=5`,
      `${base}?q=Vivi&limit=5`,
      `${base}?q=Arlong&limit=5`,
      `${base}?q=Kuro&limit=5`,
      `${base}?q=Zeff&limit=5`,
      `${base}?q=Perona&limit=5`,
      `${base}?q=Buggy&limit=5`
    ];
    const results = await Promise.allSettled(
      urls.map((u) => fetchJsonWithTimeout(u, {}, 15000))
    );

    const byId = new Map();
    for (const r of results) {
      if (r.status !== 'fulfilled' || !Array.isArray(r.value)) continue;
      for (const c of r.value) {
        if (c?.id && !byId.has(c.id)) byId.set(c.id, c);
      }
    }

    const HAKI_SLUG_PT = {
      observation: 'Observação',
      armament: 'Armamento',
      conqueror: 'Rei',
      conquerors: 'Rei'
    };

    const items = [];
    for (const c of byId.values()) {
      const name = String(c?.name?.en || c?.name?.romaji || '').trim();
      if (!name || c.canon === false || !c.image_url) continue;
      const heightNum = Number(c.height);
      const firstChapter = Number(c.first_chapter);
      if (!Number.isFinite(heightNum) || heightNum <= 0 || !Number.isFinite(firstChapter) || firstChapter <= 0) {
        continue;
      }
      const rawAffs = Array.isArray(c.affiliations) ? c.affiliations : [];
      const activeAffs = rawAffs.filter((a) => a.is_active);
      const chosenAffs = activeAffs.length > 0 ? activeAffs : rawAffs;
      const affNames = chosenAffs
        .map((a) => {
          const en = String(a?.name?.en || '').trim();
          if (!en) return '';
          return OP_AFFILIATION_PT[normalizeKey(en)] || en;
        })
        .filter(Boolean);
      const uniqueAffs = [...new Set(affNames)].slice(0, 2);
      if (uniqueAffs.length === 0) continue;

      const rawRaces = Array.isArray(c.races) ? c.races : [];
      let race = 'Humano';
      if (rawRaces.length > 0) {
        const slug = String(rawRaces[0]?.slug || '').toLowerCase();
        const en = String(rawRaces[0]?.name?.en || '').trim();
        race = OP_RACE_PT[slug] || OP_RACE_PT[normalizeKey(en)] || en || 'Humano';
      }

      const rawFruits = Array.isArray(c.devil_fruits) ? c.devil_fruits : [];
      const activeFruit = rawFruits.find((f) => f.is_active !== false) || rawFruits[0];
      let fruit = 'Nenhuma';
      if (activeFruit) {
        const ft = String(activeFruit.type || '').trim();
        const sub = String(activeFruit.sub_type || '').trim();
        if (/myth/i.test(sub) || /myth/i.test(ft)) fruit = 'Zoan Mítica';
        else if (/ancien/i.test(sub) || /ancien/i.test(ft)) fruit = 'Zoan Ancestral';
        else if (/paramecia/i.test(ft)) fruit = 'Paramecia';
        else if (/logia/i.test(ft)) fruit = 'Logia';
        else if (/zoan/i.test(ft)) fruit = 'Zoan';
        else if (ft && ft !== 'Unknown') fruit = ft;
      }

      const rawHaki = Array.isArray(c.haki) ? c.haki : [];
      const hakiList = [
        ...new Set(
          rawHaki
            .map((h) => {
              const slug = typeof h === 'string' ? h : h?.slug || h?.name?.en || '';
              return HAKI_SLUG_PT[String(slug).toLowerCase().replace(/\s*haki$/i, '').trim()];
            })
            .filter(Boolean)
        )
      ];
      const haki = hakiList.length > 0 ? hakiList : ['Nenhum'];

      const statusPt = translateStatus(c.status, 'Desconhecido');
      if (statusPt === 'Desconhecido') continue;

      const rawBounties = Array.isArray(c.bounties) ? c.bounties : [];
      const activeBountyObj = rawBounties.find((b) => b.is_active === true);
      const bounty = activeBountyObj
        ? Number(activeBountyObj.amount) || 0
        : rawBounties.length > 0
          ? Math.max(...rawBounties.map((b) => Number(b.amount) || 0))
          : 0;

      const aliases = [name];
      if (c?.name?.romaji && c.name.romaji !== name) aliases.push(c.name.romaji);
      if (c?.name?.jp) aliases.push(c.name.jp);

      items.push({
        id: `op:${c.id}`,
        canonicalTitle: name,
        englishTitle: uniqueAffs[0],
        aliases: [...new Set(aliases)],
        image: c.image_url,
        attrs: {
          affiliation: uniqueAffs,
          race,
          fruit,
          haki,
          bounty,
          height: Math.round(heightNum),
          firstArc: chapterToOnePieceArc(firstChapter),
          status: statusPt
        }
      });
    }
    return items;
  }

  async _fetchNaruto() {
    const pages = await Promise.allSettled([
      fetchJsonWithTimeout('https://dattebayo-api.onrender.com/characters?limit=120&page=1', {}, 15000),
      fetchJsonWithTimeout('https://dattebayo-api.onrender.com/characters?limit=120&page=2', {}, 15000),
      fetchJsonWithTimeout('https://dattebayo-api.onrender.com/characters?limit=120&page=3', {}, 15000)
    ]);
    const raw = pages.flatMap((p) => (p.status === 'fulfilled' ? p.value?.characters || [] : []));

    const parseHeightCm = (hObj) => {
      if (!hObj) return null;
      const pick =
        typeof hObj === 'string'
          ? hObj
          : hObj['Part II'] ||
            hObj['Blank Period'] ||
            hObj['Boruto'] ||
            hObj['Part I'] ||
            Object.values(hObj)[0] ||
            '';
      const nums = String(pick).match(/\d{2,3}(?:\.\d+)?/g);
      if (!nums || nums.length === 0) return null;
      const val = Math.round(Number(nums[nums.length - 1]));
      return Number.isFinite(val) && val >= 40 && val <= 400 ? val : null;
    };

    const parseRank = (c) => {
      const nr = c?.rank?.ninjaRank;
      const vals = [];
      if (typeof nr === 'string') vals.push(nr);
      else if (nr && typeof nr === 'object') {
        for (const v of Object.values(nr)) if (typeof v === 'string') vals.push(v);
      }
      const cls = Array.isArray(c?.personal?.classification)
        ? c.personal.classification
        : c?.personal?.classification
          ? [c.personal.classification]
          : [];
      const joined = [...vals, ...cls].join(' ');
      if (/\bkage\b/i.test(joined)) return 'Kage';
      if (/\bsannin\b/i.test(joined)) return 'Sannin';
      if (/\bs-?rank\b/i.test(joined)) return 'Rank S';
      if (/\bj[ōo]nin\b/i.test(joined)) return 'Jōnin';
      if (/\banbu\b/i.test(joined)) return 'ANBU';
      if (/\bch[ūu]nin\b/i.test(joined)) return 'Chūnin';
      if (/\bgenin\b/i.test(joined)) return 'Genin';
      if (/\bmissing-?nin\b/i.test(joined)) return 'Nukenin';
      if (/\bmedical-?nin\b/i.test(joined)) return 'Médico';
      if (/\bsamurai\b/i.test(joined)) return 'Samurai';
      if (vals.length > 0) return vals[vals.length - 1].replace(/\(.*?\)/g, '').trim();
      return 'Outro';
    };

    const items = [];
    const seen = new Set();

    for (const c of raw) {
      const name = String(c?.name || '').trim();
      const key = normalizeKey(name);
      if (!key || seen.has(key)) continue;
      const personal = c?.personal || {};
      const img = Array.isArray(c?.images) && c.images.length > 0 ? c.images[0] : '';
      const gender = translateGender(personal.sex);
      const debut = debutToNarutoArc(c?.debut);
      const height = parseHeightCm(personal.height);
      const affiliations = cleanArray(personal.affiliation, 2);
      if (!img || gender === 'Desconhecido' || !debut || !height || affiliations.length === 0) {
        continue;
      }

      const rawNatures = cleanArray(c?.natureType, 8);
      const natureList = [
        ...new Set(
          rawNatures
            .map((n) => {
              const cleaned = n
                .replace(/\s*Release\b/gi, '')
                .replace(/[–—]/g, '-')
                .trim();
              const k = normalizeKey(cleaned);
              return NARUTO_NATURE_PT[k] || cleaned;
            })
            .filter(Boolean)
        )
      ].slice(0, 4);

      seen.add(key);
      const clanRaw = Array.isArray(personal.clan) ? personal.clan[0] : personal.clan;
      const kekkei = cleanArray(personal.kekkeiGenkai, 2);
      const jinchuriki = personal.tailedBeast ? 'Sim' : 'Não';
      const rank = parseRank(c);
      const rawStatus = translateStatus(personal.status, 'Vivo');
      const status = rawStatus === 'Morto' ? 'Falecido' : rawStatus;

      items.push({
        id: `nar:${c.id}`,
        canonicalTitle: name,
        englishTitle: clanRaw ? `Clã ${clanRaw}` : affiliations[0],
        aliases: [name],
        image: img,
        attrs: {
          gender,
          affiliation: affiliations,
          clan: clanRaw ? String(clanRaw).trim() : 'Nenhum',
          kekkei: kekkei.length > 0 ? kekkei : ['Nenhuma'],
          natures: natureList.length > 0 ? natureList : ['Nenhuma'],
          jinchuriki,
          rank,
          debut,
          status,
          height
        },
        _score:
          (rank !== 'Outro' ? 2 : 0) +
          (natureList.length > 0 ? 2 : 0) +
          (clanRaw ? 1 : 0) +
          (kekkei.length > 0 ? 1 : 0) +
          (jinchuriki === 'Sim' ? 1 : 0)
      });
    }
    items.sort((a, b) => b._score - a._score);
    return items.slice(0, 160).map(({ _score, ...rest }) => rest);
  }

  async _fetchPokemon() {
    const query = `
      {
        pokemon(limit: 386, where: { id: { _lte: 386 } }, order_by: { id: asc }) {
          id
          name
          height
          weight
          pokemontypes { type { name } }
          pokemonabilities { ability { name } }
          pokemonspecy {
            generation_id
            pokemoncolor { name }
            pokemonhabitat { name }
            evolutionchain {
              pokemonspecies(order_by: { id: asc }) { id evolves_from_species_id }
            }
          }
        }
      }
    `;
    const data = await fetchJsonWithTimeout(
      'https://graphql.pokeapi.co/v1beta2',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      },
      16000
    );
    const list = data?.data?.pokemon || [];
    const items = [];
    for (const p of list) {
      const id = Number(p.id);
      if (!id) continue;
      const types = (p.pokemontypes || []).map((t) => {
        const key = String(t?.type?.name || '').toLowerCase();
        return POKEMON_TYPE_PT[key] || titleCase(key);
      });
      const colorRaw = String(p?.pokemonspecy?.pokemoncolor?.name || '').toLowerCase();
      const habitatRaw = String(p?.pokemonspecy?.pokemonhabitat?.name || '').toLowerCase();
      const habitat = POKEMON_HABITAT_PT[habitatRaw] || titleCase(habitatRaw);
      if (!habitat) continue;
      const abilities = [
        ...new Set(
          (p.pokemonabilities || [])
            .map((a) => titleCase(a?.ability?.name || ''))
            .filter(Boolean)
        )
      ];
      const chain = p?.pokemonspecy?.evolutionchain?.pokemonspecies || [];
      let stage = 1;
      const selfSpec = chain.find((s) => s.id === id);
      if (selfSpec?.evolves_from_species_id) {
        const parent = chain.find((s) => s.id === selfSpec.evolves_from_species_id);
        stage = parent?.evolves_from_species_id ? 3 : 2;
      }
      const niceName = titleCase(p.name);
      items.push({
        id: `pk:${id}`,
        canonicalTitle: niceName,
        englishTitle: `#${String(id).padStart(3, '0')} · Gen ${p?.pokemonspecy?.generation_id || 1}`,
        aliases: [niceName, p.name, String(id)],
        image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
        attrs: {
          type1: types[0] || 'Normal',
          type2: types[1] || 'Nenhum',
          generation: Number(p?.pokemonspecy?.generation_id) || 1,
          color: POKEMON_COLOR_PT[colorRaw] || titleCase(colorRaw) || 'Cinza',
          habitat,
          stage,
          height: Number(((Number(p.height) || 0) / 10).toFixed(1)),
          weight: Number(((Number(p.weight) || 0) / 10).toFixed(1)),
          abilities: abilities.length > 0 ? abilities : ['Nenhuma']
        }
      });
    }
    return items;
  }

  async _fetchDragonBall() {
    const data = await fetchJsonWithTimeout('https://dragonball-api.com/api/characters?limit=100', {}, 12000);
    const list = Array.isArray(data?.items) ? data.items : [];
    const candidates = list.filter((c) => {
      if (!c?.id || !c?.name || !c?.image) return false;
      const race = DB_RACE_PT[normalizeKey(c.race)] || c.race;
      const gender = translateGender(c.gender);
      const kiNum = parseDragonBallKi(c.ki);
      const maxKiNum = parseDragonBallKi(c.maxKi);
      return race && race !== 'Desconhecido' && gender !== 'Desconhecido' && kiNum !== null && maxKiNum !== null;
    });

    const items = [];
    const batchSize = 10;
    for (let i = 0; i < candidates.length; i += batchSize) {
      const slice = candidates.slice(i, i + batchSize);
      const details = await Promise.allSettled(
        slice.map((c) => fetchJsonWithTimeout(`https://dragonball-api.com/api/characters/${c.id}`, {}, 10000))
      );
      for (let j = 0; j < slice.length; j++) {
        const c = slice[j];
        const det = details[j].status === 'fulfilled' ? details[j].value : null;
        const rawPlanet = String(det?.originPlanet?.name || '').trim();
        const planetKey = normalizeKey(rawPlanet);
        if (!planetKey || planetKey === 'desconocido' || planetKey === 'unknown') continue;
        const planet = DB_PLANET_PT[planetKey] || rawPlanet;
        const raceKey = normalizeKey(c.race);
        const race = DB_RACE_PT[raceKey] || c.race;
        const affKey = normalizeKey(c.affiliation);
        const gender = translateGender(c.gender);
        const kiNum = parseDragonBallKi(det?.ki || c.ki);
        const maxKiNum = parseDragonBallKi(det?.maxKi || c.maxKi);
        if (kiNum === null || maxKiNum === null) continue;
        const transformations = Array.isArray(det?.transformations) ? det.transformations.length : 0;

        items.push({
          id: `db:${c.id}`,
          canonicalTitle: c.name,
          englishTitle: `${race} · ${planet}`,
          aliases: [c.name],
          image: c.image,
          attrs: {
            gender,
            race,
            affiliation: DB_AFFILIATION_PT[affKey] || c.affiliation || 'Outro',
            planet,
            ki: kiNum,
            maxKi: maxKiNum,
            transformations
          }
        });
      }
    }
    return items;
  }

  async _fetchDemonSlayer() {
    try {
      const data = await fetchJsonWithTimeout('https://www.demonslayer-api.com/api/v1/characters?limit=50', {}, 12000);
      const list = Array.isArray(data?.content) ? data.content : [];
      const items = [];
      for (const c of list) {
        if (!c?.name || !c?.img) continue;
        const key = normalizeKey(c.name);
        const mapped = DEMONSLAYER_STYLE_MAP[key];
        const raceRaw = normalizeKey(c.race);
        const race = raceRaw.includes('demon') ? 'Oni' : raceRaw.includes('human') ? 'Humano' : c.race || 'Humano';
        const affiliation = mapped?.affiliation || (race === 'Oni' ? 'Oni' : 'Esquadrão');
        const style = mapped?.style || (race === 'Oni' ? ['Arte Demoníaca'] : ['Respiração']);
        const ageNum = Number(c.age);
        if (!Number.isFinite(ageNum)) continue;
        items.push({
          id: `ds:${c.id}`,
          canonicalTitle: c.name,
          englishTitle: `${race} · ${affiliation}`,
          aliases: [c.name],
          image: c.img,
          attrs: {
            gender: translateGender(c.gender),
            race,
            affiliation,
            style,
            age: ageNum
          }
        });
      }
      if (items.length >= 10) return items;
    } catch (err) {
      console.warn('[DLE] demonslayer-api failed, trying Jikan fallback:', err.message);
    }

    // Jikan fallback for Demon Slayer (MAL 38000)
    const jikanChars = await fetchJikanAnimeCharacters(38000);
    const items = [];
    for (const entry of jikanChars) {
      const ch = entry?.character;
      const name = invertJikanName(ch?.name);
      const mapped = DEMONSLAYER_STYLE_MAP[normalizeKey(name)];
      const img = ch?.images?.jpg?.image_url || '';
      if (!mapped || !img) continue;
      items.push({
        id: `ds:mal:${ch.mal_id}`,
        canonicalTitle: name,
        englishTitle: mapped.affiliation,
        aliases: [name],
        image: img,
        attrs: {
          gender: 'Homem',
          race: /Oni|Lua/i.test(mapped.affiliation) ? 'Oni' : 'Humano',
          affiliation: mapped.affiliation,
          style: mapped.style,
          age: 16
        }
      });
    }
    return items;
  }

  async _fetchAttackOnTitan() {
    let edges = [];
    try {
      for (let page = 1; page <= 3; page++) {
        const media = await fetchAniListMediaCharacters(16498, page, 40);
        const pageEdges = media?.characters?.edges || [];
        edges.push(...pageEdges);
        if (pageEdges.length < 40) break;
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch (err) {
      console.warn('[DLE] AoT AniList failed, trying Jikan fallback:', err.message);
      const jikanChars = await fetchJikanAnimeCharacters(16498);
      edges = jikanChars.map((e) => ({
        node: {
          id: `mal:${e.character?.mal_id}`,
          name: { full: invertJikanName(e.character?.name), alternative: [] },
          image: { large: e.character?.images?.jpg?.image_url || '' }
        }
      }));
    }
    const items = [];
    const seen = new Set();
    for (const edge of edges) {
      const n = edge?.node;
      const name = String(n?.name?.full || '').trim();
      const key = normalizeKey(name);
      if (!key || seen.has(key) || !n?.image?.large) continue;
      const enrich = findEnrichment(AOT_ENRICHMENT, n);
      if (!enrich) continue;
      seen.add(key);

      items.push({
        id: `aot:${n.id}`,
        canonicalTitle: name,
        englishTitle: enrich.regiment[0] || 'Attack on Titan',
        aliases: [...new Set([name, ...(Array.isArray(n?.name?.alternative) ? n.name.alternative : [])].filter(Boolean))],
        image: n.image.large,
        attrs: {
          gender: enrich.gender,
          status: enrich.status,
          regiment: enrich.regiment,
          titan: enrich.titan,
          height: enrich.height,
          age: enrich.age
        }
      });
    }
    return items;
  }

  async _fetchMyHeroAcademia() {
    let edges = [];
    try {
      for (let page = 1; page <= 3; page++) {
        const media = await fetchAniListMediaCharacters(21459, page, 40);
        const pageEdges = media?.characters?.edges || [];
        edges.push(...pageEdges);
        if (pageEdges.length < 40) break;
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch (err) {
      console.warn('[DLE] MHA AniList failed, trying Jikan fallback:', err.message);
      const jikanChars = await fetchJikanAnimeCharacters(31964);
      edges = jikanChars.map((e) => ({
        node: {
          id: `mal:${e.character?.mal_id}`,
          name: { full: invertJikanName(e.character?.name), alternative: [] },
          image: { large: e.character?.images?.jpg?.image_url || '' }
        }
      }));
    }
    const items = [];
    const seen = new Set();
    for (const edge of edges) {
      const n = edge?.node;
      const name = String(n?.name?.full || '').trim();
      const key = normalizeKey(name);
      if (!key || seen.has(key) || !n?.image?.large) continue;
      const enrich = findEnrichment(MHA_ENRICHMENT, n);
      if (!enrich) continue;
      seen.add(key);

      items.push({
        id: `mha:${n.id}`,
        canonicalTitle: name,
        englishTitle: enrich.affiliation[0] || 'My Hero Academia',
        aliases: [...new Set([name, ...(Array.isArray(n?.name?.alternative) ? n.name.alternative : [])].filter(Boolean))],
        image: n.image.large,
        attrs: {
          gender: enrich.gender,
          affiliation: enrich.affiliation,
          quirkType: enrich.quirkType,
          height: enrich.height,
          age: enrich.age,
          status: enrich.status
        }
      });
    }
    return items;
  }

  async _fetchBlackClover() {
    let edges = [];
    try {
      for (let page = 1; page <= 4; page++) {
        const media = await fetchAniListMediaCharacters(97940, page, 25);
        const pageEdges = media?.characters?.edges || [];
        edges.push(...pageEdges);
        if (pageEdges.length < 25) break;
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch (err) {
      console.warn('[DLE] Black Clover AniList failed, trying Jikan fallback:', err.message);
      const jikanChars = await fetchJikanAnimeCharacters(34572);
      edges = jikanChars.map((e) => ({
        node: {
          id: `mal:${e.character?.mal_id}`,
          name: { full: invertJikanName(e.character?.name), alternative: [] },
          image: { large: e.character?.images?.jpg?.image_url || '' }
        }
      }));
    }
    const items = [];
    const seen = new Set();
    for (const edge of edges) {
      const n = edge?.node;
      const name = String(n?.name?.full || '').trim();
      const key = normalizeKey(name);
      if (!key || seen.has(key) || !n?.image?.large) continue;
      const enrich = findEnrichment(BLACKCLOVER_ENRICHMENT, n);
      if (!enrich) continue;
      seen.add(key);

      items.push({
        id: `bc:${n.id}`,
        canonicalTitle: name,
        englishTitle: enrich.squad[0] || 'Black Clover',
        aliases: [...new Set([name, ...(Array.isArray(n?.name?.alternative) ? n.name.alternative : [])].filter(Boolean))],
        image: n.image.large,
        attrs: {
          gender: enrich.gender,
          squad: enrich.squad,
          magic: enrich.magic,
          kingdom: enrich.kingdom,
          grimoire: enrich.grimoire,
          height: enrich.height,
          age: enrich.age
        }
      });
    }
    return items;
  }

  async _fetchGeneralAnime() {
    const items = [];
    const seenIds = new Set();
    for (let page = 1; page <= 2; page++) {
      let mediaList = [];
      try {
        mediaList = await fetchAniListGeneralPage(page, 25);
      } catch (err) {
        console.warn(`[DLE] general AniList page ${page} failed:`, err.message);
        await new Promise((r) => setTimeout(r, 700));
        try {
          mediaList = await fetchAniListGeneralPage(page, 25);
        } catch (err2) {
          console.warn(`[DLE] general AniList page ${page} retry failed:`, err2.message);
        }
      }
      for (const m of mediaList) {
        const animeTitle = String(m?.title?.english || m?.title?.romaji || '').trim();
        const studio = String(m?.studios?.nodes?.[0]?.name || '').trim();
        const year = Number(m?.seasonYear);
        if (!animeTitle || !studio || !Number.isFinite(year) || year < 1960) continue;
        const genres = (m?.genres || [])
          .slice(0, 3)
          .map((g) => GENRE_PT[g] || g);
        if (genres.length === 0) continue;
        for (const edge of m?.characters?.edges || []) {
          const n = edge?.node;
          if (!n?.id || seenIds.has(n.id) || !n?.image?.large) continue;
          const name = String(n?.name?.full || '').trim();
          const gender = translateGender(n?.gender);
          if (!name || gender === 'Desconhecido') continue;
          seenIds.add(n.id);
          const role = edge.role === 'MAIN' ? 'Principal' : 'Secundário';
          items.push({
            id: `gen:${n.id}`,
            canonicalTitle: name,
            englishTitle: animeTitle,
            aliases: [...new Set([name, ...(Array.isArray(n?.name?.alternative) ? n.name.alternative : [])].filter(Boolean))],
            image: n.image.large,
            attrs: {
              anime: animeTitle,
              studio,
              role,
              gender,
              genres,
              debutYear: year,
              favourites: Number(n?.favourites) || 0
            }
          });
        }
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    return items;
  }

  getThemesStatus() {
    return DLE_THEMES.map((t) => {
      const count = this.themes[t.id]?.items?.length || 0;
      return {
        id: t.id,
        label: t.label,
        shortLabel: t.shortLabel,
        count,
        ready: count >= 4
      };
    });
  }

  getFilteredCount(dleTheme = 'all') {
    if (!dleTheme || dleTheme === 'all') {
      return Object.values(this.themes).reduce((sum, e) => sum + (e.items?.length || 0), 0);
    }
    return this.themes[dleTheme]?.items?.length || 0;
  }

  getCatalogForTheme(themeId) {
    const items = this.themes[themeId]?.items || [];
    return items.map((c) => ({
      id: c.id,
      canonicalTitle: c.canonicalTitle,
      englishTitle: c.englishTitle,
      aliases: c.aliases,
      image: c.image || ''
    }));
  }

  getFullItemsForTheme(themeId) {
    return this.themes[themeId]?.items || [];
  }

  getThemeMeta(themeId) {
    return DLE_THEME_MAP.get(themeId) || DLE_THEMES[0];
  }

  getAutocompleteList() {
    return [];
  }

  async getRandomRound(dleTheme = 'all', usedIds = new Set(), lastTheme = null) {
    await this.ensureThemeLoaded(dleTheme);

    let chosenTheme = dleTheme;
    if (!chosenTheme || chosenTheme === 'all' || !DLE_THEME_MAP.has(chosenTheme)) {
      const ready = DLE_THEMES.filter((t) => (this.themes[t.id]?.items?.length || 0) >= 4);
      if (ready.length === 0) {
        throw new Error('Nenhum tema do Modo DLE está carregado no momento. Tente novamente em instantes.');
      }
      const candidates = ready.length > 1 ? ready.filter((t) => t.id !== lastTheme) : ready;
      chosenTheme = candidates[Math.floor(Math.random() * candidates.length)].id;
    }

    const pool = this.themes[chosenTheme]?.items || [];
    if (pool.length === 0) {
      throw new Error(`O tema "${this.getThemeMeta(chosenTheme).label}" não carregou personagens ainda.`);
    }

    let available = pool.filter((c) => !usedIds.has(c.id));
    if (available.length === 0) {
      available = pool;
    }
    const target = available[Math.floor(Math.random() * available.length)];
    usedIds.add(target.id);

    const meta = this.getThemeMeta(chosenTheme);
    return {
      mode: 'dle',
      dleTheme: chosenTheme,
      dleThemeLabel: meta.label,
      dleColumns: meta.columns,
      anime: target,
      themeCatalog: pool
    };
  }

  compareGuess(guessChar, targetChar, themeId) {
    const meta = this.getThemeMeta(themeId);
    const isExactMatch = guessChar.id === targetChar.id;
    const cells = meta.columns.map((col) => {
      const gv = guessChar.attrs?.[col.key];
      const tv = targetChar.attrs?.[col.key];
      const display = formatValueForCell(gv, col);

      if (col.type === 'ordinal') {
        const gRank = Number(gv?.rank);
        const tRank = Number(tv?.rank);
        if (!Number.isFinite(gRank) || !Number.isFinite(tRank)) {
          return { key: col.key, label: col.label, display, status: 'wrong', direction: null };
        }
        if (gRank === tRank) {
          return { key: col.key, label: col.label, display, status: 'correct', direction: null };
        }
        return {
          key: col.key,
          label: col.label,
          display,
          status: 'wrong',
          direction: tRank > gRank ? 'up' : 'down'
        };
      }

      if (col.type === 'number') {
        const gMissing = gv === null || gv === undefined || !Number.isFinite(Number(gv));
        const tMissing = tv === null || tv === undefined || !Number.isFinite(Number(tv));
        if (gMissing || tMissing) {
          return { key: col.key, label: col.label, display, status: 'wrong', direction: null };
        }
        const gn = Number(gv);
        const tn = Number(tv);
        if (gn === tn) {
          return { key: col.key, label: col.label, display, status: 'correct', direction: null };
        }
        return {
          key: col.key,
          label: col.label,
          display,
          status: 'wrong',
          direction: tn > gn ? 'up' : 'down'
        };
      }

      if (col.type === 'set') {
        const gArr = Array.isArray(gv) ? gv : gv ? [gv] : [];
        const tArr = Array.isArray(tv) ? tv : tv ? [tv] : [];
        const gKeys = gArr.map(normalizeKey).filter(Boolean);
        const tKeys = new Set(tArr.map(normalizeKey).filter(Boolean));
        const allMatch = gKeys.length === tKeys.size && gKeys.every((k) => tKeys.has(k));
        if (allMatch) {
          return { key: col.key, label: col.label, display, status: 'correct', direction: null };
        }
        const someMatch = gKeys.some((k) => tKeys.has(k));
        return {
          key: col.key,
          label: col.label,
          display,
          status: someMatch ? 'partial' : 'wrong',
          direction: null
        };
      }

      // exact
      const gk = normalizeKey(gv);
      const tk = normalizeKey(tv);
      if (!gk || !tk || gk === 'desconhecido' || tk === 'desconhecido') {
        return {
          key: col.key,
          label: col.label,
          display,
          status: isExactMatch ? 'correct' : 'wrong',
          direction: null
        };
      }
      return {
        key: col.key,
        label: col.label,
        display,
        status: gk === tk ? 'correct' : 'wrong',
        direction: null
      };
    });

    return {
      isExactMatch,
      character: {
        id: guessChar.id,
        name: guessChar.canonicalTitle,
        image: guessChar.image || ''
      },
      cells
    };
  }

  buildTargetReveal(targetChar, themeId) {
    const meta = this.getThemeMeta(themeId);
    return {
      id: targetChar.id,
      name: targetChar.canonicalTitle,
      image: targetChar.image || '',
      cells: meta.columns.map((col) => ({
        key: col.key,
        label: col.label,
        display: formatValueForCell(targetChar.attrs?.[col.key], col),
        status: 'correct',
        direction: null
      }))
    };
  }
}

module.exports = new DleService();
