const crypto = require('crypto');
const { normalizeFilters } = require('./filters');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 180_000; // 3 min grace so refreshing/reopening mid-match keeps score & slot
const HOST_TRANSFER_GRACE_MS = 15_000; // 15s grace before transferring host if others are connected
const DISCONNECT_ADVANCE_DELAY_MS = 4_000; // brief grace before advancing round if a player drops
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
  constructor(io, animeProvider, characterProvider = null, openingProvider = null) {
    this.io = io;
    this.animeProvider = animeProvider;
    this.characterProvider = characterProvider;
    this.openingProvider = openingProvider;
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
    if (room.settings.mode === 'character' && this.characterProvider) {
      return this.characterProvider;
    }
    if (room.settings.mode === 'opening' && this.openingProvider) {
      return this.openingProvider;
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
    const cleanName = this._sanitizeName(playerName);
    const code = generateRoomCode(this.rooms);

    const room = {
      code,
      hostId: socket.id,
      status: 'lobby', // lobby | loading | playing | reveal | finished
      settings: {
        mode: 'anime', // 'anime' | 'character' | 'opening'
        openingFormat: 'audio', // 'audio' | 'video'
        rounds: 10,
        popularityTier: 'popular', // 'mainstream' | 'popular' | 'all' | 'underdog'
        minYear: 0, // 0 = any year, or 1960..2030
        genre: 'all' // 'all' or genre/tag name
      },
      players: new Map(),
      currentRound: 0,
      usedAnimeIds: new Set(),
      activeRound: null,
      nextRoundPromise: null,
      revealGraceTimer: null,
      disconnectCheckTimer: null,
      hostTransferTimer: null,
      finishTimer: null,
      finishEndsAt: null
    };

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

    const cleanName = this._sanitizeName(playerName);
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
      for (const list of [room.activeRound.winners, room.activeRound.wrongGuesses, room.activeRound.skips]) {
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
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room || room.status !== 'lobby') return;
    const player = room.players.get(socket.id);
    if (!player) return;

    const clean = String(newName || '').trim().slice(0, 20);
    if (!clean) return;
    player.name = clean;
    this.broadcastRoomState(room);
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

  _sanitizeName(name) {
    const clean = String(name || '').trim().slice(0, 20);
    return clean || `Jogador${Math.floor(100 + Math.random() * 900)}`;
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
        socket.emit('guess:result', {
          status: player.responseStatus,
          isFirst: player.lastPoints > 0,
          points: player.lastPoints,
          timeMs: player.guessTimeMs,
          message:
            player.responseStatus === 'skipped'
              ? 'Você pulou esta rodada.'
              : player.responseStatus === 'correct'
                ? player.lastPoints > 0
                  ? 'Você acertou primeiro! +1 ponto.'
                  : 'Você acertou, mas outro jogador respondeu primeiro.'
                : 'Sua tentativa única já foi usada nesta rodada.'
        });
      }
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

    // If the host disconnects while other connected players remain, transfer host after 15s
    // so the room never stalls on Reveal or Lobby (dropped host still keeps their 3m score slot)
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

    if (['anime', 'character', 'opening'].includes(updates.mode)) {
      room.settings.mode = updates.mode;
    }
    if (['audio', 'video'].includes(updates.openingFormat)) {
      room.settings.openingFormat = updates.openingFormat;
    }

    const rounds = Math.floor(Number(updates.rounds));
    if (Number.isFinite(rounds) && rounds >= 1 && rounds <= 200) {
      room.settings.rounds = rounds;
    }

    const normalized = normalizeFilters({
      minYear: updates.minYear !== undefined ? updates.minYear : room.settings.minYear,
      genre: updates.genre !== undefined ? updates.genre : room.settings.genre,
      popularityTier:
        updates.popularityTier !== undefined ? updates.popularityTier : room.settings.popularityTier
    });
    room.settings.minYear = normalized.minYear;
    room.settings.genre = normalized.genre;
    room.settings.popularityTier = normalized.popularityTier;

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
      this._finishGame(room);
      return;
    }

    room.status = 'loading';
    this.broadcastRoomState(room);

    const activeProv = this.getProviderForRoom(room);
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
      seasonNumber: roundData.seasonNumber || null,
      episodeNumber: roundData.episodeNumber,
      episodeTitle: roundData.episodeTitle,
      frameToken,
      mediaToken,
      startedAt: Date.now(),
      winners: [], // players who guessed correctly in order of speed
      wrongGuesses: [], // players who guessed wrong
      skips: [] // players who skipped
    };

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

      socket.emit('guess:result', {
        status: 'correct',
        isFirst,
        points,
        timeMs: elapsedMs,
        message: isFirst
          ? `Você acertou primeiro! +1 ponto (${(elapsedMs / 1000).toFixed(1)}s)`
          : `Você acertou (${(elapsedMs / 1000).toFixed(1)}s), mas outro jogador respondeu primeiro.`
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

      const noun = room.activeRound.mode === 'character' ? 'esse personagem' : 'esse anime';
      socket.emit('guess:result', {
        status: 'wrong',
        points: 0,
        message: `Não é ${noun} ("${rawGuessText}"). Tentativa única usada.`
      });
    }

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
      this._clearTimers(room);
      room.revealGraceTimer = setTimeout(() => {
        this._endRound(room);
      }, 600);
    }
  }

  _endRound(room) {
    if (!this.rooms.has(room.code) || room.status !== 'playing') return;
    this._clearTimers(room);

    room.status = 'reveal';
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('round:reveal', this._revealPayload(room));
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
    return {
      minYear: room.settings.minYear || 0,
      genre: room.settings.genre || 'all',
      popularityTier: room.settings.popularityTier || 'popular'
    };
  }

  _getFullAutocompleteList(provider) {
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
                : 'answered',
          lastPoints: showExact ? p.lastPoints : 0,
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
      maxDurationSec: r.maxDurationSec || 30,
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      frameUrl: r.frameToken ? `/api/frame/${r.frameToken}` : null,
      mediaUrl: r.mediaToken ? `/api/media/${r.mediaToken}` : null
    };
  }

  _revealPayload(room) {
    const r = room.activeRound;
    return {
      mode: r.mode,
      openingFormat: r.openingFormat,
      maxDurationSec: r.maxDurationSec || 30,
      roundNumber: room.currentRound,
      totalRounds: room.settings.rounds,
      frameUrl: r.frameToken ? `/api/frame/${r.frameToken}` : null,
      mediaUrl: r.mediaToken ? `/api/media/${r.mediaToken}` : null,
      anime: {
        id: r.anime.id,
        canonicalTitle: r.anime.canonicalTitle,
        englishTitle: r.anime.englishTitle,
        posterImage: r.anime.posterImage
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
      isLastRound: room.currentRound >= room.settings.rounds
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
    const filteredCount = activeProv.getFilteredCount
      ? activeProv.getFilteredCount(filters)
      : activeProv.catalog.length;

    this.io.to(room.code).emit('room:state', {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      settings: room.settings,
      currentRound: room.currentRound,
      respondedCount,
      totalPlayers: connectedArr.length,
      pendingPlayers,
      players: this._getSortedPlayers(room),
      finishRemainingMs:
        room.status === 'finished' && room.finishEndsAt
          ? Math.max(0, room.finishEndsAt - Date.now())
          : 0,
      filteredCount,
      catalogCount: activeProv.catalog.length,
      animeCatalogCount: this.animeProvider.catalog.length,
      characterCatalogCount: this.characterProvider ? this.characterProvider.catalog.length : 0,
      providerName: this.animeProvider.providerName
    });
  }
}

module.exports = GameManager;
