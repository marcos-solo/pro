// Web Audio API tactile audio engine - zero external assets, instant synthesized feedback
// Simulates mechanical switches, RJ45 latch clicks, hardware terminal keys, and ambient network pulses.

let audioCtx = null;
let masterGain = null;
let soundEnabled = true;
let noiseBuffer = null;

try {
  const saved = typeof window !== 'undefined' ? window.localStorage.getItem('netwise.soundEnabled') : null;
  if (saved !== null) {
    soundEnabled = saved === 'true';
  }
} catch {
  soundEnabled = true;
}

export function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.85, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => { });
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.08); // 80ms white noise
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuffer;
}

function connectOutput(node, gainNode) {
  if (gainNode) node.connect(gainNode);
  const destination = masterGain || (audioCtx ? audioCtx.destination : null);
  if (destination && gainNode) {
    gainNode.connect(destination);
  }
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function setSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('netwise.soundEnabled', String(soundEnabled));
    }
  } catch {
    // Ignore storage errors
  }
}

export function toggleSound() {
  const next = !soundEnabled;
  setSoundEnabled(next);
  if (next) {
    getAudioContext();
    playUiClick('toggle-on');
  }
  return next;
}

// Micro-pitch jitter adds physical realism so repeated clicks don't sound like robotic buzzes
function jitter(freq, amount = 0.05) {
  return freq * (1 + (Math.random() * amount * 2 - amount));
}

/**
 * Universal tactile UI audio synthesis
 * @param {'mechanical'|'soft'|'tab'|'toggle'|'toggle-on'|'toggle-off'|'snap'|'drop'|'delete'|'key'|'fanfare'|'error'|'pop'} variant
 */
export function playUiClick(variant = 'mechanical') {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  try {
    switch (variant) {
      case 'soft': {
        // Subtle velvety navigation tick
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(jitter(950, 0.04), now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

        connectOutput(osc, gain);
        osc.start(now);
        osc.stop(now + 0.04);
        break;
      }

      case 'tab': {
        // Crisp resonant tab switch
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(jitter(520, 0.03), now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.05);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

        connectOutput(osc, gain);
        osc.start(now);
        osc.stop(now + 0.055);
        break;
      }

      case 'toggle':
      case 'toggle-on': {
        // Ascending dual-tone chime
        [580, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.045;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);

          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.12, t + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

          connectOutput(osc, gain);
          osc.start(t);
          osc.stop(t + 0.09);
        });
        break;
      }

      case 'toggle-off': {
        // Descending dual-tone chime
        [820, 520].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.045;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);

          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.11, t + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

          connectOutput(osc, gain);
          osc.start(t);
          osc.stop(t + 0.09);
        });
        break;
      }

      case 'snap': {
        // RJ45 cable connector click - tactile double-latch transient
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2800, now);
        filter.Q.setValueAtTime(3.5, now);

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.18, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

        // Second latch click 22ms later
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1450, now + 0.02);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);

        oscGain.gain.setValueAtTime(0.001, now + 0.02);
        oscGain.gain.linearRampToValueAtTime(0.16, now + 0.024);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

        noise.connect(filter);
        connectOutput(filter, noiseGain);
        noise.start(now);
        noise.stop(now + 0.025);

        connectOutput(osc, oscGain);
        osc.start(now + 0.02);
        osc.stop(now + 0.06);
        break;
      }

      case 'drop': {
        // Physical device drop onto workspace - deep thud with resonant landing
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(jitter(160, 0.06), now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

        // Subtle transient slap
        const slap = ctx.createOscillator();
        const slapGain = ctx.createGain();
        slap.type = 'triangle';
        slap.frequency.setValueAtTime(jitter(720, 0.05), now);
        slap.frequency.exponentialRampToValueAtTime(180, now + 0.03);

        slapGain.gain.setValueAtTime(0.001, now);
        slapGain.gain.linearRampToValueAtTime(0.14, now + 0.003);
        slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

        connectOutput(osc, gain);
        connectOutput(slap, slapGain);
        osc.start(now);
        slap.start(now);
        osc.stop(now + 0.1);
        slap.stop(now + 0.04);
        break;
      }

      case 'delete': {
        // Crisp wire snipping / device removal whoosh
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(jitter(840, 0.04), now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(400, now + 0.08);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

        osc.connect(filter);
        connectOutput(filter, gain);
        osc.start(now);
        osc.stop(now + 0.09);
        break;
      }

      case 'key': {
        // Authentic mechanical keyboard switch (CLI typing)
        // High-pitched switch clack + subtle resonant chassis body thud
        const clickFreq = jitter(1900, 0.08);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(clickFreq, now);
        osc.frequency.exponentialRampToValueAtTime(clickFreq * 0.4, now + 0.022);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

        // Transient noise burst
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);
        const nFilter = ctx.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.setValueAtTime(clickFreq * 1.5, now);
        nFilter.Q.setValueAtTime(2.0, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.07, now);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

        noise.connect(nFilter);
        connectOutput(nFilter, nGain);
        connectOutput(osc, gain);

        noise.start(now);
        osc.start(now);
        noise.stop(now + 0.02);
        osc.stop(now + 0.03);
        break;
      }

      case 'fanfare': {
        // Triumphant CCNA challenge completion / quiz 100% celebration arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5, E5, G5, C6, E6
        notes.forEach((freq, idx) => {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.085;
          const dur = 0.55;

          osc1.type = 'triangle';
          osc1.frequency.setValueAtTime(freq, t);
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(freq * 1.004, t); // Slight detune for shimmer

          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
          gain.gain.setValueAtTime(0.18, t + 0.2);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

          connectOutput(osc1, gain);
          connectOutput(osc2, gain);
          osc1.start(t);
          osc2.start(t);
          osc1.stop(t + dur);
          osc2.stop(t + dur);
        });
        break;
      }

      case 'error': {
        // Low polite double bump for syntax or connectivity errors
        [180, 140].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.07;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.06);

          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.15, t + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

          connectOutput(osc, gain);
          osc.start(t);
          osc.stop(t + 0.07);
        });
        break;
      }

      case 'pop': {
        // Sticky note pop / burst
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.04);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.15, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

        connectOutput(osc, gain);
        osc.start(now);
        osc.stop(now + 0.05);
        break;
      }

      case 'mechanical':
      default: {
        // High-end tactile mechanical switch click (buttons, cards, links)
        const baseFreq = jitter(1280, 0.06);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.35, now + 0.028);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

        // Tactile micro-transient
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(baseFreq * 1.8, now);
        filter.Q.setValueAtTime(3.0, now);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.09, now);
        nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

        noise.connect(filter);
        connectOutput(filter, nGain);
        connectOutput(osc, gain);

        noise.start(now);
        osc.start(now);
        noise.stop(now + 0.02);
        osc.stop(now + 0.035);
        break;
      }
    }
  } catch {
    // Gracefully ignore audio interruptions
  }
}

