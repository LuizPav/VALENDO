const socket = io();

const SESSION_KEY = 'animequiz_session';
const SESSIONS_MAP_KEY = 'animequiz_sessions';

const GENRE_LABELS = {
  Action: 'Ação',
  Adventure: 'Aventura',
  Comedy: 'Comédia',
  Drama: 'Drama',
  Fantasy: 'Fantasia',
  Romance: 'Romance',
  'Sci-Fi': 'Sci-Fi',
  'Slice of Life': 'Slice of Life',
  Sports: 'Esportes',
  Mystery: 'Mistério',
  Thriller: 'Suspense',
  Supernatural: 'Sobrenatural',
  Horror: 'Terror',
  Crime: 'Crime',
  Shounen: 'Shounen',
  Seinen: 'Seinen',
  Shoujo: 'Shoujo',
  Isekai: 'Isekai'
};

const ANIME_DEMOGRAPHICS = new Set(['Shounen', 'Seinen', 'Shoujo', 'Isekai']);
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

function isGenreSupportedInMode(genre, mode) {
  if (!genre || genre === 'all') return true;
  if (mode === 'series') return SERIES_SUPPORTED_GENRES.has(genre);
  if (mode === 'movie') return MOVIE_SUPPORTED_GENRES.has(genre);
  return genre !== 'Crime';
}

// --- State ---
const state = {
  myId: null,
  playerToken: null,
  room: null,
  lobbyMode: 'anime',
  activeMode: 'anime',
  marathonModes: ['anime', 'character', 'opening', 'series', 'movie', 'dle'],
  lastTurnRequestCount: 0,
  lastTickSec: null,
  openingFormat: 'audio',
  dleTheme: 'all',
  dleRoundTheme: '',
  dleRoundThemeLabel: '',
  dleColumns: [],
  dleGuessedIds: new Set(),
  dleRows: [],
  scoringMode: 'classic',
  teamMode: 'ffa',
  lastActiveTurnPlayerId: null,
  lastTurnEndsAt: null,
  roundTimeSec: 0,
  selectedGenres: [],
  selectedCharAnimes: [],
  availableCharAnimes: [],
  charAnimesLoaded: false,
  charAnimeSearch: '',
  isFetchingCharAnimes: false,
  maxOpeningSec: 30,
  startOffsetSec: 0,
  catalog: [],
  filteredMatches: [],
  activeSuggestionIndex: -1,
  lastAutoHighlightAt: 0,
  hasRespondedThisRound: false,
  mySpeedSolved: false,
  hasRetryFeedback: false,
  currentFrameUrl: '',
  currentMediaUrl: '',
  lastVolumeBeforeMute: 0.7,
  isJoiningOrCreating: false,
  isStartingGame: false,
  isSubmittingGuess: false,
  submitGuessTimer: null,
  classicGuessTimer: null,
  startGameTimeout: null,
  revealOpenedAt: 0,
  skipConfirmTimer: null,
  skipConfirmArmed: false,
  finishTimerInterval: null,
  roundTimerInterval: null,
  retryFeedbackTimer: null,
  pendingKickPlayer: null,
  lastFocusedEl: null,
  seriesAvailable: true,
  movieAvailable: true,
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

const appShellEl = document.querySelector('.app-shell');

const el = {
  topbar: document.querySelector('.topbar'),
  catalogPill: document.getElementById('catalog-pill'),
  topbarRoomCode: document.getElementById('topbar-room-code'),
  btnSfxToggle: document.getElementById('btn-sfx-toggle'),
  icoSfxOn: document.getElementById('ico-sfx-on'),
  icoSfxOff: document.getElementById('ico-sfx-off'),
  btnHelp: document.getElementById('btn-help'),
  btnReturnLobby: document.getElementById('btn-return-lobby'),
  btnLeaveRoom: document.getElementById('btn-leave-room'),
  connectionBanner: document.getElementById('connection-banner'),

  homeStandardCard: document.getElementById('home-standard-card'),
  homeInviteCard: document.getElementById('home-invite-card'),
  formHomeNick: document.getElementById('form-home-nick'),
  inputNickname: document.getElementById('input-nickname'),
  nickHint: document.getElementById('nick-hint'),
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
  copyFallbackLabel: document.getElementById('copy-fallback-label'),
  inputCopyFallback: document.getElementById('input-copy-fallback'),

  lobbyHostControls: document.getElementById('lobby-host-controls'),
  lobbyGuestSummary: document.getElementById('lobby-guest-summary'),
  guestSummaryGrid: document.getElementById('guest-summary-grid'),
  modeSelector: document.getElementById('mode-selector'),
  modeUnavailableNote: document.getElementById('mode-unavailable-note'),
  dleThemeWrap: document.getElementById('dle-theme-wrap'),
  dleThemeSelector: document.getElementById('dle-theme-selector'),
  marathonModesWrap: document.getElementById('marathon-modes-wrap'),
  marathonModesSelector: document.getElementById('marathon-modes-selector'),
  advancedFilters: document.getElementById('advanced-filters'),
  openingFormatWrap: document.getElementById('opening-format-wrap'),
  openingFormatSelector: document.getElementById('opening-format-selector'),
  scoringModeSelector: document.getElementById('scoring-mode-selector'),
  teamModeSelector: document.getElementById('team-mode-selector'),
  lobbyTeamsWrap: document.getElementById('lobby-teams-wrap'),
  btnBalanceTeams: document.getElementById('btn-balance-teams'),
  teamCountA: document.getElementById('team-count-a'),
  teamCountB: document.getElementById('team-count-b'),
  lobbyTeamAList: document.getElementById('lobby-team-a-list'),
  lobbyTeamBList: document.getElementById('lobby-team-b-list'),
  lobbyTeamUnassignedWrap: document.getElementById('lobby-team-unassigned-wrap'),
  lobbyTeamUnassigned: document.getElementById('lobby-team-unassigned'),
  turnStatusBanner: document.getElementById('turn-status-banner'),
  turnRequestBar: document.getElementById('turn-request-bar'),
  gameTeamScoreboard: document.getElementById('game-team-scoreboard'),
  inputRounds: document.getElementById('input-rounds'),
  roundsValidationMsg: document.getElementById('rounds-validation-msg'),
  roundPresets: document.getElementById('round-presets'),
  inputRoundTime: document.getElementById('input-round-time'),
  roundTimePresets: document.getElementById('round-time-presets'),
  timeValidationMsg: document.getElementById('time-validation-msg'),
  filtersSummaryChip: document.getElementById('filters-summary-chip'),
  labelPopularity: document.getElementById('label-popularity'),
  selectPopularity: document.getElementById('select-popularity'),
  genreDemoGroup: document.getElementById('genre-demo-group'),
  genreChips: document.getElementById('genre-chips'),
  characterAnimesWrap: document.getElementById('character-animes-wrap'),
  inputCharAnimeSearch: document.getElementById('input-char-anime-search'),
  btnClearCharAnimes: document.getElementById('btn-clear-char-animes'),
  charAnimesSelectedBar: document.getElementById('char-animes-selected-bar'),
  charAnimesList: document.getElementById('char-animes-list'),
  inputMinYear: document.getElementById('input-min-year'),
  yearPresets: document.getElementById('year-presets'),
  yearValidationMsg: document.getElementById('year-validation-msg'),
  filterCountBadge: document.getElementById('filter-count-badge'),
  btnResetFilters: document.getElementById('btn-reset-filters'),
  btnStartGame: document.getElementById('btn-start-game'),
  rulesInline: document.querySelector('.rules-inline'),
  lobbyError: document.getElementById('lobby-error'),
  lobbyPlayerCount: document.getElementById('lobby-player-count'),
  formRename: document.getElementById('form-rename'),
  inputLobbyNick: document.getElementById('input-lobby-nick'),
  renameError: document.getElementById('rename-error'),
  lobbyPlayers: document.getElementById('lobby-players'),
  lobbyPlayersScrollHint: document.getElementById('lobby-players-scroll-hint'),

  gameRoundBadge: document.getElementById('game-round-badge'),
  gameModeBadge: document.getElementById('game-mode-badge'),
  gameFilterBadge: document.getElementById('game-filter-badge'),
  overtimeBadge: document.getElementById('overtime-badge'),
  roundTimerBadge: document.getElementById('round-timer-badge'),
  timerLiveAlert: document.getElementById('timer-live-alert'),
  responsesBadge: document.getElementById('responses-badge'),
  responsesBarFill: document.getElementById('responses-bar-fill'),
  frameCard: document.getElementById('frame-card'),
  frameLoading: document.getElementById('frame-loading'),
  frameSpinner: document.getElementById('frame-spinner'),
  frameLoadingText: document.getElementById('frame-loading-text'),
  btnRetryMedia: document.getElementById('btn-retry-media'),
  frameCanvas: document.getElementById('frame-canvas'),
  frameShield: document.getElementById('frame-shield'),
  dleStage: document.getElementById('dle-stage'),
  dleThemeBadge: document.getElementById('dle-theme-badge'),
  dleAttemptsBadge: document.getElementById('dle-attempts-badge'),
  dleTable: document.getElementById('dle-table'),
  dleThead: document.getElementById('dle-thead'),
  dleTbody: document.getElementById('dle-tbody'),
  dleEmptyState: document.getElementById('dle-empty-state'),
  dleRevealAttrs: document.getElementById('dle-reveal-attrs'),
  revealCurtain: document.getElementById('reveal-curtain'),
  revealLiveStatus: document.getElementById('reveal-live-status'),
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
  autocompleteEmptyMsg: document.getElementById('autocomplete-empty-msg'),
  acLiveStatus: document.getElementById('ac-live-status'),
  guessFeedback: document.getElementById('guess-feedback'),
  waitingOthersBar: document.getElementById('waiting-others-bar'),

  revealBox: document.getElementById('reveal-box'),
  revealVerdictBanner: document.getElementById('reveal-verdict-banner'),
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
  gamePlayersScrollHint: document.getElementById('game-players-scroll-hint'),

  podium: document.getElementById('podium'),
  finalRanking: document.getElementById('final-ranking'),
  finishedLiveStatus: document.getElementById('finished-live-status'),
  finishTimerText: document.getElementById('finish-timer-text'),
  finishTimerBar: document.getElementById('finish-timer-bar'),
  finishHostSkipWrap: document.getElementById('finish-host-skip-wrap'),
  finishGuestHint: document.getElementById('finish-guest-hint'),
  btnFinishSkipLobby: document.getElementById('btn-finish-skip-lobby'),

  modalHelp: document.getElementById('modal-help'),
  btnCloseHelp: document.getElementById('btn-close-help'),
  modalReturnLobby: document.getElementById('modal-return-lobby'),
  btnCancelReturnX: document.getElementById('btn-cancel-return-x'),
  btnCancelReturn: document.getElementById('btn-cancel-return'),
  btnConfirmReturn: document.getElementById('btn-confirm-return'),
  modalLeave: document.getElementById('modal-leave'),
  modalLeaveText: document.querySelector('#modal-leave .muted-text'),
  btnCancelLeaveX: document.getElementById('btn-cancel-leave-x'),
  btnCancelLeave: document.getElementById('btn-cancel-leave'),
  btnConfirmLeave: document.getElementById('btn-confirm-leave'),
  modalKick: document.getElementById('modal-kick'),
  modalKickTitle: document.getElementById('modal-kick-title'),
  modalKickText: document.getElementById('modal-kick-text'),
  btnCancelKickX: document.getElementById('btn-cancel-kick-x'),
  btnCancelKick: document.getElementById('btn-cancel-kick'),
  btnConfirmKick: document.getElementById('btn-confirm-kick'),

  toast: document.getElementById('toast')
};

const CURRENT_YEAR = new Date().getFullYear();
if (el.inputMinYear) el.inputMinYear.max = String(CURRENT_YEAR);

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
  if (/^https?:\/\//i.test(str) || str.includes('/')) {
    return '';
  }
  return str.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4);
}

function showFieldNotice(node, text, isInfo = false) {
  if (!node) return;
  if (node._clearTimer) {
    clearTimeout(node._clearTimer);
    node._clearTimer = null;
  }
  node.textContent = text;
  node.classList.toggle('inline-info', isInfo);
  node.classList.toggle('inline-warn', !isInfo);
  node.classList.remove('hidden');
  if (isInfo) {
    node._clearTimer = setTimeout(() => {
      node.classList.add('hidden');
      node.textContent = '';
      node._clearTimer = null;
    }, 3500);
  }
}

function hideFieldNotice(node) {
  if (!node) return;
  if (node._clearTimer) {
    clearTimeout(node._clearTimer);
    node._clearTimer = null;
  }
  node.classList.add('hidden');
  node.classList.remove('inline-info');
  node.classList.add('inline-warn');
  node.textContent = '';
}

function setProgressBarValue(fillEl, pct) {
  if (!fillEl) return;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  fillEl.style.width = `${clamped}%`;
  const bar = fillEl.getAttribute('role') === 'progressbar' ? fillEl : fillEl.parentElement;
  if (bar && bar.getAttribute('role') === 'progressbar') {
    bar.setAttribute('aria-valuenow', String(Math.round(clamped)));
  }
}

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.toast.classList.add('hidden'), 2800);
}

function flashButtonCopied(btn, durationMs = 2000) {
  if (!btn) return;
  const labelNode = btn.querySelector('span') || btn;
  if (!btn.dataset.origLabel) {
    btn.dataset.origLabel = labelNode.textContent;
  }
  labelNode.textContent = 'Copiado!';
  btn.classList.add('is-copied');
  clearTimeout(btn._copyResetTimer);
  btn._copyResetTimer = setTimeout(() => {
    labelNode.textContent = btn.dataset.origLabel || '';
    btn.classList.remove('is-copied');
  }, durationMs);
}

function resetStartGameButton() {
  if (state.startGameTimeout) {
    clearTimeout(state.startGameTimeout);
    state.startGameTimeout = null;
  }
  state.isStartingGame = false;
  if (el.btnStartGame) {
    el.btnStartGame.textContent = 'Iniciar Partida';
    el.btnStartGame.setAttribute('aria-busy', 'false');
    const count = Number(state.room?.filteredCount) || 0;
    el.btnStartGame.disabled = count === 0;
  }
}

function showView(name) {
  for (const [k, node] of Object.entries(views)) {
    node.classList.toggle('hidden', k !== name);
  }
  const inRoom = name !== 'home';
  const showTopbarCode = name === 'game' || name === 'finished';
  if (el.topbar) {
    el.topbar.classList.toggle('in-room', inRoom);
    el.topbar.classList.toggle('in-game', showTopbarCode);
  }
  el.btnLeaveRoom.classList.toggle('hidden', !inRoom);
  el.topbarRoomCode.classList.toggle('hidden', !showTopbarCode);
  if (name !== 'game' && views.game) {
    views.game.classList.remove('in-reveal');
  }
  if (!inRoom) {
    el.btnReturnLobby.classList.add('hidden');
  }
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.myId);
}

function getItemNoun(mode, count = 2) {
  const singular = count === 1;
  if (mode === 'marathon') return singular ? 'item' : 'itens';
  if (mode === 'character' || mode === 'dle') return singular ? 'personagem' : 'personagens';
  if (mode === 'series') return singular ? 'série' : 'séries';
  if (mode === 'movie') return singular ? 'filme' : 'filmes';
  return singular ? 'anime' : 'animes';
}

function formatRoundsCount(n) {
  return Number(n) === 1 ? '1 rodada' : `${n} rodadas`;
}

function getEmptyMatchLabel(mode) {
  if (mode === 'character' || mode === 'dle') return 'Nenhum personagem';
  if (mode === 'series') return 'Nenhuma série';
  if (mode === 'movie') return 'Nenhum filme';
  return 'Nenhum anime';
}

function getChoiceIndefiniteNoun(mode) {
  if (mode === 'character' || mode === 'dle') return 'um personagem';
  if (mode === 'series') return 'uma série';
  if (mode === 'movie') return 'um filme';
  return 'um anime';
}

function getChoiceDefiniteNoun(mode) {
  if (mode === 'character') return 'o nome do personagem';
  if (mode === 'series') return 'o nome da série';
  if (mode === 'movie') return 'o nome do filme';
  return 'o nome do anime';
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

function clearRetryFeedbackTimer() {
  if (state.retryFeedbackTimer) {
    clearTimeout(state.retryFeedbackTimer);
    state.retryFeedbackTimer = null;
  }
}

// --- Round Timer ---
function stopRoundTimer() {
  if (state.roundTimerInterval) {
    clearInterval(state.roundTimerInterval);
    state.roundTimerInterval = null;
  }
  if (el.roundTimerBadge) {
    el.roundTimerBadge.classList.add('hidden');
    el.roundTimerBadge.classList.remove('urgent');
  }
  if (el.timerLiveAlert) {
    el.timerLiveAlert.textContent = '';
  }
}

function syncSfxButtonUI() {
  if (!el.btnSfxToggle || !window.ValendoSfx) return;
  const isMuted = window.ValendoSfx.isMuted();
  el.btnSfxToggle.classList.toggle('is-muted', isMuted);
  el.btnSfxToggle.setAttribute('aria-pressed', String(!isMuted));
  el.btnSfxToggle.setAttribute(
    'aria-label',
    isMuted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'
  );
  if (el.icoSfxOn) el.icoSfxOn.classList.toggle('hidden', isMuted);
  if (el.icoSfxOff) el.icoSfxOff.classList.toggle('hidden', !isMuted);
}

if (el.btnSfxToggle) {
  syncSfxButtonUI();
  el.btnSfxToggle.addEventListener('click', () => {
    if (!window.ValendoSfx) return;
    const isMuted = window.ValendoSfx.toggle();
    syncSfxButtonUI();
    showToast(isMuted ? 'Efeitos sonoros silenciados.' : 'Efeitos sonoros ativados.');
  });
}

function startRoundTimer(remainingMs) {
  stopRoundTimer();
  state.lastTickSec = null;
  const ms = Number(remainingMs);
  if (!el.roundTimerBadge || !Number.isFinite(ms) || ms <= 0) return;

  let warned10 = false;
  let warned5 = false;
  const endsAt = Date.now() + ms;
  const tick = () => {
    const left = Math.max(0, endsAt - Date.now());
    const secs = Math.ceil(left / 1000);
    el.roundTimerBadge.textContent = formatSeconds(secs);
    el.roundTimerBadge.classList.remove('hidden');
    el.roundTimerBadge.classList.toggle('urgent', left <= 5000);
    if (secs <= 5 && secs >= 1 && secs !== state.lastTickSec) {
      state.lastTickSec = secs;
      const isOpeningPlaying =
        state.activeMode === 'opening' &&
        Boolean(state.currentMediaUrl) &&
        !getActiveMediaEl()?.paused;
      window.ValendoSfx?.playTick(secs <= 3, isOpeningPlaying);
    }
    if (el.timerLiveAlert) {
      if (!warned5 && secs <= 5 && secs > 0) {
        warned5 = true;
        warned10 = true;
        el.timerLiveAlert.textContent = '5 segundos restantes';
      } else if (!warned10 && secs <= 10 && secs > 5) {
        warned10 = true;
        el.timerLiveAlert.textContent = '10 segundos restantes';
      }
    }
    if (left <= 0 && state.roundTimerInterval) {
      clearInterval(state.roundTimerInterval);
      state.roundTimerInterval = null;
    }
  };
  tick();
  state.roundTimerInterval = setInterval(tick, 200);
}

// --- Opening Media Controls (30s Cap + Anti-Spoiler Offset) ---
function getActiveMediaEl() {
  return state.openingFormat === 'video' ? el.openingVideo : el.openingAudio;
}

function disableTextTracks(media) {
  try {
    if (media?.textTracks) {
      for (let i = 0; i < media.textTracks.length; i++) {
        media.textTracks[i].mode = 'disabled';
      }
    }
  } catch {
    // ignore
  }
}

function setNeutralMediaSession() {
  if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'VALENDO — Opening',
        artist: 'Adivinhe o anime'
      });
    } catch {
      // ignore
    }
  }
}

