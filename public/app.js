const socket = io();

// --- State ---
const state = {
  myId: null,
  room: null,
  activeMode: 'anime',
  openingFormat: 'audio',
  maxOpeningSec: 30,
  catalog: [],
  filteredMatches: [],
  activeSuggestionIndex: -1,
  hasRespondedThisRound: false,
  currentFrameUrl: '',
  currentMediaUrl: '',
  finishTimerInterval: null
};

// --- DOM Elements ---
const views = {
  home: document.getElementById('view-home'),
  lobby: document.getElementById('view-lobby'),
  game: document.getElementById('view-game'),
  finished: document.getElementById('view-finished')
};

const el = {
  providerSubtitle: document.getElementById('provider-subtitle'),
  catalogPill: document.getElementById('catalog-pill'),
  btnLeaveRoom: document.getElementById('btn-leave-room'),
  inputNickname: document.getElementById('input-nickname'),
  inputRoomCode: document.getElementById('input-room-code'),
  btnCreateRoom: document.getElementById('btn-create-room'),
  btnJoinRoom: document.getElementById('btn-join-room'),
  homeError: document.getElementById('home-error'),

  lobbyRoomCode: document.getElementById('lobby-room-code'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  modeSelector: document.getElementById('mode-selector'),
  openingFormatWrap: document.getElementById('opening-format-wrap'),
  openingFormatSelector: document.getElementById('opening-format-selector'),
  inputRounds: document.getElementById('input-rounds'),
  roundPresets: document.getElementById('round-presets'),
  labelPool: document.getElementById('label-pool'),
  selectPool: document.getElementById('select-pool'),
  lobbyHostHint: document.getElementById('lobby-host-hint'),
  btnStartGame: document.getElementById('btn-start-game'),
  waitingHostMsg: document.getElementById('waiting-host-msg'),
  lobbyError: document.getElementById('lobby-error'),
  lobbyPlayerCount: document.getElementById('lobby-player-count'),
  lobbyPlayers: document.getElementById('lobby-players'),

  gameRoundBadge: document.getElementById('game-round-badge'),
  gameModeBadge: document.getElementById('game-mode-badge'),
  gameRoomBadge: document.getElementById('game-room-badge'),
  responsesBadge: document.getElementById('responses-badge'),
  responsesBarFill: document.getElementById('responses-bar-fill'),
  frameCard: document.getElementById('frame-card'),
  frameLoading: document.getElementById('frame-loading'),
  frameLoadingText: document.getElementById('frame-loading-text'),
  frameCanvas: document.getElementById('frame-canvas'),
  openingVideo: document.getElementById('opening-video'),
  openingAudio: document.getElementById('opening-audio'),
  openingAudioStage: document.getElementById('opening-audio-stage'),
  audioEqualizer: document.getElementById('audio-equalizer'),
  audioStageStatus: document.getElementById('audio-stage-status'),
  openingControls: document.getElementById('opening-controls'),
  btnMediaToggle: document.getElementById('btn-media-toggle'),
  btnMediaReplay: document.getElementById('btn-media-replay'),
  mediaProgressFill: document.getElementById('media-progress-fill'),
  mediaTimeText: document.getElementById('media-time-text'),
  inputMediaVolume: document.getElementById('input-media-volume'),

  guessBox: document.getElementById('guess-box'),
  inputGuess: document.getElementById('input-guess'),
  btnSubmitGuess: document.getElementById('btn-submit-guess'),
  btnSkip: document.getElementById('btn-skip'),
  guessHint: document.getElementById('guess-hint'),
  autocompleteList: document.getElementById('autocomplete-list'),
  guessFeedback: document.getElementById('guess-feedback'),

  revealBox: document.getElementById('reveal-box'),
  revealPoster: document.getElementById('reveal-poster'),
  revealTitle: document.getElementById('reveal-title'),
  revealEnglish: document.getElementById('reveal-english'),
  revealEpisode: document.getElementById('reveal-episode'),
  revealWinnersList: document.getElementById('reveal-winners-list'),
  btnNextRound: document.getElementById('btn-next-round'),
  revealWaitHost: document.getElementById('reveal-wait-host'),

  gamePlayerCount: document.getElementById('game-player-count'),
  gameLeaderboard: document.getElementById('game-leaderboard'),
  eventFeed: document.getElementById('event-feed'),

  podium: document.getElementById('podium'),
  finalRanking: document.getElementById('final-ranking'),
  finishTimerText: document.getElementById('finish-timer-text'),
  finishTimerBar: document.getElementById('finish-timer-bar'),

  toast: document.getElementById('toast')
};

// --- Utilities ---
function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPoints(score) {
  return score === 1 ? '1 pt' : `${score} pts`;
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toast.classList.add('hidden'), 2600);
}

function showView(name) {
  for (const [k, node] of Object.entries(views)) {
    node.classList.toggle('hidden', k !== name);
  }
  el.btnLeaveRoom.classList.toggle('hidden', name === 'home');
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.myId);
}

