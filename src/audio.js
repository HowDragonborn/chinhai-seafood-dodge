// Web Audio API dynamic tension BGM & procedural SFX engine (zero external audio files).

const NOTE_HZ = {
  D2: 73.42,
  Eb2: 77.78,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  Cs3: 138.59,
  D3: 146.83,
  Eb3: 155.56,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  D5: 587.33,
  F5: 698.46,
  A5: 880.0,
  D6: 1174.66,
};

const PHASE_BPM = { 1: 132, 2: 146, 3: 162, 4: 178 };

// 16-step patterns in D Phrygian / Harmonic Minor
const BASS_PATTERNS = {
  1: ['D2', null, 'D2', null, 'D2', null, 'Eb2', null, 'D2', null, 'F2', null, 'G2', null, 'A2', 'Eb2'],
  2: ['D2', 'D2', null, 'D2', 'Eb2', null, 'D2', null, 'F2', null, 'G2', 'F2', 'A2', null, 'Bb2', 'A2'],
  3: ['D2', 'D2', 'Eb2', 'D2', 'D2', 'F2', 'G2', 'D2', 'Bb2', 'A2', 'G2', 'F2', 'A2', 'Cs3', 'D3', 'Eb2'],
  4: ['D2', 'D2', 'D2', 'Eb2', 'D2', 'D2', 'F2', 'D2', 'G2', 'G2', 'Bb2', 'A2', 'Cs3', 'Cs3', 'D3', 'A2'],
};