function applyVolume(vol) {
  const parsed = Number(vol);
  const v = Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.7;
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
  state.startOffsetSec = 0;
  el.openingVideo.classList.add('hidden');
  el.openingAudioStage.classList.add('hidden');
  el.openingRevealStage.classList.add('hidden');
  el.openingRevealStage.innerHTML = '';
  el.openingControls.classList.add('hidden');
  el.btnStagePlayOverlay.classList.add('hidden');
  el.frameCard.classList.remove('opening-clickable', 'eyecatch-snap');
  el.openingAudioStage.classList.remove('is-playing');
  el.audioEqualizer.classList.remove('playing');
  setProgressBarValue(el.mediaProgressFill, 0);
  if (el.mediaProgressFill?.parentElement?.getAttribute('role') === 'progressbar') {
    el.mediaProgressFill.parentElement.removeAttribute('aria-valuetext');
  }
  el.mediaTimeText.textContent = `00:00 / ${formatSeconds(state.maxOpeningSec)}`;
  el.labelMediaToggle.textContent = 'Tocar';
  el.icoMediaPlay.classList.remove('hidden');
  el.icoMediaPause.classList.add('hidden');
}

function syncMediaPlaybackUI() {
  if (state.activeMode !== 'opening' || !state.currentMediaUrl) return;
  const media = getActiveMediaEl();
  const limit = state.maxOpeningSec || 30;
  const offset = state.startOffsetSec || 0;
  const current = Math.min(Math.max(0, (media.currentTime || 0) - offset), limit);
  const pct = Math.max(0, Math.min(100, (current / limit) * 100));

  setProgressBarValue(el.mediaProgressFill, pct);
  if (el.mediaProgressFill?.parentElement?.getAttribute('role') === 'progressbar') {
    el.mediaProgressFill.parentElement.removeAttribute('aria-valuetext');
  }
  el.mediaTimeText.textContent = `${formatSeconds(current)} / ${formatSeconds(limit)}`;

  const finishedSnippet = current >= limit - 0.1 || media.ended;
  const isPlaying = !media.paused && !finishedSnippet;
  const isAudioRevealPoster =
    state.openingFormat === 'audio' && !el.openingRevealStage.classList.contains('hidden');

  const revealHintEl = el.openingRevealStage?.querySelector('.opening-reveal-hint');
  if (revealHintEl) {
    revealHintEl.textContent = isPlaying
      ? 'Toque/clique para pausar'
      : finishedSnippet
        ? 'Toque/clique para repetir'
        : 'Toque/clique para retomar';
  }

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
  const offset = state.startOffsetSec || 0;
  if (!media.paused) {
    media.pause();
  } else {
    const elapsed = Math.max(0, (media.currentTime || 0) - offset);
    if (elapsed >= limit - 0.2 || media.ended || (media.currentTime || 0) < offset) {
      try {
        media.currentTime = offset;
      } catch {}
    }
    media.play().catch(() => {
      showToast('Não foi possível iniciar o áudio.');
    });
  }
}

for (const media of [el.openingAudio, el.openingVideo]) {
  media.addEventListener('timeupdate', () => {
    const limit = state.maxOpeningSec || 30;
    const offset = state.startOffsetSec || 0;
    const elapsed = Math.max(0, (media.currentTime || 0) - offset);
    if (elapsed >= limit) {
      media.pause();
      try {
        media.currentTime = offset + limit;
      } catch {}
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
  try {
    media.currentTime = state.startOffsetSec || 0;
  } catch {}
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

async function startOpeningPlayback(mediaUrl, format, maxDurationSec = 30, startOffsetSec = 0) {
  stopOpeningMedia();
  if (!mediaUrl) return;

  state.openingFormat = format === 'video' ? 'video' : 'audio';
  state.maxOpeningSec = maxDurationSec || 30;
  state.startOffsetSec = Math.max(0, Number(startOffsetSec) || 0);
  state.currentMediaUrl = mediaUrl;

  setNeutralMediaSession();

  el.frameCanvas.classList.add('hidden');
  el.mediaTimeText.textContent = 'Carregando...';
  if (el.mediaProgressFill?.parentElement?.getAttribute('role') === 'progressbar') {
    el.mediaProgressFill.parentElement.setAttribute('aria-valuetext', 'Carregando abertura...');
  }
  if (state.openingFormat === 'audio') {
    el.frameLoading.classList.add('hidden');
    el.openingVideo.classList.add('hidden');
    el.openingAudioStage.classList.remove('hidden', 'is-playing');
    el.audioEqualizer.classList.remove('playing');
    el.audioStageStatus.textContent = 'Carregando trecho de 30s...';
  } else {
    setFrameLoadingState(false, 'Carregando opening aleatória...');
  }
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
  disableTextTracks(media);

  let readyFired = false;
  const onMetadata = () => {
    if (state.currentMediaUrl !== mediaUrl) return;
    const requested = state.startOffsetSec || 0;
    const effectiveOffset =
      Number.isFinite(media.duration) && media.duration > requested + 30 ? requested : 0;
    state.startOffsetSec = effectiveOffset;
    if (effectiveOffset > 0) {
      try {
        media.currentTime = effectiveOffset;
      } catch {}
    } else if (
      state.openingFormat === 'video' &&
      Number.isFinite(media.duration) &&
      media.duration > 1
    ) {
      try {
        media.currentTime = 0.1;
      } catch {}
    }
    disableTextTracks(media);
  };

  const onReady = () => {
    if (readyFired || state.currentMediaUrl !== mediaUrl) return;
    readyFired = true;
    disableTextTracks(media);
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

  media.addEventListener('loadedmetadata', onMetadata, { once: true });
  media.addEventListener('loadeddata', onReady, { once: true });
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
  const loadText =
    state.activeMode === 'character'
      ? 'Carregando personagem...'
      : state.activeMode === 'series'
        ? 'Carregando cena da série...'
        : state.activeMode === 'movie'
          ? 'Carregando cena do filme...'
          : 'Carregando frame...';
  setFrameLoadingState(false, loadText);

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
    startOpeningPlayback(
      state.currentMediaUrl,
      state.openingFormat,
      state.maxOpeningSec,
      state.startOffsetSec
    );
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
    setProgressBarValue(el.finishTimerBar, pct);
    if (left <= 0) {
      stopFinishCountdown();
      if (el.finishedLiveStatus) {
        el.finishedLiveStatus.textContent = 'Voltando ao lobby.';
      }
    }
  };
  tick();
  state.finishTimerInterval = setInterval(tick, 100);
}

// --- Catalog Status (shown ONLY when loading or degraded) ---
async function pollStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();

    if (typeof data.seriesReady === 'boolean') {
      state.seriesAvailable = data.seriesReady;
    }
    if (typeof data.moviesReady === 'boolean') {
      state.movieAvailable = data.moviesReady;
    }

    const ready = data.ready && data.charactersReady;

    if (ready && !data.loadingMore && !data.charactersLoadingMore) {
      el.catalogPill.classList.add('hidden');
    } else if (data.lastError && !data.ready) {
      el.catalogPill.textContent = 'Catálogo indisponível — tentando reconectar';
      el.catalogPill.classList.remove('hidden');
      setTimeout(pollStatus, 5000);
    } else if (data.charactersError && !data.charactersReady) {
      el.catalogPill.textContent = 'Personagens indisponíveis no momento';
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

// --- Character Anime Picker ---
async function fetchCharacterAnimes() {
  if (state.isFetchingCharAnimes) return;
  state.isFetchingCharAnimes = true;
  try {
    const res = await fetch('/api/character-animes', { cache: 'no-store' });
    if (!res.ok) throw new Error('Falha ao carregar animes de personagens');
    const data = await res.json();
    state.availableCharAnimes = Array.isArray(data?.animes) ? data.animes : [];
    state.charAnimesLoaded = true;
    renderCharAnimesSelectedBar();
    renderCharAnimesList();
  } catch {
    if (el.charAnimesList && !state.charAnimesLoaded) {
      el.charAnimesList.innerHTML = `<span class="muted-text">Não foi possível carregar a lista de animes.</span>`;
    }
  } finally {
    state.isFetchingCharAnimes = false;
  }
}

async function ensureCharacterAnimes(animes) {
  if (!Array.isArray(animes) || animes.length === 0) return null;
  try {
    const res = await fetch('/api/character-animes/ensure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ animes })
    });
    if (!res.ok) return null;
    const data = await res.json();
    await fetchCharacterAnimes();
    return data;
  } catch {
    return null;
  }
}

function renderCharAnimesSelectedBar() {
  if (el.btnClearCharAnimes) {
    el.btnClearCharAnimes.classList.toggle('hidden', state.selectedCharAnimes.length === 0);
  }
  if (!el.charAnimesSelectedBar) return;
  if (state.selectedCharAnimes.length === 0) {
    el.charAnimesSelectedBar.innerHTML = '';
    el.charAnimesSelectedBar.classList.add('hidden');
    return;
  }
  el.charAnimesSelectedBar.classList.remove('hidden');
  el.charAnimesSelectedBar.innerHTML = state.selectedCharAnimes
    .map(
      (name) =>
        `<button type="button" class="char-anime-chip active" data-remove-char-anime="${escapeHtml(name)}" aria-label="Remover ${escapeHtml(name)}">${escapeHtml(name)} ×</button>`
    )
    .join('');
}

function renderCharAnimesList() {
  if (!el.charAnimesList) return;
  const rawQuery = String(state.charAnimeSearch || '').trim();
  const qNorm = normalize(rawQuery);
  const selectedSet = new Set(state.selectedCharAnimes.map((n) => normalize(n)));

  const matches = qNorm
    ? state.availableCharAnimes.filter((item) => normalize(item.name).includes(qNorm))
    : state.availableCharAnimes;

  const hasExactLocal =
    qNorm.length > 0 && state.availableCharAnimes.some((item) => normalize(item.name) === qNorm);

  const parts = [];
  const cap = qNorm ? 50 : 24;
  for (const item of matches.slice(0, cap)) {
    const isActive = selectedSet.has(normalize(item.name));
    parts.push(
      `<button type="button" class="char-anime-chip ${isActive ? 'active' : ''}" data-char-anime="${escapeHtml(item.name)}" aria-pressed="${isActive}">${escapeHtml(item.name)} <span class="chip-count">(${Number(item.count) || 0})</span></button>`
    );
  }
  if (!qNorm && matches.length > cap) {
    parts.push(
      `<span class="field-hint char-animes-more">Mostrando ${cap} de ${matches.length} — digite para filtrar</span>`
    );
  }

  if (rawQuery.length >= 2 && (matches.length === 0 || !hasExactLocal)) {
    parts.push(
      `<button type="button" class="btn btn-gold btn-sm char-anime-fetch-btn" data-fetch-anime="${escapeHtml(rawQuery)}">Buscar "${escapeHtml(rawQuery)}" na AniList</button>`
    );
  }

  if (parts.length === 0) {
    el.charAnimesList.innerHTML = `<span class="muted-text">Nenhum anime disponível ainda.</span>`;
  } else {
    el.charAnimesList.innerHTML = parts.join('');
  }
}

if (el.inputCharAnimeSearch) {
  el.inputCharAnimeSearch.addEventListener('input', () => {
    state.charAnimeSearch = el.inputCharAnimeSearch.value || '';
    renderCharAnimesList();
  });
}

if (el.btnClearCharAnimes) {
  el.btnClearCharAnimes.addEventListener('click', () => {
    if (!isHost()) return;
    state.selectedCharAnimes = [];
    renderCharAnimesSelectedBar();
    renderCharAnimesList();
    emitSettings(true);
  });
}

if (el.charAnimesSelectedBar) {
  el.charAnimesSelectedBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-char-anime]');
    if (!btn || !isHost()) return;
    const targetNorm = normalize(btn.dataset.removeCharAnime);
    state.selectedCharAnimes = state.selectedCharAnimes.filter((n) => normalize(n) !== targetNorm);
    renderCharAnimesSelectedBar();
    renderCharAnimesList();
    emitSettings(true);
  });
}

if (el.charAnimesList) {
  el.charAnimesList.addEventListener('click', async (e) => {
    if (!isHost()) return;

    const fetchBtn = e.target.closest('[data-fetch-anime]');
    if (fetchBtn) {
      const queryName = String(fetchBtn.dataset.fetchAnime || '').trim();
      if (!queryName) return;
      fetchBtn.disabled = true;
      fetchBtn.textContent = `Buscando "${queryName}"...`;
      const result = await ensureCharacterAnimes([queryName]);
      if (result?.ok) {
        const matchedLocal = state.availableCharAnimes.find((a) =>
          normalize(a.name).includes(normalize(queryName))
        );
        if ((Number(result.loaded) || 0) <= 0 && !matchedLocal) {
          showToast(`Nenhum personagem encontrado para "${queryName}".`);
          renderCharAnimesList();
          return;
        }
        const nameToAdd = matchedLocal ? matchedLocal.name : queryName;
        if (!state.selectedCharAnimes.some((n) => normalize(n) === normalize(nameToAdd))) {
          state.selectedCharAnimes.push(nameToAdd);
        }
        renderCharAnimesSelectedBar();
        renderCharAnimesList();
        emitSettings(true);
        showToast(
          result.loaded > 0
            ? `${nameToAdd} carregado (${result.loaded} personagens)!`
            : `${nameToAdd} adicionado aos filtros.`
        );
      } else {
        showToast(`Não foi possível buscar "${queryName}" na AniList.`);
        renderCharAnimesList();
      }
      return;
    }

    const chip = e.target.closest('[data-char-anime]');
    if (!chip) return;
    const name = chip.dataset.charAnime;
    if (!name) return;
    const normName = normalize(name);
    const existsIdx = state.selectedCharAnimes.findIndex((n) => normalize(n) === normName);
    if (existsIdx >= 0) {
      state.selectedCharAnimes.splice(existsIdx, 1);
      renderCharAnimesSelectedBar();
      renderCharAnimesList();
      emitSettings(true);
    } else {
      state.selectedCharAnimes.push(name);
      renderCharAnimesSelectedBar();
      renderCharAnimesList();
      emitSettings(true);
      chip.disabled = true;
      const ensured = await ensureCharacterAnimes([name]);
      if (chip.isConnected) chip.disabled = false;
      if (!ensured) {
        showToast(`Não foi possível atualizar personagens de "${name}".`);
      }
    }
  });
}

// --- Modals (Help, Return Lobby, Leave & Kick with Focus Trap) ---
function getAllModals() {
  return [el.modalHelp, el.modalReturnLobby, el.modalLeave, el.modalKick].filter(Boolean);
}

function getOpenModal() {
  return getAllModals().find((m) => !m.classList.contains('hidden')) || null;
}

function getFocusableInModal(modalEl) {
  if (!modalEl) return [];
  const selector =
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(modalEl.querySelectorAll(selector)).filter((node) => {
    return node.offsetParent !== null || node.getClientRects().length > 0;
  });
}

function openModal(modalEl, focusTarget) {
  if (!modalEl) return;
  if (document.activeElement && document.activeElement !== document.body) {
    state.lastFocusedEl = document.activeElement;
  } else {
    state.lastFocusedEl = null;
  }
  modalEl.classList.remove('hidden');
  if (appShellEl) {
    appShellEl.inert = true;
    appShellEl.setAttribute('aria-hidden', 'true');
  }
  const target = focusTarget || getFocusableInModal(modalEl)[0];
  if (target && typeof target.focus === 'function') {
    target.focus();
  }
}

function closeModal(modalEl) {
  if (!modalEl || modalEl.classList.contains('hidden')) return;
  modalEl.classList.add('hidden');
  if (modalEl === el.modalKick) {
    state.pendingKickPlayer = null;
  }
  const anyOpen = getAllModals().some((m) => !m.classList.contains('hidden'));
  if (!anyOpen && appShellEl) {
    appShellEl.inert = false;
    appShellEl.removeAttribute('aria-hidden');
  }
  const toRestore = state.lastFocusedEl;
  state.lastFocusedEl = null;
  if (
    toRestore &&
    document.contains(toRestore) &&
    !toRestore.disabled &&
    typeof toRestore.focus === 'function' &&
    (toRestore.offsetParent !== null || toRestore.getClientRects().length > 0)
  ) {
    toRestore.focus();
  }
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
  const hasCustomLobbyConfig =
    state.room.status === 'lobby' &&
    isHost() &&
    (state.activeMode !== 'anime' ||
      state.scoringMode !== 'classic' ||
      state.teamMode !== 'ffa' ||
      Number(state.room.settings?.rounds) !== 10 ||
      state.roundTimeSec > 0 ||
      state.selectedGenres.length > 0 ||
      state.selectedCharAnimes.length > 0 ||
      el.selectPopularity.value !== 'popular' ||
      el.inputMinYear.value.trim() !== '');
  if (el.btnCancelLeave) {
    el.btnCancelLeave.textContent =
      state.room.status === 'lobby'
        ? 'Ficar no lobby'
        : state.room.status === 'finished'
          ? 'Ficar na sala'
          : 'Continuar jogando';
  }
  if (el.modalLeaveText) {
    if (state.room.status === 'lobby') {
      el.modalLeaveText.textContent = hasCustomLobbyConfig
        ? 'Você sairá desta sala e perderá os filtros configurados.'
        : 'Você sairá desta sala e voltará para a tela inicial.';
    } else if (state.room.status === 'finished') {
      el.modalLeaveText.textContent =
        'A partida já terminou. Deseja sair da sala e voltar ao início?';
    } else {
      el.modalLeaveText.textContent =
        'Sua pontuação atual na sala será encerrada se você sair agora.';
    }
  }
  const needsConfirm =
    state.room.status === 'playing' ||
    state.room.status === 'revealing' ||
    state.room.status === 'reveal' ||
    hasCustomLobbyConfig ||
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

if (el.modalKick) {
  el.btnCancelKick?.addEventListener('click', () => closeModal(el.modalKick));
  el.btnCancelKickX?.addEventListener('click', () => closeModal(el.modalKick));
  el.modalKick.addEventListener('click', (e) => {
    if (e.target === el.modalKick) closeModal(el.modalKick);
  });
  el.btnConfirmKick?.addEventListener('click', () => {
    const target = state.pendingKickPlayer;
    closeModal(el.modalKick);
    if (!target || !target.id) return;
    socket.emit('room:kick', { targetPlayerId: target.id }, (res) => {
      if (!res?.ok) {
        showToast(res?.error || 'Não foi possível remover o jogador.');
      } else {
        showToast(`${target.name} foi removido da sala.`);
      }
    });
  });
}

function handleKickButtonClick(e) {
  const btn = e.target.closest('.btn-kick');
  if (!btn || !isHost()) return;
  const id = btn.dataset.kickId;
  const name = btn.dataset.kickName || 'jogador';
  if (!id) return;
  state.pendingKickPlayer = { id, name };
  if (el.modalKickTitle) {
    el.modalKickTitle.textContent = 'Remover jogador?';
  }
  if (el.modalKickText) {
    el.modalKickText.textContent = `Tem certeza que deseja remover "${name}" da sala?`;
  }
  openModal(el.modalKick, el.btnCancelKick);
}

el.lobbyPlayers.addEventListener('click', handleKickButtonClick);
el.gameLeaderboard.addEventListener('click', handleKickButtonClick);
if (el.lobbyTeamsWrap) {
  el.lobbyTeamsWrap.addEventListener('click', (e) => {
    const kickBtn = e.target.closest('.btn-kick');
    if (kickBtn) {
      handleKickButtonClick(e);
      return;
    }
    const joinBtn = e.target.closest('[data-join-team]');
    if (joinBtn) {
      const targetTeam = joinBtn.dataset.joinTeam;
      socket.emit('room:setTeam', { team: targetTeam }, (res) => {
        if (!res?.ok) showToast(res?.error || 'Não foi possível entrar neste time.');
      });
      return;
    }
    if (e.target.closest('#btn-balance-teams')) {
      if (!isHost()) return;
      socket.emit('room:balanceTeams', {}, (res) => {
        if (!res?.ok) showToast(res?.error || 'Não foi possível balancear os times.');
      });
    }
  });
}

if (el.turnRequestBar) {
  el.turnRequestBar.addEventListener('click', (e) => {
    const reqBtn = e.target.closest('[data-action="request-turn"]');
    if (reqBtn) {
      reqBtn.disabled = true;
      socket.emit('game:requestTurn', {}, (res) => {
        if (!res?.ok) {
          reqBtn.disabled = false;
          showToast(res?.error || 'Não foi possível pedir a vez.');
        }
      });
      return;
    }
    const cancelBtn = e.target.closest('[data-action="cancel-turn-request"]');
    if (cancelBtn) {
      cancelBtn.disabled = true;
      socket.emit('game:cancelTurnRequest', {}, (res) => {
        if (!res?.ok) {
          cancelBtn.disabled = false;
          showToast(res?.error || 'Não foi possível cancelar o pedido.');
        }
      });
      return;
    }
    const passBtn = e.target.closest('[data-pass-turn]');
    if (passBtn) {
      const targetPlayerId = passBtn.dataset.passTurn;
      passBtn.disabled = true;
      socket.emit('game:passTurn', { targetPlayerId }, (res) => {
        if (!res?.ok) {
          passBtn.disabled = false;
          showToast(res?.error || 'Não foi possível passar a vez.');
        }
      });
      return;
    }
    const declineBtn = e.target.closest('[data-decline-turn]');
    if (declineBtn) {
      const targetPlayerId = declineBtn.dataset.declineTurn;
      declineBtn.disabled = true;
      socket.emit('game:declineTurn', { targetPlayerId }, (res) => {
        if (!res?.ok) {
          declineBtn.disabled = false;
          showToast(res?.error || 'Não foi possível recusar o pedido.');
        }
      });
    }
  });
}

function clearTransientRoomBanners() {
  [el.homeError, el.joinError, el.lobbyError, el.renameError, el.inviteError].forEach((node) => {
    if (!node) return;
    node.textContent = '';
    node.classList.add('hidden');
  });
  if (el.inputRoomCode) el.inputRoomCode.removeAttribute('aria-invalid');
  if (el.copyFallbackWrap) el.copyFallbackWrap.classList.add('hidden');
  if (el.inputCopyFallback) el.inputCopyFallback.value = '';
}

function clearClassicGuessTimer() {
  if (state.classicGuessTimer) {
    clearTimeout(state.classicGuessTimer);
    state.classicGuessTimer = null;
  }
}

function performLeaveRoom() {
  const leavingCode = state.room?.code || null;
  closeModal(el.modalLeave);
  stopOpeningMedia();
  stopFinishCountdown();
  stopRoundTimer();
  clearRetryFeedbackTimer();
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  clearTransientRoomBanners();
  clearSession(leavingCode);
  socket.emit('room:leave', {}, () => {
    state.room = null;
    state.hasRespondedThisRound = false;
    state.mySpeedSolved = false;
    state.hasRetryFeedback = false;
    history.replaceState(null, '', '/');
    el.homeInviteCard.classList.add('hidden');
    el.homeStandardCard.classList.remove('hidden');
    showView('home');
    showToast('Você saiu da sala.');
  });
}

el.btnConfirmLeave.addEventListener('click', performLeaveRoom);

// --- Global Keyboard Shortcuts + Modal Focus Trap ---
document.addEventListener('keydown', (e) => {
  const openModalEl = getOpenModal();
  if (openModalEl) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal(openModalEl);
      return;
    }
    if (e.key === 'Tab') {
      const focusables = getFocusableInModal(openModalEl);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !openModalEl.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (active === last || !openModalEl.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    return;
  }

  // Alt+R replays Opening audio/video
  if (
    e.altKey &&
    e.key.toLowerCase() === 'r' &&
    state.activeMode === 'opening' &&
    state.currentMediaUrl
  ) {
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
    !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)
  ) {
    if (Date.now() - state.revealOpenedAt < 700) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    socket.emit('game:nextRound');
  }
});

el.btnNextRound.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && Date.now() - state.revealOpenedAt < 700) {
    e.preventDefault();
    e.stopPropagation();
  }
});

