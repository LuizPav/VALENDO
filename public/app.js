const socket = io();

const SESSION_KEY = 'animequiz_session';
const SESSIONS_MAP_KEY = 'animequiz_sessions';

// --- State ---
const state = {
  myId: null,
  playerToken: null,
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
  lastVolumeBeforeMute: 0.7,
  isJoiningOrCreating: false,
  skipConfirmTimer: null,
  skipConfirmArmed: false,
  finishTimerInterval: null,
  touchStartY: 0,
  touchMoved: false
};

// --- DOM Elements ---
const views = {
  home: document.getElementById('view-home'),
  lobby: document.getElementById('view-lobby'),
  game: document.getElementById('view-game'),
  finished: document.getElementById('view-finished')
};

const el = {
  catalogPill: document.getElementById('catalog-pill'),
  topbarRoomCode: document.getElementById('topbar-room-code'),
  btnHelp: document.getElementById('btn-help'),
  btnReturnLobby: document.getElementById('btn-return-lobby'),
  btnLeaveRoom: document.getElementById('btn-leave-room'),
  connectionBanner: document.getElementById('connection-banner'),

  homeStandardCard: document.getElementById('home-standard-card'),
  homeInviteCard: document.getElementById('home-invite-card'),
  formHomeNick: document.getElementById('form-home-nick'),
  inputNickname: document.getElementById('input-nickname'),
  formJoinRoom: document.getElementById('form-join-room'),
  inputRoomCode: document.getElementById('input-room-code'),
  btnCreateRoom: document.getElementById('btn-create-room'),
  btnJoinRoom: document.getElementById('btn-join-room'),
  joinError: document.getElementById('join-error'),
  homeError: document.getElementById('home-error'),

  inviteCodeDisplay: document.getElementById('invite-code-display'),
  inviteStatusText: document.getElementById('invite-status-text'),
  formInviteJoin: document.getElementById('form-invite-join'),
  inputInviteNickname: document.getElementById('input-invite-nickname'),
  btnInviteJoin: document.getElementById('btn-invite-join'),
  inviteError: document.getElementById('invite-error'),
  inviteUnavailableState: document.getElementById('invite-unavailable-state'),
  inviteUnavailableMsg: document.getElementById('invite-unavailable-msg'),
  btnInviteCreateNew: document.getElementById('btn-invite-create-new'),
  btnInviteOtherCode: document.getElementById('btn-invite-other-code'),
  inviteAltFooter: document.getElementById('invite-alt-footer'),
  btnSwitchStandard: document.getElementById('btn-switch-standard'),

  lobbyRoomCode: document.getElementById('lobby-room-code'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  copyFallbackWrap: document.getElementById('copy-fallback-wrap'),
  inputCopyFallback: document.getElementById('input-copy-fallback'),

  lobbyHostControls: document.getElementById('lobby-host-controls'),
  lobbyGuestSummary: document.getElementById('lobby-guest-summary'),
  guestSummaryGrid: document.getElementById('guest-summary-grid'),
  modeSelector: document.getElementById('mode-selector'),
  openingFormatWrap: document.getElementById('opening-format-wrap'),
  openingFormatSelector: document.getElementById('opening-format-selector'),
  inputRounds: document.getElementById('input-rounds'),
  roundPresets: document.getElementById('round-presets'),
  filtersSummaryChip: document.getElementById('filters-summary-chip'),
  labelPopularity: document.getElementById('label-popularity'),
  selectPopularity: document.getElementById('select-popularity'),
  selectGenre: document.getElementById('select-genre'),
  inputMinYear: document.getElementById('input-min-year'),
  yearPresets: document.getElementById('year-presets'),
  yearValidationMsg: document.getElementById('year-validation-msg'),
  filterCountBadge: document.getElementById('filter-count-badge'),
  btnResetFilters: document.getElementById('btn-reset-filters'),
  btnStartGame: document.getElementById('btn-start-game'),
  lobbyError: document.getElementById('lobby-error'),
  lobbyPlayerCount: document.getElementById('lobby-player-count'),
  formRename: document.getElementById('form-rename'),
  inputLobbyNick: document.getElementById('input-lobby-nick'),
  lobbyPlayers: document.getElementById('lobby-players'),

  gameRoundBadge: document.getElementById('game-round-badge'),
  gameModeBadge: document.getElementById('game-mode-badge'),
  gameFilterBadge: document.getElementById('game-filter-badge'),
  responsesBadge: document.getElementById('responses-badge'),
  responsesBarFill: document.getElementById('responses-bar-fill'),
  frameCard: document.getElementById('frame-card'),
  frameLoading: document.getElementById('frame-loading'),
  frameSpinner: document.getElementById('frame-spinner'),
  frameLoadingText: document.getElementById('frame-loading-text'),
  btnRetryMedia: document.getElementById('btn-retry-media'),
  frameCanvas: document.getElementById('frame-canvas'),
  frameShield: document.getElementById('frame-shield'),
  openingVideo: document.getElementById('opening-video'),
  openingAudio: document.getElementById('opening-audio'),
  openingAudioStage: document.getElementById('opening-audio-stage'),
  openingRevealStage: document.getElementById('opening-reveal-stage'),
  audioEqualizer: document.getElementById('audio-equalizer'),
  audioStageStatus: document.getElementById('audio-stage-status'),
  btnStagePlayOverlay: document.getElementById('btn-stage-play-overlay'),
  stagePlayOverlayLabel: document.getElementById('stage-play-overlay-label'),
  openingControls: document.getElementById('opening-controls'),
  btnMediaToggle: document.getElementById('btn-media-toggle'),
  icoMediaPlay: document.getElementById('ico-media-play'),
  icoMediaPause: document.getElementById('ico-media-pause'),
  labelMediaToggle: document.getElementById('label-media-toggle'),
  btnMediaReplay: document.getElementById('btn-media-replay'),
  btnMediaMute: document.getElementById('btn-media-mute'),
  icoVolOn: document.getElementById('ico-vol-on'),
  icoVolOff: document.getElementById('ico-vol-off'),
  mediaProgressFill: document.getElementById('media-progress-fill'),
  mediaTimeText: document.getElementById('media-time-text'),
  inputMediaVolume: document.getElementById('input-media-volume'),

  guessBox: document.getElementById('guess-box'),
  guessInputContainer: document.getElementById('guess-input-container'),
  inputGuess: document.getElementById('input-guess'),
  btnSubmitGuess: document.getElementById('btn-submit-guess'),
  btnSkip: document.getElementById('btn-skip'),
  guessHint: document.getElementById('guess-hint'),
  autocompleteList: document.getElementById('autocomplete-list'),
  guessFeedback: document.getElementById('guess-feedback'),
  waitingOthersBar: document.getElementById('waiting-others-bar'),

  revealBox: document.getElementById('reveal-box'),
  revealPosterSlot: document.getElementById('reveal-poster-slot'),
  revealTitle: document.getElementById('reveal-title'),
  revealEnglish: document.getElementById('reveal-english'),
  revealEpisode: document.getElementById('reveal-episode'),
  revealWinnersList: document.getElementById('reveal-winners-list'),
  btnNextRound: document.getElementById('btn-next-round'),
  btnNextRoundLabel: document.getElementById('btn-next-round-label'),
  revealWaitHost: document.getElementById('reveal-wait-host'),

  gamePlayerCount: document.getElementById('game-player-count'),
  gameLeaderboard: document.getElementById('game-leaderboard'),

  podium: document.getElementById('podium'),
  finalRanking: document.getElementById('final-ranking'),
  finishTimerText: document.getElementById('finish-timer-text'),
  finishTimerBar: document.getElementById('finish-timer-bar'),
  finishHostSkipWrap: document.getElementById('finish-host-skip-wrap'),
  btnFinishSkipLobby: document.getElementById('btn-finish-skip-lobby'),

  modalHelp: document.getElementById('modal-help'),
  btnCloseHelp: document.getElementById('btn-close-help'),
  modalReturnLobby: document.getElementById('modal-return-lobby'),
  btnCancelReturnX: document.getElementById('btn-cancel-return-x'),
  btnCancelReturn: document.getElementById('btn-cancel-return'),
  btnConfirmReturn: document.getElementById('btn-confirm-return'),
  modalLeave: document.getElementById('modal-leave'),
  btnCancelLeaveX: document.getElementById('btn-cancel-leave-x'),
  btnCancelLeave: document.getElementById('btn-cancel-leave'),
  btnConfirmLeave: document.getElementById('btn-confirm-leave'),

  toast: document.getElementById('toast')
};

const CURRENT_YEAR = new Date().getFullYear();
el.inputMinYear.max = String(CURRENT_YEAR);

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

function getFirstGrapheme(name) {
  const chars = Array.from(String(name || '?').trim());
  return (chars[0] || '?').toUpperCase();
}

function formatPoints(score) {
  return score === 1 ? '1 pt' : `${score} pts`;
}

function extractRoomCode(raw) {
  const str = String(raw || '').trim();
  const urlMatch = str.match(/[?&]room=([a-z0-9]{4})/i);
  if (urlMatch) return urlMatch[1].toUpperCase();
  return str.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4);
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toast.classList.add('hidden'), 2800);
}