function lockRoundInputs(locked) {
  el.inputGuess.disabled = locked;
  el.btnSubmitGuess.disabled = locked;
  el.btnSkip.disabled = locked;
}

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function getActiveMediaEl() {
  return state.openingFormat === 'video' ? el.openingVideo : el.openingAudio;
}

function applyVolume(vol) {
  const v = Math.max(0, Math.min(1, Number(vol)));
  el.openingAudio.volume = v;
  el.openingVideo.volume = v;
  localStorage.setItem('animequiz_volume', String(v));
}

function stopOpeningMedia() {
  for (const media of [el.openingAudio, el.openingVideo]) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  state.currentMediaUrl = '';
  el.openingVideo.classList.add('hidden');
  el.openingAudioStage.classList.add('hidden');
  el.openingControls.classList.add('hidden');
  el.audioEqualizer.classList.remove('playing');
  el.mediaProgressFill.style.width = '0%';
  el.mediaTimeText.textContent = `00:00 / ${formatSeconds(state.maxOpeningSec)}`;
  el.btnMediaToggle.textContent = '▶ Tocar';
}

function syncMediaPlaybackUI() {
  const media = getActiveMediaEl();
  const limit = state.maxOpeningSec || 30;
  const current = Math.min(media.currentTime || 0, limit);
  const pct = Math.max(0, Math.min(100, (current / limit) * 100));

  el.mediaProgressFill.style.width = `${pct}%`;
  el.mediaTimeText.textContent = `${formatSeconds(current)} / ${formatSeconds(limit)}`;

  const finishedSnippet = current >= limit - 0.1 || media.ended;
  if (!media.paused && !finishedSnippet) {
    el.btnMediaToggle.textContent = '⏸ Pausar';
    el.audioEqualizer.classList.add('playing');
    el.audioStageStatus.textContent = `🎵 Tocando Opening (${formatSeconds(current)} / ${formatSeconds(limit)})`;
  } else if (finishedSnippet) {
    el.btnMediaToggle.textContent = '↺ Ouvir novamente';
    el.audioEqualizer.classList.remove('playing');
    el.audioStageStatus.textContent = '✅ Trecho de 30s concluído — clique em Ouvir novamente se precisar';
  } else {
    el.btnMediaToggle.textContent = '▶ Tocar';
    el.audioEqualizer.classList.remove('playing');
    el.audioStageStatus.textContent = '⏸️ Pausado — clique em Tocar para ouvir a opening';
  }
}

for (const media of [el.openingAudio, el.openingVideo]) {
  media.addEventListener('timeupdate', () => {
    const limit = state.maxOpeningSec || 30;
    if (media.currentTime >= limit) {
      media.pause();
      media.currentTime = limit;
    }
    if (media === getActiveMediaEl()) syncMediaPlaybackUI();
  });
  media.addEventListener('play', () => {
    if (media === getActiveMediaEl()) syncMediaPlaybackUI();
  });
  media.addEventListener('pause', () => {
    if (media === getActiveMediaEl()) syncMediaPlaybackUI();
  });
  media.addEventListener('ended', () => {
    if (media === getActiveMediaEl()) syncMediaPlaybackUI();
  });
}

el.btnMediaToggle.addEventListener('click', () => {
  const media = getActiveMediaEl();
  const limit = state.maxOpeningSec || 30;
  if (!media.paused) {
    media.pause();
  } else {
    if (media.currentTime >= limit - 0.2 || media.ended) {
      media.currentTime = 0;
    }
    media.play().catch(() => {
      showToast('Não foi possível reproduzir o áudio.');
    });
  }
});

el.btnMediaReplay.addEventListener('click', () => {
  const media = getActiveMediaEl();
  media.currentTime = 0;
  media.play().catch(() => {});
});

el.inputMediaVolume.addEventListener('input', () => {
  applyVolume(el.inputMediaVolume.value);
});

async function startOpeningPlayback(mediaUrl, format, maxDurationSec = 30) {
  stopOpeningMedia();
  if (!mediaUrl) return;

  state.openingFormat = format === 'video' ? 'video' : 'audio';
  state.maxOpeningSec = maxDurationSec || 30;
  state.currentMediaUrl = mediaUrl;

  el.frameCanvas.classList.add('hidden');
  el.frameLoading.classList.remove('hidden');
  el.openingControls.classList.remove('hidden');

  const media = getActiveMediaEl();
  const savedVol = localStorage.getItem('animequiz_volume');
  if (savedVol !== null) {
    el.inputMediaVolume.value = savedVol;
    applyVolume(savedVol);
  } else {
    applyVolume(el.inputMediaVolume.value);
  }

  media.src = mediaUrl;
  media.currentTime = 0;

  const onReady = () => {
    if (state.currentMediaUrl !== mediaUrl) return;
    el.frameLoading.classList.add('hidden');
    if (state.openingFormat === 'video') {
      el.openingVideo.classList.remove('hidden');
      el.openingAudioStage.classList.add('hidden');
    } else {
      el.openingVideo.classList.add('hidden');
      el.openingAudioStage.classList.remove('hidden');
    }
    syncMediaPlaybackUI();
    media.play().catch(() => {
      el.audioStageStatus.textContent = '🔊 Clique em "▶ Tocar" abaixo para iniciar a opening';
      syncMediaPlaybackUI();
    });
  };

  media.addEventListener('canplay', onReady, { once: true });
  media.addEventListener(
    'error',
    () => {
      if (state.currentMediaUrl !== mediaUrl) return;
      el.frameLoadingText.textContent = 'Erro ao carregar a opening.';
    },
    { once: true }
  );
  media.load();
}

