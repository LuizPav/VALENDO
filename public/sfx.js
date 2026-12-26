(function () {
  'use strict';

  const STORAGE_KEY = 'valendo_sfx_muted';
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      return ctx;
    } catch {
      return null;
    }
  }

  function unlockOnGesture() {
    ensureContext();
    window.removeEventListener('pointerdown', unlockOnGesture, true);
    window.removeEventListener('keydown', unlockOnGesture, true);
  }

  window.addEventListener('pointerdown', unlockOnGesture, { capture: true, passive: true });
  window.addEventListener('keydown', unlockOnGesture, { capture: true, passive: true });

  function tone(freq, opts = {}) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;

    const {
      type = 'triangle',
      startOffset = 0,
      duration = 0.14,
      gain = 0.12,
      endFreq = null,
      filterFreq = null
    } = opts;

    const now = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(amp);
    } else {
      osc.connect(amp);
    }

    amp.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const api = {
    isMuted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
      try {
        localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      } catch {
        // ignore
      }
      return muted;
    },
    toggle() {
      const next = !muted;
      this.setMuted(next);
      if (!next) {
        ensureContext();
        tone(659.25, { type: 'sine', duration: 0.09, gain: 0.09 });
      }
      return next;
    },
    playTurnStart() {
      tone(523.25, { type: 'triangle', startOffset: 0, duration: 0.14, gain: 0.12 });
      tone(783.99, { type: 'sine', startOffset: 0.09, duration: 0.22, gain: 0.13 });
    },
    playTurnRequest() {
      tone(880, { type: 'triangle', startOffset: 0, duration: 0.08, gain: 0.11 });
      tone(880, { type: 'triangle', startOffset: 0.11, duration: 0.1, gain: 0.11 });
    },
    playCorrect() {
      tone(523.25, { type: 'triangle', startOffset: 0, duration: 0.12, gain: 0.12 });
      tone(659.25, { type: 'triangle', startOffset: 0.08, duration: 0.14, gain: 0.12 });
      tone(783.99, { type: 'sine', startOffset: 0.16, duration: 0.26, gain: 0.13 });
    },
    playWrong() {
      tone(164.81, {
        type: 'sawtooth',
        startOffset: 0,
        duration: 0.2,
        gain: 0.08,
        endFreq: 130.81,
        filterFreq: 680
      });
    },
    playTick(urgent = false, ducked = false) {
      const gain = ducked ? 0.032 : urgent ? 0.085 : 0.06;
      const freq = urgent ? 1280 : 980;
      tone(freq, { type: 'sine', duration: 0.032, gain });
    },
    playReveal() {
      tone(392.0, { type: 'triangle', startOffset: 0, duration: 0.28, gain: 0.075 });
      tone(587.33, { type: 'triangle', startOffset: 0.02, duration: 0.28, gain: 0.07 });
      tone(783.99, { type: 'sine', startOffset: 0.04, duration: 0.3, gain: 0.065 });
    },
    playFinish() {
      tone(523.25, { type: 'triangle', startOffset: 0, duration: 0.14, gain: 0.11 });
      tone(659.25, { type: 'triangle', startOffset: 0.1, duration: 0.14, gain: 0.11 });
      tone(783.99, { type: 'triangle', startOffset: 0.2, duration: 0.14, gain: 0.11 });
      tone(1046.5, { type: 'sine', startOffset: 0.3, duration: 0.42, gain: 0.13 });
    }
  };

  window.ValendoSfx = api;
})();
