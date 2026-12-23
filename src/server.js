const path = require('path');
const http = require('http');
const { Readable } = require('stream');
const express = require('express');
const { Server } = require('socket.io');
const { loadEnv } = require('./env');

// Load .env before reading process.env
loadEnv();

const kitsu = require('./kitsu');
const TmdbService = require('./tmdb');
const anilist = require('./anilist');
const anilistMeta = require('./anilist-meta');
const openings = require('./openings');
const GameManager = require('./game');
const { normalizeFilters } = require('./filters');

const PORT = Number(process.env.PORT) || 3000;
const TMDB_API_KEY = (process.env.TMDB_API_KEY || '').trim();

let activeAnimeProvider = TMDB_API_KEY ? new TmdbService(TMDB_API_KEY) : kitsu;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingTimeout: 60000,
  pingInterval: 25000
});

process.on('unhandledRejection', (err) => {
  console.warn('[Server] Unhandled rejection:', err?.message || err);
});

const game = new GameManager(io, activeAnimeProvider, anilist, openings);

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// --- REST API Endpoints ---

app.get('/api/status', (_req, res) => {
  res.json({
    provider: activeAnimeProvider.providerName,
    tmdbConfigured: Boolean(TMDB_API_KEY),
    ready: activeAnimeProvider.isReady,
    catalogCount: activeAnimeProvider.catalog.length,
    loadingMore: activeAnimeProvider.isLoadingMore,
    charactersReady: anilist.isReady,
    characterCount: anilist.catalog.length,
    charactersLoadingMore: anilist.isLoadingMore,
    activeRooms: game.rooms.size,
    lastError: activeAnimeProvider.lastError
  });
});

app.get('/api/room/:code', (req, res) => {
  const preview = game.getRoomPreview(req.params.code);
  if (!preview) {
    return res.status(404).json({ exists: false });
  }
  res.json({ exists: true, ...preview });
});

app.get('/api/animes', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 150, 10), 400);
  const animes = activeAnimeProvider.getAutocompleteList(limit);
  res.json({
    provider: activeAnimeProvider.providerName,
    count: animes.length,
    animes
  });
});

app.get('/api/characters', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 200, 10), 500);
  const characters = anilist.getAutocompleteList(limit);
  res.json({
    provider: anilist.providerName,
    count: characters.length,
    characters
  });
});

app.get('/api/random-frame', async (req, res) => {
  try {
    const filters = normalizeFilters({
      minYear: req.query.minYear,
      genre: req.query.genre,
      popularityTier: req.query.popularity || req.query.popularityTier || 'all'
    });
    const round = await activeAnimeProvider.getRandomRound(filters);
    const token = game.storeFrame(round.imageBuffer, round.contentType, 180_000);
    res.json({
      provider: activeAnimeProvider.providerName,
      frameUrl: `/api/frame/${token}`,
      anime: {
        id: round.anime.id,
        canonicalTitle: round.anime.canonicalTitle,
        englishTitle: round.anime.englishTitle,
        year: round.anime.year || null,
        genres: round.anime.genres || [],
        aliases: round.anime.aliases,
        posterImage: round.anime.posterImage
      },
      seasonNumber: round.seasonNumber || null,
      episodeNumber: round.episodeNumber,
      episodeTitle: round.episodeTitle
    });
  } catch (err) {
    res.status(503).json({ error: err.message });
  }
});

app.get('/api/random-character', async (req, res) => {
  try {
    const filters = normalizeFilters({
      minYear: req.query.minYear,
      genre: req.query.genre,
      popularityTier: req.query.popularity || req.query.popularityTier || 'all'
    });
    const round = await anilist.getRandomRound(filters);
    const token = game.storeFrame(round.imageBuffer, round.contentType, 180_000);
    res.json({
      provider: anilist.providerName,
      frameUrl: `/api/frame/${token}`,
      character: {
        id: round.anime.id,
        name: round.anime.canonicalTitle,
        sourceAnime: round.sourceAnime,
        year: round.anime.year || null,
        genres: round.anime.genres || [],
        aliases: round.anime.aliases,
        favourites: round.favourites
      }
    });
  } catch (err) {
    res.status(503).json({ error: err.message });
  }
});