// Block right-click / drag on the frame card so players cannot open or save the image/video
for (const evtName of ['contextmenu', 'dragstart', 'selectstart']) {
  el.frameCard.addEventListener(evtName, (e) => e.preventDefault());
  el.revealBox.addEventListener(evtName, (e) => {
    if (e.target.closest('.reveal-poster') || evtName === 'contextmenu') {
      e.preventDefault();
    }
  });
}

async function renderProtectedFrame(frameUrl) {
  if (!frameUrl) return;
  state.currentFrameUrl = frameUrl;
  el.frameLoading.classList.remove('hidden');
  el.frameCanvas.classList.add('hidden');

  try {
    const res = await fetch(frameUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error('Falha ao carregar imagem');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);

    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          if (state.currentFrameUrl === frameUrl) {
            el.frameCanvas.width = img.naturalWidth || 1280;
            el.frameCanvas.height = img.naturalHeight || 720;
            const ctx = el.frameCanvas.getContext('2d');
            ctx.clearRect(0, 0, el.frameCanvas.width, el.frameCanvas.height);
            ctx.drawImage(img, 0, 0);
            el.frameLoading.classList.add('hidden');
            el.frameCanvas.classList.remove('hidden');
          }
          resolve();
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(objUrl);
        reject(err);
      };
      img.src = objUrl;
    });
  } catch {
    el.frameLoadingText.textContent = 'Não foi possível carregar a imagem.';
  }
}

function stopFinishCountdown() {
  if (state.finishTimerInterval) {
    clearInterval(state.finishTimerInterval);
    state.finishTimerInterval = null;
  }
}

function startFinishCountdown(remainingMs, totalMs = 15000) {
  stopFinishCountdown();
  const endsAt = Date.now() + remainingMs;
  const tick = () => {
    const left = Math.max(0, endsAt - Date.now());
    const secs = Math.ceil(left / 1000);
    const pct = Math.max(0, Math.min(100, (left / totalMs) * 100));
    el.finishTimerText.textContent = `${secs}s`;
    el.finishTimerBar.style.width = `${pct}%`;
    if (left <= 0) {
      stopFinishCountdown();
    }
  };
  tick();
  state.finishTimerInterval = setInterval(tick, 100);
}

// --- Poll Provider Status ---
async function pollStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    const provider = data.provider || 'API';
    el.providerSubtitle.textContent = `Quiz Multiplayer • ${provider} + AniList`;

    const parts = [];
    if (data.ready && data.catalogCount > 0) parts.push(`${provider}: ${data.catalogCount} animes`);
    if (data.charactersReady && data.characterCount > 0) parts.push(`AniList: ${data.characterCount} personagens`);

    if (parts.length > 0) {
      el.catalogPill.textContent = parts.join(' • ');
      el.catalogPill.className = 'pill pill-success';
      if (data.loadingMore || data.charactersLoadingMore || !data.charactersReady || !data.ready) {
        setTimeout(pollStatus, 3000);
      }
    } else if (data.lastError) {
      el.catalogPill.textContent = `Erro ao conectar na ${provider} API`;
      el.catalogPill.className = 'pill pill-muted';
      setTimeout(pollStatus, 5000);
    } else {
      el.catalogPill.textContent = 'Carregando catálogos...';
      setTimeout(pollStatus, 1800);
    }
  } catch {
    setTimeout(pollStatus, 3000);
  }
}

// --- Init from URL ---
(function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  if (code) {
    el.inputRoomCode.value = code.toUpperCase().slice(0, 4);
  }
  const savedNick = localStorage.getItem('animequiz_nick');
  if (savedNick) {
    el.inputNickname.value = savedNick;
  }
  pollStatus();
})();

// --- Home Actions ---
function getNickname() {
  const nick = el.inputNickname.value.trim();
  if (nick) localStorage.setItem('animequiz_nick', nick);
  return nick;
}

el.btnCreateRoom.addEventListener('click', () => {
  el.homeError.classList.add('hidden');
  const playerName = getNickname();
  socket.emit('room:create', { playerName }, (res) => {
    if (!res?.ok) {
      el.homeError.textContent = res?.error || 'Não foi possível criar a sala.';
      el.homeError.classList.remove('hidden');
      return;
    }
    state.myId = res.playerId;
    history.replaceState(null, '', `?room=${res.code}`);
  });
});