function showInviteChecking() {
  el.inviteUnavailableState.classList.add('hidden');
  el.formInviteJoin.classList.add('hidden');
  el.inviteError.classList.add('hidden');
  el.inviteStatusText.textContent = 'Verificando sala...';
  el.inviteStatusText.classList.remove('hidden');
  el.inviteAltFooter.classList.remove('hidden');
  el.btnInviteJoin.disabled = true;
}

function showInviteUnavailable(message) {
  el.inviteStatusText.classList.add('hidden');
  el.formInviteJoin.classList.add('hidden');
  el.inviteError.classList.add('hidden');
  el.inviteAltFooter.classList.add('hidden');
  el.btnInviteJoin.disabled = true;
  el.inviteUnavailableMsg.textContent = message;
  el.inviteUnavailableState.classList.remove('hidden');
}

function showInviteAvailable(statusText, buttonLabel) {
  el.inviteUnavailableState.classList.add('hidden');
  el.inviteStatusText.textContent = statusText;
  el.inviteStatusText.classList.remove('hidden');
  el.formInviteJoin.classList.remove('hidden');
  el.inviteAltFooter.classList.remove('hidden');
  el.btnInviteJoin.disabled = false;
  el.btnInviteJoin.textContent = buttonLabel;
}

async function loadInvitePreview(code) {
  if (!code || code.length !== 4) return;
  showInviteChecking();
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
    if (
      info.status === 'playing' ||
      info.status === 'revealing' ||
      info.status === 'reveal' ||
      info.status === 'loading'
    ) {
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
    showInviteAvailable(
      'Escolha seu apelido e clique em Entrar para se juntar aos seus amigos.',
      'Entrar na sala'
    );
  }
}

// --- Init from URL & Session Recovery ---
(function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const rawRoomParam = (params.get('room') || '').trim();
  const urlCode = extractRoomCode(rawRoomParam);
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
  } else if (rawRoomParam) {
    el.homeError.textContent =
      'Link de convite inválido ou incompleto. Digite o código de 4 caracteres ou crie uma sala.';
    el.homeError.classList.remove('hidden');
    history.replaceState(null, '', '/');
  }

  pollStatus();
  syncNickHint();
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

function clearSubmitGuessGuard() {
  state.isSubmittingGuess = false;
  if (state.submitGuessTimer) {
    clearTimeout(state.submitGuessTimer);
    state.submitGuessTimer = null;
  }
}

function syncNickHint() {
  if (!el.nickHint) return;
  const hasCode = extractRoomCode(el.inputRoomCode.value).length === 4;
  el.nickHint.textContent = hasCode
    ? 'Pressione Enter para entrar na sala'
    : 'Pressione Enter para ir até Criar Sala';
}

socket.on('disconnect', () => {
  resetStartGameButton();
  clearSubmitGuessGuard();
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
  const busyBtns = [el.btnCreateRoom, el.btnJoinRoom, el.btnInviteJoin, el.btnInviteCreateNew];
  busyBtns.forEach((b) => {
    if (!b) return;
    b.disabled = pending;
    b.setAttribute('aria-busy', String(pending));
  });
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
  const rawNick = fromInvite
    ? el.inputInviteNickname.value || el.inputNickname.value
    : el.inputNickname.value;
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
    clearTransientRoomBanners();
    saveSession(res.code, res.playerToken);
    history.replaceState(null, '', `?room=${res.code}`);
  });
}

function joinRoomFlow(rawCode, rawNick, errorNode) {
  if (state.isJoiningOrCreating) return;
  errorNode.classList.add('hidden');
  el.homeError.classList.add('hidden');
  el.inputRoomCode.removeAttribute('aria-invalid');
  const rawTrim = String(rawCode || '').trim();
  const looksLikeUrl = /^https?:\/\//i.test(rawTrim) || rawTrim.includes('/');
  const roomCode = extractRoomCode(rawTrim);
  if (roomCode.length < 4) {
    errorNode.textContent = looksLikeUrl
      ? 'Link de convite sem código de sala válido.'
      : 'Digite um código de sala de 4 caracteres.';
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
    clearTransientRoomBanners();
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
    el.btnCreateRoom.focus();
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
    const rawTrim = pasted.trim();
    const extracted = extractRoomCode(rawTrim);
    const looksLikeUrl = /^https?:\/\//i.test(rawTrim) || rawTrim.includes('/');
    if (!extracted && looksLikeUrl) {
      el.inputRoomCode.value = rawTrim;
      el.inputRoomCode.setAttribute('aria-invalid', 'true');
      el.joinError.textContent = 'Link de convite sem código de sala válido.';
      el.joinError.classList.remove('hidden');
    } else {
      el.inputRoomCode.value = extracted;
      el.inputRoomCode.removeAttribute('aria-invalid');
      el.joinError.classList.add('hidden');
    }
    syncNickHint();
  }
});

el.inputRoomCode.addEventListener('input', () => {
  const raw = el.inputRoomCode.value;
  const looksLikeUrl = /^https?:\/\//i.test(raw.trim()) || raw.includes('/') || raw.includes(':');
  if (looksLikeUrl) {
    const extractedUrlCode = extractRoomCode(raw);
    if (extractedUrlCode.length === 4) {
      el.inputRoomCode.value = extractedUrlCode;
    }
    el.inputRoomCode.removeAttribute('aria-invalid');
    el.joinError.classList.add('hidden');
    syncNickHint();
    return;
  }
  const extracted = extractRoomCode(raw);
  el.inputRoomCode.value = extracted;
  el.inputRoomCode.removeAttribute('aria-invalid');
  el.joinError.classList.add('hidden');
  syncNickHint();
});

el.inputRoomCode.addEventListener('blur', () => {
  const raw = el.inputRoomCode.value.trim();
  const looksLikeUrl = /^https?:\/\//i.test(raw) || raw.includes('/') || raw.includes(':');
  if (!looksLikeUrl) return;
  const extracted = extractRoomCode(raw);
  if (!extracted) {
    el.inputRoomCode.setAttribute('aria-invalid', 'true');
    el.joinError.textContent = 'Link de convite sem código de sala válido.';
    el.joinError.classList.remove('hidden');
  } else {
    el.inputRoomCode.value = extracted;
    el.inputRoomCode.removeAttribute('aria-invalid');
    el.joinError.classList.add('hidden');
  }
  syncNickHint();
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
  syncNickHint();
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

  try {
    await navigator.clipboard.writeText(url);
    flashButtonCopied(el.btnCopyLink);
    showToast('Link de convite copiado!');
  } catch {
    if (el.copyFallbackLabel) el.copyFallbackLabel.textContent = 'Copie o link manualmente:';
    el.inputCopyFallback.value = url;
    el.copyFallbackWrap.classList.remove('hidden');
    el.inputCopyFallback.select();
    showToast('Link selecionado — toque em Copiar (ou Ctrl+C no PC).');
  }
});

el.btnCopyCode.addEventListener('click', async () => {
  if (!state.room) return;
  try {
    await navigator.clipboard.writeText(state.room.code);
    flashButtonCopied(el.btnCopyCode);
    showToast(`Código ${state.room.code} copiado!`);
  } catch {
    if (el.copyFallbackLabel) el.copyFallbackLabel.textContent = 'Copie o código manualmente:';
    el.inputCopyFallback.value = state.room.code;
    el.copyFallbackWrap.classList.remove('hidden');
    el.inputCopyFallback.select();
  }
});

el.inputLobbyNick.addEventListener('input', () => {
  if (el.renameError) {
    el.renameError.classList.add('hidden');
    el.renameError.textContent = '';
  }
});

el.formRename.addEventListener('submit', (e) => {
  e.preventDefault();
  if (el.renameError) {
    el.renameError.classList.add('hidden');
    el.renameError.textContent = '';
  }
  const next = el.inputLobbyNick.value.trim();
  if (!next) {
    if (el.renameError) {
      el.renameError.textContent = 'Digite um apelido válido.';
      el.renameError.classList.remove('hidden');
    }
    el.inputLobbyNick.focus();
    return;
  }
  socket.emit('room:updateName', { playerName: next }, (res) => {
    if (!res?.ok) {
      const msg = res?.error || 'Apelido já está em uso.';
      if (el.renameError) {
        el.renameError.textContent = msg;
        el.renameError.classList.remove('hidden');
      } else {
        showToast(msg);
      }
      return;
    }
    if (el.renameError) {
      el.renameError.classList.add('hidden');
      el.renameError.textContent = '';
    }
    const finalName = saveNick(res.name || next);
    el.inputLobbyNick.value = '';
    showToast(`Apelido atualizado para ${finalName}`);
  });
});

function updateGuessHintAndRules() {
  const mode = state.activeMode;
  const isSpeed = state.scoringMode === 'speed';

  if (mode === 'dle') {
    el.guessHint.innerHTML = isSpeed
      ? '<strong>Velocidade DLE: chutes livres</strong> · Use as pistas de cores e setas (↑/↓) · 10/8/6/5/4 pts.'
      : '<strong>Clássico DLE: chutes livres</strong> · Quem acertar primeiro ganha +1 pt e encerra a rodada.';
  } else if (isSpeed) {
    el.guessHint.innerHTML =
      '<strong>Velocidade: chutes ilimitados</strong> · 10/8/6/5/4 pts por ordem de acerto.';
  } else if (mode === 'character') {
    el.guessHint.innerHTML =
      '<strong>Tentativa única · revela no fim</strong> · Escolha o personagem nas sugestões ou clique em Pular.';
  } else if (mode === 'series') {
    el.guessHint.innerHTML =
      '<strong>Tentativa única · revela no fim</strong> · Aceita títulos em português ou inglês · Escolha nas sugestões ou clique em Pular.';
  } else if (mode === 'movie') {
    el.guessHint.innerHTML =
      '<strong>Tentativa única · revela no fim</strong> · Aceita títulos em português ou inglês · Escolha nas sugestões ou clique em Pular.';
  } else {
    el.guessHint.innerHTML =
      '<strong>Tentativa única · revela no fim</strong> · Aceita títulos em inglês, português ou japonês (romaji) · Escolha nas sugestões ou clique em Pular.';
  }

  if (el.rulesInline) {
    const scoreText = isSpeed ? 'Velocidade · 10/8/6/5/4 pts' : 'Tentativa única · Só o 1º pontua';
    const timerText = state.roundTimeSec > 0 ? `${state.roundTimeSec}s por rodada` : 'Sem cronômetro';
    el.rulesInline.textContent = `${scoreText} · ${timerText} · Desempate automático`;
  }
}

function updateScoringModeUI(scoringMode) {
  state.scoringMode = scoringMode === 'speed' ? 'speed' : 'classic';
  if (el.scoringModeSelector) {
    el.scoringModeSelector.querySelectorAll('.format-pill').forEach((pill) => {
      const isActive = pill.dataset.scoring === state.scoringMode;
      pill.classList.toggle('active', isActive);
      pill.setAttribute('aria-pressed', String(isActive));
    });
  }
  updateGuessHintAndRules();
}

function updateTeamModeUI(teamMode) {
  const valid = ['ffa', '2v2', '3v3'];
  state.teamMode = valid.includes(teamMode) ? teamMode : 'ffa';
  if (el.teamModeSelector) {
    el.teamModeSelector.querySelectorAll('[data-team-mode]').forEach((chip) => {
      const isActive = chip.dataset.teamMode === state.teamMode;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-pressed', String(isActive));
    });
  }
  updateGuessHintAndRules();
}