const ARP_PATTERNS = {
  2: ['D4', null, 'F4', null, 'Eb4', null, 'D4', null, 'A3', null, 'D4', null, 'Bb3', null, 'A3', null],
  3: ['D4', 'A4', 'Bb4', 'A4', 'D4', 'F4', 'Eb4', 'D4', 'G4', 'F4', 'Eb4', 'D4', 'Cs4', 'A3', 'D4', 'Eb4'],
  4: ['D5', 'A4', 'Bb4', 'A4', 'F4', 'D4', 'Eb4', 'D4', 'G4', 'Bb4', 'A4', 'G4', 'Cs4', 'E4', 'A4', 'D5'].map((n) => (n === 'E4' ? 'Eb4' : n)),
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.phase = 1;
    this.bgmPlaying = false;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;

    // Optional Web Audio stream recording hook (only active with ?recAudio=1)
    this._recWanted = false;
    this._recDest = null;
    this._mediaRecorder = null;
    this._recChunks = [];
  }

  enableRecorder() {
    this._recWanted = true;
    this.unlock();
    this._ensureRecorderStarted();
  }

  _ensureRecorderStarted() {
    if (!this._recWanted || this._mediaRecorder || !this.ctx || !this.masterGain) return;
    if (typeof MediaRecorder === 'undefined' || !this.ctx.createMediaStreamDestination) return;
    try {
      this._recDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this._recDest);
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      this._recChunks = [];
      this._mediaRecorder = new MediaRecorder(this._recDest.stream, { mimeType: mime });
      this._mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this._recChunks.push(ev.data);
      };
      this._mediaRecorder.start(100);
    } catch {
      this._mediaRecorder = null;
    }
  }

  async stopAndExportBase64() {
    if (!this._mediaRecorder) return '';
    const rec = this._mediaRecorder;
    return new Promise((resolve) => {
      const finish = () => {
        const blob = new Blob(this._recChunks, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const idx = dataUrl.indexOf(',');
          resolve(idx >= 0 ? dataUrl.slice(idx + 1) : '');
        };
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      };
      if (rec.state === 'inactive') {
        finish();
        return;
      }
      rec.onstop = finish;
      try {
        rec.stop();
      } catch {
        finish();
      }
    });
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.42;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this._createNoiseBuffer(2.4);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._ensureRecorderStarted();
  }

  _createNoiseBuffer(durationSec) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  setPhase(phase) {
    this.phase = Math.max(1, Math.min(4, phase | 0));
  }

  startBgm() {
    this.unlock();
    if (!this.ctx || this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.stepIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.05);
    }
    this.schedulerTimer = window.setInterval(() => this._schedule(), 28);
  }

  stopBgm(fadeSec = 0.25) {
    this.bgmPlaying = false;
    if (this.schedulerTimer) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, Math.max(0.02, fadeSec / 3));
    }
  }

  _schedule() {
    if (!this.bgmPlaying || !this.ctx || this.ctx.state !== 'running') return;
    const lookahead = 0.1;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this._playStep(this.stepIndex, this.nextNoteTime);
      const bpm = PHASE_BPM[this.phase] || 132;
      const sixteenth = 60 / bpm / 4;
      this.nextNoteTime += sixteenth;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  _playStep(globalStep, time) {
    const step = globalStep % 16;
    const bar = Math.floor(globalStep / 16);
    const p = this.phase;

    // 1. Bass ostinato (sawtooth + lowpass)
    const bassNote = BASS_PATTERNS[p][step];
    if (bassNote && NOTE_HZ[bassNote]) {
      const freq = bar === 1 && step >= 12 ? NOTE_HZ[bassNote] * 1.0595 : NOTE_HZ[bassNote];
      this._triggerBass(freq, time, p >= 3 ? 0.11 : 0.15, p >= 3 ? 680 : 480);
    }

    // 2. Taiko / kick + tight snare / hi-hat
    const kickHit =
      step === 0 ||
      step === 4 ||
      step === 8 ||
      step === 12 ||
      (p >= 2 && step === 14) ||
      (p >= 4 && (step === 6 || step === 10));
    if (kickHit) {
      this._triggerTaiko(time, step % 4 === 0 ? 0.52 : 0.34);
    }

    if (step === 4 || step === 12 || (p >= 3 && step === 15)) {
      this._triggerSnare(time, p >= 3 ? 0.24 : 0.17);
    }

    if (p === 1 ? step % 2 === 0 : true) {
      const accent = step % 4 === 2 ? 0.12 : 0.055;
      this._triggerHat(time, p >= 3 ? accent * 1.25 : accent);
    }

    // 3. Shamisen / plucked tension arpeggio (Phase 2+)
    if (p >= 2) {
      const arpSeq = ARP_PATTERNS[p];
      const arpNote = arpSeq[step];
      if (arpNote && NOTE_HZ[arpNote]) {
        const shift = bar === 1 ? 1.05946 : 1; // tense half-step lift on alternate bar
        this._triggerPluck(NOTE_HZ[arpNote] * shift, time, p >= 4 ? 0.11 : 0.13);
      }
    }

    // 4. Urgent string/alarm chord stabs (Phase 3-4)
    if (p >= 3 && (step === 0 || step === 6 || (p === 4 && (step === 10 || step === 14)))) {
      const root = step === 6 || step === 14 ? NOTE_HZ.Eb3 : NOTE_HZ.D3;
      this._triggerStab(root, time, p === 4 ? 0.16 : 0.12);
    }
  }

  _triggerBass(freq, time, dur, cutoff) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.32, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _triggerTaiko(time, vol) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  _triggerSnare(time, vol) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.Q.value = 1.1;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.11);
  }

  _triggerHat(time, vol) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.045);
  }

  _triggerPluck(freq, time, dur) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(320, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _triggerStab(rootFreq, time, vol) {
    [1, 1.1892, 1.4983].forEach((ratio) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(rootFreq * ratio, time);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, time);
      filter.Q.value = 1.4;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol * 0.45, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.16);
    });
  }

  // ===== SFX =====
  playTelegraph(type = 'net') {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (type === 'net') {
      [520, 680].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + idx * 0.065);
        gain.gain.setValueAtTime(0.11, t + idx * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.065 + 0.08);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t + idx * 0.065);
        osc.stop(t + idx * 0.065 + 0.09);
      });
    } else if (type === 'tong') {
      [1320, 1760].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t + idx * 0.05);
        gain.gain.setValueAtTime(0.065, t + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.05 + 0.06);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t + idx * 0.05);
        osc.stop(t + idx * 0.05 + 0.07);
      });
    } else {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.34);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  playSplash(intensity = 0.8) {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + intensity * 700, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.28);
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.32);

    // Bubble plop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
    og.gain.setValueAtTime(0.14 * intensity, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playTongClang() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [1480, 2190, 3120].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.16);
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  playDash() {
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.16);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.22);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.12);
    og.gain.setValueAtTime(0.18, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playNearMiss() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    [NOTE_HZ.A4, NOTE_HZ.D5, NOTE_HZ.A5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.045);
      gain.gain.setValueAtTime(0.18, t + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + i * 0.045);
      osc.stop(t + i * 0.045 + 0.24);
    });
  }

  playCritterScooped() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.2);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playWinFanfare() {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.stopBgm(0.15);
    const t = this.ctx.currentTime;

    // Punch impact boom at t+0.0
    const boom = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(160, t);
    boom.frequency.exponentialRampToValueAtTime(36, t + 0.45);
    bg.gain.setValueAtTime(0.55, t);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    boom.connect(bg);
    bg.connect(this.sfxGain);
    boom.start(t);
    boom.stop(t + 0.55);

    // Heroic brass triumph fanfare
    const chordTimes = [
      { time: t + 0.15, notes: [NOTE_HZ.D4, NOTE_HZ.F4, NOTE_HZ.A4], dur: 0.22 },
      { time: t + 0.36, notes: [NOTE_HZ.D4, NOTE_HZ.G4, NOTE_HZ.Bb4], dur: 0.22 },
      { time: t + 0.58, notes: [NOTE_HZ.D4, NOTE_HZ.A4, NOTE_HZ.D5], dur: 0.24 },
      { time: t + 0.85, notes: [NOTE_HZ.D4, NOTE_HZ.F5, NOTE_HZ.A4, NOTE_HZ.D5, NOTE_HZ.A5], dur: 1.35 },
    ];
    chordTimes.forEach((seg) => {
      seg.notes.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, seg.time);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, seg.time);
        filter.frequency.exponentialRampToValueAtTime(900, seg.time + seg.dur);
        gain.gain.setValueAtTime(0.0001, seg.time);
        gain.gain.linearRampToValueAtTime(0.11, seg.time + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, seg.time + seg.dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(seg.time);
        osc.stop(seg.time + seg.dur + 0.04);
      });
    });
  }

  playLoseCooked() {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.stopBgm(0.1);
    const t = this.ctx.currentTime;

    // 1. Rapid falling whistle
    const fall = this.ctx.createOscillator();
    const fg = this.ctx.createGain();
    fall.type = 'sine';
    fall.frequency.setValueAtTime(920, t);
    fall.frequency.exponentialRampToValueAtTime(160, t + 0.65);
    fg.gain.setValueAtTime(0.24, t);
    fg.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    fall.connect(fg);
    fg.connect(this.sfxGain);
    fall.start(t);
    fall.stop(t + 0.75);

    // 2. 2-second realistic boiling/wok sizzle
    if (this.noiseBuffer) {
      const sizzle = this.ctx.createBufferSource();
      sizzle.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2800, t + 0.55);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, t + 0.55);
      sg.gain.linearRampToValueAtTime(0.26, t + 0.78);
      sg.gain.setValueAtTime(0.22, t + 1.8);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      sizzle.connect(filter);
      filter.connect(sg);
      sg.connect(this.sfxGain);
      sizzle.start(t + 0.55);
      sizzle.stop(t + 2.65);
    }

    // 3. Comedic descending wah-wah trombone + brass gong
    const notes = [
      { f: 293.66, start: t + 1.45, dur: 0.24 },
      { f: 277.18, start: t + 1.72, dur: 0.24 },
      { f: 261.63, start: t + 1.99, dur: 0.26 },
      { f: 233.08, start: t + 2.28, dur: 0.78 },
    ];
    notes.forEach((n, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, n.start);
      if (idx === notes.length - 1) {
        osc.frequency.linearRampToValueAtTime(n.f * 0.87, n.start + n.dur);
      }
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, n.start);
      gain.gain.setValueAtTime(0.0001, n.start);
      gain.gain.linearRampToValueAtTime(0.15, n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, n.start + n.dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(n.start);
      osc.stop(n.start + n.dur + 0.04);
    });

    // Dramatic gong crash
    [110, 146.8, 196, 261.6, 370].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + 1.38);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 2.95);
      gain.gain.setValueAtTime(0.09, t + 1.38);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t + 1.38);
      osc.stop(t + 3.05);
    });
  }
}