function showView(name) {
  for (const [k, node] of Object.entries(views)) {
    node.classList.toggle('hidden', k !== name);
  }
  const inRoom = name !== 'home';
  el.btnLeaveRoom.classList.toggle('hidden', !inRoom);
  el.topbarRoomCode.classList.toggle('hidden', !inRoom);
  if (!inRoom) {
    el.btnReturnLobby.classList.add('hidden');
  }
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.myId);
}

function saveSession(code, token) {
  const cleanCode = String(code || '').toUpperCase();
  state.playerToken = token;
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: cleanCode, token }));
  } catch {
    // ignore storage quota errors
  }
  try {
    const raw = localStorage.getItem(SESSIONS_MAP_KEY);
    const map = raw ? JSON.parse(raw) : {};
    // Keep only recent room tokens (prune entries older than 6 hours)
    const now = Date.now();
    for (const [k, v] of Object.entries(map)) {
      if (!v?.updatedAt || now - v.updatedAt > 6 * 60 * 60 * 1000) delete map[k];
    }
    map[cleanCode] = { token, updatedAt: now };
    localStorage.setItem(SESSIONS_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function clearSession(codeToClear = null) {
  state.playerToken = null;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
  if (codeToClear) {
    try {
      const raw = localStorage.getItem(SESSIONS_MAP_KEY);
      if (raw) {
        const map = JSON.parse(raw);
        delete map[String(codeToClear).toUpperCase()];
        localStorage.setItem(SESSIONS_MAP_KEY, JSON.stringify(map));
      }
    } catch {
      // ignore
    }
  }
}

function loadSession(preferredCode = '') {
  const cleanPreferred = String(preferredCode || '').toUpperCase();
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.code && parsed?.token) {
        if (!cleanPreferred || parsed.code === cleanPreferred) {
          return parsed;
        }
      }
    }
  } catch {
    // ignore
  }
  if (cleanPreferred) {
    try {
      const rawMap = localStorage.getItem(SESSIONS_MAP_KEY);
      if (rawMap) {
        const map = JSON.parse(rawMap);
        const entry = map[cleanPreferred];
        if (entry?.token) {
          return { code: cleanPreferred, token: entry.token };
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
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

function isDesktopFinePointer() {
  return window.matchMedia && window.matchMedia('(pointer: fine)').matches && window.innerWidth > 760;
}

// --- Opening Media Controls (30s Cap) ---
function getActiveMediaEl() {
  return state.openingFormat === 'video' ? el.openingVideo : el.openingAudio;
}

function applyVolume(vol) {
  const v = Math.max(0, Math.min(1, Number(vol)));
  el.openingAudio.volume = v;
  el.openingVideo.volume = v;
  if (v > 0) state.lastVolumeBeforeMute = v;
  const muted = v === 0;
  el.icoVolOn.classList.toggle('hidden', muted);
  el.icoVolOff.classList.toggle('hidden', !muted);
  el.btnMediaMute.setAttribute('aria-label', muted ? 'Ativar som' : 'Silenciar áudio');
  try {
    localStorage.setItem('animequiz_volume', String(v));
  } catch {}
}

function formatRoundNumber(num, total) {
  const padLen = Math.max(2, String(total || 0).length);
  return `${String(num).padStart(padLen, '0')} / ${String(total).padStart(padLen, '0')}`;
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
  el.openingRevealStage.classList.add('hidden');
  el.openingRevealStage.innerHTML = '';
  el.openingControls.classList.add('hidden');
  el.btnStagePlayOverlay.classList.add('hidden');
  el.frameCard.classList.remove('opening-clickable', 'eyecatch-snap');
  el.openingAudioStage.classList.remove('is-playing');
  el.audioEqualizer.classList.remove('playing');
  el.mediaProgressFill.style.width = '0%';
  el.mediaTimeText.textContent = `00:00 / ${formatSeconds(state.maxOpeningSec)}`;
  el.labelMediaToggle.textContent = 'Tocar';
  el.icoMediaPlay.classList.remove('hidden');
  el.icoMediaPause.classList.add('hidden');
}

function syncMediaPlaybackUI() {
  if (state.activeMode !== 'opening' || !state.currentMediaUrl) return;
  const media = getActiveMediaEl();
  const limit = state.maxOpeningSec || 30;
  const current = Math.min(media.currentTime || 0, limit);
  const pct = Math.max(0, Math.min(100, (current / limit) * 100));

  el.mediaProgressFill.style.width = `${pct}%`;
  el.mediaTimeText.textContent = `${formatSeconds(current)} / ${formatSeconds(limit)}`;

  const finishedSnippet = current >= limit - 0.1 || media.ended;
  const isPlaying = !media.paused && !finishedSnippet;
  const isAudioRevealPoster =
    state.openingFormat === 'audio' && !el.openingRevealStage.classList.contains('hidden');

  el.icoMediaPlay.classList.toggle('hidden', isPlaying);
  el.icoMediaPause.classList.toggle('hidden', !isPlaying);

  if (isPlaying) {
    el.labelMediaToggle.textContent = 'Pausar';
    el.openingAudioStage.classList.add('is-playing');
    el.audioEqualizer.classList.add('playing');
    el.audioStageStatus.textContent = `Tocando Opening (${formatSeconds(current)} / ${formatSeconds(limit)})`;
    el.btnStagePlayOverlay.classList.add('hidden');
    if (state.openingFormat === 'audio' && !isAudioRevealPoster) {
      el.openingAudioStage.classList.remove('hidden');
    }
  } else if (finishedSnippet) {
    el.labelMediaToggle.textContent = 'Repetir';
    el.openingAudioStage.classList.remove('is-playing');
    el.audioEqualizer.classList.remove('playing');
    el.audioStageStatus.textContent = 'Trecho de 30s concluído';
    el.stagePlayOverlayLabel.textContent = 'Ouvir novamente (30s)';
    if (isAudioRevealPoster) {
      el.btnStagePlayOverlay.classList.add('hidden');
      el.openingAudioStage.classList.add('hidden');
    } else {
      el.btnStagePlayOverlay.classList.remove('hidden');
      if (state.openingFormat === 'audio') el.openingAudioStage.classList.add('hidden');
    }
  } else {
    el.labelMediaToggle.textContent = 'Tocar';
    el.openingAudioStage.classList.remove('is-playing');
    el.audioEqualizer.classList.remove('playing');
    el.audioStageStatus.textContent = 'Pausado';
    el.stagePlayOverlayLabel.textContent = 'Tocar Opening';
    if (isAudioRevealPoster) {
      el.btnStagePlayOverlay.classList.add('hidden');
      el.openingAudioStage.classList.add('hidden');
    } else {
      el.btnStagePlayOverlay.classList.remove('hidden');
      if (state.openingFormat === 'audio') el.openingAudioStage.classList.add('hidden');
    }
  }
}

function toggleOpeningPlayback() {
  if (state.activeMode !== 'opening' || !state.currentMediaUrl) return;
  const media = getActiveMediaEl();
  const limit = state.maxOpeningSec || 30;
  if (!media.paused) {
    media.pause();
  } else {
    if (media.currentTime >= limit - 0.2 || media.ended) {
      media.currentTime = 0;
    }
    media.play().catch(() => {
      showToast('Não foi possível iniciar o áudio.');
    });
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

el.btnMediaToggle.addEventListener('click', toggleOpeningPlayback);
el.btnStagePlayOverlay.addEventListener('click', toggleOpeningPlayback);
el.frameShield.addEventListener('click', () => {
  if (state.activeMode === 'opening' && state.currentMediaUrl) {
    toggleOpeningPlayback();
  }
});

el.btnMediaReplay.addEventListener('click', () => {
  if (state.activeMode !== 'opening' || !state.currentMediaUrl) return;
  const media = getActiveMediaEl();
  media.currentTime = 0;
  media.play().catch(() => {});
});

el.btnMediaMute.addEventListener('click', () => {
  const currentVol = Number(el.inputMediaVolume.value);
  const nextVol = currentVol > 0 ? 0 : state.lastVolumeBeforeMute || 0.7;
  el.inputMediaVolume.value = String(nextVol);
  applyVolume(nextVol);
});

el.inputMediaVolume.addEventListener('input', () => {
  applyVolume(el.inputMediaVolume.value);
});

function setFrameLoadingState(isError, message) {
  el.frameLoading.classList.remove('hidden');
  el.frameSpinner.classList.toggle('hidden', isError);
  el.btnRetryMedia.classList.toggle('hidden', !isError);
  el.frameLoadingText.textContent = message;
}

async function startOpeningPlayback(mediaUrl, format, maxDurationSec = 30) {
  stopOpeningMedia();
  if (!mediaUrl) return;

  state.openingFormat = format === 'video' ? 'video' : 'audio';
  state.maxOpeningSec = maxDurationSec || 30;
  state.currentMediaUrl = mediaUrl;

  el.frameCanvas.classList.add('hidden');
  setFrameLoadingState(false, 'Carregando opening aleatória...');
  el.openingControls.classList.remove('hidden');
  el.frameCard.classList.add('opening-clickable');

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
    const isAudioRevealPoster =
      state.openingFormat === 'audio' && !el.openingRevealStage.classList.contains('hidden');
    if (state.openingFormat === 'video') {
      el.openingVideo.classList.remove('hidden');
      el.openingAudioStage.classList.add('hidden');
    } else {
      el.openingVideo.classList.add('hidden');
      if (!isAudioRevealPoster) {
        el.openingAudioStage.classList.remove('hidden');
      }
    }
    syncMediaPlaybackUI();
    media.play().catch(() => {
      syncMediaPlaybackUI();
    });
  };

  media.addEventListener('canplay', onReady, { once: true });
  media.addEventListener(
    'error',
    () => {
      if (state.currentMediaUrl !== mediaUrl) return;
      el.openingVideo.classList.add('hidden');
      el.openingAudioStage.classList.add('hidden');
      el.btnStagePlayOverlay.classList.add('hidden');
      setFrameLoadingState(true, 'Não foi possível carregar a opening.');
    },
    { once: true }
  );
  media.load();
}

// Block right-click / drag strictly on the frame card & reveal poster (never on reveal title text!)
for (const evtName of ['contextmenu', 'dragstart', 'selectstart']) {
  el.frameCard.addEventListener(evtName, (e) => e.preventDefault());
  el.revealPosterSlot.addEventListener(evtName, (e) => e.preventDefault());
}

async function renderProtectedFrame(frameUrl) {
  if (!frameUrl) return;
  state.currentFrameUrl = frameUrl;
  el.frameCanvas.classList.add('hidden');
  setFrameLoadingState(
    false,
    state.activeMode === 'character' ? 'Carregando personagem...' : 'Carregando frame...'
  );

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
            el.frameCanvas.classList.remove('hidden', 'frame-enter');
            void el.frameCanvas.offsetWidth;
            el.frameCanvas.classList.add('frame-enter');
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
    setFrameLoadingState(true, 'Não foi possível carregar a imagem.');
  }
}

el.btnRetryMedia.addEventListener('click', () => {
  if (state.activeMode === 'opening' && state.currentMediaUrl) {
    startOpeningPlayback(state.currentMediaUrl, state.openingFormat, state.maxOpeningSec);
  } else if (state.currentFrameUrl) {
    renderProtectedFrame(state.currentFrameUrl);
  }
});

// --- Finish Countdown ---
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
    if (left <= 0) stopFinishCountdown();
  };
  tick();
  state.finishTimerInterval = setInterval(tick, 100);
}

// --- Catalog Status (shown ONLY when loading or degraded) ---
async function pollStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    const ready = data.ready && data.charactersReady;

    if (ready && !data.loadingMore && !data.charactersLoadingMore) {
      el.catalogPill.classList.add('hidden');
    } else if (data.lastError && !data.ready) {
      el.catalogPill.textContent = 'Catálogo indisponível — tentando reconectar';
      el.catalogPill.classList.remove('hidden');
      setTimeout(pollStatus, 5000);
    } else {
      el.catalogPill.textContent = 'Carregando catálogos...';
      el.catalogPill.classList.remove('hidden');
      setTimeout(pollStatus, 2500);
    }
  } catch {
    setTimeout(pollStatus, 4000);
  }
}