function updateModeUI(mode, openingFormat = null, activeRoundMode = null) {
  const allowedLobbyModes = ['anime', 'character', 'opening', 'series', 'movie', 'dle', 'marathon'];
  const allowedRoundModes = ['anime', 'character', 'opening', 'series', 'movie', 'dle'];
  state.lobbyMode = allowedLobbyModes.includes(mode) ? mode : 'anime';
  const effectiveRoundMode =
    activeRoundMode && allowedRoundModes.includes(activeRoundMode)
      ? activeRoundMode
      : state.lobbyMode === 'marathon'
        ? state.activeMode && allowedRoundModes.includes(state.activeMode)
          ? state.activeMode
          : 'anime'
        : state.lobbyMode;
  state.activeMode = effectiveRoundMode;
  if (openingFormat === 'audio' || openingFormat === 'video') {
    state.openingFormat = openingFormat;
  }

  const isMarathonLobby = state.lobbyMode === 'marathon';
  const isChar = state.activeMode === 'character';
  const isOpening = state.activeMode === 'opening';
  const isSeries = state.activeMode === 'series';
  const isMovie = state.activeMode === 'movie';
  const isDle = state.activeMode === 'dle';
  const isDleLobby = state.lobbyMode === 'dle';
  const isOpeningLobby = state.lobbyMode === 'opening';
  const isCharLobby = state.lobbyMode === 'character';
  const isAudioOpening = isOpening && state.openingFormat === 'audio';

  el.modeSelector.querySelectorAll('.mode-card').forEach((card) => {
    const cardMode = card.dataset.mode;
    const isActive = cardMode === state.lobbyMode;
    card.classList.toggle('active', isActive);
    card.setAttribute('aria-pressed', String(isActive));

    const unavailable =
      (cardMode === 'series' && state.seriesAvailable === false) ||
      (cardMode === 'movie' && state.movieAvailable === false);
    card.disabled = unavailable;
    card.setAttribute('aria-disabled', String(unavailable));
    card.title = unavailable ? 'Indisponível neste servidor no momento' : '';
  });

  if (el.modeUnavailableNote) {
    const unavailableNames = [];
    if (state.seriesAvailable === false) unavailableNames.push('Séries');
    if (state.movieAvailable === false) unavailableNames.push('Filmes');
    if (unavailableNames.length > 0) {
      el.modeUnavailableNote.textContent = `${unavailableNames.join(' e ')} ${
        unavailableNames.length === 1 ? 'indisponível' : 'indisponíveis'
      } neste servidor no momento.`;
      el.modeUnavailableNote.classList.remove('hidden');
    } else {
      el.modeUnavailableNote.textContent = '';
      el.modeUnavailableNote.classList.add('hidden');
    }
  }

  if (el.marathonModesWrap) {
    el.marathonModesWrap.classList.toggle('hidden', !isMarathonLobby);
  }
  if (el.dleThemeWrap) {
    el.dleThemeWrap.classList.toggle('hidden', !isDleLobby);
  }
  if (el.advancedFilters) {
    el.advancedFilters.classList.toggle('hidden', isDleLobby || isMarathonLobby);
  }
  const showOpeningFormat =
    isOpeningLobby || (isMarathonLobby && state.marathonModes.includes('opening'));
  el.openingFormatWrap.classList.toggle('hidden', !showOpeningFormat);
  el.openingFormatSelector.querySelectorAll('.format-pill').forEach((pill) => {
    const isActive = pill.dataset.format === state.openingFormat;
    pill.classList.toggle('active', isActive);
    pill.setAttribute('aria-pressed', String(isActive));
  });

  if (el.genreDemoGroup) {
    el.genreDemoGroup.classList.toggle('hidden', isSeries || isMovie);
  }
  if (el.genreChips) {
    el.genreChips.querySelectorAll('#genre-main-group .genre-chip').forEach((chip) => {
      const supported = isGenreSupportedInMode(chip.dataset.genre, state.activeMode);
      chip.classList.toggle('hidden', !supported);
    });
  }

  if (el.characterAnimesWrap) {
    el.characterAnimesWrap.classList.toggle('hidden', !isCharLobby);
    if (isCharLobby && !state.charAnimesLoaded) {
      fetchCharacterAnimes();
    }
  }

  el.labelPopularity.textContent = isCharLobby
    ? 'Popularidade (personagens)'
    : state.lobbyMode === 'series'
      ? 'Popularidade (séries)'
      : state.lobbyMode === 'movie'
        ? 'Popularidade (filmes)'
        : 'Popularidade (animes)';

  const subBadgeLabel = isChar
    ? 'Personagens'
    : isDle
      ? 'Modo DLE'
      : isOpening
        ? state.openingFormat === 'video'
          ? 'Opening · Vídeo'
          : 'Opening · Áudio'
        : isSeries
          ? 'Séries'
          : isMovie
            ? 'Filmes'
            : 'Animes';

  el.gameModeBadge.textContent = isMarathonLobby ? `Maratona · ${subBadgeLabel}` : subBadgeLabel;

  el.frameCard.classList.toggle('mode-character', isChar);
  el.frameCard.classList.toggle('mode-opening-audio', isAudioOpening);
  el.frameCard.classList.toggle('mode-opening-video', isOpening && state.openingFormat === 'video');

  el.frameCanvas.setAttribute(
    'aria-label',
    isChar
      ? 'Retrato do personagem do quiz'
      : isSeries
        ? 'Cena da série do quiz'
        : isMovie
          ? 'Cena do filme do quiz'
          : 'Frame do anime do quiz'
  );

  el.inputGuess.placeholder =
    isChar || isDle
      ? 'Digite o nome do personagem...'
      : isSeries
      ? 'Digite o nome da série...'
      : isMovie
        ? 'Digite o nome do filme...'
        : 'Digite o nome do anime...';

  updateGuessHintAndRules();
}

function updateRoundPresetHighlight(value) {
  el.roundPresets.querySelectorAll('.preset-chip').forEach((chip) => {
    const isActive = Number(chip.dataset.rounds) === Number(value);
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
}

function updateRoundTimePresetHighlight(value) {
  if (!el.roundTimePresets) return;
  const num = Number(value) || 0;
  el.roundTimePresets.querySelectorAll('.preset-chip').forEach((chip) => {
    const isActive = Number(chip.dataset.time) === num;
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
}

function updateYearPresetHighlight(value) {
  const num = Number(value) || 0;
  el.yearPresets.querySelectorAll('.preset-chip').forEach((chip) => {
    const isActive = Number(chip.dataset.year) === num;
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
}

function syncGenreChipsUI() {
  if (!el.genreChips) return;
  const activeSet = new Set(state.selectedGenres);
  const isAll = activeSet.size === 0;
  el.genreChips.querySelectorAll('.preset-chip').forEach((chip) => {
    const g = chip.dataset.genre;
    const isActive = g === 'all' ? isAll : activeSet.has(g);
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
  });
}

function emitSettings(
  clampValues = false,
  modeOverride = null,
  formatOverride = null,
  scoringOverride = null
) {
  if (!isHost()) return;
  hideFieldNotice(el.yearValidationMsg);
  hideFieldNotice(el.roundsValidationMsg);
  hideFieldNotice(el.timeValidationMsg);
  el.inputMinYear.removeAttribute('aria-invalid');
  el.inputRounds.removeAttribute('aria-invalid');
  if (el.inputRoundTime) el.inputRoundTime.removeAttribute('aria-invalid');

  const rawRounds = String(el.inputRounds.value || '').trim();
  let rounds = Math.floor(Number(rawRounds));
  if (!Number.isFinite(rounds) || rounds < 1) {
    updateRoundPresetHighlight(0);
    if (!clampValues) {
      if (rawRounds !== '') {
        el.inputRounds.setAttribute('aria-invalid', 'true');
        showFieldNotice(el.roundsValidationMsg, 'Mínimo de 1 rodada.');
      }
      return;
    }
    rounds = 1;
    el.inputRounds.value = '1';
    showFieldNotice(el.roundsValidationMsg, 'Rodadas ajustadas para 1 (mínimo).', true);
  } else if (rounds > 200) {
    rounds = 200;
    if (clampValues) {
      el.inputRounds.value = '200';
      showFieldNotice(el.roundsValidationMsg, 'Rodadas ajustadas para 200 (máximo).', true);
    } else {
      el.inputRounds.setAttribute('aria-invalid', 'true');
      showFieldNotice(el.roundsValidationMsg, 'Máximo de 200 rodadas.');
    }
  }

  let roundTimeSec = state.roundTimeSec || 0;
  if (el.inputRoundTime) {
    const rawTime = String(el.inputRoundTime.value || '').trim();
    if (rawTime === '' || Number(rawTime) === 0) {
      roundTimeSec = 0;
    } else {
      const parsedTime = Math.floor(Number(rawTime));
      if (!Number.isFinite(parsedTime) || parsedTime < 0) {
        if (!clampValues) {
          el.inputRoundTime.setAttribute('aria-invalid', 'true');
          showFieldNotice(el.timeValidationMsg, 'Informe 0 (livre) ou entre 10 e 120s.');
          return;
        }
        roundTimeSec = 0;
        el.inputRoundTime.value = '';
        el.inputRoundTime.removeAttribute('aria-invalid');
        showFieldNotice(el.timeValidationMsg, 'Tempo inválido — ajustado para Livre (0).', true);
      } else if (parsedTime > 0 && parsedTime < 10) {
        if (!clampValues) {
          el.inputRoundTime.setAttribute('aria-invalid', 'true');
          showFieldNotice(el.timeValidationMsg, 'Mínimo de 10s (ou 0 para livre).');
          return;
        }
        roundTimeSec = 10;
        el.inputRoundTime.value = '10';
        el.inputRoundTime.removeAttribute('aria-invalid');
        showFieldNotice(el.timeValidationMsg, 'Tempo ajustado para 10s (mínimo).', true);
      } else if (parsedTime > 120) {
        roundTimeSec = 120;
        if (!clampValues) {
          el.inputRoundTime.setAttribute('aria-invalid', 'true');
          showFieldNotice(el.timeValidationMsg, 'Tempo máximo é 120s.');
        } else {
          el.inputRoundTime.value = '120';
          el.inputRoundTime.removeAttribute('aria-invalid');
          showFieldNotice(el.timeValidationMsg, 'Tempo ajustado para 120s (máximo).', true);
        }
      } else {
        roundTimeSec = parsedTime;
      }
    }
  }
  state.roundTimeSec = roundTimeSec;

  let minYear = 0;
  const rawYear = String(el.inputMinYear.value || '').trim();
  if (rawYear !== '') {
    const parsedYear = Math.floor(Number(rawYear));
    if (parsedYear >= 1960 && parsedYear <= CURRENT_YEAR) {
      minYear = parsedYear;
    } else if (!clampValues) {
      if (rawYear.length >= 4) {
        el.inputMinYear.setAttribute('aria-invalid', 'true');
        showFieldNotice(el.yearValidationMsg, `Informe um ano entre 1960 e ${CURRENT_YEAR}.`);
      }
      return;
    } else {
      minYear = 0;
      el.inputMinYear.value = '';
      el.inputMinYear.removeAttribute('aria-invalid');
      showFieldNotice(
        el.yearValidationMsg,
        `Ano inválido — ajustado para Qualquer ano (1960–${CURRENT_YEAR}).`,
        true
      );
    }
  }

  const mode = modeOverride || state.lobbyMode || 'anime';
  const openingFormat = formatOverride || state.openingFormat || 'audio';
  const scoringMode = scoringOverride || state.scoringMode || 'classic';

  updateRoundPresetHighlight(rounds);
  updateRoundTimePresetHighlight(roundTimeSec);
  updateYearPresetHighlight(minYear);
  updateGuessHintAndRules();

  socket.emit('room:updateSettings', {
    mode,
    marathonModes: [...state.marathonModes],
    openingFormat,
    dleTheme: state.dleTheme || 'all',
    scoringMode,
    teamMode: state.teamMode || 'ffa',
    rounds,
    roundTimeSec,
    popularityTier: el.selectPopularity.value,
    genres: [...state.selectedGenres],
    minYear,
    characterAnimes: [...state.selectedCharAnimes]
  });
}

el.modeSelector.addEventListener('click', (e) => {
  const card = e.target.closest('.mode-card');
  if (!card || card.disabled || !isHost()) return;
  const newMode = card.dataset.mode;
  const removed = state.selectedGenres.filter((g) => !isGenreSupportedInMode(g, newMode));
  const pruned = state.selectedGenres.filter((g) => isGenreSupportedInMode(g, newMode));
  if (removed.length > 0) {
    state.selectedGenres = pruned;
    syncGenreChipsUI();
    const modeNames = {
      anime: 'Animes',
      character: 'Personagens',
      opening: 'Openings',
      series: 'Séries',
      movie: 'Filmes'
    };
    const removedLabels = removed.map(getGenreLabel).join(', ');
    showToast(
      `${removed.length === 1 ? 'Gênero removido' : 'Gêneros removidos'} ao trocar para ${
        modeNames[newMode] || newMode
      }: ${removedLabels}.`
    );
  }
  updateModeUI(newMode);
  emitSettings(true, newMode);
});

if (el.dleThemeSelector) {
  el.dleThemeSelector.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-dle-theme]');
    if (!chip || !isHost()) return;
    state.dleTheme = chip.dataset.dleTheme || 'all';
    syncDleThemeUI();
    emitSettings(true);
  });
}

function syncMarathonModesUI() {
  if (!el.marathonModesSelector) return;
  const activeSet = new Set(state.marathonModes);
  el.marathonModesSelector.querySelectorAll('[data-marathon-mode]').forEach((chip) => {
    const id = chip.dataset.marathonMode;
    const unavailable =
      (id === 'series' && state.seriesAvailable === false) ||
      (id === 'movie' && state.movieAvailable === false);
    const isActive = activeSet.has(id) && !unavailable;
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
    chip.disabled = unavailable;
  });
}

if (el.marathonModesSelector) {
  el.marathonModesSelector.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-marathon-mode]');
    if (!chip || chip.disabled || !isHost()) return;
    const id = chip.dataset.marathonMode;
    if (!id) return;
    const idx = state.marathonModes.indexOf(id);
    if (idx >= 0) {
      if (state.marathonModes.length <= 1) {
        showToast('Mantenha pelo menos 1 modo na Maratona.');
        return;
      }
      state.marathonModes.splice(idx, 1);
    } else {
      state.marathonModes.push(id);
    }
    syncMarathonModesUI();
    updateModeUI(state.lobbyMode);
    emitSettings(true);
  });
}

function syncDleThemeUI(dleThemes = null) {
  if (!el.dleThemeSelector) return;
  const counts = new Map(
    Array.isArray(dleThemes) ? dleThemes.map((t) => [t.id, t]) : []
  );
  el.dleThemeSelector.querySelectorAll('[data-dle-theme]').forEach((chip) => {
    const id = chip.dataset.dleTheme;
    const isActive = id === (state.dleTheme || 'all');
    chip.classList.toggle('active', isActive);
    chip.setAttribute('aria-pressed', String(isActive));
    if (counts.size > 0 && id !== 'all') {
      const info = counts.get(id);
      if (info) {
        chip.title = info.count > 0 ? `${info.count} personagens prontos` : 'Carregando...';
      }
    }
  });
}

function renderDleHeaders(columns) {
  if (!el.dleThead) return;
  const cols = Array.isArray(columns) ? columns : [];
  el.dleThead.innerHTML = `<tr><th>Personagem</th>${cols
    .map((c) => `<th>${escapeHtml(c.label)}</th>`)
    .join('')}</tr>`;
}

function buildDleRowHtml(row) {
  const ch = row.character || {};
  const thumbHtml = ch.image
    ? `<img class="dle-char-thumb" src="${escapeHtml(ch.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`
    : `<div class="dle-char-fallback" aria-hidden="true">${escapeHtml(getFirstGrapheme(ch.name))}</div>`;
  const cellsHtml = (row.cells || [])
    .map((cell) => {
      const arrow =
        cell.direction === 'up'
          ? '<span class="dle-dir-arrow" aria-label="maior">↑</span>'
          : cell.direction === 'down'
            ? '<span class="dle-dir-arrow" aria-label="menor">↓</span>'
            : '';
      return `<td class="dle-cell ${escapeHtml(cell.status)}" data-label="${escapeHtml(cell.label)}"><span class="dle-cell-val"><span>${escapeHtml(cell.display)}</span>${arrow}</span></td>`;
    })
    .join('');
  return `<tr class="dle-row"><td class="dle-char-cell"><div class="dle-char-inner">${thumbHtml}<span class="dle-char-name" title="${escapeHtml(ch.name)}">${escapeHtml(ch.name)}</span></div></td>${cellsHtml}</tr>`;
}

function renderDleBoard() {
  if (!el.dleStage) return;
  const hasRows = state.dleRows.length > 0;
  if (el.dleTable) el.dleTable.classList.toggle('hidden', !hasRows);
  if (el.dleEmptyState) el.dleEmptyState.classList.toggle('hidden', hasRows);
  if (el.dleAttemptsBadge) {
    const n = state.dleRows.length;
    el.dleAttemptsBadge.textContent = n === 1 ? '1 tentativa' : `${n} tentativas`;
  }
  if (el.dleTbody) {
    el.dleTbody.innerHTML = state.dleRows.map(buildDleRowHtml).join('');
  }
}

el.openingFormatSelector.addEventListener('click', (e) => {
  const pill = e.target.closest('.format-pill');
  if (!pill || !isHost()) return;
  const newFormat = pill.dataset.format;
  updateModeUI(state.activeMode, newFormat);
  emitSettings(true, null, newFormat);
});

if (el.scoringModeSelector) {
  el.scoringModeSelector.addEventListener('click', (e) => {
    const pill = e.target.closest('.format-pill');
    if (!pill || !isHost()) return;
    const newScoring = pill.dataset.scoring;
    updateScoringModeUI(newScoring);
    emitSettings(true, null, null, newScoring);
  });
}

if (el.teamModeSelector) {
  el.teamModeSelector.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-team-mode]');
    if (!chip || !isHost()) return;
    updateTeamModeUI(chip.dataset.teamMode);
    emitSettings(true);
  });
}

el.inputRounds.addEventListener('input', () => emitSettings(false));
el.inputRounds.addEventListener('change', () => emitSettings(true));

if (el.inputRoundTime) {
  el.inputRoundTime.addEventListener('keydown', (e) => {
    const raw = String(el.inputRoundTime.value || '').trim();
    const num = raw === '' ? 0 : Number(raw);
    if (e.key === 'ArrowUp' && num === 0) {
      e.preventDefault();
      el.inputRoundTime.value = '10';
      emitSettings(false);
    } else if (e.key === 'ArrowDown' && num > 0 && num <= 10) {
      e.preventDefault();
      el.inputRoundTime.value = '';
      emitSettings(false);
    }
  });
  el.inputRoundTime.addEventListener('input', () => emitSettings(false));
  el.inputRoundTime.addEventListener('change', () => emitSettings(true));
}