el.btnJoinRoom.addEventListener('click', () => {
  el.homeError.classList.add('hidden');
  const playerName = getNickname();
  const roomCode = el.inputRoomCode.value.trim().toUpperCase();
  if (roomCode.length < 4) {
    el.homeError.textContent = 'Digite um código de sala de 4 caracteres.';
    el.homeError.classList.remove('hidden');
    return;
  }
  socket.emit('room:join', { roomCode, playerName }, (res) => {
    if (!res?.ok) {
      el.homeError.textContent = res?.error || 'Não foi possível entrar na sala.';
      el.homeError.classList.remove('hidden');
      return;
    }
    state.myId = res.playerId;
    history.replaceState(null, '', `?room=${res.code}`);
  });
});

el.inputRoomCode.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') el.btnJoinRoom.click();
});

el.btnLeaveRoom.addEventListener('click', () => {
  window.location.href = '/';
});

// --- Lobby Actions ---
el.btnCopyLink.addEventListener('click', async () => {
  if (!state.room) return;
  const url = `${window.location.origin}/?room=${state.room.code}`;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Link de convite copiado!');
  } catch {
    showToast(`Link: ${url}`);
  }
});

el.btnCopyCode.addEventListener('click', async () => {
  if (!state.room) return;
  try {
    await navigator.clipboard.writeText(state.room.code);
    showToast(`Código ${state.room.code} copiado!`);
  } catch {
    showToast(`Código: ${state.room.code}`);
  }
});

function updateModeUI(mode, openingFormat = null) {
  state.activeMode = ['anime', 'character', 'opening'].includes(mode) ? mode : 'anime';
  if (openingFormat === 'audio' || openingFormat === 'video') {
    state.openingFormat = openingFormat;
  }

  const isChar = state.activeMode === 'character';
  const isOpening = state.activeMode === 'opening';
  const isAudioOpening = isOpening && state.openingFormat === 'audio';

  el.modeSelector.querySelectorAll('.mode-card').forEach((card) => {
    card.classList.toggle('active', card.dataset.mode === state.activeMode);
  });

  el.openingFormatWrap.classList.toggle('hidden', !isOpening);
  el.openingFormatSelector.querySelectorAll('.format-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.format === state.openingFormat);
  });

  el.labelPool.textContent = isChar ? 'Lista de personagens (AniList)' : 'Lista de animes';
  el.gameModeBadge.textContent = isChar
    ? '🧙 Personagem'
    : isOpening
      ? state.openingFormat === 'video'
        ? '🎵 Opening (Vídeo)'
        : '🎵 Opening (Áudio)'
      : '🎬 Anime';

  el.frameCard.classList.toggle('mode-character', isChar);
  el.frameCard.classList.toggle('mode-opening-audio', isAudioOpening);

  el.frameLoadingText.textContent = isChar
    ? 'Buscando personagem aleatório...'
    : isOpening
      ? 'Carregando opening aleatória...'
      : 'Buscando frame aleatório...';

  el.inputGuess.placeholder = isChar
    ? 'Digite o nome do personagem (1 tentativa por rodada)...'
    : 'Digite o nome do anime (1 tentativa por rodada)...';
  el.guessHint.innerHTML = isChar
    ? 'Você tem apenas <strong>1 tentativa</strong>. Escolha o personagem na lista ou clique em <strong>Pular</strong>.'
    : 'Você tem apenas <strong>1 tentativa</strong>. Escolha o anime na lista ou clique em <strong>Pular</strong>.';
}

function updateRoundPresetHighlight(value) {
  const chips = el.roundPresets.querySelectorAll('.preset-chip');
  chips.forEach((chip) => {
    chip.classList.toggle('active', Number(chip.dataset.rounds) === Number(value));
  });
}

function emitSettings(clampRounds = false, modeOverride = null, formatOverride = null) {
  if (!isHost()) return;
  let rounds = Math.floor(Number(el.inputRounds.value));
  if (!Number.isFinite(rounds) || rounds < 1) {
    if (!clampRounds) return;
    rounds = 1;
    el.inputRounds.value = '1';
  } else if (rounds > 200) {
    rounds = 200;
    if (clampRounds) el.inputRounds.value = '200';
  }
  const mode = modeOverride || state.activeMode || 'anime';
  const openingFormat = formatOverride || state.openingFormat || 'audio';
  updateRoundPresetHighlight(rounds);
  socket.emit('room:updateSettings', {
    mode,
    openingFormat,
    rounds,
    poolSize: Number(el.selectPool.value)
  });
}

el.modeSelector.addEventListener('click', (e) => {
  const card = e.target.closest('.mode-card');
  if (!card || !isHost()) return;
  const newMode = card.dataset.mode;
  updateModeUI(newMode);
  emitSettings(true, newMode);
});

el.openingFormatSelector.addEventListener('click', (e) => {
  const pill = e.target.closest('.format-pill');
  if (!pill || !isHost()) return;
  const newFormat = pill.dataset.format;
  updateModeUI(state.activeMode, newFormat);
  emitSettings(true, null, newFormat);
});

el.inputRounds.addEventListener('input', () => emitSettings(false));
el.inputRounds.addEventListener('change', () => emitSettings(true));
el.selectPool.addEventListener('change', () => emitSettings(true));

el.roundPresets.addEventListener('click', (e) => {
  const chip = e.target.closest('.preset-chip');
  if (!chip || !isHost()) return;
  el.inputRounds.value = chip.dataset.rounds;
  emitSettings(true);
});