// --- Modals (Help & Leave Confirmation) ---
function openModal(modalEl, focusTarget) {
  modalEl.classList.remove('hidden');
  if (focusTarget) focusTarget.focus();
}

function closeModal(modalEl) {
  modalEl.classList.add('hidden');
}

el.btnHelp.addEventListener('click', () => openModal(el.modalHelp, el.btnCloseHelp));
el.btnCloseHelp.addEventListener('click', () => closeModal(el.modalHelp));
el.modalHelp.addEventListener('click', (e) => {
  if (e.target === el.modalHelp) closeModal(el.modalHelp);
});

el.btnReturnLobby.addEventListener('click', () => {
  if (!state.room || !isHost()) return;
  openModal(el.modalReturnLobby, el.btnCancelReturn);
});
el.btnCancelReturn.addEventListener('click', () => closeModal(el.modalReturnLobby));
el.btnCancelReturnX.addEventListener('click', () => closeModal(el.modalReturnLobby));
el.modalReturnLobby.addEventListener('click', (e) => {
  if (e.target === el.modalReturnLobby) closeModal(el.modalReturnLobby);
});
el.btnConfirmReturn.addEventListener('click', () => {
  closeModal(el.modalReturnLobby);
  socket.emit('game:returnLobby');
});

el.btnLeaveRoom.addEventListener('click', () => {
  if (!state.room) return;
  const needsConfirm =
    state.room.status === 'playing' ||
    state.room.status === 'reveal' ||
    (state.room.players && state.room.players.length > 1);
  if (needsConfirm) {
    openModal(el.modalLeave, el.btnCancelLeave);
  } else {
    performLeaveRoom();
  }
});

el.btnCancelLeave.addEventListener('click', () => closeModal(el.modalLeave));
el.btnCancelLeaveX.addEventListener('click', () => closeModal(el.modalLeave));
el.modalLeave.addEventListener('click', (e) => {
  if (e.target === el.modalLeave) closeModal(el.modalLeave);
});

function performLeaveRoom() {
  const leavingCode = state.room?.code || null;
  closeModal(el.modalLeave);
  stopOpeningMedia();
  stopFinishCountdown();
  clearSession(leavingCode);
  socket.emit('room:leave', {}, () => {
    state.room = null;
    history.replaceState(null, '', '/');
    el.homeInviteCard.classList.add('hidden');
    el.homeStandardCard.classList.remove('hidden');
    showView('home');
  });
}

el.btnConfirmLeave.addEventListener('click', performLeaveRoom);

// --- Global Keyboard Shortcuts ---
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!el.modalHelp.classList.contains('hidden')) closeModal(el.modalHelp);
    if (!el.modalReturnLobby.classList.contains('hidden')) closeModal(el.modalReturnLobby);
    if (!el.modalLeave.classList.contains('hidden')) closeModal(el.modalLeave);
    return;
  }

  // Alt+R replays Opening audio/video
  if (e.altKey && e.key.toLowerCase() === 'r' && state.activeMode === 'opening' && state.currentMediaUrl) {
    e.preventDefault();
    el.btnMediaReplay.click();
    return;
  }

  // Enter advances round for host during Reveal (when no modal/input is focused)
  if (
    e.key === 'Enter' &&
    state.room &&
    state.room.status === 'reveal' &&
    isHost() &&
    el.modalHelp.classList.contains('hidden') &&
    el.modalReturnLobby.classList.contains('hidden') &&
    el.modalLeave.classList.contains('hidden') &&
    !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)
  ) {
    e.preventDefault();
    socket.emit('game:nextRound');
  }
});

function showInviteUnavailable(message) {
  el.inviteStatusText.classList.add('hidden');
  el.formInviteJoin.classList.add('hidden');
  el.inviteError.classList.add('hidden');
  el.inviteAltFooter.classList.add('hidden');
  el.inviteUnavailableMsg.textContent = message;
  el.inviteUnavailableState.classList.remove('hidden');
}

function showInviteAvailable(statusText, buttonLabel) {
  el.inviteUnavailableState.classList.add('hidden');
  el.inviteStatusText.textContent = statusText;
  el.inviteStatusText.classList.remove('hidden');
  el.formInviteJoin.classList.remove('hidden');
  el.inviteAltFooter.classList.remove('hidden');
  el.btnInviteJoin.textContent = buttonLabel;
}

