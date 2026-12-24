const crypto = require('crypto');
const { normalizeFilters } = require('./filters');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 25_000; // 25s grace so quick refreshes keep score & slot
const HOST_TRANSFER_GRACE_MS = 10_000; // 10s grace before transferring host if others are connected
const REVEAL_CURTAIN_MS = 1_200; // 1.2s suspense animation before showing reveal
const DISCONNECT_ADVANCE_DELAY_MS = 3_000; // brief grace before advancing round if a player drops
const SPEED_POINTS = [10, 8, 6, 5]; // 5th+ correct player receives 4
const MAX_OVERTIME_ROUNDS = 10;
const ANIME_UNSUPPORTED_GENRES = new Set(['Crime']);
const SERIES_SUPPORTED_GENRES = new Set([
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Sci-Fi',
  'Fantasy',
  'Mystery',
  'Crime',
  'Thriller'
]);
const MOVIE_SUPPORTED_GENRES = new Set([
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Sci-Fi',
  'Romance',
  'Mystery',
  'Thriller',
  'Horror',
  'Crime'
]);
// High-contrast dark-rich avatar fills (>= 4.5:1 with #f4f1ea ink)
const AVATAR_COLORS = [
  '#be123c',
  '#1d4ed8',
  '#047857',
  '#b45309',
  '#6d28d9',
  '#0e7490',
  '#9d174d',
  '#334155'
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function generateRoomCode(existingRooms) {
  for (let i = 0; i < 100; i++) {
    let code = '';
    for (let c = 0; c < 4; c++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

class GameManager {
  constructor(
    io,
    animeProvider,
    characterProvider = null,
    openingProvider = null,
    seriesProvider = null,
    movieProvider = null
  ) {
    this.io = io;
    this.animeProvider = animeProvider;
    this.characterProvider = characterProvider;
    this.openingProvider = openingProvider;
    this.seriesProvider = seriesProvider;
    this.movieProvider = movieProvider;
    if (this.openingProvider) {
      this.openingProvider.setAnimeProvider(animeProvider);
    }
    this.rooms = new Map(); // code -> room
    this.frameStore = new Map(); // token -> { buffer, contentType, expiresAt }
    this.mediaStore = new Map(); // token -> { upstreamUrl, contentType, expiresAt }

    // Periodic cleanup of expired frame & media tokens
    setInterval(() => {
      const now = Date.now();
      for (const [token, entry] of this.frameStore.entries()) {
        if (entry.expiresAt <= now) {
          this.frameStore.delete(token);
        }
      }
      for (const [token, entry] of this.mediaStore.entries()) {
        if (entry.expiresAt <= now) {
          this.mediaStore.delete(token);
        }
      }
    }, 60_000).unref();
  }

  setProvider(provider) {
    this.animeProvider = provider;
    if (this.openingProvider) {
      this.openingProvider.setAnimeProvider(provider);
    }
  }

  getProviderForRoom(room) {
    if (room.settings.mode === 'character') {
      return this.characterProvider || null;
    }
    if (room.settings.mode === 'opening') {
      return this.openingProvider || null;
    }
    if (room.settings.mode === 'series') {
      return this.seriesProvider || null;
    }
    if (room.settings.mode === 'movie') {
      return this.movieProvider || null;
    }
    return this.animeProvider;
  }

  storeMedia(upstreamUrl, contentType, filename = null, ttlMs = 30 * 60 * 1000) {
    const token = crypto.randomBytes(16).toString('hex');
    this.mediaStore.set(token, {
      upstreamUrl,
      filename,
      contentType,
      expiresAt: Date.now() + ttlMs
    });
    return token;
  }

  deleteMedia(token) {
    if (token) this.mediaStore.delete(token);
  }

  getMedia(token) {
    const entry = this.mediaStore.get(token);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.mediaStore.delete(token);
      return null;
    }
    return entry;
  }

  storeFrame(buffer, contentType, ttlMs = 30 * 60 * 1000) {
    const token = crypto.randomBytes(16).toString('hex');
    this.frameStore.set(token, {
      buffer,
      contentType,
      expiresAt: Date.now() + ttlMs
    });
    return token;
  }

  deleteFrame(token) {
    if (token) this.frameStore.delete(token);
  }

  getFrame(token) {
    const entry = this.frameStore.get(token);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.frameStore.delete(token);
      return null;
    }
    return entry;
  }

  createRoom(socket, playerName) {
    const code = generateRoomCode(this.rooms);

    const room = {
      code,
      hostId: socket.id,
      status: 'lobby', // lobby | loading | playing | revealing | reveal | finished
      settings: {
        mode: 'anime', // 'anime' | 'character' | 'opening' | 'series' | 'movie'
        openingFormat: 'audio', // 'audio' | 'video'
        scoringMode: 'classic', // 'classic' | 'speed'
        rounds: 10, // 1..200
        roundTimeSec: 0, // 0 (no limit) or 10..120
        popularityTier: 'popular', // 'mainstream' | 'popular' | 'all' | 'underdog'
        genres: [], // string[] (empty = all)
        genre: 'all', // legacy compatibility ('all' or genres[0])
        minYear: 0, // 0 = any year, or 1960..2030
        characterAnimes: [] // string[] when mode === 'character'
      },
      players: new Map(),
      currentRound: 0,
      isOvertime: false,
      overtimeRound: 0,
      usedAnimeIds: new Set(),
      activeRound: null,
      nextRoundPromise: null,
      roundTimer: null,
      revealGraceTimer: null,
      disconnectCheckTimer: null,
      hostTransferTimer: null,
      finishTimer: null,
      finishEndsAt: null
    };

    const cleanName = this._sanitizeName(playerName, room);
    this.rooms.set(code, room);
    const player = this._addPlayer(room, socket, cleanName);
    return { room, player };
  }

  joinRoom(socket, roomCode, playerName) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error('Sala não encontrada. Verifique o código e tente novamente.');
    }
    if (room.players.size >= 16) {
      throw new Error('Esta sala já está cheia (máximo 16 jogadores).');
    }

    const cleanName = this._sanitizeName(playerName, room);
    if (this._isNicknameTaken(room, cleanName)) {
      throw new Error('Este apelido já está em uso nesta sala. Escolha outro apelido.');
    }
    const player = this._addPlayer(room, socket, cleanName);
    if (room.status !== 'lobby') {
      this.io.to(room.code).emit('feed:event', {
        type: 'info',
        text: `${player.name} entrou na partida!`
      });
    }
    return { room, player };
  }

  getRoomPreview(roomCode) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return null;
    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected !== false).length;
    return {
      code: room.code,
      status: room.status,
      mode: room.settings.mode,
      openingFormat: room.settings.openingFormat,
      currentRound: room.currentRound,
      totalRounds: room.settings.rounds,
      playerCount: connectedCount || room.players.size,
      isFull: room.players.size >= 16
    };
  }

  rejoinRoom(socket, roomCode, playerToken) {
    const code = String(roomCode || '').trim().toUpperCase();
    const token = String(playerToken || '').trim();
    const room = this.rooms.get(code);
    if (!room || !token) {
      throw new Error('Sessão expirada.');
    }

    let existingEntry = null;
    for (const [oldId, p] of room.players.entries()) {
      if (p.token === token) {
        existingEntry = { oldId, player: p };
        break;
      }
    }
    if (!existingEntry) {
      throw new Error('Sessão expirada.');
    }

    const { oldId, player } = existingEntry;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    if (room.disconnectCheckTimer) {
      clearTimeout(room.disconnectCheckTimer);
      room.disconnectCheckTimer = null;
    }

    // Detach any lingering previous socket so its delayed disconnect won't affect this player
    if (oldId !== socket.id) {
      const oldSocket = this.io.sockets.sockets.get(oldId);
      if (oldSocket) {
        oldSocket.data.roomCode = null;
        oldSocket.leave(room.code);
      }
    }

    room.players.delete(oldId);
    player.id = socket.id;
    player.connected = true;
    room.players.set(socket.id, player);

    if (room.hostId === oldId) {
      room.hostId = socket.id;
      if (room.hostTransferTimer) {
        clearTimeout(room.hostTransferTimer);
        room.hostTransferTimer = null;
      }
    }

    // Keep activeRound playerId references consistent across reconnects
    if (room.activeRound) {
      const lists = [
        room.activeRound.winners,
        room.activeRound.wrongGuesses,
        room.activeRound.skips,
        room.activeRound.timeouts
      ];
      for (const list of lists) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (item.playerId === oldId) item.playerId = socket.id;
        }
      }
    }

    socket.join(room.code);
    socket.data.roomCode = room.code;

    this.broadcastRoomState(room);
    this._syncPlayerMidGame(room, socket, player);
    return { room, player };
  }

  updatePlayerName(socket, newName) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Só é possível alterar o apelido no lobby.' };
    }
    const player = room.players.get(socket.id);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    const clean = String(newName || '').trim().slice(0, 20);
    if (!clean) {
      return { ok: false, error: 'Digite um apelido válido.' };
    }
    if (this._isNicknameTaken(room, clean, socket.id)) {
      return { ok: false, error: 'Este apelido já está em uso nesta sala.' };
    }
    player.name = clean;
    this.broadcastRoomState(room);
    return { ok: true, name: clean };
  }

  kickPlayer(socket, targetPlayerId) {
    const room = this._getHostRoom(socket);
    if (!room) {
      throw new Error('Apenas o anfitrião pode remover jogadores.');
    }
    const targetId = String(targetPlayerId || '');
    if (!targetId || targetId === socket.id) {
      throw new Error('Jogador inválido para remoção.');
    }
    const target = room.players.get(targetId);
    if (!target) {
      throw new Error('Jogador não encontrado na sala.');
    }

    const targetName = target.name;
    const targetSocket = this.io.sockets.sockets.get(targetId);
    if (targetSocket) {
      targetSocket.emit('room:kicked', {
        reason: 'Você foi removido da sala pelo anfitrião.'
      });
      targetSocket.leave(room.code);
      targetSocket.data.roomCode = null;
    }

    this._removePlayerNow(room, targetId);
    this.io.to(room.code).emit('feed:event', {
      type: 'info',
      text: `${targetName} foi removido da sala.`
    });

    return { ok: true, kickedName: targetName };
  }

  leaveRoom(socket) {
    const code = socket.data?.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;
    socket.leave(code);
    socket.data.roomCode = null;
    this._removePlayerNow(room, socket.id);
  }

  _isNicknameTaken(room, name, excludeId = null) {
    if (!room) return false;
    const targetNorm = normalizeText(name);
    if (!targetNorm) return false;
    for (const p of room.players.values()) {
      if (excludeId && p.id === excludeId) continue;
      if (normalizeText(p.name) === targetNorm) return true;
    }
    return false;
  }

  _sanitizeName(name, room = null) {
    const clean = String(name || '').trim().slice(0, 20);
    if (clean) return clean;
    for (let i = 0; i < 30; i++) {
      const candidate = `Jogador${Math.floor(100 + Math.random() * 900)}`;
      if (!room || !this._isNicknameTaken(room, candidate)) {
        return candidate;
      }
    }
    return `Jogador${Date.now().toString().slice(-4)}`;
  }

  _addPlayer(room, socket, name) {
    const color = AVATAR_COLORS[room.players.size % AVATAR_COLORS.length];
    const player = {
      id: socket.id,
      token: crypto.randomBytes(12).toString('hex'),
      name,
      color,
      score: 0,
      correctCount: 0,
      totalCorrectTimeMs: 0,
      connected: true,
      disconnectTimer: null,
      responseStatus: 'pending', // pending | correct | wrong | skipped
      guessText: '',
      guessTimeMs: null,
      lastPoints: 0
    };
    room.players.set(socket.id, player);
    socket.join(room.code);
    socket.data.roomCode = room.code;

    this.broadcastRoomState(room);
    this._syncPlayerMidGame(room, socket, player);
    return player;
  }

  _syncPlayerMidGame(room, socket, player) {
    if (room.status === 'lobby') return;
    const roomProvider = this.getProviderForRoom(room);

    // Always send full autocomplete catalog for any non-lobby state (including 'loading')
    socket.emit('game:catalog', {
      mode: room.settings.mode,
      animes: this._getFullAutocompleteList(roomProvider)
    });

    if (room.status === 'playing' && room.activeRound) {
      socket.emit('round:start', {
        ...this._publicRoundPayload(room),
        alreadyResponded: player.responseStatus !== 'pending'
      });
      if (player.responseStatus !== 'pending') {
        if (player.responseStatus === 'skipped') {
          socket.emit('guess:result', {
            status: 'skipped',
            points: 0,
            message: 'Você pulou esta rodada.'
          });
        } else if (room.settings.scoringMode === 'classic') {
          socket.emit('guess:result', {
            status: 'locked',
            hiddenVerdict: true,
            guessText: player.guessText,
            message: 'Palpite registrado! Aguardando os outros jogadores para revelar...'
          });
        } else {
          socket.emit('guess:result', {
            status: 'correct',
            locked: true,
            message: 'Você acertou! Aguardando o fim da rodada para revelar os pontos...'
          });
        }
      }
    } else if (room.status === 'revealing' && room.activeRound) {
      socket.emit('round:start', {
        ...this._publicRoundPayload(room),
        alreadyResponded: true
      });
      socket.emit('round:revealing', {
        durationMs: REVEAL_CURTAIN_MS,
        roundNumber: room.currentRound,
        totalRounds: room.settings.rounds,
        isOvertime: room.isOvertime
      });
    } else if (room.status === 'reveal' && room.activeRound) {
      socket.emit('round:reveal', this._revealPayload(room));
    } else if (room.status === 'finished') {
      socket.emit('game:finished', {
        ranking: this._getSortedPlayers(room, true),
        returnToLobbyInMs: room.finishEndsAt ? Math.max(0, room.finishEndsAt - Date.now()) : 0
      });
    }
  }

  handleDisconnect(socket) {
    const code = socket.data?.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room) return;

    const player = room.players.get(socket.id);
    if (!player) return;

    player.connected = false;
    this.broadcastRoomState(room);

    // Give refreshing/mobile users a generous grace window to reconnect without losing score
    player.disconnectTimer = setTimeout(() => {
      this._removePlayerNow(room, player.id);
    }, RECONNECT_GRACE_MS);

    // If the host disconnects while other connected players remain, transfer host after 10s
    // so the room never stalls on Reveal or Lobby (dropped host still keeps their 25s score slot)
    if (room.hostId === player.id) {
      const hasOtherConnected = Array.from(room.players.values()).some(
        (p) => p.id !== player.id && p.connected !== false
      );
      if (hasOtherConnected) {
        if (room.hostTransferTimer) clearTimeout(room.hostTransferTimer);
        const droppedHostId = player.id;
        room.hostTransferTimer = setTimeout(() => {
          room.hostTransferTimer = null;
          if (!this.rooms.has(room.code)) return;
          const currentHost = room.players.get(droppedHostId);
          if (room.hostId !== droppedHostId || (currentHost && currentHost.connected !== false)) {
            return;
          }
          const nextHost = Array.from(room.players.values()).find((p) => p.connected !== false);
          if (!nextHost) return;
          room.hostId = nextHost.id;
          this.broadcastRoomState(room);
          this.io.to(room.code).emit('feed:event', {
            type: 'info',
            text: `${nextHost.name} assumiu como anfitrião.`
          });
        }, HOST_TRANSFER_GRACE_MS);
      }
    }

    // If all remaining connected players already answered, advance after a short F5 grace delay
    if (room.status === 'playing') {
      if (room.disconnectCheckTimer) clearTimeout(room.disconnectCheckTimer);
      room.disconnectCheckTimer = setTimeout(() => {
        room.disconnectCheckTimer = null;
        if (this.rooms.has(room.code) && room.status === 'playing') {
          this._checkAllResponded(room);
        }
      }, DISCONNECT_ADVANCE_DELAY_MS);
    }
  }

  _removePlayerNow(room, playerId) {
    if (!this.rooms.has(room.code)) return;
    const player = room.players.get(playerId);
    if (!player) return;

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }

    room.players.delete(playerId);

    if (room.players.size === 0) {
      this._clearTimers(room);
      if (room.activeRound?.frameToken) {
        this.deleteFrame(room.activeRound.frameToken);
      }
      if (room.activeRound?.mediaToken) {
        this.deleteMedia(room.activeRound.mediaToken);
      }
      this.rooms.delete(room.code);
      return;
    }

    if (room.hostId === playerId) {
      const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
      const nextHost = connectedPlayers[0] || room.players.values().next().value;
      room.hostId = nextHost.id;
      this.io.to(room.code).emit('feed:event', {
        type: 'info',
        text: `${nextHost.name} agora é o anfitrião da sala.`
      });
    }

    this.broadcastRoomState(room);

    if (room.status === 'playing') {
      this._checkAllResponded(room);
    }
  }

  updateSettings(socket, updates) {
    const room = this._getHostRoom(socket);
    if (!room || room.status !== 'lobby') return;

    if (['anime', 'character', 'opening', 'series', 'movie'].includes(updates.mode)) {
      room.settings.mode = updates.mode;
    }
    if (['audio', 'video'].includes(updates.openingFormat)) {
      room.settings.openingFormat = updates.openingFormat;
    }
    if (['classic', 'speed'].includes(updates.scoringMode)) {
      room.settings.scoringMode = updates.scoringMode;
    }

    if (updates.rounds !== undefined) {
      const rounds = Math.floor(Number(updates.rounds));
      if (Number.isFinite(rounds) && rounds >= 1 && rounds <= 200) {
        room.settings.rounds = rounds;
      }
    }

    if (updates.roundTimeSec !== undefined) {
      const rt = Number(updates.roundTimeSec);
      if (!Number.isFinite(rt) || rt <= 0) {
        room.settings.roundTimeSec = 0;
      } else {
        room.settings.roundTimeSec = Math.min(120, Math.max(10, Math.floor(rt)));
      }
    }

    const filterInput = {
      minYear: updates.minYear !== undefined ? updates.minYear : room.settings.minYear,
      popularityTier:
        updates.popularityTier !== undefined ? updates.popularityTier : room.settings.popularityTier,
      characterAnimes:
        updates.characterAnimes !== undefined
          ? updates.characterAnimes
          : room.settings.characterAnimes
    };
    if (updates.genres !== undefined) {
      filterInput.genres = updates.genres;
    } else if (updates.genre !== undefined) {
      filterInput.genre = updates.genre;
    } else {
      filterInput.genres = room.settings.genres;
      filterInput.genre = room.settings.genre;
    }

    const normalized = normalizeFilters(filterInput);
    let genres = Array.isArray(normalized.genres)
      ? normalized.genres
      : normalized.genre && normalized.genre !== 'all'
        ? [normalized.genre]
        : [];

    if (room.settings.mode === 'series') {
      genres = genres.filter((g) => SERIES_SUPPORTED_GENRES.has(g));
    } else if (room.settings.mode === 'movie') {
      genres = genres.filter((g) => MOVIE_SUPPORTED_GENRES.has(g));
    } else {
      genres = genres.filter((g) => !ANIME_UNSUPPORTED_GENRES.has(g));
    }

    room.settings.minYear = normalized.minYear;
    room.settings.genres = genres;
    room.settings.genre = genres[0] || 'all';
    room.settings.popularityTier = normalized.popularityTier;
    room.settings.characterAnimes = Array.isArray(normalized.characterAnimes)
      ? normalized.characterAnimes
      : [];

    this.broadcastRoomState(room);
  }

  async startGame(socket) {
    const room = this._getHostRoom(socket);
    if (!room) return;
    if (room.status !== 'lobby' && room.status !== 'finished') return;

    this._clearTimers(room);
    if (room.activeRound?.frameToken) {
      this.deleteFrame(room.activeRound.frameToken);
    }
    if (room.activeRound?.mediaToken) {
      this.deleteMedia(room.activeRound.mediaToken);
    }

    room.status = 'loading';
    room.currentRound = 0;
    room.isOvertime = false;
    room.overtimeRound = 0;
    room.usedAnimeIds = new Set();
    room.activeRound = null;
    room.nextRoundPromise = null;
    room.finishEndsAt = null;

    for (const p of room.players.values()) {
      p.score = 0;
      p.correctCount = 0;
      p.totalCorrectTimeMs = 0;
      p.responseStatus = 'pending';
      p.guessText = '';
      p.guessTimeMs = null;
      p.lastPoints = 0;
    }

    const activeProv = this.getProviderForRoom(room);
    if (!activeProv) {
      room.status = 'lobby';
      this.broadcastRoomState(room);
      const modeMsg =
        room.settings.mode === 'series'
          ? 'Modo Séries indisponível neste servidor no momento.'
          : room.settings.mode === 'movie'
            ? 'Modo Filmes indisponível neste servidor no momento.'
            : 'Este modo está indisponível neste servidor no momento.';
      socket.emit('room:error', { message: modeMsg });
      return;
    }

    if (
      room.settings.mode === 'character' &&
      activeProv.catalog.length === 0 &&
      typeof activeProv.ensureReady === 'function'
    ) {
      try {
        await activeProv.ensureReady();
      } catch (err) {
        console.warn(`[Room ${room.code}] Failed to auto-recover character provider:`, err?.message || err);
      }
      if (!this.rooms.has(room.code)) return;
    }

    const filters = this._getRoomFilters(room);
    const drawPoolCount = activeProv.getFilteredCount
      ? activeProv.getFilteredCount(filters)
      : activeProv.getAutocompleteList(200).length;
    const autocompleteList = this._getFullAutocompleteList(activeProv);

    if (autocompleteList.length === 0) {
      room.status = 'lobby';
      this.broadcastRoomState(room);
      socket.emit('room:error', {
        message: `O catálogo (${activeProv.providerName}) ainda está carregando. Tente novamente em alguns segundos.`
      });
      return;
    }

    if (drawPoolCount === 0) {
      room.status = 'lobby';
      this.broadcastRoomState(room);
      socket.emit('room:error', {
        message: 'Nenhum item combina com os filtros escolhidos. Tente ajustar o gênero ou o ano mínimo.'
      });
      return;
    }

    if (room.settings.rounds > drawPoolCount) {
      room.settings.rounds = Math.min(room.settings.rounds, drawPoolCount);
      this.io.to(room.code).emit('feed:event', {
        type: 'info',
        text: `Rodadas ajustadas para ${room.settings.rounds} (limite do filtro).`
      });
    }

    this.io.to(room.code).emit('game:catalog', {
      mode: room.settings.mode,
      animes: autocompleteList
    });
    this.broadcastRoomState(room);

    await this._startNextRound(room);
  }

  async _startNextRound(room) {
    if (!this.rooms.has(room.code)) return;
    this._clearTimers(room);

    if (room.activeRound?.frameToken) {
      this.deleteFrame(room.activeRound.frameToken);
    }
    if (room.activeRound?.mediaToken) {
      this.deleteMedia(room.activeRound.mediaToken);
    }

    if (room.currentRound >= room.settings.rounds) {
      if (this._hasFirstPlaceTie(room) && room.overtimeRound < MAX_OVERTIME_ROUNDS) {
        room.isOvertime = true;
        room.overtimeRound += 1;
        this.io.to(room.code).emit('feed:event', {
          type: 'info',
          text: `Empate no 1º lugar! Rodada extra de desempate #${room.overtimeRound}!`
        });
      } else {
        this._finishGame(room);
        return;
      }
    }

    const activeProv = this.getProviderForRoom(room);
    if (!activeProv) {
      room.status = 'lobby';
      this.broadcastRoomState(room);
      this.io.to(room.code).emit('room:error', {
        message: 'Este modo está indisponível neste servidor no momento.'
      });
      return;
    }

    room.status = 'loading';
    this.broadcastRoomState(room);

    const filters = this._getRoomFilters(room);
    let roundData;
    try {
      if (room.nextRoundPromise) {
        roundData = await room.nextRoundPromise;
        room.nextRoundPromise = null;
      }
      if (!roundData) {
        roundData = await activeProv.getRandomRound(
          filters,
          room.usedAnimeIds,
          room.settings.openingFormat
        );
      }
    } catch (err) {
      console.error(`[Room ${room.code}] Failed to load round:`, err.message);
      room.status = 'lobby';
      this.broadcastRoomState(room);
      this.io.to(room.code).emit('room:error', {
        message: `Erro ao buscar mídia na ${activeProv.providerName} API. Tente iniciar novamente.`
      });
      return;
    }

    if (!this.rooms.has(room.code)) return;

    room.currentRound += 1;
    room.usedAnimeIds.add(roundData.anime.id);

    const isOpening = room.settings.mode === 'opening';
    const frameToken =
      !isOpening && roundData.imageBuffer
        ? this.storeFrame(roundData.imageBuffer, roundData.contentType)
        : null;
    const mediaToken =
      isOpening && roundData.mediaUrl
        ? this.storeMedia(roundData.mediaUrl, roundData.contentType, roundData.mediaFilename || null)
        : null;

    room.activeRound = {
      mode: room.settings.mode,
      openingFormat: roundData.openingFormat || room.settings.openingFormat || 'audio',
      anime: roundData.anime,
      sourceAnime: roundData.sourceAnime || '',
      favourites: roundData.favourites || 0,
      songType: roundData.songType || '',
      songName: roundData.songName || '',
      songArtist: roundData.songArtist || '',
      maxDurationSec: roundData.maxDurationSec || 30,
      startOffsetSec: roundData.startOffsetSec || 0,
      releaseYear: roundData.releaseYear || roundData.anime?.year || null,
      seasonNumber: roundData.seasonNumber || null,
      episodeNumber: roundData.episodeNumber,
      episodeTitle: roundData.episodeTitle,
      frameToken,
      mediaToken,
      startedAt: Date.now(),
      endsAt: null,
      winners: [], // players who guessed correctly in order of speed
      wrongGuesses: [], // players who guessed wrong
      skips: [], // players who skipped
      timeouts: [] // players who timed out
    };

    if (room.settings.roundTimeSec > 0) {
      room.activeRound.endsAt = Date.now() + room.settings.roundTimeSec * 1000;
      room.roundTimer = setTimeout(
        () => this._triggerRoundReveal(room, true),
        room.settings.roundTimeSec * 1000
      );
    }

    for (const p of room.players.values()) {
      p.responseStatus = 'pending';
      p.guessText = '';
      p.guessTimeMs = null;
      p.lastPoints = 0;
    }

    room.status = 'playing';
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('round:start', this._publicRoundPayload(room));

    // Pre-fetch next round in the background
    if (room.currentRound < room.settings.rounds) {
      room.nextRoundPromise = activeProv
        .getRandomRound(filters, room.usedAnimeIds, room.settings.openingFormat)
        .catch(() => null);
    }
  }

  submitGuess(socket, payload) {
    const code = socket.data?.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) return;

    const player = room.players.get(socket.id);
    if (!player || player.responseStatus !== 'pending') return;

    const target = room.activeRound.anime;
    const animeId = payload?.animeId ? String(payload.animeId) : '';
    const rawGuessText = String(payload?.guessText || '').trim();
    const guessNorm = normalizeText(rawGuessText);

    if (!animeId && !guessNorm) return;

    let isCorrect = false;
    if (animeId && animeId === target.id) {
      isCorrect = true;
    } else if (guessNorm) {
      const normalizedAliases = target.aliases.map(normalizeText);
      if (normalizedAliases.includes(guessNorm)) {
        isCorrect = true;
      }
    }

    const elapsedMs = Math.max(100, Date.now() - room.activeRound.startedAt);
    const scoringMode = room.settings.scoringMode || 'classic';

    if (scoringMode === 'speed') {
      if (isCorrect) {
        const points = SPEED_POINTS[room.activeRound.winners.length] ?? 4;
        const isFirst = room.activeRound.winners.length === 0;

        player.guessTimeMs = elapsedMs;
        player.guessText = rawGuessText;
        player.responseStatus = 'correct';
        player.lastPoints = points;
        player.score += points;
        player.correctCount += 1;
        player.totalCorrectTimeMs += elapsedMs;

        room.activeRound.winners.push({
          playerId: player.id,
          playerName: player.name,
          color: player.color,
          points,
          timeMs: elapsedMs,
          isFirst
        });
        room.activeRound.wrongGuesses = room.activeRound.wrongGuesses.filter(
          (w) => w.playerId !== player.id
        );

        socket.emit('guess:result', {
          status: 'correct',
          locked: true,
          message: 'Você acertou! Aguardando o fim da rodada para revelar os pontos...'
        });

        this.broadcastRoomState(room);
        this._checkAllResponded(room);
      } else {
        const existingWrong = room.activeRound.wrongGuesses.find((w) => w.playerId === player.id);
        if (existingWrong) {
          existingWrong.guessText = rawGuessText;
          existingWrong.timeMs = elapsedMs;
        } else {
          room.activeRound.wrongGuesses.push({
            playerId: player.id,
            playerName: player.name,
            guessText: rawGuessText,
            timeMs: elapsedMs
          });
        }

        socket.emit('guess:result', {
          status: 'retry',
          points: 0,
          guessText: rawGuessText,
          message: 'Não é esse! Tente novamente.'
        });
      }
      return;
    }

    // Classic mode: single attempt with hidden verdict until reveal
    player.guessTimeMs = elapsedMs;
    player.guessText = rawGuessText;

    if (isCorrect) {
      const isFirst = room.activeRound.winners.length === 0;
      const points = isFirst ? 1 : 0;

      player.responseStatus = 'correct';
      player.lastPoints = points;
      player.score += points;
      player.correctCount += 1;
      player.totalCorrectTimeMs += elapsedMs;

      room.activeRound.winners.push({
        playerId: player.id,
        playerName: player.name,
        color: player.color,
        points,
        timeMs: elapsedMs,
        isFirst
      });
    } else {
      player.responseStatus = 'wrong';
      player.lastPoints = 0;

      room.activeRound.wrongGuesses.push({
        playerId: player.id,
        playerName: player.name,
        guessText: rawGuessText,
        timeMs: elapsedMs
      });
    }

    socket.emit('guess:result', {
      status: 'locked',
      hiddenVerdict: true,
      guessText: rawGuessText,
      message: 'Palpite registrado! Aguardando os outros jogadores para revelar...'
    });

    this.broadcastRoomState(room);
    this._checkAllResponded(room);
  }

  skipRound(socket) {
    const code = socket.data?.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) return;

    const player = room.players.get(socket.id);
    if (!player || player.responseStatus !== 'pending') return;

    const elapsedMs = Math.max(100, Date.now() - room.activeRound.startedAt);
    player.responseStatus = 'skipped';
    player.lastPoints = 0;
    player.guessTimeMs = elapsedMs;

    room.activeRound.skips.push({
      playerId: player.id,
      playerName: player.name
    });

    socket.emit('guess:result', {
      status: 'skipped',
      points: 0,
      message: 'Você pulou esta rodada.'
    });

    this.broadcastRoomState(room);
    this._checkAllResponded(room);
  }

  _checkAllResponded(room) {
    if (room.status !== 'playing') return;
    const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
    if (activePlayers.length > 0 && activePlayers.every((p) => p.responseStatus !== 'pending')) {
      this._triggerRoundReveal(room, false);
    }
  }

  _triggerRoundReveal(room, fromTimeout = false) {
    if (!this.rooms.has(room.code) || room.status !== 'playing') return;
    this._clearTimers(room);

    if (fromTimeout && room.activeRound) {
      if (!Array.isArray(room.activeRound.timeouts)) {
        room.activeRound.timeouts = [];
      }
      for (const p of room.players.values()) {
        if (p.connected !== false && p.responseStatus === 'pending') {
          const existingWrong = Array.isArray(room.activeRound.wrongGuesses)
            ? room.activeRound.wrongGuesses.find((w) => w.playerId === p.id)
            : null;
          p.lastPoints = 0;
          if (existingWrong) {
            existingWrong.timedOut = true;
            p.responseStatus = 'wrong';
          } else {
            p.responseStatus = 'timeout';
            room.activeRound.timeouts.push({
              playerId: p.id,
              playerName: p.name
            });
          }
        }
      }
    }

    room.status = 'revealing';
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('round:revealing', {
      durationMs: REVEAL_CURTAIN_MS,
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      isOvertime: room.isOvertime,
      posterImage: room.activeRound?.anime?.posterImage || ''
    });

    room.revealGraceTimer = setTimeout(() => {
      this._endRound(room);
    }, REVEAL_CURTAIN_MS);
  }

  _endRound(room) {
    if (!this.rooms.has(room.code) || (room.status !== 'revealing' && room.status !== 'playing')) {
      return;
    }
    this._clearTimers(room);

    room.status = 'reveal';
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('round:reveal', this._revealPayload(room));
  }

  _hasFirstPlaceTie(room) {
    const connected = Array.from(room.players.values()).filter((p) => p.connected !== false);
    const players = connected.length > 0 ? connected : Array.from(room.players.values());
    if (players.length < 2) return false;
    const maxScore = Math.max(...players.map((p) => p.score));
    return players.filter((p) => p.score === maxScore).length >= 2;
  }

  nextRound(socket) {
    const room = this._getHostRoom(socket);
    if (!room || room.status !== 'reveal') return;
    this._startNextRound(room);
  }

  returnToLobby(socket) {
    const room = this._getHostRoom(socket);
    if (!room) return;
    this._resetRoomToLobby(room);
  }

  _resetRoomToLobby(room) {
    if (!this.rooms.has(room.code)) return;
    this._clearTimers(room);
    if (room.activeRound?.frameToken) {
      this.deleteFrame(room.activeRound.frameToken);
    }
    if (room.activeRound?.mediaToken) {
      this.deleteMedia(room.activeRound.mediaToken);
    }
    room.status = 'lobby';
    room.isOvertime = false;
    room.overtimeRound = 0;
    room.activeRound = null;
    room.nextRoundPromise = null;
    room.finishEndsAt = null;
    for (const p of room.players.values()) {
      p.score = 0;
      p.correctCount = 0;
      p.totalCorrectTimeMs = 0;
      p.responseStatus = 'pending';
      p.guessText = '';
      p.guessTimeMs = null;
      p.lastPoints = 0;
    }
    this.broadcastRoomState(room);
  }

  _finishGame(room) {
    this._clearTimers(room);
    const FINISH_DURATION_MS = 15_000;
    room.status = 'finished';
    room.activeRound = null;
    room.nextRoundPromise = null;
    room.finishEndsAt = Date.now() + FINISH_DURATION_MS;

    const ranking = this._getSortedPlayers(room, true);
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('game:finished', {
      ranking,
      returnToLobbyInMs: FINISH_DURATION_MS
    });

    room.finishTimer = setTimeout(() => {
      this._resetRoomToLobby(room);
    }, FINISH_DURATION_MS);
  }

  _getRoomFilters(room) {
    const genres = Array.isArray(room.settings.genres) ? room.settings.genres : [];
    return {
      minYear: room.settings.minYear || 0,
      genres,
      genre: genres[0] || room.settings.genre || 'all',
      popularityTier: room.settings.popularityTier || 'popular',
      characterAnimes: Array.isArray(room.settings.characterAnimes)
        ? room.settings.characterAnimes
        : []
    };
  }

  _getFullAutocompleteList(provider) {
    if (!provider) return [];
    return provider.getAutocompleteList(Math.max(provider.catalog.length, 10000));
  }

  _getHostRoom(socket) {
    const code = socket.data?.roomCode;
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room || room.hostId !== socket.id) return null;
    return room;
  }

  _clearTimers(room) {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
    if (room.revealGraceTimer) {
      clearTimeout(room.revealGraceTimer);
      room.revealGraceTimer = null;
    }
    if (room.disconnectCheckTimer) {
      clearTimeout(room.disconnectCheckTimer);
      room.disconnectCheckTimer = null;
    }
    if (room.hostTransferTimer) {
      clearTimeout(room.hostTransferTimer);
      room.hostTransferTimer = null;
    }
    if (room.finishTimer) {
      clearTimeout(room.finishTimer);
      room.finishTimer = null;
    }
  }

  _getSortedPlayers(room, revealAnswers = false) {
    const showExact = revealAnswers || room.status === 'reveal' || room.status === 'finished';
    const mapped = Array.from(room.players.values())
      .map((p) => {
        // Anti-spoiler: withhold current round's +1 point AND speed tiebreaker until reveal
        const hideCurrentCorrect = !showExact && p.responseStatus === 'correct';
        const visibleScore = showExact ? p.score : Math.max(0, p.score - (p.lastPoints || 0));
        const visibleCorrectCount = hideCurrentCorrect
          ? Math.max(0, p.correctCount - 1)
          : p.correctCount;
        const visibleTotalTime = hideCurrentCorrect
          ? Math.max(0, p.totalCorrectTimeMs - (p.guessTimeMs || 0))
          : p.totalCorrectTimeMs;
        const avgTime =
          visibleCorrectCount > 0 ? Math.round(visibleTotalTime / visibleCorrectCount) : Infinity;
        return {
          id: p.id,
          name: p.name,
          color: p.color,
          score: visibleScore,
          avgTimeMs: Number.isFinite(avgTime) ? avgTime : null,
          connected: p.connected !== false,
          hasResponded: p.responseStatus !== 'pending',
          isSkipped: p.responseStatus === 'skipped',
          responseStatus: showExact
            ? p.responseStatus
            : p.responseStatus === 'pending'
              ? 'pending'
              : p.responseStatus === 'skipped'
                ? 'skipped'
                : p.responseStatus === 'timeout'
                  ? 'timeout'
                  : 'answered',
          lastPoints: showExact ? p.lastPoints : 0,
          isFirst: showExact
            ? Boolean(room.activeRound?.winners?.some((w) => w.playerId === p.id && w.isFirst))
            : false,
          isHost: p.id === room.hostId,
          _sortTime: avgTime
        };
      })
      .sort((a, b) => b.score - a.score || a._sortTime - b._sortTime);

    let currentRank = 1;
    return mapped.map((p, idx) => {
      if (idx > 0 && (p.score !== mapped[idx - 1].score || p._sortTime !== mapped[idx - 1]._sortTime)) {
        currentRank = idx + 1;
      }
      const { _sortTime, ...clean } = p;
      return { ...clean, rank: currentRank };
    });
  }

  _publicRoundPayload(room) {
    const r = room.activeRound;
    return {
      mode: r.mode,
      openingFormat: r.openingFormat,
      scoringMode: room.settings.scoringMode || 'classic',
      maxDurationSec: r.maxDurationSec || 30,
      startOffsetSec: r.startOffsetSec || 0,
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      isOvertime: room.isOvertime,
      overtimeRound: room.overtimeRound,
      roundTimeSec: room.settings.roundTimeSec || 0,
      endsAt: r.endsAt || null,
      remainingMs: r.endsAt ? Math.max(0, r.endsAt - Date.now()) : 0,
      frameUrl: r.frameToken ? `/api/frame/${r.frameToken}` : null,
      mediaUrl: r.mediaToken ? `/api/media/${r.mediaToken}` : null
    };
  }

  _revealPayload(room) {
    const r = room.activeRound;
    const willContinueOvertime =
      room.currentRound >= room.settings.rounds &&
      this._hasFirstPlaceTie(room) &&
      room.overtimeRound < MAX_OVERTIME_ROUNDS;

    return {
      mode: r.mode,
      openingFormat: r.openingFormat,
      scoringMode: room.settings.scoringMode || 'classic',
      maxDurationSec: r.maxDurationSec || 30,
      startOffsetSec: r.startOffsetSec || 0,
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      isOvertime: room.isOvertime,
      overtimeRound: room.overtimeRound,
      releaseYear: r.releaseYear || null,
      frameUrl: r.frameToken ? `/api/frame/${r.frameToken}` : null,
      mediaUrl: r.mediaToken ? `/api/media/${r.mediaToken}` : null,
      anime: {
        id: r.anime.id,
        canonicalTitle: r.anime.canonicalTitle,
        englishTitle: r.anime.englishTitle,
        posterImage: r.anime.posterImage,
        year: r.releaseYear || r.anime?.year || null
      },
      sourceAnime: r.sourceAnime || '',
      favourites: r.favourites || 0,
      songType: r.songType || '',
      songName: r.songName || '',
      songArtist: r.songArtist || '',
      seasonNumber: r.seasonNumber,
      episodeNumber: r.episodeNumber,
      episodeTitle: r.episodeTitle,
      winners: r.winners,
      wrongGuesses: r.wrongGuesses,
      skips: r.skips,
      timeouts: r.timeouts || [],
      willContinueOvertime,
      isLastRound: room.currentRound >= room.settings.rounds && !willContinueOvertime
    };
  }

  broadcastRoomState(room) {
    const playersArr = Array.from(room.players.values());
    const connectedArr = playersArr.filter((p) => p.connected !== false);
    const respondedCount = connectedArr.filter((p) => p.responseStatus !== 'pending').length;
    const pendingPlayers = connectedArr
      .filter((p) => p.responseStatus === 'pending')
      .map((p) => p.name);
    const activeProv = this.getProviderForRoom(room);
    const filters = this._getRoomFilters(room);
    const filteredCount = activeProv
      ? activeProv.getFilteredCount
        ? activeProv.getFilteredCount(filters)
        : activeProv.catalog.length
      : 0;

    this.io.to(room.code).emit('room:state', {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      settings: room.settings,
      currentRound: room.currentRound,
      isOvertime: room.isOvertime,
      overtimeRound: room.overtimeRound,
      remainingMs:
        room.status === 'playing' && room.activeRound?.endsAt
          ? Math.max(0, room.activeRound.endsAt - Date.now())
          : 0,
      respondedCount,
      totalPlayers: connectedArr.length,
      pendingPlayers,
      players: this._getSortedPlayers(room),
      finishRemainingMs:
        room.status === 'finished' && room.finishEndsAt
          ? Math.max(0, room.finishEndsAt - Date.now())
          : 0,
      filteredCount,
      catalogCount: activeProv ? activeProv.catalog.length : 0,
      animeCatalogCount: this.animeProvider.catalog.length,
      characterCatalogCount: this.characterProvider ? this.characterProvider.catalog.length : 0,
      seriesAvailable: Boolean(this.seriesProvider),
      movieAvailable: Boolean(this.movieProvider),
      providerName: this.animeProvider.providerName
    });
  }
}

module.exports = GameManager;
