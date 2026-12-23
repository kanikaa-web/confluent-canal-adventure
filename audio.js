// G0789: Hydra Thermopile — Procedural Web Audio Synthesizer (zero external assets)
const HydraAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    switchOn: () => {
      tone(320, 520, 0.09, 'triangle', 0.075);
      tone(640, 740, 0.08, 'sine', 0.04, 0.04);
    },
    switchOff: () => {
      tone(420, 220, 0.1, 'triangle', 0.065);
    },
    lockedBuzz: () => {
      tone(150, 120, 0.12, 'sawtooth', 0.06);
      tone(125, 95, 0.1, 'sawtooth', 0.05, 0.09);
    },
    stoke: () => {
      tone(180, 440, 0.18, 'triangle', 0.075);
      tone(520, 780, 0.14, 'sine', 0.035, 0.05);
    },
    empWarn: () => {
      tone(860, 620, 0.14, 'sine', 0.05);
      tone(980, 720, 0.14, 'sine', 0.04, 0.18);
    },
    empTick: () => {
      tone(1040, 920, 0.06, 'sine', 0.032);
    },
    surgeCore: () => {
      tone(587, 784, 0.12, 'triangle', 0.075, 0);
      tone(880, 1174, 0.18, 'sine', 0.065, 0.08);
    },
    siltStep: () => {
      tone(130, 82, 0.08, 'triangle', 0.025);
    },
    empFire: () => {
      tone(520, 65, 0.55, 'sawtooth', 0.09);
      tone(1100, 160, 0.42, 'sine', 0.055);
    },
    floodActive: () => {
      tone(140, 75, 0.28, 'square', 0.04);
    },
    floodHit: () => {
      tone(160, 55, 0.24, 'sawtooth', 0.11);
      tone(95, 42, 0.26, 'square', 0.06, 0.03);
    },
    doorOpen: () => {
      tone(440, 440, 0.14, 'triangle', 0.07, 0);
      tone(554, 554, 0.14, 'triangle', 0.07, 0.1);
      tone(659, 659, 0.18, 'triangle', 0.08, 0.2);
      tone(880, 880, 0.34, 'sine', 0.075, 0.3);
    },
    win: () => {
      [523, 659, 784, 1046].forEach((f, i) => {
        tone(f, f, 0.28, 'triangle', 0.08, i * 0.11);
      });
    },
    lose: () => {
      [330, 277, 220, 165].forEach((f, i) => {
        tone(f, f * 0.9, 0.26, 'sawtooth', 0.055, i * 0.12);
      });
    }
  };
})();