el.btnStartGame.addEventListener('click', () => {
  el.lobbyError.classList.add('hidden');
  socket.emit('game:start');
});

el.btnNextRound.addEventListener('click', () => {
  socket.emit('game:nextRound');
});

el.btnSkip.addEventListener('click', () => {
  if (state.hasRespondedThisRound) return;
  closeAutocomplete();
  state.hasRespondedThisRound = true;
  lockRoundInputs(true);
  socket.emit('game:skip');
});

// --- Autocomplete Engine ---
function searchCatalog(query) {
  const q = normalize(query);
  if (!q) return [];

  const scored = [];
  for (const anime of state.catalog) {
    let bestScore = Infinity;
    for (let i = 0; i < anime.aliases.length; i++) {
      const aliasNorm = normalize(anime.aliases[i]);
      if (!aliasNorm) continue;
      if (aliasNorm === q) {
        bestScore = Math.min(bestScore, 0);
      } else if (aliasNorm.startsWith(q)) {
        bestScore = Math.min(bestScore, 1 + i * 0.1);
      } else if (aliasNorm.includes(` ${q}`)) {
        bestScore = Math.min(bestScore, 2 + i * 0.1);
      } else if (aliasNorm.includes(q)) {
        bestScore = Math.min(bestScore, 3 + i * 0.1);
      }
    }
    if (bestScore < Infinity) {
      scored.push({ anime, score: bestScore });
    }
  }

  scored.sort(
    (a, b) => a.score - b.score || a.anime.canonicalTitle.localeCompare(b.anime.canonicalTitle)
  );
  return scored.slice(0, 8).map((s) => s.anime);
}

function highlightMatch(text, rawQuery) {
  const escaped = escapeHtml(text);
  const q = rawQuery.trim();
  if (!q) return escaped;
  const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    return escaped.replace(new RegExp(`(${safeQ})`, 'ig'), '<span class="ac-match">$1</span>');
  } catch {
    return escaped;
  }
}

function renderAutocomplete() {
  const rawQuery = el.inputGuess.value;
  if (!rawQuery.trim() || state.hasRespondedThisRound) {
    closeAutocomplete();
    return;
  }

  state.filteredMatches = searchCatalog(rawQuery);
  state.activeSuggestionIndex = state.filteredMatches.length > 0 ? 0 : -1;

  if (state.filteredMatches.length === 0) {
    const noun = state.activeMode === 'character' ? 'Nenhum personagem' : 'Nenhum anime';
    el.autocompleteList.innerHTML = `<li class="autocomplete-item"><span class="ac-secondary">${noun} da lista corresponde a "${escapeHtml(rawQuery)}"</span></li>`;
    el.autocompleteList.classList.remove('hidden');
    return;
  }

  el.autocompleteList.innerHTML = state.filteredMatches
    .map((item, idx) => {
      const activeClass = idx === state.activeSuggestionIndex ? 'active' : '';
      const subText = item.englishTitle
        ? state.activeMode === 'character'
          ? escapeHtml(item.englishTitle)
          : highlightMatch(item.englishTitle, rawQuery)
        : '';
      const sub = subText ? `<span class="ac-secondary">${subText}</span>` : '';
      return `
        <li class="autocomplete-item ${activeClass}" data-index="${idx}" role="option">
          <span class="ac-primary">${highlightMatch(item.canonicalTitle, rawQuery)}</span>
          ${sub}
        </li>
      `;
    })
    .join('');

  el.autocompleteList.classList.remove('hidden');
  // On desktop, automatically flip dropdown upward if there isn't enough space below
  const rect = el.inputGuess.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom;
  const shouldDropUp = window.innerWidth <= 860 || spaceBelow < 240;
  el.autocompleteList.classList.toggle('drop-up', shouldDropUp);
}

function closeAutocomplete() {
  el.autocompleteList.classList.add('hidden');
  el.autocompleteList.innerHTML = '';
  state.filteredMatches = [];
  state.activeSuggestionIndex = -1;
}

function submitAnimeChoice(anime) {
  if (state.hasRespondedThisRound) return;
  if (!anime) {
    const noun = state.activeMode === 'character' ? 'um personagem' : 'um anime';
    showToast(`Selecione ${noun} da lista ou clique em Pular.`);
    return;
  }
  closeAutocomplete();
  state.hasRespondedThisRound = true;
  lockRoundInputs(true);
  el.inputGuess.value = anime.canonicalTitle;

  socket.emit('game:guess', {
    animeId: anime.id,
    guessText: anime.canonicalTitle
  });
}

el.inputGuess.addEventListener('input', () => {
  renderAutocomplete();
});

