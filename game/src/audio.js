// NOVA SALVAGE — 100% synthesised WebAudio sound.
// No audio files, no network: every effect is an oscillator or a burst of
// filtered noise, and the music is a tiny procedural loop of bass + arp
// notes scheduled ahead of the playhead. Safe to construct before any
// user gesture: the context stays suspended until the first input.
const NOTE = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0,
  B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0,
  C5: 523.25, E5: 659.25, G5: 783.99, A5: 880.0,
};

// A moody minor loop: bass walks the roots, the arp sparkles above it.
const BASS_LINE = ['C3', 'C3', 'A3', 'A3', 'F3', 'F3', 'G3', 'G3'];
const ARP_LINE = ['C4', 'E4', 'G4', 'C5', 'A4', 'C5', 'E5', 'G5',
  'F4', 'A4', 'C5', 'E5', 'G4', 'B3', 'D4', 'G4'];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let stepIndex = 0;
  let nextNoteTime = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.14;
      musicGain.connect(master);
    } catch (err) {
      return false;
    }
    return true;
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo, when) {
    if (!ensure() || muted) return;
    const t0 = when || ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, when) {
    if (!ensure() || muted) return;
    const t0 = when || ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function scheduleMusic() {
    if (!ctx || muted) return;
    const stepDur = 0.22;
    while (nextNoteTime < ctx.currentTime + 0.35) {
      const i = stepIndex % 16;
      const bar = Math.floor(stepIndex / 16) % BASS_LINE.length;
      if (i % 2 === 0) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.value = NOTE[BASS_LINE[bar]];
        bg.gain.setValueAtTime(0.5, nextNoteTime);
        bg.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + stepDur * 1.8);
        bass.connect(bg);
        bg.connect(musicGain);
        bass.start(nextNoteTime);
        bass.stop(nextNoteTime + stepDur * 1.9);
      }
      const arp = ctx.createOscillator();
      const ag = ctx.createGain();
      arp.type = 'square';
      arp.frequency.value = NOTE[ARP_LINE[i]];
      ag.gain.setValueAtTime(0.16, nextNoteTime);
      ag.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + stepDur * 0.9);
      arp.connect(ag);
      ag.connect(musicGain);
      arp.start(nextNoteTime);
      arp.stop(nextNoteTime + stepDur);
      stepIndex += 1;
      nextNoteTime += stepDur;
    }
  }

  return {
    resume,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },
    startMusic() {
      if (!ensure()) return;
      resume();
      if (musicTimer) return;
      nextNoteTime = ctx.currentTime + 0.05;
      musicTimer = window.setInterval(scheduleMusic, 90);
    },
    stopMusic() {
      if (musicTimer) { window.clearInterval(musicTimer); musicTimer = null; }
    },
    laser() { tone(880, 0.09, 'square', 0.10, 220); },
    rail() { tone(1400, 0.16, 'sawtooth', 0.12, 180); },
    explosion(big) {
      noise(big ? 0.55 : 0.28, big ? 0.5 : 0.28, big ? 900 : 1600);
      tone(big ? 120 : 160, big ? 0.5 : 0.25, 'sine', 0.35, 40);
    },
    pickup(comboTier) {
      const base = 520 + Math.min(comboTier, 8) * 60;
      tone(base, 0.08, 'sine', 0.16);
      tone(base * 1.5, 0.1, 'sine', 0.12, null, ctx ? ctx.currentTime + 0.05 : 0);
    },
    powerup() {
      tone(392, 0.1, 'triangle', 0.18);
      tone(523, 0.1, 'triangle', 0.18, null, ctx ? ctx.currentTime + 0.09 : 0);
      tone(784, 0.18, 'triangle', 0.18, null, ctx ? ctx.currentTime + 0.18 : 0);
    },
    hit() {
      noise(0.2, 0.35, 700);
      tone(220, 0.3, 'sawtooth', 0.22, 55);
    },
    bomb() {
      noise(0.9, 0.5, 500);
      tone(90, 0.8, 'sine', 0.4, 28);
    },
    bossAlarm() {
      tone(196, 0.28, 'sawtooth', 0.2, 185);
      tone(196, 0.28, 'sawtooth', 0.2, 185, ctx ? ctx.currentTime + 0.32 : 0);
    },
    graze() { tone(1200, 0.05, 'sine', 0.07, 1600); },
    waveClear() {
      tone(523, 0.12, 'triangle', 0.16);
      tone(659, 0.12, 'triangle', 0.16, null, ctx ? ctx.currentTime + 0.11 : 0);
      tone(784, 0.22, 'triangle', 0.16, null, ctx ? ctx.currentTime + 0.22 : 0);
    },
    gameOver() {
      tone(330, 0.4, 'triangle', 0.2, 165);
      tone(220, 0.7, 'triangle', 0.2, 110, ctx ? ctx.currentTime + 0.4 : 0);
    },
  };
}
