const crypto = require('crypto');
const { normalizeFilters } = require('./filters');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECONNECT_GRACE_MS = 25_000; // 25s grace so quick refreshes keep score & slot
const HOST_TRANSFER_GRACE_MS = 10_000; // 10s grace before transferring host if others are connected
const REVEAL_CURTAIN_MS = 1_200; // 1.2s suspense animation before showing reveal
const DISCONNECT_ADVANCE_DELAY_MS = 3_000; // brief grace before advancing round if a player drops
const SPEED_POINTS = [10, 8, 6, 5]; // 5th+ correct player receives 4
const MAX_OVERTIME_ROUNDS = 10;
const MARATHON_ALL_MODES = ['anime', 'character', 'opening', 'series', 'movie', 'dle'];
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
  '#92400e',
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
    movieProvider = null,
    dleProvider = null
  ) {
    this.io = io;
    this.animeProvider = animeProvider;
    this.characterProvider = characterProvider;
    this.openingProvider = openingProvider;
    this.seriesProvider = seriesProvider;
    this.movieProvider = movieProvider;
    this.dleProvider = dleProvider;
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

  getProviderForMode(mode) {
    if (mode === 'character') {
      return this.characterProvider || null;
    }
    if (mode === 'opening') {
      return this.openingProvider || null;
    }
    if (mode === 'series') {
      return this.seriesProvider || null;
    }
    if (mode === 'movie') {
      return this.movieProvider || null;
    }
    if (mode === 'dle') {
      return this.dleProvider || null;
    }
    if (mode === 'anime') {
      return this.animeProvider || null;
    }
    return null;
  }

  getProviderForRoom(room) {
    if (room.settings.mode === 'marathon') {
      return this.animeProvider || null;
    }
    return this.getProviderForMode(room.settings.mode);
  }

  _getModePoolCount(mode) {
    const prov = this.getProviderForMode(mode);
    if (!prov) return 0;
    if (mode === 'dle') {
      return typeof prov.getFilteredCount === 'function' ? prov.getFilteredCount('all') : 0;
    }
    return Array.isArray(prov.catalog) ? prov.catalog.length : 0;
  }

  _getAvailableMarathonModes(room) {
    const configured =
      Array.isArray(room?.settings?.marathonModes) && room.settings.marathonModes.length > 0
        ? room.settings.marathonModes
        : MARATHON_ALL_MODES;
    const ready = configured.filter(
      (m) => MARATHON_ALL_MODES.includes(m) && this._getModePoolCount(m) > 0
    );
    if (ready.length > 0) return ready;
    return MARATHON_ALL_MODES.filter((m) => this._getModePoolCount(m) > 0);
  }

  _shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  _pickNextMarathonMode(room, excludeSet = null) {
    const available = this._getAvailableMarathonModes(room);
    if (available.length === 0) return null;
    if (!Array.isArray(room.marathonBag)) room.marathonBag = [];
    room.marathonBag = room.marathonBag.filter((m) => available.includes(m));
    if (room.marathonBag.length === 0) {
      room.marathonBag = this._shuffleArray(available);
      if (room.marathonBag.length > 1 && room.marathonBag[0] === room.lastMarathonMode) {
        const swapIdx = 1 + Math.floor(Math.random() * (room.marathonBag.length - 1));
        [room.marathonBag[0], room.marathonBag[swapIdx]] = [
          room.marathonBag[swapIdx],
          room.marathonBag[0]
        ];
      }
    }
    let pickIdx = 0;
    if (excludeSet && excludeSet.size > 0) {
      const found = room.marathonBag.findIndex((m) => !excludeSet.has(m));
      if (found >= 0) {
        pickIdx = found;
      } else {
        const fallback = available.find((m) => !excludeSet.has(m));
        if (fallback) {
          room.lastMarathonMode = fallback;
          return fallback;
        }
        return null;
      }
    }
    const [picked] = room.marathonBag.splice(pickIdx, 1);
    room.lastMarathonMode = picked;
    return picked;
  }

  _getUsedIdsSet(room, subMode) {
    if (room.settings.mode !== 'marathon') {
      return room.usedAnimeIds;
    }
    if (!(room.usedIdsByMode instanceof Map)) {
      room.usedIdsByMode = new Map();
    }
    if (!room.usedIdsByMode.has(subMode)) {
      room.usedIdsByMode.set(subMode, new Set());
    }
    return room.usedIdsByMode.get(subMode);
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
        mode: 'anime', // 'anime' | 'character' | 'opening' | 'series' | 'movie' | 'dle' | 'marathon'
        marathonModes: [...MARATHON_ALL_MODES],
        openingFormat: 'audio', // 'audio' | 'video'
        dleTheme: 'all', // 'all' | themeId
        scoringMode: 'classic', // 'classic' | 'speed'
        teamMode: 'ffa', // 'ffa' | '2v2' | '3v3'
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
      usedIdsByMode: new Map(),
      marathonBag: [],
      lastMarathonMode: null,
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
      totalRounds: room.matchRounds || room.settings.rounds,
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
      if (room.activeRound.teamState) {
        for (const tKey of ['A', 'B']) {
          const ts = room.activeRound.teamState[tKey];
          if (!ts) continue;
          if (Array.isArray(ts.queue)) {
            ts.queue = ts.queue.map((id) => (id === oldId ? socket.id : id));
          }
          if (ts.activePlayerId === oldId) {
            ts.activePlayerId = socket.id;
          }
          if (Array.isArray(ts.turnRequests)) {
            ts.turnRequests = ts.turnRequests.map((r) =>
              r.playerId === oldId ? { ...r, playerId: socket.id } : r
            );
          }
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

  _getTeamSize(room) {
    const mode = room?.settings?.teamMode;
    if (mode === '2v2') return 2;
    if (mode === '3v3') return 3;
    return 0;
  }

  _isTeamMode(room) {
    return this._getTeamSize(room) > 0;
  }

  _autoAssignPlayerTeam(room, player) {
    const teamSize = this._getTeamSize(room);
    if (!teamSize) {
      player.team = null;
      return null;
    }
    let countA = 0;
    let countB = 0;
    for (const p of room.players.values()) {
      if (p === player || p.id === player.id) continue;
      if (p.connected === false) continue;
      if (p.team === 'A') countA += 1;
      else if (p.team === 'B') countB += 1;
    }
    if (countA >= teamSize && countB >= teamSize) {
      player.team = null;
      return null;
    }
    if (countA <= countB && countA < teamSize) {
      player.team = 'A';
    } else if (countB < teamSize) {
      player.team = 'B';
    } else {
      player.team = null;
    }
    return player.team;
  }

  _ensureBalancedTeams(room) {
    const teamSize = this._getTeamSize(room);
    if (!teamSize) {
      for (const p of room.players.values()) p.team = null;
      return;
    }
    let countA = 0;
    let countB = 0;
    const unassigned = [];
    for (const p of room.players.values()) {
      if (p.team === 'A' && countA < teamSize) {
        countA += 1;
      } else if (p.team === 'B' && countB < teamSize) {
        countB += 1;
      } else {
        p.team = null;
        unassigned.push(p);
      }
    }
    for (const p of unassigned) {
      if (countA >= teamSize && countB >= teamSize) break;
      if (countA <= countB && countA < teamSize) {
        p.team = 'A';
        countA += 1;
      } else if (countB < teamSize) {
        p.team = 'B';
        countB += 1;
      }
    }
  }

  setPlayerTeam(socket, targetTeam) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'Sala não encontrada.' };
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Só é possível trocar de time no lobby.' };
    }
    const teamSize = this._getTeamSize(room);
    if (!teamSize) {
      return { ok: false, error: 'A sala está no modo Todos contra Todos.' };
    }
    const t = String(targetTeam || '').trim().toUpperCase();
    if (t !== 'A' && t !== 'B') {
      return { ok: false, error: 'Time inválido.' };
    }
    const player = room.players.get(socket.id);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    let countTarget = 0;
    for (const p of room.players.values()) {
      if (p.id === socket.id || p.connected === false) continue;
      if (p.team === t) countTarget += 1;
    }
    if (countTarget >= teamSize) {
      return { ok: false, error: `Time ${t} já está cheio.` };
    }
    player.team = t;
    this.broadcastRoomState(room);
    return { ok: true, team: t };
  }

  balanceTeams(socket) {
    const room = this._getHostRoom(socket);
    if (!room) {
      return { ok: false, error: 'Apenas o anfitrião pode balancear os times.' };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: 'Só é possível balancear no lobby.' };
    }
    const teamSize = this._getTeamSize(room);
    if (!teamSize) {
      return { ok: false, error: 'Ative 2v2 ou 3v3 para balancear os times.' };
    }
    const players = Array.from(room.players.values()).filter((p) => p.connected !== false);
    for (let i = players.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [players[i], players[j]] = [players[j], players[i]];
    }
    let countA = 0;
    let countB = 0;
    for (const p of room.players.values()) p.team = null;
    for (const p of players) {
      if (countA >= teamSize && countB >= teamSize) break;
      if (countA <= countB && countA < teamSize) {
        p.team = 'A';
        countA += 1;
      } else if (countB < teamSize) {
        p.team = 'B';
        countB += 1;
      }
    }
    this.broadcastRoomState(room);
    return { ok: true };
  }

  _addPlayer(room, socket, name) {
    const color = AVATAR_COLORS[room.players.size % AVATAR_COLORS.length];
    const player = {
      id: socket.id,
      token: crypto.randomBytes(12).toString('hex'),
      name,
      color,
      team: null,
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
    if (this._isTeamMode(room)) {
      this._autoAssignPlayerTeam(room, player);
      if (room.status === 'playing' && room.activeRound?.teamState) {
        if (player.team && room.activeRound.teamState[player.team]) {
          const ts = room.activeRound.teamState[player.team];
          if (!ts.finished) {
            ts.queue.push(player.id);
          } else {
            player.responseStatus = 'skipped';
          }
        } else {
          player.responseStatus = 'skipped';
        }
      }
    }
    socket.join(room.code);
    socket.data.roomCode = room.code;

    this.broadcastRoomState(room);
    this._syncPlayerMidGame(room, socket, player);
    return player;
  }

  _syncPlayerMidGame(room, socket, player) {
    if (room.status === 'lobby') return;
    const effectiveMode = room.activeRound?.mode || room.settings.mode;
    const roomProvider = this.getProviderForMode(effectiveMode) || this.getProviderForRoom(room);

    // Always send full autocomplete catalog for any non-lobby state (including 'loading')
    if (effectiveMode === 'dle' && room.activeRound?.dleTheme && this.dleProvider) {
      socket.emit('game:catalog', {
        mode: 'dle',
        dleTheme: room.activeRound.dleTheme,
        animes: this.dleProvider.getCatalogForTheme(room.activeRound.dleTheme)
      });
    } else if (effectiveMode !== 'marathon') {
      socket.emit('game:catalog', {
        mode: effectiveMode,
        animes: this._getFullAutocompleteList(roomProvider)
      });
    }

    if (room.status === 'playing' && room.activeRound) {
      socket.emit('round:start', {
        ...this._publicRoundPayload(room),
        alreadyResponded: player.responseStatus !== 'pending'
      });
      if (room.activeRound.mode === 'dle' && room.activeRound.dleHistory) {
        const rows = room.activeRound.dleHistory.get(player.id) || [];
        socket.emit('dle:history', {
          dleTheme: room.activeRound.dleTheme,
          dleThemeLabel: room.activeRound.dleThemeLabel,
          dleColumns: room.activeRound.dleColumns,
          rows
        });
      }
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
        totalRounds: room.matchRounds || room.settings.rounds,
        isOvertime: room.isOvertime
      });
    } else if (room.status === 'reveal' && room.activeRound) {
      socket.emit('round:reveal', this._revealPayload(room));
    } else if (room.status === 'finished') {
      socket.emit('game:finished', {
        teamMode: room.settings.teamMode || 'ffa',
        teamSize: this._getTeamSize(room),
        teamScores: this._getTeamScores(room, true),
        teamRanking: this._getTeamRanking(room),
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
          if (this._isTeamMode(room) && room.activeRound?.teamState) {
            let advanced = false;
            for (const tKey of ['A', 'B']) {
              const ts = room.activeRound.teamState[tKey];
              if (!ts || ts.finished || !ts.activePlayerId) continue;
              const activeP = room.players.get(ts.activePlayerId);
              if (!activeP || activeP.connected === false) {
                this._advanceTeamTurn(room, tKey, false);
                advanced = true;
              }
            }
            if (advanced) this.broadcastRoomState(room);
          }
          this._checkAllResponded(room);
        }
      }, DISCONNECT_ADVANCE_DELAY_MS);
    }
  }

  _removePlayerNow(room, playerId) {
    if (!this.rooms.has(room.code)) return;
    const player = room.players.get(playerId);
    if (!player) return;

    const removedTeam = player.team;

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

    if (room.status === 'playing' && this._isTeamMode(room) && removedTeam) {
      const ts = room.activeRound?.teamState?.[removedTeam];
      if (ts && Array.isArray(ts.turnRequests)) {
        ts.turnRequests = ts.turnRequests.filter((r) => r.playerId !== playerId);
      }
      if (ts?.activePlayerId === playerId) {
        this._advanceTeamTurn(room, removedTeam, false);
      }
    }

    this.broadcastRoomState(room);

    if (room.status === 'playing') {
      this._checkAllResponded(room);
    }
  }

  updateSettings(socket, updates) {
    const room = this._getHostRoom(socket);
    if (!room || room.status !== 'lobby') return;

    if (['anime', 'character', 'opening', 'series', 'movie', 'dle', 'marathon'].includes(updates.mode)) {
      room.settings.mode = updates.mode;
    }
    if (Array.isArray(updates.marathonModes)) {
      const cleaned = [
        ...new Set(
          updates.marathonModes
            .map((m) => String(m || '').trim().toLowerCase())
            .filter((m) => MARATHON_ALL_MODES.includes(m))
        )
      ];
      if (cleaned.length > 0) {
        room.settings.marathonModes = cleaned;
      }
    }
    if (['audio', 'video'].includes(updates.openingFormat)) {
      room.settings.openingFormat = updates.openingFormat;
    }
    if (updates.dleTheme !== undefined) {
      const validThemes = new Set([
        'all',
        ...(this.dleProvider ? this.dleProvider.getThemesStatus().map((t) => t.id) : [])
      ]);
      const candidate = String(updates.dleTheme || 'all').trim().toLowerCase();
      room.settings.dleTheme = validThemes.has(candidate) ? candidate : 'all';
    }
    if (['classic', 'speed'].includes(updates.scoringMode)) {
      room.settings.scoringMode = updates.scoringMode;
    }
    if (['ffa', '2v2', '3v3'].includes(updates.teamMode)) {
      const prevTeamMode = room.settings.teamMode;
      room.settings.teamMode = updates.teamMode;
      if (updates.teamMode === 'ffa') {
        for (const p of room.players.values()) p.team = null;
      } else if (prevTeamMode !== updates.teamMode) {
        this._ensureBalancedTeams(room);
      }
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
    room.usedIdsByMode = new Map();
    room.marathonBag = [];
    room.lastMarathonMode = null;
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

    if (this._isTeamMode(room)) {
      for (const p of room.players.values()) {
        if (p.connected !== false && !p.team) {
          this._autoAssignPlayerTeam(room, p);
        }
      }
      const connectedPlayers = Array.from(room.players.values()).filter(
        (p) => p.connected !== false
      );
      const countA = connectedPlayers.filter((p) => p.team === 'A').length;
      const countB = connectedPlayers.filter((p) => p.team === 'B').length;
      if (countA === 0 || countB === 0) {
        room.status = 'lobby';
        this.broadcastRoomState(room);
        socket.emit('room:error', {
          message: 'Cada time precisa de pelo menos 1 jogador para iniciar.'
        });
        return;
      }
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

    if (room.settings.mode === 'dle' && typeof activeProv.ensureThemeLoaded === 'function') {
      try {
        await activeProv.ensureThemeLoaded(room.settings.dleTheme || 'all');
      } catch (err) {
        console.warn(`[Room ${room.code}] Failed to load DLE theme:`, err?.message || err);
      }
      if (!this.rooms.has(room.code)) return;
    }

    const isMarathon = room.settings.mode === 'marathon';

    if (isMarathon) {
      const wantDle = (room.settings.marathonModes || MARATHON_ALL_MODES).includes('dle');
      if (wantDle && this.dleProvider && !this.dleProvider.isReady && typeof this.dleProvider.ensureThemeLoaded === 'function') {
        try {
          await this.dleProvider.ensureThemeLoaded('all');
        } catch (err) {
          console.warn(`[Room ${room.code}] Failed to warm DLE for marathon:`, err?.message || err);
        }
        if (!this.rooms.has(room.code)) return;
      }
      const availableModes = this._getAvailableMarathonModes(room);
      if (availableModes.length === 0) {
        room.status = 'lobby';
        this.broadcastRoomState(room);
        socket.emit('room:error', {
          message: 'Nenhum modo está carregado para a Maratona no momento. Tente novamente em alguns segundos.'
        });
        return;
      }
      const totalPoolCount = availableModes.reduce((sum, m) => sum + this._getModePoolCount(m), 0);
      room.matchRounds = Math.min(room.settings.rounds, totalPoolCount);
      if (room.settings.rounds > totalPoolCount) {
        this.io.to(room.code).emit('feed:event', {
          type: 'info',
          text: `Rodadas ajustadas para ${room.matchRounds} (limite da Maratona).`
        });
      }
      this.broadcastRoomState(room);
      await this._startNextRound(room);
      return;
    }

    const isDle = room.settings.mode === 'dle';
    const filters = this._getRoomFilters(room);
    const drawPoolCount = isDle
      ? activeProv.getFilteredCount(room.settings.dleTheme || 'all')
      : activeProv.getFilteredCount
        ? activeProv.getFilteredCount(filters)
        : activeProv.getAutocompleteList(200).length;
    const autocompleteList = isDle ? [] : this._getFullAutocompleteList(activeProv);

    if (!isDle && autocompleteList.length === 0) {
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
        message: isDle
          ? 'Nenhum personagem DLE carregado neste tema ainda. Tente novamente em instantes.'
          : 'Nenhum item combina com os filtros escolhidos. Tente ajustar o gênero ou o ano mínimo.'
      });
      return;
    }

    room.matchRounds = Math.min(room.settings.rounds, drawPoolCount);
    if (room.settings.rounds > drawPoolCount) {
      this.io.to(room.code).emit('feed:event', {
        type: 'info',
        text: `Rodadas ajustadas para ${room.matchRounds} (limite do filtro).`
      });
    }

    if (!isDle) {
      this.io.to(room.code).emit('game:catalog', {
        mode: room.settings.mode,
        animes: autocompleteList
      });
    }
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

    const totalRounds = room.matchRounds || room.settings.rounds;
    if (room.currentRound >= totalRounds) {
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

    const isMarathon = room.settings.mode === 'marathon';

    if (!isMarathon) {
      const activeProv = this.getProviderForRoom(room);
      if (!activeProv) {
        room.status = 'lobby';
        this.broadcastRoomState(room);
        this.io.to(room.code).emit('room:error', {
          message: 'Este modo está indisponível neste servidor no momento.'
        });
        return;
      }
    }

    room.status = 'loading';
    this.broadcastRoomState(room);

    const baseFilters = isMarathon
      ? normalizeFilters({ popularityTier: 'popular' })
      : this._getRoomFilters(room);

    let roundMode = room.settings.mode;
    let roundProv = isMarathon ? null : this.getProviderForRoom(room);
    let roundData = null;

    if (isMarathon) {
      const triedModes = new Set();
      let lastErr = null;
      while (true) {
        const candidateMode = this._pickNextMarathonMode(room, triedModes);
        if (!candidateMode) break;
        triedModes.add(candidateMode);
        const prov = this.getProviderForMode(candidateMode);
        if (!prov) continue;
        const usedSet = this._getUsedIdsSet(room, candidateMode);
        try {
          if (candidateMode === 'dle') {
            roundData = await prov.getRandomRound('all', usedSet, room.lastDleTheme || null);
            room.lastDleTheme = roundData.dleTheme;
          } else {
            roundData = await prov.getRandomRound(
              baseFilters,
              usedSet,
              room.settings.openingFormat
            );
          }
          roundMode = candidateMode;
          roundProv = prov;
          break;
        } catch (err) {
          lastErr = err;
          console.warn(`[Room ${room.code}] Marathon sub-mode "${candidateMode}" failed, trying another:`, err.message);
        }
      }
      if (!roundData || !roundProv) {
        console.error(`[Room ${room.code}] Failed to load marathon round:`, lastErr?.message || 'no modes');
        room.status = 'lobby';
        this.broadcastRoomState(room);
        this.io.to(room.code).emit('room:error', {
          message: 'Erro ao sortear rodada da Maratona. Tente iniciar novamente.'
        });
        return;
      }
    } else {
      const isDleSingle = roundMode === 'dle';
      try {
        if (isDleSingle) {
          roundData = await roundProv.getRandomRound(
            room.settings.dleTheme || 'all',
            room.usedAnimeIds,
            room.lastDleTheme || null
          );
          room.lastDleTheme = roundData.dleTheme;
        } else {
          if (room.nextRoundPromise) {
            roundData = await room.nextRoundPromise;
            room.nextRoundPromise = null;
          }
          if (!roundData) {
            roundData = await roundProv.getRandomRound(
              baseFilters,
              room.usedAnimeIds,
              room.settings.openingFormat
            );
          }
        }
      } catch (err) {
        console.error(`[Room ${room.code}] Failed to load round:`, err.message);
        room.status = 'lobby';
        this.broadcastRoomState(room);
        this.io.to(room.code).emit('room:error', {
          message: isDleSingle
            ? err.message
            : `Erro ao buscar mídia na ${roundProv.providerName} API. Tente iniciar novamente.`
        });
        return;
      }
    }

    if (!this.rooms.has(room.code)) return;

    const isDle = roundMode === 'dle';
    const isOpening = roundMode === 'opening';
    room.currentRound += 1;
    this._getUsedIdsSet(room, roundMode).add(roundData.anime.id);

    const frameToken =
      !isOpening && !isDle && roundData.imageBuffer
        ? this.storeFrame(roundData.imageBuffer, roundData.contentType)
        : null;
    const mediaToken =
      isOpening && roundData.mediaUrl
        ? this.storeMedia(roundData.mediaUrl, roundData.contentType, roundData.mediaFilename || null)
        : null;

    room.activeRound = {
      mode: roundMode,
      isMarathon,
      openingFormat: roundData.openingFormat || room.settings.openingFormat || 'audio',
      dleTheme: isDle ? roundData.dleTheme : null,
      dleThemeLabel: isDle ? roundData.dleThemeLabel : '',
      dleColumns: isDle ? roundData.dleColumns : [],
      dleCatalog: isDle ? roundData.themeCatalog : [],
      dleHistory: isDle ? new Map() : null,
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
      teamState: null,
      winners: [], // players who guessed correctly in order of speed
      wrongGuesses: [], // players who guessed wrong
      skips: [], // players who skipped
      timeouts: [] // players who timed out
    };

    for (const p of room.players.values()) {
      p.responseStatus = 'pending';
      p.guessText = '';
      p.guessTimeMs = null;
      p.lastPoints = 0;
      p.dleAttempts = 0;
    }

    const isTeamRound = this._isTeamMode(room);
    if (isTeamRound) {
      room.activeRound.teamState = { A: null, B: null };
      for (const tKey of ['A', 'B']) {
        const members = Array.from(room.players.values()).filter(
          (p) => p.connected !== false && p.team === tKey
        );
        if (members.length > 0) {
          const offset = (room.currentRound - 1) % members.length;
          const rotated = members.slice(offset).concat(members.slice(0, offset));
          room.activeRound.teamState[tKey] = {
            queue: rotated.map((p) => p.id),
            index: 0,
            activePlayerId: null,
            turnStartedAt: null,
            endsAt: null,
            timer: null,
            finished: false,
            turnRequests: []
          };
        } else {
          room.activeRound.teamState[tKey] = {
            queue: [],
            index: 0,
            activePlayerId: null,
            turnStartedAt: null,
            endsAt: null,
            timer: null,
            finished: true,
            turnRequests: []
          };
        }
      }
      for (const p of room.players.values()) {
        if (p.connected !== false && !p.team) {
          p.responseStatus = 'skipped';
        }
      }
      room.status = 'playing';
      this._activateTeamTurn(room, 'A', false);
      this._activateTeamTurn(room, 'B', false);
    } else {
      if (room.settings.roundTimeSec > 0) {
        room.activeRound.endsAt = Date.now() + room.settings.roundTimeSec * 1000;
        room.roundTimer = setTimeout(
          () => this._triggerRoundReveal(room, true),
          room.settings.roundTimeSec * 1000
        );
      }
      room.status = 'playing';
    }

    if (isDle) {
      this.io.to(room.code).emit('game:catalog', {
        mode: 'dle',
        dleTheme: roundData.dleTheme,
        animes: roundProv.getCatalogForTheme(roundData.dleTheme)
      });
    } else if (isMarathon) {
      this.io.to(room.code).emit('game:catalog', {
        mode: roundMode,
        animes: this._getFullAutocompleteList(roundProv)
      });
    }
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('round:start', this._publicRoundPayload(room));

    if (isTeamRound) {
      this._checkAllResponded(room);
    }

    // Pre-fetch next round in the background
    if (!isDle && !isMarathon && room.currentRound < (room.matchRounds || room.settings.rounds)) {
      room.nextRoundPromise = roundProv
        .getRandomRound(baseFilters, room.usedAnimeIds, room.settings.openingFormat)
        .catch(() => null);
    }
  }

  _activateTeamTurn(room, teamKey, shouldCheckReveal = true) {
    if (!room.activeRound?.teamState) return;
    const ts = room.activeRound.teamState[teamKey];
    if (!ts) return;
    if (ts.timer) {
      clearTimeout(ts.timer);
      ts.timer = null;
    }
    ts.turnRequests = [];
    while (ts.index < ts.queue.length) {
      const candidate = room.players.get(ts.queue[ts.index]);
      if (candidate && candidate.connected !== false && candidate.responseStatus === 'pending') {
        break;
      }
      ts.index += 1;
    }
    if (ts.index >= ts.queue.length) {
      ts.activePlayerId = null;
      ts.turnStartedAt = null;
      ts.endsAt = null;
      ts.finished = true;
      if (shouldCheckReveal) this._checkAllResponded(room);
      return;
    }
    ts.activePlayerId = ts.queue[ts.index];
    ts.turnStartedAt = Date.now();
    ts.finished = false;
    if (room.settings.roundTimeSec > 0) {
      const expectedPlayerId = ts.activePlayerId;
      ts.endsAt = Date.now() + room.settings.roundTimeSec * 1000;
      ts.timer = setTimeout(
        () => this._handleTeamTurnTimeout(room, teamKey, expectedPlayerId),
        room.settings.roundTimeSec * 1000
      );
    } else {
      ts.endsAt = null;
    }
  }

  _advanceTeamTurn(room, teamKey, shouldCheckReveal = false) {
    const ts = room.activeRound?.teamState?.[teamKey];
    if (!ts) return;
    if (ts.timer) {
      clearTimeout(ts.timer);
      ts.timer = null;
    }
    ts.index += 1;
    this._activateTeamTurn(room, teamKey, shouldCheckReveal);
  }

  _handleTeamTurnTimeout(room, teamKey, expectedPlayerId) {
    if (!this.rooms.has(room.code) || room.status !== 'playing') return;
    const ts = room.activeRound?.teamState?.[teamKey];
    if (!ts || ts.activePlayerId !== expectedPlayerId) return;
    if (ts.timer) {
      clearTimeout(ts.timer);
      ts.timer = null;
    }

    const player = room.players.get(expectedPlayerId);
    if (player && player.responseStatus === 'pending') {
      if (!Array.isArray(room.activeRound.timeouts)) {
        room.activeRound.timeouts = [];
      }
      const existingWrong = Array.isArray(room.activeRound.wrongGuesses)
        ? room.activeRound.wrongGuesses.find((w) => w.playerId === player.id)
        : null;
      player.lastPoints = 0;
      if (existingWrong) {
        existingWrong.timedOut = true;
        player.responseStatus = 'wrong';
      } else {
        player.responseStatus = 'timeout';
        room.activeRound.timeouts.push({
          playerId: player.id,
          playerName: player.name,
          team: teamKey
        });
      }
      const playerSocket = this.io.sockets.sockets.get(player.id);
      if (playerSocket) {
        playerSocket.emit('guess:result', {
          status: 'timeout',
          points: 0,
          message: 'Seu tempo esgotou! Passando a vez para o próximo do time.'
        });
      }
    }

    ts.index += 1;
    this._activateTeamTurn(room, teamKey, false);
    this.broadcastRoomState(room);
    this._checkAllResponded(room);
  }

  submitGuess(socket, payload) {
    const code = socket.data?.roomCode;
    if (!code) return false;
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) return false;

    const player = room.players.get(socket.id);
    if (!player || player.responseStatus !== 'pending') return false;

    const isTeamRound = this._isTeamMode(room);
    const activeTeamState =
      isTeamRound && player.team ? room.activeRound.teamState?.[player.team] : null;
    if (isTeamRound) {
      if (!activeTeamState || activeTeamState.activePlayerId !== player.id) {
        return false;
      }
    }

    const target = room.activeRound.anime;
    const animeId = payload?.animeId ? String(payload.animeId) : '';
    const rawGuessText = String(payload?.guessText || '').trim();
    const guessNorm = normalizeText(rawGuessText);

    if (!animeId && !guessNorm) return false;

    const turnStartedAt = activeTeamState?.turnStartedAt || room.activeRound.startedAt;

    if (room.activeRound.mode === 'dle' && this.dleProvider) {
      const catalog = room.activeRound.dleCatalog || [];
      let guessChar = null;
      if (animeId) {
        guessChar = catalog.find((c) => c.id === animeId) || null;
      }
      if (!guessChar && guessNorm) {
        guessChar =
          catalog.find(
            (c) =>
              normalizeText(c.canonicalTitle) === guessNorm ||
              (Array.isArray(c.aliases) && c.aliases.some((a) => normalizeText(a) === guessNorm))
          ) || null;
      }
      if (!guessChar) return false;

      if (!room.activeRound.dleHistory) room.activeRound.dleHistory = new Map();
      const playerHistory = room.activeRound.dleHistory.get(player.id) || [];
      if (playerHistory.some((r) => r.character.id === guessChar.id)) {
        socket.emit('dle:guessResult', {
          duplicate: true,
          message: 'Você já chutou esse personagem nesta rodada.'
        });
        return true;
      }

      const comparison = this.dleProvider.compareGuess(
        guessChar,
        target,
        room.activeRound.dleTheme
      );
      playerHistory.unshift(comparison);
      room.activeRound.dleHistory.set(player.id, playerHistory);
      player.dleAttempts = playerHistory.length;
      player.guessText = guessChar.canonicalTitle;

      const elapsedMs = Math.max(100, Date.now() - turnStartedAt);
      const scoringMode = room.settings.scoringMode || 'classic';

      if (comparison.isExactMatch) {
        const isFirst = room.activeRound.winners.length === 0;
        const points =
          scoringMode === 'speed' ? (SPEED_POINTS[room.activeRound.winners.length] ?? 4) : isFirst ? 1 : 0;

        player.guessTimeMs = elapsedMs;
        player.responseStatus = 'correct';
        player.lastPoints = points;
        player.score += points;
        player.correctCount += 1;
        player.totalCorrectTimeMs += elapsedMs;

        room.activeRound.winners.push({
          playerId: player.id,
          playerName: player.name,
          color: player.color,
          team: player.team || null,
          points,
          timeMs: elapsedMs,
          isFirst,
          attempts: playerHistory.length
        });

        if (scoringMode === 'classic') {
          socket.emit('dle:guessResult', {
            row: comparison,
            isCorrect: true,
            locked: true,
            attempts: playerHistory.length,
            message: 'Você acertou primeiro! Encerrando a rodada...'
          });
          this.io.to(room.code).emit('feed:event', {
            type: 'info',
            text: `${player.name} acertou primeiro! Encerrando a rodada...`
          });
          this._triggerRoundReveal(room, false);
        } else {
          socket.emit('dle:guessResult', {
            row: comparison,
            isCorrect: true,
            locked: true,
            attempts: playerHistory.length,
            message: 'Você acertou! Aguardando o fim da rodada para revelar os pontos...'
          });

          if (isTeamRound) this._advanceTeamTurn(room, player.team, false);
          this.broadcastRoomState(room);
          this._checkAllResponded(room);
        }
      } else {
        socket.emit('dle:guessResult', {
          row: comparison,
          isCorrect: false,
          locked: false,
          attempts: playerHistory.length
        });
        this.broadcastRoomState(room);
      }
      return true;
    }

    let isCorrect = false;
    if (animeId && animeId === target.id) {
      isCorrect = true;
    } else if (guessNorm) {
      const normalizedAliases = target.aliases.map(normalizeText);
      if (normalizedAliases.includes(guessNorm)) {
        isCorrect = true;
      }
    }

    const elapsedMs = Math.max(100, Date.now() - turnStartedAt);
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
          team: player.team || null,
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

        if (isTeamRound) this._advanceTeamTurn(room, player.team, false);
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
            team: player.team || null,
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
      return true;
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
        team: player.team || null,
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
        team: player.team || null,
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

    if (isTeamRound) this._advanceTeamTurn(room, player.team, false);
    this.broadcastRoomState(room);
    this._checkAllResponded(room);
    return true;
  }

  skipRound(socket) {
    const code = socket.data?.roomCode;
    if (!code) return;
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) return;

    const player = room.players.get(socket.id);
    if (!player || player.responseStatus !== 'pending') return;

    const isTeamRound = this._isTeamMode(room);
    const activeTeamState =
      isTeamRound && player.team ? room.activeRound.teamState?.[player.team] : null;
    if (isTeamRound) {
      if (!activeTeamState || activeTeamState.activePlayerId !== player.id) {
        return;
      }
    }

    const turnStartedAt = activeTeamState?.turnStartedAt || room.activeRound.startedAt;
    const elapsedMs = Math.max(100, Date.now() - turnStartedAt);
    player.responseStatus = 'skipped';
    player.lastPoints = 0;
    player.guessTimeMs = elapsedMs;

    let priorGuessText = '';
    if (Array.isArray(room.activeRound.wrongGuesses)) {
      const existingWrong = room.activeRound.wrongGuesses.find((w) => w.playerId === player.id);
      if (existingWrong) {
        priorGuessText = existingWrong.guessText || '';
        room.activeRound.wrongGuesses = room.activeRound.wrongGuesses.filter(
          (w) => w.playerId !== player.id
        );
      }
    }

    room.activeRound.skips.push({
      playerId: player.id,
      playerName: player.name,
      team: player.team || null,
      ...(priorGuessText ? { priorGuessText } : {})
    });

    socket.emit('guess:result', {
      status: 'skipped',
      points: 0,
      message: 'Você pulou esta rodada.'
    });

    if (isTeamRound) this._advanceTeamTurn(room, player.team, false);
    this.broadcastRoomState(room);
    this._checkAllResponded(room);
  }

  requestTeamTurn(socket) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) {
      return { ok: false, error: 'Nenhuma rodada ativa no momento.' };
    }
    if (!this._isTeamMode(room)) {
      return { ok: false, error: 'Disponível apenas no modo de times.' };
    }
    const player = room.players.get(socket.id);
    if (!player || !player.team || player.responseStatus !== 'pending') {
      return { ok: false, error: 'Você não pode pedir a vez agora.' };
    }
    const ts = room.activeRound.teamState?.[player.team];
    if (!ts || ts.finished || !ts.activePlayerId || ts.activePlayerId === player.id) {
      return { ok: false, error: 'Não há colega com a vez para pedir.' };
    }
    if (!ts.queue.includes(player.id) || ts.queue.indexOf(player.id) <= ts.index) {
      return { ok: false, error: 'Sua vez já passou nesta rodada.' };
    }
    if (!Array.isArray(ts.turnRequests)) ts.turnRequests = [];
    if (ts.turnRequests.some((r) => r.playerId === player.id)) {
      return { ok: true, alreadyRequested: true };
    }
    ts.turnRequests.push({ playerId: player.id, playerName: player.name });
    const activeSocket = this.io.sockets.sockets.get(ts.activePlayerId);
    if (activeSocket) {
      activeSocket.emit('feed:event', {
        type: 'info',
        text: `${player.name} pediu a vez!`
      });
    }
    this.broadcastRoomState(room);
    return { ok: true };
  }

  cancelTeamTurnRequest(socket) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound || !this._isTeamMode(room)) {
      return { ok: false, error: 'Nenhuma rodada ativa no momento.' };
    }
    const player = room.players.get(socket.id);
    if (!player || !player.team) {
      return { ok: false, error: 'Você não está em um time.' };
    }
    const ts = room.activeRound.teamState?.[player.team];
    if (ts && Array.isArray(ts.turnRequests)) {
      ts.turnRequests = ts.turnRequests.filter((r) => r.playerId !== player.id);
      this.broadcastRoomState(room);
    }
    return { ok: true };
  }

  passTeamTurn(socket, targetPlayerId) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound) {
      return { ok: false, error: 'Nenhuma rodada ativa no momento.' };
    }
    if (!this._isTeamMode(room)) {
      return { ok: false, error: 'Disponível apenas no modo de times.' };
    }
    const player = room.players.get(socket.id);
    if (!player || !player.team || player.responseStatus !== 'pending') {
      return { ok: false, error: 'Você não pode passar a vez agora.' };
    }
    const ts = room.activeRound.teamState?.[player.team];
    if (!ts || ts.finished || ts.activePlayerId !== player.id) {
      return { ok: false, error: 'Não é a sua vez.' };
    }
    if (!Array.isArray(ts.turnRequests)) ts.turnRequests = [];

    const resolvedTargetId = targetPlayerId
      ? String(targetPlayerId)
      : ts.turnRequests[0]?.playerId || '';
    const target = resolvedTargetId ? room.players.get(resolvedTargetId) : null;
    const targetIdx = resolvedTargetId ? ts.queue.indexOf(resolvedTargetId) : -1;

    if (
      !target ||
      target.connected === false ||
      target.team !== player.team ||
      target.id === player.id ||
      target.responseStatus !== 'pending' ||
      targetIdx <= ts.index
    ) {
      ts.turnRequests = ts.turnRequests.filter((r) => {
        const p = room.players.get(r.playerId);
        return (
          p &&
          p.connected !== false &&
          p.team === player.team &&
          p.id !== player.id &&
          p.responseStatus === 'pending' &&
          ts.queue.indexOf(p.id) > ts.index
        );
      });
      this.broadcastRoomState(room);
      return { ok: false, error: 'Colega indisponível para receber a vez.' };
    }

    if (ts.timer) {
      clearTimeout(ts.timer);
      ts.timer = null;
    }

    // Passing the turn counts as a skip for the active player
    const turnStartedAt = ts.turnStartedAt || room.activeRound.startedAt;
    const elapsedMs = Math.max(100, Date.now() - turnStartedAt);
    player.responseStatus = 'skipped';
    player.lastPoints = 0;
    player.guessTimeMs = elapsedMs;

    let priorGuessText = '';
    if (Array.isArray(room.activeRound.wrongGuesses)) {
      const existingWrong = room.activeRound.wrongGuesses.find((w) => w.playerId === player.id);
      if (existingWrong) {
        priorGuessText = existingWrong.guessText || '';
        room.activeRound.wrongGuesses = room.activeRound.wrongGuesses.filter(
          (w) => w.playerId !== player.id
        );
      }
    }

    room.activeRound.skips.push({
      playerId: player.id,
      playerName: player.name,
      team: player.team,
      passedTo: target.name,
      ...(priorGuessText ? { priorGuessText } : {})
    });

    socket.emit('guess:result', {
      status: 'skipped',
      points: 0,
      message: `Você passou a vez para ${target.name} (conta como pulo).`
    });

    // Promote requester to immediately next slot in the team queue
    if (targetIdx !== ts.index + 1) {
      ts.queue.splice(targetIdx, 1);
      ts.queue.splice(ts.index + 1, 0, target.id);
    }

    this._advanceTeamTurn(room, player.team, false);

    const targetSocket = this.io.sockets.sockets.get(target.id);
    if (targetSocket) {
      targetSocket.emit('feed:event', {
        type: 'info',
        text: `${player.name} passou a vez para você!`
      });
    }

    this.broadcastRoomState(room);
    this._checkAllResponded(room);
    return { ok: true };
  }

  declineTeamTurnRequest(socket, targetPlayerId) {
    const code = socket.data?.roomCode;
    if (!code) return { ok: false, error: 'Você não está em uma sala.' };
    const room = this.rooms.get(code);
    if (!room || room.status !== 'playing' || !room.activeRound || !this._isTeamMode(room)) {
      return { ok: false, error: 'Nenhuma rodada ativa no momento.' };
    }
    const player = room.players.get(socket.id);
    if (!player || !player.team) {
      return { ok: false, error: 'Você não está em um time.' };
    }
    const ts = room.activeRound.teamState?.[player.team];
    if (!ts || ts.finished || ts.activePlayerId !== player.id) {
      return { ok: false, error: 'Não é a sua vez.' };
    }
    if (!Array.isArray(ts.turnRequests)) ts.turnRequests = [];
    const tid = targetPlayerId ? String(targetPlayerId) : '';
    const declined = tid
      ? ts.turnRequests.filter((r) => r.playerId === tid)
      : [...ts.turnRequests];
    ts.turnRequests = tid
      ? ts.turnRequests.filter((r) => r.playerId !== tid)
      : [];
    for (const r of declined) {
      const targetSocket = this.io.sockets.sockets.get(r.playerId);
      if (targetSocket) {
        targetSocket.emit('feed:event', {
          type: 'info',
          text: `${player.name} preferiu manter a vez.`
        });
      }
    }
    this.broadcastRoomState(room);
    return { ok: true };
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
      totalRounds: room.matchRounds || room.settings.rounds,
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
    if (this._isTeamMode(room)) {
      const scores = this._getTeamScores(room, true);
      return scores.A.score === scores.B.score;
    }
    const connected = Array.from(room.players.values()).filter((p) => p.connected !== false);
    const players = connected.length > 0 ? connected : Array.from(room.players.values());
    if (players.length < 2) return false;
    const maxScore = Math.max(...players.map((p) => p.score));
    return players.filter((p) => p.score === maxScore).length >= 2;
  }

  _getTeamScores(room, revealAnswers = false) {
    if (!this._isTeamMode(room)) return null;
    const showExact = revealAnswers || room.status === 'reveal' || room.status === 'finished';
    const teams = {
      A: { id: 'A', name: 'Time A', score: 0, color: '#d41640', members: [] },
      B: { id: 'B', name: 'Time B', score: 0, color: '#2563eb', members: [] }
    };
    for (const p of room.players.values()) {
      if (p.team !== 'A' && p.team !== 'B') continue;
      const visibleScore = showExact ? p.score : Math.max(0, p.score - (p.lastPoints || 0));
      teams[p.team].score += visibleScore;
      teams[p.team].members.push({
        id: p.id,
        name: p.name,
        color: p.color,
        score: visibleScore,
        connected: p.connected !== false
      });
    }
    return teams;
  }

  _buildTeamTurnsPayload(room) {
    if (!this._isTeamMode(room) || !room.activeRound?.teamState) return null;
    const out = {};
    for (const tKey of ['A', 'B']) {
      const ts = room.activeRound.teamState[tKey];
      if (!ts) {
        out[tKey] = {
          activePlayerId: null,
          activePlayerName: '',
          turnIndex: 0,
          totalInTeam: 0,
          endsAt: null,
          remainingMs: 0,
          finished: true,
          queue: [],
          turnRequests: []
        };
        continue;
      }
      const activeP = ts.activePlayerId ? room.players.get(ts.activePlayerId) : null;
      out[tKey] = {
        activePlayerId: ts.activePlayerId || null,
        activePlayerName: activeP ? activeP.name : '',
        turnIndex: Math.min(ts.index, ts.queue.length),
        totalInTeam: ts.queue.length,
        endsAt: ts.endsAt || null,
        remainingMs: ts.endsAt ? Math.max(0, ts.endsAt - Date.now()) : 0,
        finished: Boolean(ts.finished),
        queue: ts.queue.map((id) => {
          const p = room.players.get(id);
          return {
            id,
            name: p ? p.name : '?',
            responseStatus: p ? p.responseStatus : 'skipped'
          };
        }),
        turnRequests: Array.isArray(ts.turnRequests)
          ? ts.turnRequests.map((r) => ({ playerId: r.playerId, playerName: r.playerName }))
          : []
      };
    }
    return out;
  }

  _getTeamRanking(room) {
    const scores = this._getTeamScores(room, true);
    if (!scores) return null;
    const list = [scores.A, scores.B].sort((a, b) => b.score - a.score);
    return list.map((t, idx) => ({
      ...t,
      rank: idx > 0 && t.score === list[idx - 1].score ? 1 : idx + 1
    }));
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
    room.matchRounds = null;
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
    room.matchRounds = null;
    room.activeRound = null;
    room.nextRoundPromise = null;
    room.finishEndsAt = Date.now() + FINISH_DURATION_MS;

    const ranking = this._getSortedPlayers(room, true);
    const teamScores = this._getTeamScores(room, true);
    const teamRanking = this._getTeamRanking(room);
    this.broadcastRoomState(room);
    this.io.to(room.code).emit('game:finished', {
      teamMode: room.settings.teamMode || 'ffa',
      teamSize: this._getTeamSize(room),
      teamScores,
      teamRanking,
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

  _clearTeamTimers(room) {
    if (room.activeRound?.teamState) {
      for (const tKey of ['A', 'B']) {
        const ts = room.activeRound.teamState[tKey];
        if (ts?.timer) {
          clearTimeout(ts.timer);
          ts.timer = null;
        }
      }
    }
  }

  _clearTimers(room) {
    this._clearTeamTimers(room);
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
          team: p.team || null,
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
                  : room.settings.scoringMode === 'speed'
                    ? p.responseStatus === 'correct'
                      ? 'solved'
                      : 'timeout'
                    : 'answered',
          lastPoints: showExact ? p.lastPoints : 0,
          dleAttempts: p.dleAttempts || 0,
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
    const totalRounds = room.matchRounds || room.settings.rounds;
    return {
      mode: r.mode,
      isMarathon: Boolean(r.isMarathon),
      openingFormat: r.openingFormat,
      dleTheme: r.dleTheme || null,
      dleThemeLabel: r.dleThemeLabel || '',
      dleColumns: r.dleColumns || [],
      scoringMode: room.settings.scoringMode || 'classic',
      teamMode: room.settings.teamMode || 'ffa',
      teamSize: this._getTeamSize(room),
      teamScores: this._getTeamScores(room),
      teamTurns: this._buildTeamTurnsPayload(room),
      maxDurationSec: r.maxDurationSec || 30,
      startOffsetSec: r.startOffsetSec || 0,
      roundNumber: room.currentRound,
      totalRounds,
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
    const totalRounds = room.matchRounds || room.settings.rounds;
    const willContinueOvertime =
      room.currentRound >= totalRounds &&
      this._hasFirstPlaceTie(room) &&
      room.overtimeRound < MAX_OVERTIME_ROUNDS;

    return {
      mode: r.mode,
      isMarathon: Boolean(r.isMarathon),
      openingFormat: r.openingFormat,
      dleTheme: r.dleTheme || null,
      dleThemeLabel: r.dleThemeLabel || '',
      dleColumns: r.dleColumns || [],
      dleTarget:
        r.mode === 'dle' && this.dleProvider
          ? this.dleProvider.buildTargetReveal(r.anime, r.dleTheme)
          : null,
      scoringMode: room.settings.scoringMode || 'classic',
      teamMode: room.settings.teamMode || 'ffa',
      teamSize: this._getTeamSize(room),
      teamScores: this._getTeamScores(room, true),
      maxDurationSec: r.maxDurationSec || 30,
      startOffsetSec: r.startOffsetSec || 0,
      roundNumber: room.currentRound,
      totalRounds,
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
      isLastRound: room.currentRound >= totalRounds && !willContinueOvertime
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
    const filteredCount =
      room.settings.mode === 'marathon'
        ? this._getAvailableMarathonModes(room).reduce(
            (sum, m) => sum + this._getModePoolCount(m),
            0
          )
        : activeProv
          ? room.settings.mode === 'dle'
            ? activeProv.getFilteredCount(room.settings.dleTheme || 'all')
            : activeProv.getFilteredCount
              ? activeProv.getFilteredCount(filters)
              : activeProv.catalog.length
          : 0;

    this.io.to(room.code).emit('room:state', {
      code: room.code,
      hostId: room.hostId,
      status: room.status,
      settings: room.settings,
      activeRoundMode: room.activeRound?.mode || null,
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
      teamMode: room.settings.teamMode || 'ffa',
      teamSize: this._getTeamSize(room),
      teamScores: this._getTeamScores(room),
      teamTurns: this._buildTeamTurnsPayload(room),
      finishRemainingMs:
        room.status === 'finished' && room.finishEndsAt
          ? Math.max(0, room.finishEndsAt - Date.now())
          : 0,
      filteredCount,
      catalogCount: activeProv ? activeProv.catalog?.length || filteredCount : 0,
      animeCatalogCount: this.animeProvider.catalog.length,
      characterCatalogCount: this.characterProvider ? this.characterProvider.catalog.length : 0,
      seriesAvailable: Boolean(this.seriesProvider),
      movieAvailable: Boolean(this.movieProvider),
      dleAvailable: Boolean(this.dleProvider),
      dleThemes: this.dleProvider ? this.dleProvider.getThemesStatus() : [],
      providerName: this.animeProvider.providerName
    });
  }
}

module.exports = GameManager;