el.inputGuess.addEventListener('keydown', (e) => {
  if (state.hasRespondedThisRound) return;

  if (e.key === 'ArrowDown') {
    if (state.filteredMatches.length > 0) {
      e.preventDefault();
      state.activeSuggestionIndex = (state.activeSuggestionIndex + 1) % state.filteredMatches.length;
      updateActiveSuggestionHighlight();
    }
  } else if (e.key === 'ArrowUp') {
    if (state.filteredMatches.length > 0) {
      e.preventDefault();
      state.activeSuggestionIndex =
        (state.activeSuggestionIndex - 1 + state.filteredMatches.length) % state.filteredMatches.length;
      updateActiveSuggestionHighlight();
    }
  } else if (e.key === 'Escape') {
    closeAutocomplete();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (state.activeSuggestionIndex >= 0 && state.filteredMatches[state.activeSuggestionIndex]) {
      submitAnimeChoice(state.filteredMatches[state.activeSuggestionIndex]);
    } else if (el.inputGuess.value.trim()) {
      const exact = findExactCatalogMatch(el.inputGuess.value);
      submitAnimeChoice(exact);
    }
  }
});

function findExactCatalogMatch(rawText) {
  const norm = normalize(rawText);
  if (!norm) return null;
  for (const anime of state.catalog) {
    if (anime.aliases.some((a) => normalize(a) === norm)) {
      return anime;
    }
  }
  return null;
}

function updateActiveSuggestionHighlight() {
  const items = el.autocompleteList.querySelectorAll('.autocomplete-item[data-index]');
  items.forEach((node) => {
    const idx = Number(node.dataset.index);
    node.classList.toggle('active', idx === state.activeSuggestionIndex);
    if (idx === state.activeSuggestionIndex) {
      node.scrollIntoView({ block: 'nearest' });
    }
  });
}

el.autocompleteList.addEventListener('click', (e) => {
  const item = e.target.closest('.autocomplete-item[data-index]');
  if (!item) return;
  const idx = Number(item.dataset.index);
  const anime = state.filteredMatches[idx];
  if (anime) {
    submitAnimeChoice(anime);
  }
});

el.btnSubmitGuess.addEventListener('click', () => {
  if (state.hasRespondedThisRound) return;
  if (state.activeSuggestionIndex >= 0 && state.filteredMatches[state.activeSuggestionIndex]) {
    submitAnimeChoice(state.filteredMatches[state.activeSuggestionIndex]);
  } else if (el.inputGuess.value.trim()) {
    const exact = findExactCatalogMatch(el.inputGuess.value);
    submitAnimeChoice(exact);
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.autocomplete-wrap')) {
    closeAutocomplete();
  }
});

// --- Rendering Helpers ---
function renderPlayersList(container, players, mode = 'lobby') {
  container.innerHTML = players
    .map((p, index) => {
      const isMe = p.id === state.myId;
      const initial = (p.name || '?')[0].toUpperCase();
      const crown = p.isHost ? ' 👑' : '';
      const youTag = isMe ? ' (você)' : '';

      let statusLine = '';
      let extraClass = '';

      if (mode === 'game') {
        if (p.responseStatus === 'correct' && p.lastPoints > 0) {
          statusLine = `<div class="player-sub" style="color:#6ee7b7">🏆 Acertou primeiro! (+1 pt)</div>`;
          extraClass = 'winner';
        } else if (p.responseStatus === 'correct') {
          statusLine = `<div class="player-sub" style="color:#a5f3fc">✅ Acertou (sem ponto)</div>`;
          extraClass = 'responded';
        } else if (p.responseStatus === 'wrong') {
          statusLine = `<div class="player-sub" style="color:#fda4af">❌ Errou</div>`;
        } else if (p.responseStatus === 'skipped') {
          statusLine = `<div class="player-sub" style="color:#fde68a">⏭️ Pulou</div>`;
        } else if (p.responseStatus === 'answered') {
          statusLine = `<div class="player-sub" style="color:#c4b5fd">🔒 Respondeu</div>`;
          extraClass = 'responded';
        } else {
          statusLine = `<div class="player-sub">🤔 Pensando...</div>`;
        }
      } else if (mode === 'lobby' && p.isHost) {
        statusLine = `<div class="player-sub">Anfitrião</div>`;
      }

      const rankPrefix = mode !== 'lobby' ? `#${index + 1} ` : '';
      return `
        <li class="player-item ${isMe ? 'is-me' : ''} ${extraClass}">
          <div class="player-left">
            <div class="avatar" style="background:${escapeHtml(p.color)}">${escapeHtml(initial)}</div>
            <div style="min-width:0">
              <div class="player-name">${rankPrefix}${escapeHtml(p.name)}${crown}${youTag}</div>
              ${statusLine}
            </div>
          </div>
          ${mode !== 'lobby' ? `<div class="player-score">${formatPoints(p.score)}</div>` : ''}
        </li>
      `;
    })
    .join('');
}

function appendFeed(type, text) {
  const li = document.createElement('li');
  li.className = type || '';
  li.textContent = text;
  el.eventFeed.prepend(li);
  while (el.eventFeed.children.length > 25) {
    el.eventFeed.lastChild.remove();
  }
}