if (el.roundTimePresets) {
  el.roundTimePresets.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip || !isHost()) return;
    const t = Number(chip.dataset.time) || 0;
    if (el.inputRoundTime) {
      el.inputRoundTime.value = t > 0 ? String(t) : '';
    }
    state.roundTimeSec = t;
    emitSettings(true);
  });
}

el.selectPopularity.addEventListener('change', () => emitSettings(true));

if (el.genreChips) {
  el.genreChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip || !isHost()) return;
    const g = chip.dataset.genre;
    if (!g) return;
    if (g === 'all') {
      state.selectedGenres = [];
    } else {
      const idx = state.selectedGenres.indexOf(g);
      if (idx >= 0) {
        state.selectedGenres.splice(idx, 1);
      } else {
        if (state.selectedGenres.length >= 10) {
          showToast('Máximo de 10 gêneros selecionados.');
          return;
        }
        state.selectedGenres.push(g);
      }
    }
    syncGenreChipsUI();
    emitSettings(true);
  });
}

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
  state.selectedGenres = [];
  state.selectedCharAnimes = [];
  state.charAnimeSearch = '';
  if (el.inputCharAnimeSearch) el.inputCharAnimeSearch.value = '';
  el.inputMinYear.value = '';
  el.inputMinYear.removeAttribute('aria-invalid');
  el.yearValidationMsg.classList.add('hidden');
  syncGenreChipsUI();
  renderCharAnimesSelectedBar();
  renderCharAnimesList();
  emitSettings(true);
});

el.btnStartGame.addEventListener('click', () => {
  if (state.isStartingGame || el.btnStartGame.disabled) return;
  const rawRoundsVal = String(el.inputRounds?.value || '').trim();
  const parsedRoundsVal = Math.floor(Number(rawRoundsVal));
  const needsClamp =
    !rawRoundsVal ||
    !Number.isFinite(parsedRoundsVal) ||
    parsedRoundsVal < 1 ||
    [el.inputRounds, el.inputRoundTime, el.inputMinYear].some(
      (inp) => inp && inp.getAttribute('aria-invalid') === 'true'
    );
  if (needsClamp) {
    emitSettings(true);
  }
  el.lobbyError.classList.add('hidden');
  state.isStartingGame = true;
  el.btnStartGame.disabled = true;
  el.btnStartGame.setAttribute('aria-busy', 'true');
  el.btnStartGame.textContent = 'Iniciando...';
  clearTimeout(state.startGameTimeout);
  state.startGameTimeout = setTimeout(() => {
    resetStartGameButton();
    const msg = 'O servidor demorou para iniciar a partida. Tente novamente.';
    el.lobbyError.textContent = msg;
    el.lobbyError.classList.remove('hidden');
    showToast(msg);
  }, 8000);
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
  closeAutocomplete();
  if (!state.skipConfirmArmed) {
    state.skipConfirmArmed = true;
    el.btnSkip.textContent = 'Pular mesmo?';
    el.btnSkip.classList.add('btn-skip-confirm');
    if (el.acLiveStatus) {
      el.acLiveStatus.textContent = 'Toque novamente em Pular para confirmar.';
    }
    clearTimeout(state.skipConfirmTimer);
    state.skipConfirmTimer = setTimeout(resetSkipConfirm, 3500);
    return;
  }
  resetSkipConfirm();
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
    if (state.activeMode === 'dle' && state.dleGuessedIds.has(item.id)) continue;
    let bestScore = Infinity;
    let bestAlias = '';
    for (let i = 0; i < item.aliases.length; i++) {
      const rawAlias = item.aliases[i];
      const aliasNorm = normalize(rawAlias);
      if (!aliasNorm) continue;
      let aliasScore = Infinity;
      if (aliasNorm === q) {
        aliasScore = 0;
      } else if (aliasNorm.startsWith(q)) {
        aliasScore = 1 + i * 0.1;
      } else if (aliasNorm.includes(` ${q}`)) {
        aliasScore = 2 + i * 0.1;
      } else if (aliasNorm.includes(q)) {
        aliasScore = 3 + i * 0.1;
      }
      if (aliasScore < bestScore) {
        bestScore = aliasScore;
        bestAlias = rawAlias;
      }
    }
    if (bestScore < Infinity) {
      const bestAliasNorm = normalize(bestAlias);
      const canonNorm = normalize(item.canonicalTitle);
      const engNorm = normalize(item.englishTitle);
      const matchedAlias =
        bestAlias && bestAliasNorm !== canonNorm && bestAliasNorm !== engNorm ? bestAlias : '';
      scored.push({ item: { ...item, matchedAlias }, score: bestScore });
    }
  }

  scored.sort(
    (a, b) => a.score - b.score || a.item.canonicalTitle.localeCompare(b.item.canonicalTitle)
  );
  return scored.slice(0, 8).map((s) => s.item);
}

function highlightMatch(text, rawQuery) {
  const source = String(text || '');
  const normQuery = String(rawQuery || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!normQuery) return escapeHtml(source);

  let normText = '';
  const mapStart = [];
  const mapEnd = [];
  let rawPos = 0;
  for (const ch of source) {
    const chLen = ch.length;
    const stripped = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (let i = 0; i < stripped.length; i++) {
      normText += stripped[i];
      mapStart.push(rawPos);
      mapEnd.push(rawPos + chLen);
    }
    rawPos += chLen;
  }

  const qLen = normQuery.length;
  const ranges = [];
  let from = 0;
  while (from <= normText.length - qLen) {
    const idx = normText.indexOf(normQuery, from);
    if (idx === -1) break;
    ranges.push([mapStart[idx], mapEnd[idx + qLen - 1]]);
    from = idx + qLen;
  }

  if (ranges.length === 0) return escapeHtml(source);

  let out = '';
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) out += escapeHtml(source.slice(cursor, start));
    out += `<span class="ac-match">${escapeHtml(source.slice(start, end))}</span>`;
    cursor = end;
  }
  if (cursor < source.length) out += escapeHtml(source.slice(cursor));
  return out;
}