app.get('/api/random-opening', async (req, res) => {
  try {
    const filters = normalizeFilters({
      minYear: req.query.minYear,
      genre: req.query.genre,
      popularityTier: req.query.popularity || req.query.popularityTier || 'all'
    });
    const format = req.query.format === 'video' ? 'video' : 'audio';
    const round = await openings.getRandomRound(filters, new Set(), format);
    const token = game.storeMedia(
      round.mediaUrl,
      round.contentType,
      round.mediaFilename || null,
      180_000
    );
    res.json({
      provider: openings.providerName,
      format: round.openingFormat,
      maxDurationSec: round.maxDurationSec,
      mediaUrl: `/api/media/${token}`,
      anime: {
        id: round.anime.id,
        canonicalTitle: round.anime.canonicalTitle,
        englishTitle: round.anime.englishTitle,
        year: round.anime.year || null,
        genres: round.anime.genres || [],
        posterImage: round.anime.posterImage
      },
      songType: round.songType,
      songName: round.songName,
      songArtist: round.songArtist
    });
  } catch (err) {
    res.status(503).json({ error: err.message });
  }
});

const MEDIA_FALLBACK_MIRRORS = [
  'https://naedist.animemusicquiz.com',
  'https://eudist.animemusicquiz.com',
  'https://nawdist.animemusicquiz.com'
];