// --- Socket Listeners ---
socket.on('room:state', (room) => {
  state.room = room;
  if (!state.myId) state.myId = socket.id;

  const pillParts = [];
  if (room.animeCatalogCount > 0) {
    pillParts.push(`${room.providerName || 'API'}: ${room.animeCatalogCount} animes`);
  }
  if (room.characterCatalogCount > 0) {
    pillParts.push(`AniList: ${room.characterCatalogCount} personagens`);
  }
  if (pillParts.length > 0) {
    el.providerSubtitle.textContent = `Quiz Multiplayer • ${room.providerName || 'API'} + AniList`;
    el.catalogPill.textContent = pillParts.join(' • ');
    el.catalogPill.className = 'pill pill-success';
  }

  updateModeUI(room.settings.mode || 'anime', room.settings.openingFormat || 'audio');

  el.lobbyRoomCode.textContent = room.code;
  el.gameRoomBadge.textContent = `Sala ${room.code}`;
  el.lobbyPlayerCount.textContent = room.players.length;
  el.gamePlayerCount.textContent = room.players.length;

  el.responsesBadge.textContent = `Respostas: ${room.respondedCount} / ${room.totalPlayers}`;
  const pct = room.totalPlayers > 0 ? Math.round((room.respondedCount / room.totalPlayers) * 100) : 0;
  el.responsesBarFill.style.width = `${pct}%`;

  if (document.activeElement !== el.inputRounds) {
    el.inputRounds.value = String(room.settings.rounds);
  }
  updateRoundPresetHighlight(room.settings.rounds);
  if ([...el.selectPool.options].some((o) => o.value === String(room.settings.poolSize))) {
    el.selectPool.value = String(room.settings.poolSize);
  }

  const host = isHost();
  el.modeSelector.querySelectorAll('.mode-card').forEach((card) => {
    card.disabled = !host;
  });
  el.openingFormatSelector.querySelectorAll('.format-pill').forEach((pill) => {
    pill.disabled = !host;
  });
  el.inputRounds.disabled = !host;
  el.roundPresets.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.disabled = !host;
  });
  el.selectPool.disabled = !host;
  el.lobbyHostHint.textContent = host
    ? 'Você é o anfitrião. Ajuste as opções e clique em Iniciar Partida quando todos entrarem.'
    : 'Apenas o anfitrião pode alterar as configurações.';

  el.btnStartGame.classList.toggle('hidden', !host);
  el.waitingHostMsg.classList.toggle('hidden', host);

  renderPlayersList(el.lobbyPlayers, room.players, 'lobby');
  renderPlayersList(el.gameLeaderboard, room.players, 'game');

  if (room.status === 'lobby') {
    stopFinishCountdown();
    stopOpeningMedia();
    showView('lobby');
  } else if (room.status === 'loading') {
    stopFinishCountdown();
    stopOpeningMedia();
    showView('game');
    el.frameLoading.classList.remove('hidden');
    el.frameCanvas.classList.add('hidden');
    el.revealBox.classList.add('hidden');
    el.guessBox.classList.add('hidden');
  } else if (room.status === 'playing' || room.status === 'reveal') {
    stopFinishCountdown();
    showView('game');
    if (room.status === 'reveal') {
      el.btnNextRound.classList.toggle('hidden', !host);
      el.revealWaitHost.classList.toggle('hidden', host);
    }
  } else if (room.status === 'finished') {
    stopOpeningMedia();
    showView('finished');
    if (room.finishRemainingMs > 0 && !state.finishTimerInterval) {
      startFinishCountdown(room.finishRemainingMs, 15000);
    }
  }
});

socket.on('room:error', (payload) => {
  const msg = payload?.message || 'Erro na sala.';
  el.lobbyError.textContent = msg;
  el.lobbyError.classList.remove('hidden');
  showToast(msg);
});

socket.on('game:catalog', (payload) => {
  if (payload?.mode) updateModeUI(payload.mode);
  state.catalog = Array.isArray(payload?.animes) ? payload.animes : [];
});

socket.on('round:start', (round) => {
  state.hasRespondedThisRound = false;
  closeAutocomplete();
  if (round.mode) updateModeUI(round.mode, round.openingFormat);

  el.gameRoundBadge.textContent = `Rodada ${round.roundNumber} / ${round.totalRounds}`;
  el.revealBox.classList.add('hidden');
  el.guessBox.classList.remove('hidden');
  el.guessFeedback.classList.add('hidden');
  el.guessHint.classList.remove('hidden');

  lockRoundInputs(false);
  el.inputGuess.value = '';

  if (round.mode === 'opening') {
    startOpeningPlayback(round.mediaUrl, round.openingFormat, round.maxDurationSec || 30);
  } else {
    stopOpeningMedia();
    renderProtectedFrame(round.frameUrl);
  }

  setTimeout(() => el.inputGuess.focus(), 50);
});

socket.on('guess:result', (res) => {
  state.hasRespondedThisRound = true;
  closeAutocomplete();
  lockRoundInputs(true);
  el.guessHint.classList.add('hidden');

  el.guessFeedback.classList.remove('hidden', 'correct-first', 'correct-late', 'wrong', 'skipped');

  if (res.status === 'correct' && res.isFirst) {
    el.guessFeedback.classList.add('correct-first');
  } else if (res.status === 'correct') {
    el.guessFeedback.classList.add('correct-late');
  } else if (res.status === 'skipped') {
    el.guessFeedback.classList.add('skipped');
  } else {
    el.guessFeedback.classList.add('wrong');
    el.guessBox.classList.remove('shake');
    void el.guessBox.offsetWidth;
    el.guessBox.classList.add('shake');
  }

  el.guessFeedback.textContent = res.message || '';
});