function applyAutocompleteDirection() {
  el.autocompleteList.classList.remove('drop-up');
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
    const noun = getEmptyMatchLabel(state.activeMode);
    el.autocompleteList.classList.add('hidden');
    el.autocompleteList.innerHTML = '';
    el.inputGuess.setAttribute('aria-expanded', 'false');
    el.inputGuess.removeAttribute('aria-activedescendant');
    if (el.autocompleteEmptyMsg) {
      const recoveryHint =
        state.activeMode === 'character'
          ? 'Tente parte do nome ou apelido.'
          : 'Tente parte do título em inglês, português ou romaji.';
      el.autocompleteEmptyMsg.textContent = `${noun} corresponde a "${rawQuery}". ${recoveryHint}`;
      el.autocompleteEmptyMsg.classList.remove('hidden');
    }
    if (el.acLiveStatus) {
      el.acLiveStatus.textContent = `${noun} corresponde a "${rawQuery}".`;
    }
    return;
  }

  if (el.autocompleteEmptyMsg) {
    el.autocompleteEmptyMsg.textContent = '';
    el.autocompleteEmptyMsg.classList.add('hidden');
  }

  el.autocompleteList.innerHTML = state.filteredMatches
    .map((item, idx) => {
      const isActive = idx === state.activeSuggestionIndex;
      const optId = `ac-opt-${idx}`;
      let subText = '';
      if (item.matchedAlias) {
        subText =
          state.activeMode === 'character' && item.englishTitle
            ? `${escapeHtml(item.englishTitle)} · Também conhecido como: ${highlightMatch(item.matchedAlias, rawQuery)}`
            : `Também conhecido como: ${highlightMatch(item.matchedAlias, rawQuery)}`;
      } else if (item.englishTitle) {
        subText =
          state.activeMode === 'character'
            ? escapeHtml(item.englishTitle)
            : highlightMatch(item.englishTitle, rawQuery);
      }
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
  if (state.activeSuggestionIndex === -1) {
    el.autocompleteList.scrollTop = 0;
  }
  applyAutocompleteDirection();
  el.inputGuess.setAttribute('aria-expanded', 'true');
  if (state.activeSuggestionIndex >= 0) {
    el.inputGuess.setAttribute('aria-activedescendant', `ac-opt-${state.activeSuggestionIndex}`);
  } else {
    el.inputGuess.removeAttribute('aria-activedescendant');
  }

  if (el.acLiveStatus) {
    const n = state.filteredMatches.length;
    el.acLiveStatus.textContent = n === 1 ? '1 sugestão disponível' : `${n} sugestões disponíveis`;
  }
}

function closeAutocomplete() {
  el.autocompleteList.classList.add('hidden');
  el.autocompleteList.innerHTML = '';
  if (el.autocompleteEmptyMsg) {
    el.autocompleteEmptyMsg.textContent = '';
    el.autocompleteEmptyMsg.classList.add('hidden');
  }
  el.inputGuess.setAttribute('aria-expanded', 'false');
  el.inputGuess.removeAttribute('aria-activedescendant');
  if (el.acLiveStatus) el.acLiveStatus.textContent = '';
  state.filteredMatches = [];
  state.activeSuggestionIndex = -1;
}

function findExactCatalogMatch(rawText) {
  const norm = normalize(rawText);
  if (!norm) return null;
  for (const item of state.catalog) {
    if (normalize(item.canonicalTitle) === norm) {
      return item;
    }
  }
  for (const item of state.catalog) {
    if (item.aliases.some((a) => normalize(a) === norm)) {
      return item;
    }
  }
  return null;
}

function submitAnimeChoice(item) {
  if (state.hasRespondedThisRound || state.isSubmittingGuess) return;
  if (!item) {
    showToast(`Escolha ${getChoiceIndefiniteNoun(state.activeMode)} nas sugestões ou clique em Pular.`);
    return;
  }
  closeAutocomplete();
  const payload = {
    animeId: item.id,
    guessText: item.canonicalTitle
  };

  if (state.activeMode === 'dle') {
    state.isSubmittingGuess = true;
    clearTimeout(state.submitGuessTimer);
    state.submitGuessTimer = setTimeout(clearSubmitGuessGuard, 2500);
    el.inputGuess.value = '';
    socket.emit('game:guess', payload, (ack) => {
      clearSubmitGuessGuard();
      if (!ack?.ok) {
        showToast('Não foi possível enviar o chute. Tente novamente.');
      }
    });
    return;
  }

  el.inputGuess.value = item.canonicalTitle;

  if (state.scoringMode !== 'speed') {
    state.hasRespondedThisRound = true;
    lockRoundInputs(true);
    clearClassicGuessTimer();
    const recoverClassicGuess = (msg) => {
      if (
        state.room?.status !== 'playing' ||
        state.mySpeedSolved ||
        !el.guessFeedback.classList.contains('hidden')
      ) {
        return;
      }
      state.hasRespondedThisRound = false;
      lockRoundInputs(false);
      el.guessFeedback.classList.remove('hidden', 'correct-first', 'correct-late', 'skipped', 'locked');
      el.guessFeedback.classList.add('wrong');
      el.guessFeedback.textContent = msg;
      el.inputGuess.focus();
    };
    state.classicGuessTimer = setTimeout(() => {
      state.classicGuessTimer = null;
      recoverClassicGuess('Sem resposta do servidor — tente enviar novamente.');
    }, 5000);
    socket.emit('game:guess', payload, (ack) => {
      clearClassicGuessTimer();
      if (!ack?.ok) {
        recoverClassicGuess('Não foi possível registrar o palpite. Tente novamente.');
      }
    });
  } else {
    state.isSubmittingGuess = true;
    clearTimeout(state.submitGuessTimer);
    state.submitGuessTimer = setTimeout(clearSubmitGuessGuard, 1500);
    socket.emit('game:guess', payload);
  }
}

el.inputGuess.addEventListener('input', () => {
  if (state.skipConfirmArmed) resetSkipConfirm();
  state.lastAutoHighlightAt = 0;
  if (state.hasRetryFeedback) {
    state.hasRetryFeedback = false;
    el.guessFeedback.classList.add('hidden');
    el.guessFeedback.classList.remove('wrong');
    el.guessFeedback.textContent = '';
  }
  renderAutocomplete();
});

el.inputGuess.addEventListener('focus', () => {
  if (el.inputGuess.value.trim() && !state.hasRespondedThisRound) {
    renderAutocomplete();
  }
});

function handleConfirmGuessAttempt() {
  if (state.hasRespondedThisRound) return;
  if (Date.now() - state.lastAutoHighlightAt < 250) return;
  const raw = el.inputGuess.value.trim();
  if (!raw) {
    el.inputGuess.focus();
    showToast(`Digite ${getChoiceDefiniteNoun(state.activeMode)} para chutar.`);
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

  // 4. Multiple ambiguous matches: never burn the attempt blindly — highlight first option to confirm
  if (state.filteredMatches.length > 1) {
    state.activeSuggestionIndex = 0;
    state.lastAutoHighlightAt = Date.now();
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
      state.lastAutoHighlightAt = 0;
      state.activeSuggestionIndex =
        state.activeSuggestionIndex < 0
          ? 0
          : (state.activeSuggestionIndex + 1) % state.filteredMatches.length;
      updateActiveSuggestionHighlight();
    }
  } else if (e.key === 'ArrowUp') {
    if (state.filteredMatches.length > 0) {
      e.preventDefault();
      state.lastAutoHighlightAt = 0;
      state.activeSuggestionIndex =
        state.activeSuggestionIndex <= 0
          ? state.filteredMatches.length - 1
          : state.activeSuggestionIndex - 1;
      updateActiveSuggestionHighlight();
    }
  } else if (
    e.key === 'Home' &&
    state.filteredMatches.length > 0 &&
    !el.autocompleteList.classList.contains('hidden')
  ) {
    e.preventDefault();
    state.lastAutoHighlightAt = 0;
    state.activeSuggestionIndex = 0;
    updateActiveSuggestionHighlight();
  } else if (
    e.key === 'End' &&
    state.filteredMatches.length > 0 &&
    !el.autocompleteList.classList.contains('hidden')
  ) {
    e.preventDefault();
    state.lastAutoHighlightAt = 0;
    state.activeSuggestionIndex = state.filteredMatches.length - 1;
    updateActiveSuggestionHighlight();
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

// Guard touch scroll inside autocomplete so scrolling never fires an irreversible attempt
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
  const activeKickId =
    container.contains(document.activeElement) && document.activeElement?.dataset?.kickId
      ? document.activeElement.dataset.kickId
      : null;
  const hostCanKick = isHost() && mode !== 'final';
  const isTeamRoom = state.room && state.room.teamMode && state.room.teamMode !== 'ffa';
  const activeIds = new Set();
  if (isTeamRoom && state.room.status === 'playing' && state.room.teamTurns) {
    if (state.room.teamTurns.A?.activePlayerId) activeIds.add(state.room.teamTurns.A.activePlayerId);
    if (state.room.teamTurns.B?.activePlayerId) activeIds.add(state.room.teamTurns.B.activePlayerId);
  }
  container.innerHTML = players
    .map((p) => {
      const isMe = p.id === state.myId;
      const initial = getFirstGrapheme(p.name);
      const hostTag = p.isHost ? `<span class="host-badge">Host</span>` : '';
      const youTag = isMe && mode !== 'game' ? `<span class="you-tag">(você)</span>` : '';
      const teamTag =
        isTeamRoom && mode !== 'lobby' && (p.team === 'A' || p.team === 'B')
          ? `<span class="team-badge ${p.team === 'A' ? 'team-a' : 'team-b'}">${p.team}</span>`
          : '';
      const offlineClass = p.connected === false ? 'offline' : '';

      let statusLine = '';
      let extraClass = '';
      if (p.connected === false) {
        statusLine = `<div class="player-sub">Reconectando...</div>`;
      } else if (mode === 'game') {
        const mePrefix = isMe ? 'Você · ' : '';
        if (p.responseStatus === 'correct' && p.lastPoints > 0) {
          const ptsLabel = formatPoints(p.lastPoints);
          statusLine = `<div class="player-sub status-win">${mePrefix}${p.isFirst ? '#1 · ' : ''}+${ptsLabel}</div>`;
          extraClass = 'winner';
        } else if (p.responseStatus === 'correct') {
          statusLine = `<div class="player-sub status-late">${mePrefix}Acertou (sem ponto)</div>`;
          extraClass = 'responded';
        } else if (p.responseStatus === 'wrong') {
          statusLine = `<div class="player-sub status-wrong">${mePrefix}Errou</div>`;
        } else if (p.responseStatus === 'skipped') {
          statusLine = `<div class="player-sub status-skip">${mePrefix}Pulou</div>`;
        } else if (p.responseStatus === 'timeout') {
          statusLine = `<div class="player-sub status-skip">${mePrefix}Tempo esgotado</div>`;
        } else if (p.responseStatus === 'solved') {
          statusLine = `<div class="player-sub status-win">${mePrefix}Acertou</div>`;
          extraClass = 'winner';
        } else if (p.responseStatus === 'answered') {
          statusLine = `<div class="player-sub status-answered">${mePrefix}Palpite enviado</div>`;
          extraClass = 'responded';
        } else if (isTeamRoom && !activeIds.has(p.id) && state.room.status === 'playing') {
          statusLine = `<div class="player-sub">${mePrefix}Na espera</div>`;
        } else {
          const attempts = Number(p.dleAttempts) || 0;
          if (isTeamRoom && activeIds.has(p.id) && state.room.status === 'playing') {
            statusLine = `<div class="player-sub status-turn">${mePrefix}VEZ · ${attempts > 0 && state.activeMode === 'dle' ? `${attempts} ${attempts === 1 ? 'tentativa' : 'tentativas'}` : 'Respondendo...'}</div>`;
          } else if (state.activeMode === 'dle' && attempts > 0) {
            statusLine = `<div class="player-sub">${mePrefix}${attempts} ${attempts === 1 ? 'tentativa' : 'tentativas'}</div>`;
          } else {
            statusLine = `<div class="player-sub">${mePrefix}Pensando...</div>`;
          }
        }
      } else if (mode === 'lobby' && p.isHost) {
        statusLine = `<div class="player-sub">Anfitrião da sala</div>`;
      }

      const rankPrefix = mode !== 'lobby' ? `#${p.rank || 1} ` : '';
      const showKick = hostCanKick && !isMe;
      const kickHtml = showKick
        ? `<button type="button" class="btn-kick" data-kick-id="${escapeHtml(p.id)}" data-kick-name="${escapeHtml(p.name)}" aria-label="Remover ${escapeHtml(p.name)}" title="Remover jogador"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`
        : '';
      const scoreHtml = mode !== 'lobby' ? `<div class="player-score">${formatPoints(p.score)}</div>` : '';
      const rightHtml =
        scoreHtml || kickHtml ? `<div class="player-right">${scoreHtml}${kickHtml}</div>` : '';

      return `
        <li class="player-item ${isMe ? 'is-me' : ''} ${extraClass} ${offlineClass}">
          <div class="player-left">
            <div class="avatar" style="background:${escapeHtml(p.color)}">${escapeHtml(initial)}</div>
            <div class="player-info">
              <div class="player-name">${teamTag}<span class="player-name-text" title="${escapeHtml(p.name)}">${rankPrefix}${escapeHtml(p.name)}</span>${youTag}${hostTag}</div>
              ${statusLine}
            </div>
          </div>
          ${rightHtml}
        </li>
      `;
    })
    .join('');

  if (activeKickId) {
    const nextKickBtn = Array.from(container.querySelectorAll('.btn-kick')).find(
      (btn) => btn.dataset.kickId === activeKickId
    );
    if (nextKickBtn) nextKickBtn.focus({ preventScroll: true });
  }

  if (mode === 'lobby' && el.lobbyPlayersScrollHint) {
    el.lobbyPlayersScrollHint.classList.toggle('hidden', players.length <= 8);
  } else if (mode === 'game' && el.gamePlayersScrollHint) {
    el.gamePlayersScrollHint.classList.toggle('hidden', players.length <= 8);
  }
}

function getPopularityLabel(tier) {
  const map = {
    mainstream: 'Super famosos (Top 80)',
    popular: 'Populares (Top 200)',
    all: 'Catálogo completo',
    underdog: 'Modo Hard (Lado B)'
  };
  return map[tier] || 'Populares';
}

function getGenreLabel(value) {
  if (!value || value === 'all') return 'Todos os gêneros';
  return GENRE_LABELS[value] || value;
}

function getRoomGenres(settings) {
  if (Array.isArray(settings?.genres)) {
    return settings.genres.filter((g) => g && g !== 'all');
  }
  if (settings?.genre && settings.genre !== 'all') {
    return [settings.genre];
  }
  return [];
}

function formatGenresSummary(genres) {
  if (!genres || genres.length === 0) return 'Todos os gêneros';
  const labels = genres.map(getGenreLabel);
  if (labels.length <= 2) return labels.join(', ');
  return `${labels[0]}, ${labels[1]} +${labels.length - 2}`;
}

function renderLobbyTeams(room) {
  if (!el.lobbyTeamsWrap) return;
  const teamMode = room.settings?.teamMode || 'ffa';
  const isTeam = teamMode !== 'ffa';
  el.lobbyTeamsWrap.classList.toggle('hidden', !isTeam);
  el.lobbyPlayers.classList.toggle('hidden', isTeam);
  if (!isTeam) return;

  if (el.lobbyPlayersScrollHint) el.lobbyPlayersScrollHint.classList.add('hidden');
  if (el.btnBalanceTeams) el.btnBalanceTeams.classList.toggle('hidden', !isHost());

  const teamSize = Number(room.teamSize) || (teamMode === '3v3' ? 3 : 2);
  const players = Array.isArray(room.players) ? room.players : [];
  const teamA = players.filter((p) => p.team === 'A');
  const teamB = players.filter((p) => p.team === 'B');
  const unassigned = players.filter((p) => p.team !== 'A' && p.team !== 'B');
  const me = players.find((p) => p.id === state.myId);

  if (el.teamCountA) el.teamCountA.textContent = `${teamA.length}/${teamSize}`;
  if (el.teamCountB) el.teamCountB.textContent = `${teamB.length}/${teamSize}`;

  el.lobbyTeamsWrap.querySelectorAll('[data-join-team]').forEach((btn) => {
    const t = btn.dataset.joinTeam;
    const count = t === 'A' ? teamA.length : teamB.length;
    const isMyTeam = me?.team === t;
    const isFull = !isMyTeam && count >= teamSize;
    btn.disabled = isMyTeam || isFull;
    btn.textContent = isMyTeam ? 'Seu time' : isFull ? 'Cheio' : 'Entrar';
  });

  if (el.lobbyTeamAList) {
    if (teamA.length > 0) renderPlayersList(el.lobbyTeamAList, teamA, 'lobby');
    else el.lobbyTeamAList.innerHTML = `<li class="team-empty-slot">Vagas abertas (${teamSize})</li>`;
  }
  if (el.lobbyTeamBList) {
    if (teamB.length > 0) renderPlayersList(el.lobbyTeamBList, teamB, 'lobby');
    else el.lobbyTeamBList.innerHTML = `<li class="team-empty-slot">Vagas abertas (${teamSize})</li>`;
  }
  if (el.lobbyTeamUnassignedWrap && el.lobbyTeamUnassigned) {
    el.lobbyTeamUnassignedWrap.classList.toggle('hidden', unassigned.length === 0);
    if (unassigned.length > 0) renderPlayersList(el.lobbyTeamUnassigned, unassigned, 'lobby');
  }
}

function renderGameTeamScoreboard(room) {
  if (!el.gameTeamScoreboard) return;
  const teamMode = room.teamMode || room.settings?.teamMode || 'ffa';
  const show = teamMode !== 'ffa' && room.teamScores;
  el.gameTeamScoreboard.classList.toggle('hidden', !show);
  if (!show) return;

  const renderCard = (key, cls) => {
    const ts = room.teamScores?.[key] || { name: `Time ${key}`, score: 0 };
    const turn = room.teamTurns?.[key];
    let turnText = '';
    if (room.status === 'playing' && turn) {
      if (turn.finished) turnText = 'Todos responderam';
      else if (turn.activePlayerName) turnText = `Vez: ${turn.activePlayerName}`;
    } else if (room.status === 'reveal') {
      turnText = 'Rodada encerrada';
    }
    return `
      <div class="team-score-card ${cls}">
        <div class="team-score-top">
          <span class="team-score-name">${escapeHtml(ts.name)}</span>
          <span class="team-score-val">${formatPoints(ts.score)}</span>
        </div>
        ${turnText ? `<div class="team-score-turn" title="${escapeHtml(turnText)}">${escapeHtml(turnText)}</div>` : ''}
      </div>
    `;
  };
  el.gameTeamScoreboard.innerHTML = renderCard('A', 'team-a') + renderCard('B', 'team-b');
}

function hideTurnRequestBar() {
  if (!el.turnRequestBar) return;
  el.turnRequestBar.classList.add('hidden');
  el.turnRequestBar.classList.remove('has-request');
  el.turnRequestBar.innerHTML = '';
}

function syncTeamTurnUI(room) {
  if (!el.turnStatusBanner) return;
  const teamMode = room.teamMode || room.settings?.teamMode || 'ffa';
  if (teamMode === 'ffa' || room.status !== 'playing') {
    el.turnStatusBanner.classList.add('hidden');
    el.turnStatusBanner.classList.remove('is-my-turn', 'is-waiting');
    hideTurnRequestBar();
    state.lastActiveTurnPlayerId = null;
    state.lastTurnEndsAt = null;
    return;
  }

  const players = Array.isArray(room.players) ? room.players : [];
  const me = players.find((p) => p.id === state.myId);
  const myTeam = me?.team;
  const myTurn = myTeam ? room.teamTurns?.[myTeam] : null;
  const teamLabel = myTeam === 'A' ? 'Time A' : myTeam === 'B' ? 'Time B' : '';

  // Per-team resetting timer
  const roundTimeSec = Number(room.settings?.roundTimeSec) || 0;
  if (roundTimeSec > 0 && myTurn && !myTurn.finished && myTurn.remainingMs > 0) {
    if (state.lastTurnEndsAt !== myTurn.endsAt || !state.roundTimerInterval) {
      startRoundTimer(myTurn.remainingMs);
      state.lastTurnEndsAt = myTurn.endsAt;
    }
  } else if (myTurn?.finished || !myTeam) {
    stopRoundTimer();
    state.lastTurnEndsAt = null;
  }

  el.turnStatusBanner.classList.remove('hidden', 'is-my-turn', 'is-waiting');

  if (!myTeam) {
    state.hasRespondedThisRound = true;
    lockRoundInputs(true);
    closeAutocomplete();
    el.guessInputContainer.classList.add('hidden');
    el.guessHint.classList.add('hidden');
    el.turnStatusBanner.classList.add('is-waiting');
    el.turnStatusBanner.textContent = 'Você está assistindo esta rodada (times completos).';
    hideTurnRequestBar();
    return;
  }

  const requests = Array.isArray(myTurn?.turnRequests) ? myTurn.turnRequests : [];

  if (me?.responseStatus === 'pending') {
    const isMyTurn = Boolean(myTurn?.activePlayerId && myTurn.activePlayerId === state.myId);
    if (isMyTurn) {
      const transitioned = state.lastActiveTurnPlayerId !== state.myId;
      state.hasRespondedThisRound = false;
      lockRoundInputs(false);
      el.guessInputContainer.classList.remove('hidden');
      el.guessHint.classList.remove('hidden');
      el.guessFeedback.classList.add('hidden');
      el.waitingOthersBar.classList.add('hidden');
      el.turnStatusBanner.classList.add('is-my-turn');
      el.turnStatusBanner.textContent = `Sua vez de responder! (${teamLabel})`;
      if (el.turnRequestBar) {
        if (requests.length > 0) {
          if (requests.length > state.lastTurnRequestCount) {
            window.ValendoSfx?.playTurnRequest();
          }
          el.turnRequestBar.classList.remove('hidden');
          el.turnRequestBar.classList.add('has-request');
          el.turnRequestBar.innerHTML = requests
            .map((req) => {
              const passLabel =
                requests.length > 1
                  ? `Passar para ${escapeHtml(req.playerName)}`
                  : 'Passar a vez (pular)';
              return `<div class="turn-request-row"><span class="turn-request-text">${escapeHtml(req.playerName)} pediu a vez!</span><div class="turn-request-actions"><button type="button" class="btn btn-gold btn-sm" data-pass-turn="${escapeHtml(req.playerId)}">${passLabel}</button><button type="button" class="btn btn-ghost btn-sm" data-decline-turn="${escapeHtml(req.playerId)}">Recusar</button></div></div>`;
            })
            .join('');
        } else {
          hideTurnRequestBar();
        }
      }
      state.lastTurnRequestCount = requests.length;
      if (transitioned) {
        if (state.lastActiveTurnPlayerId !== null) {
          window.ValendoSfx?.playTurnStart();
          showToast('Sua vez de responder!');
        }
        if (isDesktopFinePointer()) {
          setTimeout(() => el.inputGuess.focus(), 50);
        }
      }
      state.lastActiveTurnPlayerId = state.myId;
    } else {
      state.lastTurnRequestCount = 0;
      state.hasRespondedThisRound = true;
      lockRoundInputs(true);
      closeAutocomplete();
      el.guessInputContainer.classList.add('hidden');
      el.guessHint.classList.add('hidden');
      el.waitingOthersBar.classList.add('hidden');
      el.turnStatusBanner.classList.add('is-waiting');
      const waiterName = myTurn?.activePlayerName || 'colega';
      el.turnStatusBanner.textContent = `Aguardando ${waiterName} (${teamLabel}) responder... Sua vez vem em seguida.`;
      if (el.turnRequestBar) {
        if (myTurn?.activePlayerId) {
          const myReq = requests.some((r) => r.playerId === state.myId);
          el.turnRequestBar.classList.remove('hidden', 'has-request');
          if (myReq) {
            el.turnRequestBar.innerHTML = `<div class="turn-request-row"><span class="turn-request-text">Pedido enviado para ${escapeHtml(waiterName)}...</span><div class="turn-request-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="cancel-turn-request">Cancelar pedido</button></div></div>`;
          } else {
            el.turnRequestBar.innerHTML = `<div class="turn-request-row"><span class="turn-request-text">Sabe a resposta?</span><div class="turn-request-actions"><button type="button" class="btn btn-gold btn-sm" data-action="request-turn">Pedir a vez</button></div></div>`;
          }
        } else {
          hideTurnRequestBar();
        }
      }
      state.lastActiveTurnPlayerId = myTurn?.activePlayerId || null;
    }
  } else {
    el.turnStatusBanner.classList.add('hidden');
    hideTurnRequestBar();
    state.lastActiveTurnPlayerId = myTurn?.activePlayerId || null;
    const activeNames = [];
    for (const k of ['A', 'B']) {
      const t = room.teamTurns?.[k];
      if (t && !t.finished && t.activePlayerName) {
        activeNames.push(`${t.activePlayerName} (Time ${k})`);
      }
    }
    if (activeNames.length > 0) {
      el.waitingOthersBar.textContent = `Vez atual: ${activeNames.join(' · ')}`;
      el.waitingOthersBar.classList.remove('hidden');
    } else {
      el.waitingOthersBar.textContent = 'Todos responderam! Revelando resultado...';
      el.waitingOthersBar.classList.remove('hidden');
    }
  }
}

function renderGuestSummary(room) {
  const s = room.settings;
  const modeLabel =
    s.mode === 'marathon'
      ? `Maratona (${Array.isArray(s.marathonModes) ? s.marathonModes.length : 6} modos)`
      : s.mode === 'character'
      ? 'Personagens'
      : s.mode === 'dle'
        ? `Modo DLE (${s.dleTheme === 'all' ? 'Todos aleatório' : s.dleTheme})`
        : s.mode === 'opening'
        ? s.openingFormat === 'video'
          ? 'Openings (Vídeo + Áudio · 30s)'
          : 'Openings (Apenas Áudio · 30s)'
        : s.mode === 'series'
          ? 'Séries'
          : s.mode === 'movie'
            ? 'Filmes'
            : 'Animes';

  const scoringLabel =
    s.scoringMode === 'speed'
      ? 'Velocidade (Gartic · 10/8/6/5/4 pts)'
      : 'Tentativa Única (1 chute · +1 pt pro 1º)';
  const teamLabel =
    s.teamMode === '2v2'
      ? '2v2 (Revezamento)'
      : s.teamMode === '3v3'
        ? '3v3 (Revezamento)'
        : 'Todos contra Todos';
  const timerLabel = s.roundTimeSec > 0 ? `${s.roundTimeSec}s por rodada` : 'Sem limite';
  const yearLabel = s.minYear > 0 ? `A partir de ${s.minYear}` : 'Qualquer ano';
  const genresArr = getRoomGenres(s);
  const genresLabel =
    genresArr.length > 0 ? genresArr.map(getGenreLabel).join(', ') : 'Todos os gêneros';
  const itemNoun = getItemNoun(s.mode, room.filteredCount);
  const charAnimes =
    s.mode === 'character' && Array.isArray(s.characterAnimes) ? s.characterAnimes : [];

  const charAnimesRow =
    charAnimes.length > 0
      ? `<div class="summary-cell"><dt>Animes filtrados</dt><dd>${escapeHtml(charAnimes.join(', '))}</dd></div>`
      : '';

  el.guestSummaryGrid.innerHTML = `
    <div class="summary-cell"><dt>Modo</dt><dd>${escapeHtml(modeLabel)}</dd></div>
    <div class="summary-cell"><dt>Formato</dt><dd>${escapeHtml(teamLabel)}</dd></div>
    <div class="summary-cell"><dt>Rodadas</dt><dd>${formatRoundsCount(s.rounds)}</dd></div>
    <div class="summary-cell"><dt>Pontuação</dt><dd>${escapeHtml(scoringLabel)}</dd></div>
    <div class="summary-cell"><dt>Tempo por rodada</dt><dd>${escapeHtml(timerLabel)}</dd></div>
    <div class="summary-cell"><dt>Popularidade</dt><dd>${escapeHtml(getPopularityLabel(s.popularityTier))}</dd></div>
    <div class="summary-cell"><dt>Gênero e Ano</dt><dd>${escapeHtml(genresLabel)} · ${escapeHtml(yearLabel)}</dd></div>
    ${charAnimesRow}
    <div class="summary-cell"><dt>Disponíveis</dt><dd>${room.filteredCount} ${itemNoun}</dd></div>
  `;
}

// --- Socket Listeners ---
socket.on('room:state', (room) => {
  state.room = room;
  if (socket.id) state.myId = socket.id;

  if (typeof room.seriesAvailable === 'boolean') {
    state.seriesAvailable = room.seriesAvailable;
  }
  if (typeof room.movieAvailable === 'boolean') {
    state.movieAvailable = room.movieAvailable;
  }

  state.roundTimeSec = Number(room.settings.roundTimeSec) || 0;
  state.dleTheme = room.settings.dleTheme || 'all';
  if (Array.isArray(room.settings.marathonModes) && room.settings.marathonModes.length > 0) {
    state.marathonModes = [...room.settings.marathonModes];
  }
  syncDleThemeUI(room.dleThemes);
  syncMarathonModesUI();
  state.selectedGenres = getRoomGenres(room.settings);
  state.selectedCharAnimes = Array.isArray(room.settings.characterAnimes)
    ? [...room.settings.characterAnimes]
    : [];

  updateScoringModeUI(room.settings.scoringMode || 'classic');
  updateTeamModeUI(room.settings.teamMode || 'ffa');
  updateModeUI(
    room.settings.mode || 'anime',
    room.settings.openingFormat || 'audio',
    room.status !== 'lobby' ? room.activeRoundMode : null
  );

  el.topbarRoomCode.textContent = `SALA ${room.code}`;
  el.lobbyRoomCode.textContent = room.code;
  el.lobbyPlayerCount.textContent = room.players.length;
  el.gamePlayerCount.textContent = room.players.length;

  if (el.overtimeBadge) {
    el.overtimeBadge.classList.toggle('hidden', !Boolean(room.isOvertime));
  }

  el.responsesBadge.textContent = `Respostas ${room.respondedCount} / ${room.totalPlayers}`;
  const pct = room.totalPlayers > 0 ? Math.round((room.respondedCount / room.totalPlayers) * 100) : 0;
  setProgressBarValue(el.responsesBarFill, pct);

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

  if (el.inputRoundTime && document.activeElement !== el.inputRoundTime) {
    el.inputRoundTime.value = state.roundTimeSec > 0 ? String(state.roundTimeSec) : '';
  }
  updateRoundTimePresetHighlight(state.roundTimeSec);

  if (room.settings.popularityTier) {
    el.selectPopularity.value = room.settings.popularityTier;
  }
  syncGenreChipsUI();
  if (
    document.activeElement !== el.inputMinYear &&
    el.inputMinYear.getAttribute('aria-invalid') !== 'true'
  ) {
    el.inputMinYear.value = room.settings.minYear > 0 ? String(room.settings.minYear) : '';
  }
  updateYearPresetHighlight(room.settings.minYear || 0);

  if (el.characterAnimesWrap && !el.characterAnimesWrap.classList.contains('hidden')) {
    renderCharAnimesSelectedBar();
    renderCharAnimesList();
  }

  // Filter summary chip & Reset button
  const summaryParts = [getPopularityLabel(room.settings.popularityTier)];
  if (state.selectedGenres.length > 0) {
    summaryParts.push(formatGenresSummary(state.selectedGenres));
  }
  if (room.settings.minYear > 0) {
    summaryParts.push(`${room.settings.minYear}+`);
  }
  if (room.settings.mode === 'character' && state.selectedCharAnimes.length > 0) {
    summaryParts.push(
      state.selectedCharAnimes.length === 1
        ? state.selectedCharAnimes[0]
        : `${state.selectedCharAnimes.length} animes`
    );
  }
  el.filtersSummaryChip.textContent = summaryParts.join(' · ');

  const hasCustomFilter =
    room.settings.popularityTier !== 'popular' ||
    state.selectedGenres.length > 0 ||
    state.selectedCharAnimes.length > 0 ||
    room.settings.minYear > 0;
  el.btnResetFilters.classList.toggle('hidden', !hasCustomFilter);

  // Live filtered count badge
  const count = Number(room.filteredCount) || 0;
  const itemNoun = getItemNoun(room.settings.mode, count);
  el.filterCountBadge.classList.remove('warn', 'empty');
  if (count === 0) {
    el.filterCountBadge.classList.add('empty');
    el.filterCountBadge.textContent =
      'Nenhum item encontrado com estes filtros — limpe ou ajuste o gênero/ano.';
  } else if (count < room.settings.rounds) {
    el.filterCountBadge.classList.add('warn');
    el.filterCountBadge.textContent = `${count} ${itemNoun} disponíveis (as rodadas serão ajustadas para ${count} nesta partida).`;
  } else {
    el.filterCountBadge.textContent = `${count} ${itemNoun} disponíveis para sorteio (busca usa lista completa).`;
  }

  // Stage active filter caption
  const filterTags = [];
  if (state.selectedGenres.length > 0) {
    filterTags.push(formatGenresSummary(state.selectedGenres));
  }
  if (room.settings.minYear > 0) filterTags.push(`${room.settings.minYear}+`);
  if (room.settings.popularityTier === 'mainstream') filterTags.push('Top 80');
  if (room.settings.popularityTier === 'underdog') filterTags.push('Lado B');
  if (
    room.settings.mode === 'character' &&
    Array.isArray(room.settings.characterAnimes) &&
    room.settings.characterAnimes.length > 0
  ) {
    filterTags.push(
      room.settings.characterAnimes.length === 1
        ? room.settings.characterAnimes[0]
        : `${room.settings.characterAnimes.length} animes`
    );
  }
  el.gameFilterBadge.textContent = filterTags.join(' · ');
  el.gameFilterBadge.classList.toggle('hidden', filterTags.length === 0);

  const host = isHost();
  const inActiveMatch =
    room.status === 'loading' ||
    room.status === 'playing' ||
    room.status === 'revealing' ||
    room.status === 'reveal';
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

  if (room.status !== 'lobby' && state.isStartingGame) {
    resetStartGameButton();
  }
  el.btnStartGame.disabled = count === 0 || state.isStartingGame;

  renderPlayersList(el.lobbyPlayers, room.players, 'lobby');
  renderLobbyTeams(room);
  renderGameTeamScoreboard(room);
  renderPlayersList(el.gameLeaderboard, room.players, 'game');
  syncTeamTurnUI(room);

  if (el.revealCurtain && room.status !== 'revealing') {
    el.revealCurtain.classList.add('hidden');
  }

  if (views.game) {
    views.game.classList.toggle('in-reveal', room.status === 'reveal');
  }

  if (room.status === 'lobby') {
    state.mySpeedSolved = false;
    state.hasRetryFeedback = false;
    stopFinishCountdown();
    stopOpeningMedia();
    stopRoundTimer();
    clearRetryFeedbackTimer();
    showView('lobby');
  } else if (room.status === 'loading') {
    stopFinishCountdown();
    stopOpeningMedia();
    stopRoundTimer();
    clearRetryFeedbackTimer();
    showView('game');
    el.gameRoundBadge.textContent =
      room.isOvertime || room.currentRound >= room.settings.rounds
        ? 'CARREGANDO DESEMPATE'
        : `CARREGANDO ${formatRoundNumber(room.currentRound + 1, room.settings.rounds)}`;
    el.frameCanvas.classList.add('hidden');
    if (room.settings.mode === 'opening') {
      el.openingControls.classList.remove('hidden');
      el.mediaTimeText.textContent = 'Carregando...';
      if (el.mediaProgressFill?.parentElement?.getAttribute('role') === 'progressbar') {
        el.mediaProgressFill.parentElement.setAttribute('aria-valuetext', 'Carregando abertura...');
      }
      if (room.settings.openingFormat === 'audio') {
        el.frameLoading.classList.add('hidden');
        el.openingAudioStage.classList.remove('hidden', 'is-playing');
        el.audioEqualizer.classList.remove('playing');
        el.audioStageStatus.textContent = 'Buscando opening aleatória...';
      } else {
        setFrameLoadingState(false, 'Buscando opening aleatória...');
      }
    } else if (room.settings.mode === 'marathon') {
      setFrameLoadingState(false, 'Sorteando próximo modo da Maratona...');
    } else {
      setFrameLoadingState(false, 'Preparando próxima rodada...');
    }
    el.revealBox.classList.add('hidden');
    if (el.dleStage) el.dleStage.classList.add('hidden');
    if (el.frameCard) el.frameCard.classList.toggle('hidden', room.settings.mode === 'dle');
    el.guessBox.classList.add('hidden');
    el.guessInputContainer.classList.add('hidden');
    el.guessHint.classList.add('hidden');
    el.guessFeedback.classList.add('hidden');
  } else if (room.status === 'revealing') {
    stopFinishCountdown();
    stopRoundTimer();
    clearRetryFeedbackTimer();
    showView('game');
    el.guessBox.classList.add('hidden');
    el.revealBox.classList.add('hidden');
    if (el.revealCurtain) el.revealCurtain.classList.remove('hidden');
  } else if (room.status === 'playing' || room.status === 'reveal') {
    stopFinishCountdown();
    showView('game');
    if (room.status === 'playing') {
      const isTeam = (room.teamMode || room.settings?.teamMode || 'ffa') !== 'ffa';
      if (!isTeam && state.roundTimeSec > 0 && room.remainingMs > 0 && !state.roundTimerInterval) {
        startRoundTimer(room.remainingMs);
      }
    } else if (room.status === 'reveal') {
      stopRoundTimer();
      el.btnNextRound.classList.toggle('hidden', !host);
      el.revealWaitHost.classList.toggle('hidden', host);
    }
  } else if (room.status === 'finished') {
    state.mySpeedSolved = false;
    state.hasRetryFeedback = false;
    stopOpeningMedia();
    stopRoundTimer();
    clearRetryFeedbackTimer();
    showView('finished');
    el.finishHostSkipWrap.classList.toggle('hidden', !host);
    if (el.finishGuestHint) el.finishGuestHint.classList.toggle('hidden', host);
    if (el.finishedLiveStatus && !el.finishedLiveStatus.textContent) {
      updateFinishedLiveStatus(room.players || []);
    }
    if (room.finishRemainingMs > 0 && !state.finishTimerInterval) {
      startFinishCountdown(room.finishRemainingMs, 15000);
    }
  }
});

socket.on('room:kicked', ({ reason } = {}) => {
  const openModalEl = getOpenModal();
  if (openModalEl) closeModal(openModalEl);
  stopOpeningMedia();
  stopFinishCountdown();
  stopRoundTimer();
  clearRetryFeedbackTimer();
  clearSession(state.room?.code || null);
  state.room = null;
  state.hasRespondedThisRound = false;
  state.mySpeedSolved = false;
  state.hasRetryFeedback = false;
  state.pendingKickPlayer = null;
  history.replaceState(null, '', '/');
  el.homeInviteCard.classList.add('hidden');
  el.homeStandardCard.classList.remove('hidden');
  showView('home');
  el.homeError.textContent = reason || 'Você foi removido da sala pelo anfitrião.';
  el.homeError.classList.remove('hidden');
});

socket.on('room:error', (payload) => {
  resetStartGameButton();
  const msg = payload?.message || 'Erro na sala.';
  el.lobbyError.textContent = msg;
  el.lobbyError.classList.remove('hidden');
  showToast(msg);
});

socket.on('game:catalog', (payload) => {
  if (payload?.mode) {
    const lobbyMode = state.room?.settings?.mode || state.lobbyMode || payload.mode;
    updateModeUI(lobbyMode, null, payload.mode);
  }
  state.catalog = Array.isArray(payload?.animes) ? payload.animes : [];
});

socket.on('round:start', (round) => {
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  if (el.revealLiveStatus) el.revealLiveStatus.textContent = '';
  const alreadyResponded = Boolean(round.alreadyResponded);
  state.hasRespondedThisRound = alreadyResponded;
  state.mySpeedSolved = false;
  state.hasRetryFeedback = false;
  state.lastAutoHighlightAt = 0;
  state.lastActiveTurnPlayerId = null;
  state.lastTurnEndsAt = null;
  state.startOffsetSec = Number(round.startOffsetSec) || 0;
  resetSkipConfirm();
  closeAutocomplete();
  clearRetryFeedbackTimer();

  if (round.scoringMode) updateScoringModeUI(round.scoringMode);
  if (round.mode) {
    const lobbyMode = round.isMarathon
      ? 'marathon'
      : state.room?.settings?.mode || round.mode;
    updateModeUI(lobbyMode, round.openingFormat, round.mode);
  }

  const isDleRound = round.mode === 'dle';
  if (el.dleStage) el.dleStage.classList.toggle('hidden', !isDleRound);
  if (el.frameCard) el.frameCard.classList.toggle('hidden', isDleRound);
  if (el.dleRevealAttrs) {
    el.dleRevealAttrs.classList.add('hidden');
    el.dleRevealAttrs.innerHTML = '';
  }
  if (isDleRound) {
    state.dleRoundTheme = round.dleTheme || '';
    state.dleRoundThemeLabel = round.dleThemeLabel || '';
    state.dleColumns = Array.isArray(round.dleColumns) ? round.dleColumns : [];
    state.dleGuessedIds = new Set();
    state.dleRows = [];
    if (el.dleThemeBadge) {
      el.dleThemeBadge.textContent = `TEMA · ${state.dleRoundThemeLabel || 'DLE'}`;
    }
    renderDleHeaders(state.dleColumns);
    renderDleBoard();
    el.openingControls.classList.add('hidden');
    stopOpeningMedia();
  }

  if (views.game) views.game.classList.remove('in-reveal');
  if (el.revealCurtain) el.revealCurtain.classList.add('hidden');
  if (el.overtimeBadge) el.overtimeBadge.classList.toggle('hidden', !Boolean(round.isOvertime));
  if (el.revealVerdictBanner) {
    el.revealVerdictBanner.classList.add('hidden');
    el.revealVerdictBanner.textContent = '';
  }

  el.gameRoundBadge.textContent = round.isOvertime
    ? `DESEMPATE ${String(round.overtimeRound || 1).padStart(2, '0')}`
    : `RODADA ${formatRoundNumber(round.roundNumber, round.totalRounds)}`;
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

  const remainingMs =
    typeof round.remainingMs === 'number'
      ? round.remainingMs
      : typeof round.endsAt === 'number'
        ? round.endsAt - Date.now()
        : 0;
  if (round.roundTimeSec > 0 && remainingMs > 0 && (!round.teamMode || round.teamMode === 'ffa')) {
    startRoundTimer(remainingMs);
  } else if (!round.teamMode || round.teamMode === 'ffa') {
    stopRoundTimer();
  }

  if (round.mode === 'dle') {
    // DLE board already rendered above
  } else if (round.mode === 'opening') {
    startOpeningPlayback(
      round.mediaUrl,
      round.openingFormat,
      round.maxDurationSec || 30,
      state.startOffsetSec
    );
  } else {
    stopOpeningMedia();
    renderProtectedFrame(round.frameUrl);
  }

  if (round.teamMode && round.teamMode !== 'ffa') {
    syncTeamTurnUI({
      ...(state.room || {}),
      status: 'playing',
      teamMode: round.teamMode,
      teamTurns: round.teamTurns,
      settings: { ...(state.room?.settings || {}), roundTimeSec: round.roundTimeSec }
    });
  } else if (!alreadyResponded && isDesktopFinePointer()) {
    setTimeout(() => el.inputGuess.focus(), 50);
  }
});

socket.on('dle:history', (payload = {}) => {
  state.dleRoundTheme = payload.dleTheme || state.dleRoundTheme;
  state.dleRoundThemeLabel = payload.dleThemeLabel || state.dleRoundThemeLabel;
  state.dleColumns = Array.isArray(payload.dleColumns) ? payload.dleColumns : state.dleColumns;
  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  state.dleRows = rows;
  state.dleGuessedIds = new Set(rows.map((r) => r?.character?.id).filter(Boolean));
  if (el.dleThemeBadge) {
    el.dleThemeBadge.textContent = `TEMA · ${state.dleRoundThemeLabel || 'DLE'}`;
  }
  renderDleHeaders(state.dleColumns);
  renderDleBoard();
});

socket.on('dle:guessResult', (res = {}) => {
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  if (res.duplicate) {
    showToast(res.message || 'Você já chutou esse personagem.');
    el.inputGuess.focus();
    return;
  }
  if (res.row) {
    state.dleRows.unshift(res.row);
    if (res.row.character?.id) state.dleGuessedIds.add(res.row.character.id);
    renderDleBoard();
  }
  if (res.isCorrect) {
    window.ValendoSfx?.playCorrect();
    state.mySpeedSolved = true;
    state.hasRespondedThisRound = true;
    closeAutocomplete();
    lockRoundInputs(true);
    hideTurnRequestBar();
    el.guessInputContainer.classList.add('hidden');
    el.guessHint.classList.add('hidden');
    el.guessFeedback.classList.remove('hidden', 'wrong', 'skipped', 'locked', 'correct-late');
    el.guessFeedback.classList.add('correct-first');
    el.guessFeedback.textContent =
      res.message || 'Você acertou! Aguardando o fim da rodada para revelar os pontos...';
  } else {
    el.inputGuess.value = '';
    el.inputGuess.focus();
  }
});

socket.on('guess:result', (res) => {
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  clearRetryFeedbackTimer();

  // Speed mode wrong guess: DO NOT lock inputs; let player retry immediately
  if (res.status === 'retry') {
    window.ValendoSfx?.playWrong();
    closeAutocomplete();
    resetSkipConfirm();
    state.hasRetryFeedback = true;
    el.guessFeedback.classList.remove('hidden', 'correct-first', 'correct-late', 'wrong', 'skipped', 'locked');
    el.guessFeedback.classList.add('wrong');
    el.guessFeedback.textContent = res.message || 'Não é esse! Tente novamente.';
    el.guessBox.classList.remove('shake');
    void el.guessBox.offsetWidth;
    el.guessBox.classList.add('shake');
    el.inputGuess.focus();
    el.inputGuess.select();
    return;
  }

  state.hasRetryFeedback = false;
  if (res.status === 'correct') {
    window.ValendoSfx?.playCorrect();
    state.mySpeedSolved = true;
  }
  state.hasRespondedThisRound = true;
  closeAutocomplete();
  lockRoundInputs(true);
  hideTurnRequestBar();
  el.guessInputContainer.classList.add('hidden');
  el.guessHint.classList.add('hidden');

  el.guessFeedback.classList.remove('hidden', 'correct-first', 'correct-late', 'wrong', 'skipped', 'locked');

  if (res.status === 'locked') {
    el.guessFeedback.classList.add('locked');
    el.guessFeedback.textContent =
      res.message || 'Palpite registrado! Aguardando os outros jogadores para revelar...';
  } else if (res.status === 'correct' && res.locked) {
    el.guessFeedback.classList.add('correct-first');
    el.guessFeedback.textContent =
      res.message || 'Você acertou! Aguardando o fim da rodada para revelar os pontos...';
  } else if (res.status === 'correct' && res.isFirst) {
    el.guessFeedback.classList.add('correct-first');
    el.guessFeedback.textContent = res.message || '';
  } else if (res.status === 'correct') {
    el.guessFeedback.classList.add('correct-late');
    el.guessFeedback.textContent = res.message || '';
  } else if (res.status === 'skipped' || res.status === 'timeout') {
    el.guessFeedback.classList.add('skipped');
    el.guessFeedback.textContent = res.message || '';
  } else {
    el.guessFeedback.classList.add('wrong');
    el.guessBox.classList.remove('shake');
    void el.guessBox.offsetWidth;
    el.guessBox.classList.add('shake');
    el.guessFeedback.textContent = res.message || '';
  }

  if (state.room && Array.isArray(state.room.pendingPlayers) && state.room.pendingPlayers.length > 0) {
    el.waitingOthersBar.textContent = `Aguardando resposta de: ${state.room.pendingPlayers.join(', ')}`;
    el.waitingOthersBar.classList.remove('hidden');
  } else if (res.status === 'locked' || (res.status === 'correct' && res.locked)) {
    el.waitingOthersBar.textContent = 'Todos responderam! Revelando resultado...';
    el.waitingOthersBar.classList.remove('hidden');
  }
});

socket.on('round:revealing', (data = {}) => {
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  if (views.game) views.game.classList.remove('in-reveal');
  state.hasRetryFeedback = false;
  stopRoundTimer();
  clearRetryFeedbackTimer();
  closeAutocomplete();
  hideTurnRequestBar();
  el.guessBox.classList.add('hidden');
  el.waitingOthersBar.classList.add('hidden');
  if (el.revealCurtain) el.revealCurtain.classList.remove('hidden');
  window.ValendoSfx?.playReveal();
  if (el.revealLiveStatus) el.revealLiveStatus.textContent = 'Revelando resultado da rodada...';
  if (data.posterImage) {
    const pre = new Image();
    pre.decoding = 'async';
    pre.fetchPriority = 'high';
    pre.src = data.posterImage;
  }
  if (el.overtimeBadge) el.overtimeBadge.classList.toggle('hidden', !Boolean(data.isOvertime));
  if (data.roundNumber && data.totalRounds) {
    el.gameRoundBadge.textContent = data.isOvertime
      ? `DESEMPATE ${String(data.overtimeRound || 1).padStart(2, '0')}`
      : `RODADA ${formatRoundNumber(data.roundNumber, data.totalRounds)}`;
  }
});

socket.on('round:reveal', (data) => {
  clearSubmitGuessGuard();
  clearClassicGuessTimer();
  if (el.revealLiveStatus) el.revealLiveStatus.textContent = '';
  if (views.game) views.game.classList.add('in-reveal');
  state.revealOpenedAt = Date.now();
  state.hasRetryFeedback = false;
  if (el.revealCurtain) el.revealCurtain.classList.add('hidden');
  stopRoundTimer();
  clearRetryFeedbackTimer();
  closeAutocomplete();

  if (el.overtimeBadge) el.overtimeBadge.classList.toggle('hidden', !Boolean(data.isOvertime));
  if (data.scoringMode) updateScoringModeUI(data.scoringMode);

  if (data.isOvertime) {
    el.gameRoundBadge.textContent = `DESEMPATE ${String(data.overtimeRound || 1).padStart(2, '0')}`;
  } else if (data.roundNumber && data.totalRounds) {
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
    const offset = data.startOffsetSec ?? state.startOffsetSec;
    if (data.mediaUrl && state.currentMediaUrl !== data.mediaUrl) {
      startOpeningPlayback(data.mediaUrl, data.openingFormat, data.maxDurationSec || 30, offset);
    }
    if (data.openingFormat === 'audio') {
      el.openingAudioStage.classList.remove('is-playing');
      el.audioEqualizer.classList.remove('playing');
    }
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined' && data.anime?.canonicalTitle) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: data.songName || data.anime.canonicalTitle,
          artist: data.songArtist || data.anime.canonicalTitle
        });
      } catch {}
    }
  } else if (data.frameUrl && state.currentFrameUrl !== data.frameUrl) {
    renderProtectedFrame(data.frameUrl);
  }

  if (data.mode) updateModeUI(data.mode, data.openingFormat);
  el.revealTitle.textContent = data.anime.canonicalTitle;

  const eng = String(data.anime.englishTitle || '').trim();
  const isDuplicateEng = !eng || normalize(eng) === normalize(data.anime.canonicalTitle);

  let posterAlt = `Poster de ${data.anime.canonicalTitle}`;
  if (data.mode === 'dle') {
    const themeLabel = data.dleThemeLabel || '';
    el.revealEnglish.textContent = themeLabel ? `Tema: ${themeLabel}` : '';
    el.revealEnglish.classList.toggle('hidden', !themeLabel);
    const myWinObj = (data.winners || []).find((w) => w.playerId === state.myId);
    el.revealEpisode.textContent = myWinObj?.attempts
      ? `Resolvido em ${myWinObj.attempts} ${myWinObj.attempts === 1 ? 'tentativa' : 'tentativas'}`
      : '';
    posterAlt = `Retrato de ${data.anime.canonicalTitle}`;
    if (data.dleTarget?.image && !data.anime.posterImage) {
      data.anime.posterImage = data.dleTarget.image;
    }
  } else if (data.mode === 'character') {
    const animeName = data.sourceAnime || data.anime.englishTitle || '';
    el.revealEnglish.textContent = animeName ? `Anime: ${animeName}` : '';
    el.revealEnglish.classList.toggle('hidden', !animeName);
    el.revealEpisode.textContent = data.favourites
      ? `${Number(data.favourites).toLocaleString('pt-BR')} favoritos no AniList`
      : '';
    posterAlt = `Retrato de ${data.anime.canonicalTitle}`;
  } else if (data.mode === 'opening') {
    el.revealEnglish.textContent = isDuplicateEng ? '' : eng;
    el.revealEnglish.classList.toggle('hidden', isDuplicateEng);
    const artist = data.songArtist ? ` — ${data.songArtist}` : '';
    const opLabel = data.songType ? `${data.songType} · ` : '';
    el.revealEpisode.textContent = `${opLabel}"${data.songName || 'Opening'}"${artist}`;
  } else if (data.mode === 'movie') {
    el.revealEnglish.textContent = isDuplicateEng ? '' : eng;
    el.revealEnglish.classList.toggle('hidden', isDuplicateEng);
    el.revealEpisode.textContent = data.releaseYear ? `Ano: ${data.releaseYear}` : '';
  } else if (data.mode === 'series') {
    el.revealEnglish.textContent = isDuplicateEng ? '' : eng;
    el.revealEnglish.classList.toggle('hidden', isDuplicateEng);
    if (data.episodeNumber) {
      const seasonPrefix = data.seasonNumber ? `Temporada ${data.seasonNumber} · ` : '';
      const epTitle = data.episodeTitle ? ` — ${data.episodeTitle}` : '';
      el.revealEpisode.textContent = `${seasonPrefix}Episódio ${data.episodeNumber}${epTitle}`;
    } else if (data.seasonNumber) {
      el.revealEpisode.textContent = `Temporada ${data.seasonNumber}`;
    } else {
      el.revealEpisode.textContent = data.releaseYear ? `Ano: ${data.releaseYear}` : '';
    }
  } else {
    el.revealEnglish.textContent = isDuplicateEng ? '' : eng;
    el.revealEnglish.classList.toggle('hidden', isDuplicateEng);
    const seasonPrefix = data.seasonNumber ? `Temporada ${data.seasonNumber} · ` : '';
    const epTitle = data.episodeTitle ? ` — ${data.episodeTitle}` : '';
    el.revealEpisode.textContent = `${seasonPrefix}Episódio ${data.episodeNumber}${epTitle}`;
  }
  el.revealEpisode.title = el.revealEpisode.textContent || '';

  // Personal verdict banner
  if (el.revealVerdictBanner) {
    el.revealVerdictBanner.classList.remove(
      'hidden',
      'verdict-first',
      'verdict-correct',
      'verdict-wrong',
      'verdict-skipped',
      'verdict-timeout'
    );
    const myWin = (data.winners || []).find((w) => w.playerId === state.myId);
    const myWrong = (data.wrongGuesses || []).find((w) => w.playerId === state.myId);
    const mySkip = (data.skips || []).find((s) => s.playerId === state.myId);
    const myTimeout = (data.timeouts || []).find((t) => t.playerId === state.myId);

    const setVerdictBanner = (cls, iconSvg, text) => {
      el.revealVerdictBanner.classList.add(cls);
      el.revealVerdictBanner.innerHTML = `${iconSvg}<span>${escapeHtml(text)}</span>`;
    };
    const icoCheck =
      '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    const icoX =
      '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    const icoSkip =
      '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>';
    const icoClock =
      '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

    if (myWin) {
      if (!state.mySpeedSolved) window.ValendoSfx?.playCorrect();
      const secs = (myWin.timeMs / 1000).toFixed(1);
      const pts = Number(myWin.points) || 0;
      if (myWin.isFirst) {
        setVerdictBanner('verdict-first', icoCheck, `Você acertou em #1! +${formatPoints(pts)} (${secs}s)`);
      } else if (pts > 0) {
        setVerdictBanner('verdict-correct', icoCheck, `Você acertou! +${formatPoints(pts)} (${secs}s)`);
      } else {
        setVerdictBanner(
          'verdict-correct',
          icoCheck,
          `Você acertou (${secs}s) — outro jogador foi mais rápido`
        );
      }
    } else if (mySkip) {
      const skipMsg = mySkip.priorGuessText
        ? `Você pulou após tentar "${mySkip.priorGuessText}"`
        : 'Você pulou esta rodada';
      setVerdictBanner('verdict-skipped', icoSkip, skipMsg);
    } else if (myWrong) {
      window.ValendoSfx?.playWrong();
      setVerdictBanner('verdict-wrong', icoX, `Não era esse — você chutou "${myWrong.guessText}"`);
    } else if (myTimeout) {
      setVerdictBanner('verdict-timeout', icoClock, 'Tempo esgotado nesta rodada');
    } else {
      el.revealVerdictBanner.classList.add('hidden');
      el.revealVerdictBanner.textContent = '';
    }
  }

  el.revealPosterSlot.innerHTML = '';
  el.openingRevealStage.innerHTML = '';
  el.openingRevealStage.classList.remove('video-hint-only');
  const showPosterOnStage =
    data.mode === 'opening' && data.openingFormat === 'audio' && Boolean(data.anime.posterImage);
  const showVideoHintOnStage = data.mode === 'opening' && data.openingFormat === 'video';

  if (showPosterOnStage) {
    const stageImg = document.createElement('img');
    stageImg.decoding = 'async';
    stageImg.src = data.anime.posterImage;
    stageImg.alt = posterAlt;
    stageImg.draggable = false;
    const hint = document.createElement('span');
    hint.className = 'opening-reveal-hint';
    hint.textContent = 'Toque/clique para pausar';
    const showStagePoster = () => {
      if (!stageImg.isConnected) return;
      el.openingRevealStage.classList.remove('hidden');
      el.frameLoading.classList.add('hidden');
      el.openingAudioStage.classList.add('hidden');
      el.btnStagePlayOverlay.classList.add('hidden');
    };
    stageImg.onload = showStagePoster;
    stageImg.onerror = () => {
      stageImg.remove();
      el.openingRevealStage.classList.add('hidden');
      el.openingAudioStage.classList.remove('hidden');
    };
    el.openingRevealStage.appendChild(stageImg);
    el.openingRevealStage.appendChild(hint);
    el.revealPosterSlot.classList.add('hidden');
    if (stageImg.complete && stageImg.naturalWidth > 0) {
      showStagePoster();
    } else {
      el.openingRevealStage.classList.add('hidden');
      el.openingAudioStage.classList.remove('hidden');
    }
  } else {
    if (showVideoHintOnStage) {
      const vHint = document.createElement('span');
      vHint.className = 'opening-reveal-hint';
      vHint.textContent = 'Toque/clique para pausar';
      el.openingRevealStage.appendChild(vHint);
      el.openingRevealStage.classList.add('video-hint-only');
      el.openingRevealStage.classList.remove('hidden');
    } else {
      el.openingRevealStage.classList.add('hidden');
    }
    if (data.anime.posterImage) {
      const posterImg = document.createElement('img');
      posterImg.className = 'reveal-poster';
      posterImg.decoding = 'async';
      posterImg.src = data.anime.posterImage;
      posterImg.alt = posterAlt;
      posterImg.draggable = false;
      posterImg.onload = () => {
        if (posterImg.isConnected) el.revealPosterSlot.classList.remove('hidden');
      };
      posterImg.onerror = () => {
        posterImg.remove();
        el.revealPosterSlot.classList.add('hidden');
      };
      el.revealPosterSlot.appendChild(posterImg);
      if (posterImg.complete && posterImg.naturalWidth > 0) {
        el.revealPosterSlot.classList.remove('hidden');
      } else {
        el.revealPosterSlot.classList.add('hidden');
      }
    } else {
      el.revealPosterSlot.classList.add('hidden');
    }
  }

  const host = isHost();
  el.btnNextRoundLabel.textContent = data.willContinueOvertime
    ? 'Rodada de Desempate'
    : data.isLastRound
      ? 'Ver Pontuação Final'
      : 'Próxima rodada';
  el.btnNextRound.classList.toggle('hidden', !host);
  el.revealWaitHost.classList.toggle('hidden', host);

  if (host && !el.btnNextRound.classList.contains('hidden')) {
    requestAnimationFrame(() => {
      if (!el.btnNextRound.classList.contains('hidden') && !getOpenModal()) {
        el.btnNextRound.focus();
      }
    });
  }

  const chips = [];
  let chipIdx = 0;
  const nextDelay = () => `${Math.min(chipIdx++ * 45, 225)}ms`;
  const teamSuffix = (t) => (t === 'A' || t === 'B' ? ` [Time ${t}]` : '');

  for (const w of data.winners || []) {
    const secs = (w.timeMs / 1000).toFixed(1);
    const pts = Number(w.points) || 0;
    const tLabel = teamSuffix(w.team);
    if (w.isFirst) {
      chips.push(
        `<li class="result-chip first" style="--chip-delay:${nextDelay()}">#1 ${escapeHtml(w.playerName + tLabel)} · +${formatPoints(pts)} (${secs}s)</li>`
      );
    } else if (pts > 0) {
      chips.push(
        `<li class="result-chip correct-late" style="--chip-delay:${nextDelay()}">${escapeHtml(w.playerName + tLabel)} · +${formatPoints(pts)} (${secs}s)</li>`
      );
    } else {
      chips.push(
        `<li class="result-chip correct-late" style="--chip-delay:${nextDelay()}">${escapeHtml(w.playerName + tLabel)} acertou (${secs}s · sem ponto)</li>`
      );
    }
  }

  for (const wrong of data.wrongGuesses || []) {
    const timeoutSuffix = wrong.timedOut ? ' · tempo esgotado' : '';
    const tLabel = teamSuffix(wrong.team);
    chips.push(
      `<li class="result-chip wrong" style="--chip-delay:${nextDelay()}">${escapeHtml(wrong.playerName + tLabel)} chutou "${escapeHtml(wrong.guessText)}"${timeoutSuffix}</li>`
    );
  }

  for (const s of data.skips || []) {
    const tLabel = teamSuffix(s.team);
    let skipLabel;
    if (s.passedTo) {
      skipLabel = s.priorGuessText
        ? `${escapeHtml(s.playerName + tLabel)} passou a vez para ${escapeHtml(s.passedTo)} (pulou após tentar "${escapeHtml(s.priorGuessText)}")`
        : `${escapeHtml(s.playerName + tLabel)} passou a vez para ${escapeHtml(s.passedTo)} (pulou)`;
    } else {
      skipLabel = s.priorGuessText
        ? `${escapeHtml(s.playerName + tLabel)} pulou (tentou "${escapeHtml(s.priorGuessText)}")`
        : `${escapeHtml(s.playerName + tLabel)} pulou`;
    }
    chips.push(`<li class="result-chip skipped" style="--chip-delay:${nextDelay()}">${skipLabel}</li>`);
  }

  for (const t of data.timeouts || []) {
    const tLabel = teamSuffix(t.team);
    chips.push(
      `<li class="result-chip skipped" style="--chip-delay:${nextDelay()}">${escapeHtml(t.playerName + tLabel)} (tempo esgotado)</li>`
    );
  }

  if (el.dleRevealAttrs) {
    if (data.mode === 'dle' && data.dleTarget && Array.isArray(data.dleTarget.cells)) {
      el.dleRevealAttrs.innerHTML = data.dleTarget.cells
        .map(
          (c) =>
            `<span class="dle-reveal-chip"><strong>${escapeHtml(c.label)}:</strong>${escapeHtml(c.display)}</span>`
        )
        .join('');
      el.dleRevealAttrs.classList.remove('hidden');
    } else {
      el.dleRevealAttrs.classList.add('hidden');
      el.dleRevealAttrs.innerHTML = '';
    }
  }

  el.revealWinnersList.innerHTML =
    chips.length > 0 ? chips.join('') : `<li class="player-sub">Ninguém respondeu esta rodada.</li>`;
});