// Global Delegated UI Sound Listener
let isGlobalAudioAttached = false;
export function setupGlobalUiAudio() {
  if (typeof window === 'undefined' || isGlobalAudioAttached) return;
  isGlobalAudioAttached = true;

  document.addEventListener('click', (event) => {
    if (!soundEnabled) return;
    const target = event.target;
    if (!(target instanceof Element)) return;

    // Check if target or parent opted out
    const noSoundEl = target.closest('[data-no-sound="true"]');
    if (noSoundEl) return;

    // Check for explicit data-sound attribute
    const soundEl = target.closest('[data-sound]');
    if (soundEl) {
      const soundType = soundEl.getAttribute('data-sound');
      if (soundType && soundType !== 'none') {
        playUiClick(soundType);
        return;
      }
    }

    // Automatic element classification for tactile feel
    const button = target.closest('button, [role="button"]');
    if (button) {
      if (button.classList.contains('shelf-tab') || button.classList.contains('tab-btn')) {
        playUiClick('tab');
      } else if (button.classList.contains('sim-btn-danger') || button.classList.contains('btn-delete')) {
        playUiClick('delete');
      } else if (button.classList.contains('theme-toggle') || button.classList.contains('sound-toggle')) {
        playUiClick('toggle');
      } else {
        playUiClick('mechanical');
      }
      return;
    }

    const navLink = target.closest('a, .nav-link, .nav-item');
    if (navLink) {
      playUiClick('soft');
      return;
    }

    const inputCheck = target.closest('input[type="checkbox"], input[type="radio"], .switch');
    if (inputCheck) {
      playUiClick('toggle');
    }
  }, { passive: true, capture: true });
}

function scheduleTone({ frequency, endFrequency = frequency, start, duration, volume = 0.12, type = 'sine' }) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const startTime = start ?? ctx.currentTime;

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);
    if (endFrequency !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    }

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.025);
    gain.gain.setValueAtTime(volume, startTime + Math.max(0.025, duration - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    connectOutput(osc, gain);
    osc.start(startTime);
    osc.stop(startTime + duration);
  } catch {
    // Ignore unsupported or interrupted Web Audio operations.
  }
}

export function playPacketHop() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone({ frequency: 440, endFrequency: 660, start: ctx.currentTime, duration: 0.14, volume: 0.18 });
}

export function playPingSuccess() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
    scheduleTone({
      frequency,
      start: now + index * 0.12,
      duration: 0.32,
      volume: 0.22,
      type: 'triangle',
    });
  });
}

export function playPacketDrop() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone({ frequency: 220, endFrequency: 98, start: ctx.currentTime, duration: 0.38, volume: 0.2, type: 'sawtooth' });
}

export function playChirp() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone({ frequency: 700, endFrequency: 1050, start: ctx.currentTime, duration: 0.22, volume: 0.18, type: 'sine' });
}