socket.on('round:reveal', (data) => {
  closeAutocomplete();

  el.guessBox.classList.add('hidden');
  el.revealBox.classList.remove('hidden');

  if (data.mode === 'opening') {
    if (data.mediaUrl && state.currentMediaUrl !== data.mediaUrl) {
      startOpeningPlayback(data.mediaUrl, data.openingFormat, data.maxDurationSec || 30);
    }
  } else if (data.frameUrl && state.currentFrameUrl !== data.frameUrl) {
    renderProtectedFrame(data.frameUrl);
  }

  if (data.mode) updateModeUI(data.mode, data.openingFormat);
  el.revealTitle.textContent = data.anime.canonicalTitle;

  if (data.mode === 'character') {
    const animeName = data.sourceAnime || data.anime.englishTitle || '';
    el.revealEnglish.textContent = animeName ? `Anime: ${animeName}` : '';
    el.revealEnglish.classList.toggle('hidden', !animeName);
    el.revealEpisode.textContent = data.favourites
      ? `❤️ ${Number(data.favourites).toLocaleString('pt-BR')} favoritos no AniList`
      : '';
  } else if (data.mode === 'opening') {
    el.revealEnglish.textContent = data.anime.englishTitle || '';
    el.revealEnglish.classList.toggle('hidden', !data.anime.englishTitle);
    const artist = data.songArtist ? ` — ${data.songArtist}` : '';
    const opLabel = data.songType ? `${data.songType} • ` : '';
    el.revealEpisode.textContent = `🎵 ${opLabel}"${data.songName || 'Opening'}"${artist}`;
  } else {
    el.revealEnglish.textContent = data.anime.englishTitle || '';
    el.revealEnglish.classList.toggle('hidden', !data.anime.englishTitle);
    const seasonPrefix = data.seasonNumber ? `Temporada ${data.seasonNumber} • ` : '';
    const epTitle = data.episodeTitle ? ` — ${data.episodeTitle}` : '';
    el.revealEpisode.textContent = `${seasonPrefix}Episódio ${data.episodeNumber}${epTitle}`;
  }

  if (data.anime.posterImage) {
    el.revealPoster.src = data.anime.posterImage;
    el.revealPoster.classList.remove('hidden');
  } else {
    el.revealPoster.classList.add('hidden');
  }

  const host = isHost();
  el.btnNextRound.textContent = data.isLastRound ? 'Ver Resultado Final →' : 'Próxima rodada →';
  el.btnNextRound.classList.toggle('hidden', !host);
  el.revealWaitHost.classList.toggle('hidden', host);

  const chips = [];

  for (const w of data.winners || []) {
    if (w.isFirst) {
      chips.push(`
        <li class="result-chip first">
          🏆 ${escapeHtml(w.playerName)} — +1 ponto (${(w.timeMs / 1000).toFixed(1)}s)
        </li>
      `);
    } else {
      chips.push(`
        <li class="result-chip correct-late">
          ✅ ${escapeHtml(w.playerName)} acertou (${(w.timeMs / 1000).toFixed(1)}s • sem ponto)
        </li>
      `);
    }
  }

  for (const wrong of data.wrongGuesses || []) {
    chips.push(`
      <li class="result-chip wrong">
        ❌ ${escapeHtml(wrong.playerName)} chutou "${escapeHtml(wrong.guessText)}"
      </li>
    `);
  }

  for (const s of data.skips || []) {
    chips.push(`
      <li class="result-chip skipped">
        ⏭️ ${escapeHtml(s.playerName)} pulou
      </li>
    `);
  }

  el.revealWinnersList.innerHTML =
    chips.length > 0 ? chips.join('') : `<li class="player-sub">Ninguém respondeu esta rodada.</li>`;
});

socket.on('game:finished', (data) => {
  const ranking = data.ranking || [];
  const medals = ['🥇', '🥈', '🥉'];
  const top3 = ranking.slice(0, 3);

  const ordered = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;
  const places = top3.length === 3 ? [2, 1, 3] : [1, 2, 3];

  el.podium.innerHTML = ordered
    .map((p, idx) => {
      const place = places[idx];
      return `
        <div class="podium-slot place-${place}">
          <div class="podium-medal">${medals[place - 1]}</div>
          <div class="podium-name">${escapeHtml(p.name)}</div>
          <div class="podium-score">${formatPoints(p.score)}</div>
        </div>
      `;
    })
    .join('');

  renderPlayersList(el.finalRanking, ranking, 'final');
  startFinishCountdown(data.returnToLobbyInMs || 15000, data.returnToLobbyInMs || 15000);
});

socket.on('feed:event', (ev) => {
  if (ev?.text) appendFeed(ev.type, ev.text);
});