function updateFinishedLiveStatus(ranking) {
  if (!el.finishedLiveStatus) return;
  if (!Array.isArray(ranking) || ranking.length === 0) {
    el.finishedLiveStatus.textContent = 'Partida encerrada. Voltando ao lobby em 15 segundos.';
  } else if (ranking.length > 1 && ranking[0].score === ranking[1].score) {
    el.finishedLiveStatus.textContent = `Partida encerrada com empate no topo (${formatPoints(ranking[0].score)}). Voltando ao lobby em 15 segundos.`;
  } else {
    el.finishedLiveStatus.textContent = `Partida encerrada. Vencedor: ${ranking[0].name} com ${formatPoints(ranking[0].score)}. Voltando ao lobby em 15 segundos.`;
  }
}

socket.on('game:finished', (data) => {
  stopRoundTimer();
  clearRetryFeedbackTimer();
  window.ValendoSfx?.playFinish();

  const ranking = data.ranking || [];
  const isTeamFinished =
    data.teamMode && data.teamMode !== 'ffa' && Array.isArray(data.teamRanking) && data.teamRanking.length > 0;

  if (isTeamFinished) {
    el.podium.classList.remove('podium-three');
    el.podium.innerHTML = data.teamRanking
      .map((t, idx) => {
        const slot = idx + 1;
        const cls = t.id === 'A' ? 'team-a' : 'team-b';
        const membersNames = (t.members || []).map((m) => m.name).join(', ');
        return `
          <div class="podium-slot team-podium-card ${cls} place-${slot}">
            <div class="podium-rank-badge">#${t.rank || slot}</div>
            <div class="podium-name">${escapeHtml(t.name)}</div>
            <div class="podium-score">${formatPoints(t.score)}</div>
            ${membersNames ? `<div class="team-podium-members">${escapeHtml(membersNames)}</div>` : ''}
          </div>
        `;
      })
      .join('');
    el.finalRanking.classList.toggle('hidden', ranking.length === 0);
    if (ranking.length > 0) renderPlayersList(el.finalRanking, ranking, 'final');
    updateFinishedLiveStatus(data.teamRanking);
  } else {
    const top3 = ranking.slice(0, 3);
    el.podium.classList.toggle('podium-three', top3.length === 3);

    el.podium.innerHTML = top3
      .map((p, idx) => {
        const slot = idx + 1;
        const rankLabel = `#${p.rank || slot}`;
        const avgHtml =
          typeof p.avgTimeMs === 'number' && Number.isFinite(p.avgTimeMs) && p.avgTimeMs >= 0
            ? `<div class="podium-avg-time">média ${(p.avgTimeMs / 1000).toFixed(1)}s</div>`
            : '';
        return `
          <div class="podium-slot place-${slot}">
            <div class="podium-rank-badge">${rankLabel}</div>
            <div class="podium-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
            <div class="podium-score">${formatPoints(p.score)}</div>
            ${avgHtml}
          </div>
        `;
      })
      .join('');

    const rest = ranking.slice(3);
    el.finalRanking.classList.toggle('hidden', rest.length === 0);
    if (rest.length > 0) {
      renderPlayersList(el.finalRanking, rest, 'final');
    } else {
      el.finalRanking.innerHTML = '';
    }

    updateFinishedLiveStatus(ranking);
  }

  const hostNow = isHost();
  el.finishHostSkipWrap.classList.toggle('hidden', !hostNow);
  if (el.finishGuestHint) el.finishGuestHint.classList.toggle('hidden', hostNow);
  startFinishCountdown(data.returnToLobbyInMs || 15000, 15000);
});

socket.on('feed:event', (ev) => {
  if (ev?.text) showToast(ev.text);
});