async function loadInvitePreview(code) {
  if (!code || code.length !== 4) return;
  try {
    const res = await fetch(`/api/room/${encodeURIComponent(code)}`, { cache: 'no-store' });
    if (!res.ok) {
      showInviteUnavailable(`A sala ${code} foi encerrada ou não existe mais.`);
      return;
    }
    const info = await res.json();
    if (info.isFull) {
      showInviteUnavailable(`A sala ${code} já atingiu o limite máximo de 16 jogadores.`);
      return;
    }
    const countLabel = info.playerCount === 1 ? '1 jogador' : `${info.playerCount} jogadores`;
    if (info.status === 'playing' || info.status === 'reveal' || info.status === 'loading') {
      const roundNum = Math.max(1, info.currentRound || 1);
      showInviteAvailable(
        `Partida em andamento (Rodada ${roundNum}/${info.totalRounds}) · ${countLabel} — você pode entrar agora!`,
        'Entrar na partida'
      );
    } else if (info.status === 'finished') {
      showInviteAvailable(
        `Partida finalizando · ${countLabel} — entrando para o próximo lobby.`,
        'Entrar na sala'
      );
    } else {
      showInviteAvailable(
        `Sala aberta no lobby · ${countLabel}. Escolha seu apelido e clique em Entrar.`,
        'Entrar na sala'
      );
    }
  } catch {
    // keep default invite copy on transient error
  }
}

// --- Init from URL & Session Recovery ---
(function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const urlCode = extractRoomCode(params.get('room') || '');
  const savedNick = localStorage.getItem('animequiz_nick') || '';

  el.inputNickname.value = savedNick;
  el.inputInviteNickname.value = savedNick;

  if (urlCode.length === 4) {
    el.inputRoomCode.value = urlCode;
    el.inviteCodeDisplay.textContent = urlCode;
    el.homeStandardCard.classList.add('hidden');
    el.homeInviteCard.classList.remove('hidden');
    loadInvitePreview(urlCode);
    if (isDesktopFinePointer()) {
      setTimeout(() => el.inputInviteNickname.focus(), 60);
    }
  }

  pollStatus();
})();

function attemptSessionRejoin() {
  const params = new URLSearchParams(window.location.search);
  const urlCode = extractRoomCode(params.get('room') || '');
  const session = loadSession(urlCode);
  if (!session) return;

  socket.emit('room:rejoin', { roomCode: session.code, playerToken: session.token }, (res) => {
    if (res?.ok) {
      state.myId = res.playerId;
      saveSession(res.code, res.playerToken);
      history.replaceState(null, '', `?room=${res.code}`);
      showToast('Reconectado à sala!');
    } else {
      clearSession(session.code);
      if (urlCode.length === 4) {
        loadInvitePreview(urlCode);
      }
    }
  });
}

socket.on('connect', () => {
  el.connectionBanner.classList.add('hidden');
  if (!state.room) {
    attemptSessionRejoin();
  } else if (state.playerToken && state.room.code) {
    socket.emit('room:rejoin', { roomCode: state.room.code, playerToken: state.playerToken }, (res) => {
      if (res?.ok) {
        state.myId = res.playerId;
        showToast('Conexão restabelecida!');
      }
    });
  }
});

if (socket.connected && !state.room) {
  attemptSessionRejoin();
}

socket.on('disconnect', () => {
  el.connectionBanner.textContent = state.room
    ? 'Conexão perdida. Tentando reconectar à sala...'
    : 'Sem conexão com o servidor. Tentando reconectar...';
  el.connectionBanner.classList.remove('hidden');
});

socket.on('connect_error', () => {
  el.connectionBanner.textContent = state.room
    ? 'Conexão perdida. Tentando reconectar à sala...'
    : 'Sem conexão com o servidor. Tentando reconectar...';
  el.connectionBanner.classList.remove('hidden');
});

// --- Home Actions ---
function saveNick(val) {
  const nick = String(val || '').trim();
  if (nick) {
    try {
      localStorage.setItem('animequiz_nick', nick);
    } catch {}
    el.inputNickname.value = nick;
    el.inputInviteNickname.value = nick;
  }
  return nick;
}

function setHomePending(pending, action = null) {
  state.isJoiningOrCreating = pending;
  el.btnCreateRoom.disabled = pending;
  el.btnJoinRoom.disabled = pending;
  el.btnInviteJoin.disabled = pending;
  el.btnInviteCreateNew.disabled = pending;
  if (pending) {
    if (action === 'create') el.btnCreateRoom.textContent = 'Criando...';
    if (action === 'inviteCreate') el.btnInviteCreateNew.textContent = 'Criando...';
    if (action === 'join') el.btnJoinRoom.textContent = 'Entrando...';
    if (action === 'invite') el.btnInviteJoin.textContent = 'Entrando...';
  } else {
    el.btnCreateRoom.textContent = 'Criar Sala';
    el.btnInviteCreateNew.textContent = 'Criar nova sala';
    el.btnJoinRoom.textContent = 'Entrar';
    if (el.btnInviteJoin.textContent === 'Entrando...') {
      el.btnInviteJoin.textContent = 'Entrar na sala';
    }
  }
}

function createRoomFlow(fromInvite = false) {
  if (state.isJoiningOrCreating) return;
  const errorNode = fromInvite ? el.inviteError : el.homeError;
  errorNode.classList.add('hidden');
  el.joinError.classList.add('hidden');
  if (!socket.connected) {
    errorNode.textContent = 'Sem conexão com o servidor. Aguarde reconectar e tente novamente.';
    errorNode.classList.remove('hidden');
    el.connectionBanner.textContent = 'Sem conexão com o servidor. Tentando reconectar...';
    el.connectionBanner.classList.remove('hidden');
    return;
  }
  setHomePending(true, fromInvite ? 'inviteCreate' : 'create');
  const rawNick = fromInvite ? el.inputInviteNickname.value || el.inputNickname.value : el.inputNickname.value;
  const playerName = saveNick(rawNick);
  let settled = false;
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    setHomePending(false);
    errorNode.textContent = 'O servidor demorou para responder. Tente novamente.';
    errorNode.classList.remove('hidden');
  }, 8000);

  socket.emit('room:create', { playerName }, (res) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    setHomePending(false);
    if (!res?.ok) {
      errorNode.textContent = res?.error || 'Não foi possível criar a sala.';
      errorNode.classList.remove('hidden');
      return;
    }
    state.myId = res.playerId;
    saveSession(res.code, res.playerToken);
    history.replaceState(null, '', `?room=${res.code}`);
  });
}

function joinRoomFlow(rawCode, rawNick, errorNode) {
  if (state.isJoiningOrCreating) return;
  errorNode.classList.add('hidden');
  el.homeError.classList.add('hidden');
  el.inputRoomCode.removeAttribute('aria-invalid');
  const roomCode = extractRoomCode(rawCode);
  if (roomCode.length < 4) {
    errorNode.textContent = 'Digite um código de sala de 4 caracteres.';
    errorNode.classList.remove('hidden');
    if (errorNode === el.joinError) {
      el.inputRoomCode.setAttribute('aria-invalid', 'true');
      el.inputRoomCode.focus();
    }
    errorNode.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (!socket.connected) {
    errorNode.textContent = 'Sem conexão com o servidor. Aguarde reconectar e tente novamente.';
    errorNode.classList.remove('hidden');
    el.connectionBanner.textContent = 'Sem conexão com o servidor. Tentando reconectar...';
    el.connectionBanner.classList.remove('hidden');
    errorNode.scrollIntoView({ block: 'nearest' });
    return;
  }
  const actionType = errorNode === el.inviteError ? 'invite' : 'join';
  setHomePending(true, actionType);
  const playerName = saveNick(rawNick);
  let settled = false;
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    setHomePending(false);
    errorNode.textContent = 'O servidor demorou para responder. Tente novamente.';
    errorNode.classList.remove('hidden');
    errorNode.scrollIntoView({ block: 'nearest' });
  }, 8000);

  socket.emit('room:join', { roomCode, playerName }, (res) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    setHomePending(false);
    if (!res?.ok) {
      errorNode.textContent = res?.error || 'Não foi possível entrar na sala.';
      errorNode.classList.remove('hidden');
      if (errorNode === el.joinError) {
        el.inputRoomCode.setAttribute('aria-invalid', 'true');
      }
      errorNode.scrollIntoView({ block: 'nearest' });
      return;
    }
    state.myId = res.playerId;
    saveSession(res.code, res.playerToken);
    history.replaceState(null, '', `?room=${res.code}`);
  });
}

el.btnCreateRoom.addEventListener('click', () => createRoomFlow(false));
el.btnInviteCreateNew.addEventListener('click', () => createRoomFlow(true));

el.formHomeNick.addEventListener('submit', (e) => {
  e.preventDefault();
  saveNick(el.inputNickname.value);
  if (extractRoomCode(el.inputRoomCode.value).length === 4) {
    joinRoomFlow(el.inputRoomCode.value, el.inputNickname.value, el.joinError);
  } else {
    el.inputNickname.blur();
  }
});

el.formJoinRoom.addEventListener('submit', (e) => {
  e.preventDefault();
  joinRoomFlow(el.inputRoomCode.value, el.inputNickname.value, el.joinError);
});