app.get('/api/media/:token', async (req, res) => {
  const fetchDest = req.headers['sec-fetch-dest'];
  const fetchMode = req.headers['sec-fetch-mode'];
  if (fetchDest === 'document' || fetchMode === 'navigate') {
    return res.status(403).send('Acesso direto à mídia bloqueado.');
  }

  const entry = game.getMedia(req.params.token);
  if (!entry) {
    return res.status(404).send('Mídia não encontrada ou expirada.');
  }

  const abortCtrl = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortCtrl.abort();
    }
  });

  const candidateUrls = [entry.upstreamUrl];
  if (entry.filename) {
    for (const mirror of MEDIA_FALLBACK_MIRRORS) {
      const candidate = `${mirror}/${entry.filename}`;
      if (!candidateUrls.includes(candidate)) candidateUrls.push(candidate);
    }
  }

  const upstreamHeaders = { 'User-Agent': 'AnimeQuiz/1.0' };
  if (req.headers.range) {
    upstreamHeaders.Range = req.headers.range;
  }

  let upstreamRes = null;
  for (const url of candidateUrls) {
    try {
      const attempt = await fetch(url, {
        headers: upstreamHeaders,
        signal: abortCtrl.signal
      });
      if (attempt.ok || attempt.status === 206) {
        upstreamRes = attempt;
        break;
      }
      // Drain failed response body to free socket
      await attempt.body?.cancel?.().catch(() => {});
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  if (!upstreamRes) {
    if (!res.headersSent) {
      return res.status(502).send('Falha ao carregar mídia da opening.');
    }
    return;
  }

  try {
    res.status(upstreamRes.status);
    res.setHeader('Content-Type', upstreamRes.headers.get('content-type') || entry.contentType);
    res.setHeader('Accept-Ranges', upstreamRes.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    const contentLength = upstreamRes.headers.get('content-length');
    const contentRange = upstreamRes.headers.get('content-range');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    if (contentRange) res.setHeader('Content-Range', contentRange);

    if (!upstreamRes.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(upstreamRes.body);
    nodeStream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    res.on('close', () => {
      if (!res.writableEnded) nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (err.name === 'AbortError') return;
    if (!res.headersSent) {
      res.status(502).send('Erro ao transmitir opening.');
    }
  }
});

app.get('/api/frame/:token', (req, res) => {
  // Block opening the image URL directly in a browser tab
  const fetchDest = req.headers['sec-fetch-dest'];
  const fetchMode = req.headers['sec-fetch-mode'];
  if (fetchDest === 'document' || fetchMode === 'navigate') {
    return res.status(403).send('Acesso direto à imagem bloqueado.');
  }

  const entry = game.getFrame(req.params.token);
  if (!entry) {
    return res.status(404).send('Imagem não encontrada ou expirada.');
  }
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.send(entry.buffer);
});

// --- Socket.IO Multiplayer Events ---

io.on('connection', (socket) => {
  socket.on('room:create', (payload, cb) => {
    try {
      const { room, player } = game.createRoom(socket, payload?.playerName);
      cb?.({ ok: true, code: room.code, playerId: socket.id, playerToken: player.token });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  socket.on('room:join', (payload, cb) => {
    try {
      const { room, player } = game.joinRoom(socket, payload?.roomCode, payload?.playerName);
      cb?.({ ok: true, code: room.code, playerId: socket.id, playerToken: player.token });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  socket.on('room:rejoin', (payload, cb) => {
    try {
      const { room, player } = game.rejoinRoom(socket, payload?.roomCode, payload?.playerToken);
      cb?.({ ok: true, code: room.code, playerId: socket.id, playerToken: player.token });
    } catch (err) {
      cb?.({ ok: false, error: err.message });
    }
  });

  socket.on('room:updateName', (payload) => {
    game.updatePlayerName(socket, payload?.playerName);
  });

  socket.on('room:leave', (_payload, cb) => {
    game.leaveRoom(socket);
    cb?.({ ok: true });
  });

  socket.on('room:updateSettings', (payload) => {
    game.updateSettings(socket, payload || {});
  });

  socket.on('game:start', () => {
    game.startGame(socket);
  });

  socket.on('game:guess', (payload) => {
    game.submitGuess(socket, payload);
  });

  socket.on('game:skip', () => {
    game.skipRound(socket);
  });

  socket.on('game:nextRound', () => {
    game.nextRound(socket);
  });

  socket.on('game:returnLobby', () => {
    game.returnToLobby(socket);
  });

  socket.on('disconnect', () => {
    game.handleDisconnect(socket);
  });
});

async function initAnimeProvider() {
  try {
    await activeAnimeProvider.init();
    if (!activeAnimeProvider.isReady && TMDB_API_KEY) {
      throw new Error(activeAnimeProvider.lastError || 'TMDb não retornou animes.');
    }
    console.log(
      `[Server] ${activeAnimeProvider.providerName} pronto com ${activeAnimeProvider.catalog.length} animes carregados.`
    );
  } catch (err) {
    console.error(`[Server] Falha ao inicializar ${activeAnimeProvider.providerName}:`, err.message);
    if (activeAnimeProvider !== kitsu) {
      console.log('[Server] Fazendo fallback automático para Kitsu API...');
      activeAnimeProvider = kitsu;
      game.setProvider(kitsu);
      try {
        await kitsu.init();
        console.log(`[Server] Kitsu fallback pronto com ${kitsu.catalog.length} animes.`);
      } catch (kErr) {
        console.error('[Server] Fallback Kitsu também falhou:', kErr.message);
      }
    }
  }
}

async function initCharacterProvider() {
  try {
    await anilist.init();
    console.log(`[Server] AniList pronto com ${anilist.catalog.length} personagens carregados.`);
  } catch (err) {
    console.error('[Server] Falha ao inicializar AniList:', err.message);
  }
}

async function initAnimeMeta() {
  try {
    await anilistMeta.init();
  } catch (err) {
    console.warn('[Server] Falha ao carregar metadados de gêneros AniList:', err.message);
  }
}

async function bootstrap() {
  server.listen(PORT, () => {
    console.log(`\n🚀 AnimeQuiz rodando em http://localhost:${PORT}`);
    console.log(
      TMDB_API_KEY
        ? '🎬 Modo Animes: TMDb API (.env detectado)'
        : '📺 Modo Animes: Kitsu API (adicione TMDB_API_KEY no .env para usar TMDb)'
    );
    console.log('🧙 Modo Personagens: AniList GraphQL API');
    console.log('🎵 Modo Openings: AnisongDB (Áudio MP3 / Vídeo WebM — máx. 30s)\n');
  });

  await Promise.all([initAnimeProvider(), initCharacterProvider(), initAnimeMeta()]);

  if (typeof activeAnimeProvider.enrichWithAniList === 'function') {
    activeAnimeProvider.enrichWithAniList(anilistMeta);
    // Re-broadcast active lobby rooms so filteredCount reflects newly enriched genres
    for (const room of game.rooms.values()) {
      game.broadcastRoomState(room);
    }
  }
}

bootstrap();