el.inputRoomCode.addEventListener('paste', (e) => {
  const pasted = (e.clipboardData || window.clipboardData)?.getData('text');
  if (pasted) {
    e.preventDefault();
    el.inputRoomCode.value = extractRoomCode(pasted);
    el.inputRoomCode.removeAttribute('aria-invalid');
    el.joinError.classList.add('hidden');
  }
});

el.inputRoomCode.addEventListener('input', () => {
  el.inputRoomCode.value = extractRoomCode(el.inputRoomCode.value);
  el.inputRoomCode.removeAttribute('aria-invalid');
  el.joinError.classList.add('hidden');
});

el.formInviteJoin.addEventListener('submit', (e) => {
  e.preventDefault();
  joinRoomFlow(el.inviteCodeDisplay.textContent, el.inputInviteNickname.value, el.inviteError);
});

function switchToStandardHome(focusCode = false) {
  el.homeInviteCard.classList.add('hidden');
  el.homeStandardCard.classList.remove('hidden');
  el.inviteUnavailableState.classList.add('hidden');
  el.inviteError.classList.add('hidden');
  el.inputRoomCode.value = '';
  history.replaceState(null, '', '/');
  if (focusCode) {
    el.inputRoomCode.focus();
  }
}

el.btnSwitchStandard.addEventListener('click', () => switchToStandardHome(false));
el.btnInviteOtherCode.addEventListener('click', () => switchToStandardHome(true));

// --- Lobby Actions ---
el.btnCopyLink.addEventListener('click', async () => {
  if (!state.room) return;
  const url = `${window.location.origin}/?room=${state.room.code}`;
  el.copyFallbackWrap.classList.add('hidden');

  if (navigator.share && window.innerWidth <= 600) {
    try {
      await navigator.share({ title: 'AnimeQuiz', text: `Entre na sala ${state.room.code}!`, url });
      return;
    } catch {
      // Fall through to clipboard
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    showToast('Link de convite copiado!');
  } catch {
    el.inputCopyFallback.value = url;
    el.copyFallbackWrap.classList.remove('hidden');
    el.inputCopyFallback.select();
  }
});

el.btnCopyCode.addEventListener('click', async () => {
  if (!state.room) return;
  try {
    await navigator.clipboard.writeText(state.room.code);
    showToast(`Código ${state.room.code} copiado!`);
  } catch {
    el.inputCopyFallback.value = state.room.code;
    el.copyFallbackWrap.classList.remove('hidden');
    el.inputCopyFallback.select();
  }
});

el.formRename.addEventListener('submit', (e) => {
  e.preventDefault();
  const next = el.inputLobbyNick.value.trim();
  if (!next) return;
  saveNick(next);
  socket.emit('room:updateName', { playerName: next });
  el.inputLobbyNick.value = '';
  showToast(`Apelido atualizado para ${next}`);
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

  el.labelPopularity.textContent = isChar ? 'Popularidade (personagens)' : 'Popularidade (animes)';
  el.gameModeBadge.textContent = isChar
    ? 'Personagens'
    : isOpening
      ? state.openingFormat === 'video'
        ? 'Opening · Vídeo'
        : 'Opening · Áudio'
      : 'Frames';

  el.frameCard.classList.toggle('mode-character', isChar);
  el.frameCard.classList.toggle('mode-opening-audio', isAudioOpening);

  el.inputGuess.placeholder = isChar
    ? 'Digite o nome do personagem...'
    : 'Digite o nome do anime...';
  el.guessHint.innerHTML = isChar
    ? '<strong>1 tentativa única</strong> · Escolha o personagem nas sugestões ou clique em Pular.'
    : '<strong>1 tentativa única</strong> · Aceita títulos em inglês ou japonês (romaji).';
}

function updateRoundPresetHighlight(value) {
  el.roundPresets.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.classList.toggle('active', Number(chip.dataset.rounds) === Number(value));
  });
}

function updateYearPresetHighlight(value) {
  const num = Number(value) || 0;
  el.yearPresets.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.classList.toggle('active', Number(chip.dataset.year) === num);
  });
}

function emitSettings(clampValues = false, modeOverride = null, formatOverride = null) {
  if (!isHost()) return;
  el.yearValidationMsg.classList.add('hidden');

  let rounds = Math.floor(Number(el.inputRounds.value));
  if (!Number.isFinite(rounds) || rounds < 1) {
    updateRoundPresetHighlight(0);
    if (!clampValues) return;
    rounds = 1;
    el.inputRounds.value = '1';
  } else if (rounds > 200) {
    rounds = 200;
    if (clampValues) el.inputRounds.value = '200';
  }

  let minYear = 0;
  const rawYear = String(el.inputMinYear.value || '').trim();
  if (rawYear !== '') {
    const parsedYear = Math.floor(Number(rawYear));
    if (parsedYear >= 1960 && parsedYear <= CURRENT_YEAR) {
      minYear = parsedYear;
    } else if (!clampValues) {
      return;
    } else {
      minYear = 0;
      el.inputMinYear.value = '';
      el.yearValidationMsg.textContent = `Informe um ano entre 1960 e ${CURRENT_YEAR}.`;
      el.yearValidationMsg.classList.remove('hidden');
    }
  }

  const mode = modeOverride || state.activeMode || 'anime';
  const openingFormat = formatOverride || state.openingFormat || 'audio';

  updateRoundPresetHighlight(rounds);
  updateYearPresetHighlight(minYear);

  socket.emit('room:updateSettings', {
    mode,
    openingFormat,
    rounds,
    popularityTier: el.selectPopularity.value,
    genre: el.selectGenre.value,
    minYear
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
el.selectPopularity.addEventListener('change', () => emitSettings(true));
el.selectGenre.addEventListener('change', () => emitSettings(true));
el.inputMinYear.addEventListener('input', () => emitSettings(false));
el.inputMinYear.addEventListener('change', () => emitSettings(true));

el.roundPresets.addEventListener('click', (e) => {
  const chip = e.target.closest('.preset-chip');
  if (!chip || !isHost()) return;
  el.inputRounds.value = chip.dataset.rounds;
  emitSettings(true);
});

el.yearPresets.addEventListener('click', (e) => {
  const chip = e.target.closest('.preset-chip');
  if (!chip || !isHost()) return;
  const y = Number(chip.dataset.year) || 0;
  el.inputMinYear.value = y > 0 ? String(y) : '';
  emitSettings(true);
});

el.btnResetFilters.addEventListener('click', () => {
  if (!isHost()) return;
  el.selectPopularity.value = 'popular';
  el.selectGenre.value = 'all';
  el.inputMinYear.value = '';
  el.yearValidationMsg.classList.add('hidden');
  emitSettings(true);
});

el.btnStartGame.addEventListener('click', () => {
  el.lobbyError.classList.add('hidden');
  socket.emit('game:start');
});

el.btnNextRound.addEventListener('click', () => {
  socket.emit('game:nextRound');
});

el.btnFinishSkipLobby.addEventListener('click', () => {
  socket.emit('game:returnLobby');
});

function resetSkipConfirm() {
  state.skipConfirmArmed = false;
  if (state.skipConfirmTimer) {
    clearTimeout(state.skipConfirmTimer);
    state.skipConfirmTimer = null;
  }
  el.btnSkip.textContent = 'Pular';
  el.btnSkip.classList.remove('btn-skip-confirm');
}

el.btnSkip.addEventListener('click', () => {
  if (state.hasRespondedThisRound) return;
  // Guard accidental skip if the user already started typing a guess
  if (el.inputGuess.value.trim().length > 0 && !state.skipConfirmArmed) {
    state.skipConfirmArmed = true;
    el.btnSkip.textContent = 'Pular mesmo?';
    el.btnSkip.classList.add('btn-skip-confirm');
    clearTimeout(state.skipConfirmTimer);
    state.skipConfirmTimer = setTimeout(resetSkipConfirm, 3500);
    return;
  }
  resetSkipConfirm();
  closeAutocomplete();
  state.hasRespondedThisRound = true;
  lockRoundInputs(true);
  socket.emit('game:skip');
});

// --- Autocomplete Engine (WAI-ARIA Combobox + Touch-Scroll Safe) ---
function searchCatalog(query) {
  const q = normalize(query);
  if (!q) return [];

  const scored = [];
  for (const item of state.catalog) {
    let bestScore = Infinity;
    for (let i = 0; i < item.aliases.length; i++) {
      const aliasNorm = normalize(item.aliases[i]);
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
      scored.push({ item, score: bestScore });
    }
  }

  scored.sort((a, b) => a.score - b.score || a.item.canonicalTitle.localeCompare(b.item.canonicalTitle));
  return scored.slice(0, 8).map((s) => s.item);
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
  // Only pre-select index 0 when there is a single unambiguous suggestion;
  // multiple matches require explicit Arrow/click selection or exact title match.
  state.activeSuggestionIndex = state.filteredMatches.length === 1 ? 0 : -1;

  if (state.filteredMatches.length === 0) {
    const noun = state.activeMode === 'character' ? 'Nenhum personagem' : 'Nenhum anime';
    el.autocompleteList.innerHTML = `<li class="autocomplete-item" role="presentation"><span class="ac-secondary">${noun} corresponde a "${escapeHtml(rawQuery)}"</span></li>`;
    el.autocompleteList.classList.remove('hidden');
    el.inputGuess.setAttribute('aria-expanded', 'true');
    el.inputGuess.removeAttribute('aria-activedescendant');
    return;
  }

  el.autocompleteList.innerHTML = state.filteredMatches
    .map((item, idx) => {
      const isActive = idx === state.activeSuggestionIndex;
      const optId = `ac-opt-${idx}`;
      const subText = item.englishTitle
        ? state.activeMode === 'character'
          ? escapeHtml(item.englishTitle)
          : highlightMatch(item.englishTitle, rawQuery)
        : '';
      const sub = subText ? `<span class="ac-secondary">${subText}</span>` : '';
      const enterCue = isActive ? `<span class="ac-enter-cue" aria-hidden="true">Enter</span>` : '';
      return `
        <li id="${optId}" class="autocomplete-item ${isActive ? 'active' : ''}" data-index="${idx}" role="option" aria-selected="${isActive}">
          <div class="ac-text-col">
            <span class="ac-primary">${highlightMatch(item.canonicalTitle, rawQuery)}</span>
            ${sub}
          </div>
          ${enterCue}
        </li>
      `;
    })
    .join('');

  el.autocompleteList.classList.remove('hidden');
  el.inputGuess.setAttribute('aria-expanded', 'true');
  if (state.activeSuggestionIndex >= 0) {
    el.inputGuess.setAttribute('aria-activedescendant', `ac-opt-${state.activeSuggestionIndex}`);
  } else {
    el.inputGuess.removeAttribute('aria-activedescendant');
  }

  const shouldDropUp = window.innerWidth <= 760;
  el.autocompleteList.classList.toggle('drop-up', shouldDropUp);
}

function closeAutocomplete() {
  el.autocompleteList.classList.add('hidden');
  el.autocompleteList.innerHTML = '';
  el.inputGuess.setAttribute('aria-expanded', 'false');
  el.inputGuess.removeAttribute('aria-activedescendant');
  state.filteredMatches = [];
  state.activeSuggestionIndex = -1;
}

function findExactCatalogMatch(rawText) {
  const norm = normalize(rawText);
  if (!norm) return null;
  for (const item of state.catalog) {
    if (item.aliases.some((a) => normalize(a) === norm)) {
      return item;
    }
  }
  return null;
}

function submitAnimeChoice(item) {
  if (state.hasRespondedThisRound) return;
  if (!item) {
    const noun = state.activeMode === 'character' ? 'um personagem' : 'um anime';
    showToast(`Escolha ${noun} nas sugestões ou clique em Pular.`);
    return;
  }
  closeAutocomplete();
  state.hasRespondedThisRound = true;
  lockRoundInputs(true);
  el.inputGuess.value = item.canonicalTitle;

  socket.emit('game:guess', {
    animeId: item.id,
    guessText: item.canonicalTitle
  });
}

el.inputGuess.addEventListener('input', () => {
  if (state.skipConfirmArmed) resetSkipConfirm();
  renderAutocomplete();
});

function handleConfirmGuessAttempt() {
  if (state.hasRespondedThisRound) return;
  const raw = el.inputGuess.value.trim();
  if (!raw) {
    el.inputGuess.focus();
    const noun = state.activeMode === 'character' ? 'o nome do personagem' : 'o nome do anime';
    showToast(`Digite ${noun} para chutar.`);
    return;
  }

  // 1. Explicitly selected suggestion via Arrow keys (or sole remaining match)
  if (state.activeSuggestionIndex >= 0 && state.filteredMatches[state.activeSuggestionIndex]) {
    submitAnimeChoice(state.filteredMatches[state.activeSuggestionIndex]);
    return;
  }

  // 2. Exact title/alias match
  const exact = findExactCatalogMatch(raw);
  if (exact) {
    submitAnimeChoice(exact);
    return;
  }

  // 3. Single unambiguous match
  if (state.filteredMatches.length === 1) {
    submitAnimeChoice(state.filteredMatches[0]);
    return;
  }

  // 4. Multiple ambiguous matches: never burn the single attempt blindly — highlight first option to confirm
  if (state.filteredMatches.length > 1) {
    state.activeSuggestionIndex = 0;
    updateActiveSuggestionHighlight();
    showToast('Selecione uma sugestão na lista (↑↓ ou clique) para confirmar.');
    return;
  }

  submitAnimeChoice(null);
}

el.inputGuess.addEventListener('keydown', (e) => {
  if (state.hasRespondedThisRound) return;

  if (e.key === 'ArrowDown') {
    if (state.filteredMatches.length > 0) {
      e.preventDefault();
      state.activeSuggestionIndex =
        state.activeSuggestionIndex < 0
          ? 0
          : (state.activeSuggestionIndex + 1) % state.filteredMatches.length;
      updateActiveSuggestionHighlight();
    }
  } else if (e.key === 'ArrowUp') {
    if (state.filteredMatches.length > 0) {
      e.preventDefault();
      state.activeSuggestionIndex =
        state.activeSuggestionIndex <= 0
          ? state.filteredMatches.length - 1
          : state.activeSuggestionIndex - 1;
      updateActiveSuggestionHighlight();
    }
  } else if (e.key === 'Escape') {
    closeAutocomplete();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    handleConfirmGuessAttempt();
  }
});

function updateActiveSuggestionHighlight() {
  const items = el.autocompleteList.querySelectorAll('.autocomplete-item[data-index]');
  items.forEach((node) => {
    const idx = Number(node.dataset.index);
    const active = idx === state.activeSuggestionIndex;
    node.classList.toggle('active', active);
    node.setAttribute('aria-selected', String(active));
    const existingCue = node.querySelector('.ac-enter-cue');
    if (active && !existingCue) {
      const cue = document.createElement('span');
      cue.className = 'ac-enter-cue';
      cue.setAttribute('aria-hidden', 'true');
      cue.textContent = 'Enter';
      node.appendChild(cue);
    } else if (!active && existingCue) {
      existingCue.remove();
    }
    if (active) {
      el.inputGuess.setAttribute('aria-activedescendant', node.id);
      node.scrollIntoView({ block: 'nearest' });
    }
  });
}

// Guard touch scroll inside autocomplete so scrolling never fires an irreversible single attempt
el.autocompleteList.addEventListener(
  'touchstart',
  (e) => {
    state.touchMoved = false;
    state.touchStartY = e.touches[0]?.clientY || 0;
  },
  { passive: true }
);

el.autocompleteList.addEventListener(
  'touchmove',
  (e) => {
    const dy = Math.abs((e.touches[0]?.clientY || 0) - state.touchStartY);
    if (dy > 10) state.touchMoved = true;
  },
  { passive: true }
);

el.autocompleteList.addEventListener('click', (e) => {
  if (state.touchMoved) {
    state.touchMoved = false;
    return;
  }
  const item = e.target.closest('.autocomplete-item[data-index]');
  if (!item) return;
  const idx = Number(item.dataset.index);
  const chosen = state.filteredMatches[idx];
  if (chosen) submitAnimeChoice(chosen);
});

el.btnSubmitGuess.addEventListener('click', handleConfirmGuessAttempt);

document.addEventListener('click', (e) => {
  if (!e.target.closest('.autocomplete-wrap')) {
    closeAutocomplete();
  }
});

// --- Rendering Helpers ---
function renderPlayersList(container, players, mode = 'lobby') {
  container.innerHTML = players
    .map((p) => {
      const isMe = p.id === state.myId;
      const initial = getFirstGrapheme(p.name);
      const hostTag = p.isHost ? `<span class="host-badge">Host</span>` : '';
      const youTag = isMe && mode !== 'game' ? ' (você)' : '';
      const offlineClass = p.connected === false ? 'offline' : '';

      let statusLine = '';
      let extraClass = '';

      if (p.connected === false) {
        statusLine = `<div class="player-sub">Reconectando...</div>`;
      } else if (mode === 'game') {
        const mePrefix = isMe ? 'Você · ' : '';
        if (p.responseStatus === 'correct' && p.lastPoints > 0) {
          statusLine = `<div class="player-sub status-win">${mePrefix}1º a acertar (+1 pt)</div>`;
          extraClass = 'winner';
        } else if (p.responseStatus === 'correct') {
          statusLine = `<div class="player-sub status-late">${mePrefix}Acertou (sem ponto)</div>`;
          extraClass = 'responded';
        } else if (p.responseStatus === 'wrong') {
          statusLine = `<div class="player-sub status-wrong">${mePrefix}Errou</div>`;
        } else if (p.responseStatus === 'skipped') {
          statusLine = `<div class="player-sub status-skip">${mePrefix}Pulou</div>`;
        } else if (p.responseStatus === 'answered') {
          statusLine = `<div class="player-sub status-answered">${mePrefix}Respondeu</div>`;
          extraClass = 'responded';
        } else {
          statusLine = `<div class="player-sub">${mePrefix}Pensando...</div>`;
        }
      } else if (mode === 'lobby' && p.isHost) {
        statusLine = `<div class="player-sub">Anfitrião da sala</div>`;
      }

      const rankPrefix = mode !== 'lobby' ? `#${p.rank || 1} ` : '';
      return `
        <li class="player-item ${isMe ? 'is-me' : ''} ${extraClass} ${offlineClass}">
          <div class="player-left">
            <div class="avatar" style="background:${escapeHtml(p.color)}">${escapeHtml(initial)}</div>
            <div class="player-info">
              <div class="player-name"><span class="player-name-text">${rankPrefix}${escapeHtml(p.name)}${youTag}</span>${hostTag}</div>
              ${statusLine}
            </div>
          </div>
          ${mode !== 'lobby' ? `<div class="player-score">${formatPoints(p.score)}</div>` : ''}
        </li>
      `;
    })
    .join('');
}

function getPopularityLabel(tier) {
  const map = {
    mainstream: 'Super famosos (Top 80)',
    popular: 'Populares (Top 200)',
    all: 'Catálogo completo',
    underdog: 'Modo Hard / Lado B'
  };
  return map[tier] || 'Populares';
}

function getGenreLabel(value) {
  const opt = el.selectGenre.querySelector(`option[value="${value}"]`);
  return opt ? opt.textContent : value;
}

function renderGuestSummary(room) {
  const s = room.settings;
  const modeLabel =
    s.mode === 'character'
      ? 'Personagens'
      : s.mode === 'opening'
        ? s.openingFormat === 'video'
          ? 'Openings (Vídeo + Áudio · 30s)'
          : 'Openings (Apenas Áudio · 30s)'
        : 'Frames de Anime';

  const yearLabel = s.minYear > 0 ? `A partir de ${s.minYear}` : 'Qualquer ano';
  const itemNoun = s.mode === 'character' ? 'personagens' : 'animes';

  el.guestSummaryGrid.innerHTML = `
    <div class="summary-cell"><dt>Modo</dt><dd>${escapeHtml(modeLabel)}</dd></div>
    <div class="summary-cell"><dt>Rodadas</dt><dd>${s.rounds} rodadas</dd></div>
    <div class="summary-cell"><dt>Popularidade</dt><dd>${escapeHtml(getPopularityLabel(s.popularityTier))}</dd></div>
    <div class="summary-cell"><dt>Gênero e Ano</dt><dd>${escapeHtml(getGenreLabel(s.genre))} · ${escapeHtml(yearLabel)}</dd></div>
    <div class="summary-cell"><dt>Disponíveis</dt><dd>${room.filteredCount} ${itemNoun}</dd></div>
    <div class="summary-cell"><dt>Regras</dt><dd>1 tentativa · Só o 1º pontua</dd></div>
  `;
}

// --- Socket Listeners ---
socket.on('room:state', (room) => {
  state.room = room;
  if (socket.id) state.myId = socket.id;

  updateModeUI(room.settings.mode || 'anime', room.settings.openingFormat || 'audio');

  el.topbarRoomCode.textContent = `SALA ${room.code}`;
  el.lobbyRoomCode.textContent = room.code;
  el.lobbyPlayerCount.textContent = room.players.length;
  el.gamePlayerCount.textContent = room.players.length;

  el.responsesBadge.textContent = `Respostas ${room.respondedCount} / ${room.totalPlayers}`;
  const pct = room.totalPlayers > 0 ? Math.round((room.respondedCount / room.totalPlayers) * 100) : 0;
  el.responsesBarFill.style.width = `${pct}%`;

  // Update waiting-others indicator during playing when current user already responded
  if (room.status === 'playing' && state.hasRespondedThisRound) {
    const pending = Array.isArray(room.pendingPlayers) ? room.pendingPlayers : [];
    if (pending.length > 0) {
      el.waitingOthersBar.textContent = `Aguardando resposta de: ${pending.join(', ')}`;
      el.waitingOthersBar.classList.remove('hidden');
    } else {
      el.waitingOthersBar.textContent = 'Todos responderam! Revelando resultado...';
      el.waitingOthersBar.classList.remove('hidden');
    }
  } else {
    el.waitingOthersBar.classList.add('hidden');
  }

  // Sync host controls
  if (document.activeElement !== el.inputRounds) {
    el.inputRounds.value = String(room.settings.rounds);
  }
  updateRoundPresetHighlight(room.settings.rounds);

  if (room.settings.popularityTier) {
    el.selectPopularity.value = room.settings.popularityTier;
  }
  if (room.settings.genre) {
    el.selectGenre.value = room.settings.genre;
  }
  if (document.activeElement !== el.inputMinYear) {
    el.inputMinYear.value = room.settings.minYear > 0 ? String(room.settings.minYear) : '';
  }
  updateYearPresetHighlight(room.settings.minYear || 0);

  // Filter summary chip & Reset button
  const summaryParts = [getPopularityLabel(room.settings.popularityTier)];
  if (room.settings.genre && room.settings.genre !== 'all') {
    summaryParts.push(getGenreLabel(room.settings.genre));
  }
  if (room.settings.minYear > 0) {
    summaryParts.push(`${room.settings.minYear}+`);
  }
  el.filtersSummaryChip.textContent = summaryParts.join(' · ');

  const hasCustomFilter =
    room.settings.popularityTier !== 'popular' ||
    (room.settings.genre && room.settings.genre !== 'all') ||
    room.settings.minYear > 0;
  el.btnResetFilters.classList.toggle('hidden', !hasCustomFilter);

  // Live filtered count badge
  const count = Number(room.filteredCount) || 0;
  const itemNoun = room.settings.mode === 'character' ? 'personagens' : 'animes';
  el.filterCountBadge.classList.remove('warn', 'empty');
  if (count === 0) {
    el.filterCountBadge.classList.add('empty');
    el.filterCountBadge.textContent = 'Nenhum item encontrado com estes filtros — limpe ou ajuste o gênero/ano.';
  } else if (count < room.settings.rounds) {
    el.filterCountBadge.classList.add('warn');
    el.filterCountBadge.textContent = `${count} ${itemNoun} disponíveis (as rodadas serão ajustadas para ${count}).`;
  } else {
    el.filterCountBadge.textContent = `${count} ${itemNoun} disponíveis para sorteio (busca usa lista completa).`;
  }

  // Stage active filter caption
  const filterTags = [];
  if (room.settings.genre && room.settings.genre !== 'all') {
    filterTags.push(getGenreLabel(room.settings.genre));
  }
  if (room.settings.minYear > 0) filterTags.push(`${room.settings.minYear}+`);
  if (room.settings.popularityTier === 'mainstream') filterTags.push('Top 80');
  if (room.settings.popularityTier === 'underdog') filterTags.push('Lado B');
  el.gameFilterBadge.textContent = filterTags.join(' · ');
  el.gameFilterBadge.classList.toggle('hidden', filterTags.length === 0);

  const host = isHost();
  const inActiveMatch = room.status === 'loading' || room.status === 'playing' || room.status === 'reveal';
  el.btnReturnLobby.classList.toggle('hidden', !host || !inActiveMatch);
  el.lobbyHostControls.classList.toggle('hidden', !host);
  el.lobbyGuestSummary.classList.toggle('hidden', host);
  if (!host) renderGuestSummary(room);

  const hostPlayer = room.players.find((p) => p.isHost);
  if (!host && hostPlayer && hostPlayer.connected === false) {
    el.revealWaitHost.textContent = 'Anfitrião offline — transferindo em instantes...';
  } else {
    el.revealWaitHost.textContent = hostPlayer
      ? `Aguardando ${hostPlayer.name}...`
      : 'Aguardando anfitrião...';
  }

  el.btnStartGame.disabled = count === 0;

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
    el.gameRoundBadge.textContent = `CARREGANDO ${formatRoundNumber(room.currentRound + 1, room.settings.rounds)}`;
    el.frameCanvas.classList.add('hidden');
    setFrameLoadingState(false, 'Preparando próxima rodada...');
    el.revealBox.classList.add('hidden');
    el.guessBox.classList.remove('hidden');
    el.guessInputContainer.classList.add('hidden');
    el.guessHint.classList.add('hidden');
    el.guessFeedback.classList.add('hidden');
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
    el.finishHostSkipWrap.classList.toggle('hidden', !host);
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
  const alreadyResponded = Boolean(round.alreadyResponded);
  state.hasRespondedThisRound = alreadyResponded;
  resetSkipConfirm();
  closeAutocomplete();
  if (round.mode) updateModeUI(round.mode, round.openingFormat);

  el.gameRoundBadge.textContent = `RODADA ${formatRoundNumber(round.roundNumber, round.totalRounds)}`;
  el.frameCard.classList.remove('eyecatch-snap');
  el.openingRevealStage.classList.add('hidden');
  el.openingRevealStage.innerHTML = '';
  el.revealBox.classList.add('hidden');
  el.guessBox.classList.remove('hidden');
  el.guessInputContainer.classList.toggle('hidden', alreadyResponded);
  el.guessFeedback.classList.add('hidden');
  el.waitingOthersBar.classList.add('hidden');
  el.guessHint.classList.toggle('hidden', alreadyResponded);

  lockRoundInputs(alreadyResponded);
  if (!alreadyResponded) {
    el.inputGuess.value = '';
  }

  if (round.mode === 'opening') {
    startOpeningPlayback(round.mediaUrl, round.openingFormat, round.maxDurationSec || 30);
  } else {
    stopOpeningMedia();
    renderProtectedFrame(round.frameUrl);
  }

  if (!alreadyResponded && isDesktopFinePointer()) {
    setTimeout(() => el.inputGuess.focus(), 50);
  }
});

socket.on('guess:result', (res) => {
  state.hasRespondedThisRound = true;
  closeAutocomplete();
  lockRoundInputs(true);
  el.guessInputContainer.classList.add('hidden');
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

  if (state.room && Array.isArray(state.room.pendingPlayers) && state.room.pendingPlayers.length > 0) {
    el.waitingOthersBar.textContent = `Aguardando resposta de: ${state.room.pendingPlayers.join(', ')}`;
    el.waitingOthersBar.classList.remove('hidden');
  }
});

socket.on('round:reveal', (data) => {
  closeAutocomplete();

  if (data.roundNumber && data.totalRounds) {
    el.gameRoundBadge.textContent = `RODADA ${formatRoundNumber(data.roundNumber, data.totalRounds)}`;
  }

  el.guessBox.classList.add('hidden');
  el.revealBox.classList.remove('hidden', 'eyecatch-enter');
  void el.revealBox.offsetWidth;
  el.revealBox.classList.add('eyecatch-enter');
  el.frameCard.classList.remove('eyecatch-snap');
  void el.frameCard.offsetWidth;
  el.frameCard.classList.add('eyecatch-snap');

  if (data.mode === 'opening') {
    if (data.mediaUrl && state.currentMediaUrl !== data.mediaUrl) {
      startOpeningPlayback(data.mediaUrl, data.openingFormat, data.maxDurationSec || 30);
    }
    // In Audio Opening reveal, stop equalizer pulse while poster/reveal leads
    if (data.openingFormat === 'audio') {
      el.openingAudioStage.classList.remove('is-playing');
      el.audioEqualizer.classList.remove('playing');
    }
  } else if (data.frameUrl && state.currentFrameUrl !== data.frameUrl) {
    renderProtectedFrame(data.frameUrl);
  }

  if (data.mode) updateModeUI(data.mode, data.openingFormat);
  el.revealTitle.textContent = data.anime.canonicalTitle;

  let posterAlt = `Poster de ${data.anime.canonicalTitle}`;
  if (data.mode === 'character') {
    const animeName = data.sourceAnime || data.anime.englishTitle || '';
    el.revealEnglish.textContent = animeName ? `Anime: ${animeName}` : '';
    el.revealEnglish.classList.toggle('hidden', !animeName);
    el.revealEpisode.textContent = data.favourites
      ? `${Number(data.favourites).toLocaleString('pt-BR')} favoritos no AniList`
      : '';
    posterAlt = `Retrato de ${data.anime.canonicalTitle}`;
  } else if (data.mode === 'opening') {
    el.revealEnglish.textContent = data.anime.englishTitle || '';
    el.revealEnglish.classList.toggle('hidden', !data.anime.englishTitle);
    const artist = data.songArtist ? ` — ${data.songArtist}` : '';
    const opLabel = data.songType ? `${data.songType} · ` : '';
    el.revealEpisode.textContent = `${opLabel}"${data.songName || 'Opening'}"${artist}`;
  } else {
    el.revealEnglish.textContent = data.anime.englishTitle || '';
    el.revealEnglish.classList.toggle('hidden', !data.anime.englishTitle);
    const seasonPrefix = data.seasonNumber ? `Temporada ${data.seasonNumber} · ` : '';
    const epTitle = data.episodeTitle ? ` — ${data.episodeTitle}` : '';
    el.revealEpisode.textContent = `${seasonPrefix}Episódio ${data.episodeNumber}${epTitle}`;
  }

  el.revealPosterSlot.innerHTML = '';
  el.openingRevealStage.innerHTML = '';
  const showPosterOnStage =
    data.mode === 'opening' && data.openingFormat === 'audio' && Boolean(data.anime.posterImage);

  if (showPosterOnStage) {
    const stageImg = document.createElement('img');
    stageImg.src = data.anime.posterImage;
    stageImg.alt = posterAlt;
    stageImg.draggable = false;
    el.openingRevealStage.appendChild(stageImg);
    el.openingRevealStage.classList.remove('hidden');
    el.frameLoading.classList.add('hidden');
    el.openingAudioStage.classList.add('hidden');
    el.btnStagePlayOverlay.classList.add('hidden');
    el.revealPosterSlot.classList.add('hidden');
  } else {
    el.openingRevealStage.classList.add('hidden');
    if (data.anime.posterImage) {
      const posterImg = document.createElement('img');
      posterImg.className = 'reveal-poster';
      posterImg.src = data.anime.posterImage;
      posterImg.alt = posterAlt;
      posterImg.draggable = false;
      el.revealPosterSlot.appendChild(posterImg);
      el.revealPosterSlot.classList.remove('hidden');
    } else {
      el.revealPosterSlot.classList.add('hidden');
    }
  }

  const host = isHost();
  el.btnNextRoundLabel.textContent = data.isLastRound ? 'Ver Pontuação Final' : 'Próxima rodada';
  el.btnNextRound.classList.toggle('hidden', !host);
  el.revealWaitHost.classList.toggle('hidden', host);

  const chips = [];
  let chipIdx = 0;
  const nextDelay = () => `${Math.min(chipIdx++ * 45, 225)}ms`;

  for (const w of data.winners || []) {
    if (w.isFirst) {
      chips.push(
        `<li class="result-chip first" style="--chip-delay:${nextDelay()}">#1 ${escapeHtml(w.playerName)} · +1 pt (${(w.timeMs / 1000).toFixed(1)}s)</li>`
      );
    } else {
      chips.push(
        `<li class="result-chip correct-late" style="--chip-delay:${nextDelay()}">${escapeHtml(w.playerName)} acertou (${(w.timeMs / 1000).toFixed(1)}s · sem ponto)</li>`
      );
    }
  }

  for (const wrong of data.wrongGuesses || []) {
    chips.push(
      `<li class="result-chip wrong" style="--chip-delay:${nextDelay()}">${escapeHtml(wrong.playerName)} chutou "${escapeHtml(wrong.guessText)}"</li>`
    );
  }

  for (const s of data.skips || []) {
    chips.push(`<li class="result-chip skipped" style="--chip-delay:${nextDelay()}">${escapeHtml(s.playerName)} pulou</li>`);
  }

  el.revealWinnersList.innerHTML =
    chips.length > 0 ? chips.join('') : `<li class="player-sub">Ninguém respondeu esta rodada.</li>`;
});

socket.on('game:finished', (data) => {
  const ranking = data.ranking || [];
  const top3 = ranking.slice(0, 3);
  const ordered = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;
  const slots = top3.length === 3 ? [2, 1, 3] : top3.map((_, i) => i + 1);

  el.podium.innerHTML = ordered
    .map((p, idx) => {
      const slot = slots[idx];
      const rankLabel = `#${p.rank || slot}`;
      return `
        <div class="podium-slot place-${slot}">
          <div class="podium-rank-badge">${rankLabel}</div>
          <div class="podium-name">${escapeHtml(p.name)}</div>
          <div class="podium-score">${formatPoints(p.score)}</div>
        </div>
      `;
    })
    .join('');

  renderPlayersList(el.finalRanking, ranking, 'final');
  el.finishHostSkipWrap.classList.toggle('hidden', !isHost());
  startFinishCountdown(data.returnToLobbyInMs || 15000, data.returnToLobbyInMs || 15000);
});

socket.on('feed:event', (ev) => {
  if (ev?.text) showToast(ev.text);
});
