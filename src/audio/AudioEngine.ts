// Web Audio synthesiser for VELUM: a small step-sequencer for the original
// soundtrack, synthesised percussion, a generated reverb and all game SFX.
// No external audio file is ever loaded.

import { TrackDef, trackFor } from './tracks';

export type SfxName =
  | 'jump'
  | 'double'
  | 'dash'
  | 'land'
  | 'shard'
  | 'death'
  | 'gravityUp'
  | 'gravityDown'
  | 'phase'
  | 'phaseBlocked'
  | 'checkpoint'
  | 'bloom'
  | 'finish'
  | 'ui'
  | 'uiHover'
  | 'back'
  | 'start'
  | 'unlock'
  | 'medal'
  | 'miss'
  | 'rewrite'
  | 'erase'
  | 'echo'
  | 'bossHit'
  | 'bossDown';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private delay: DelayNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicVolume = 0.65;
  private sfxVolume = 0.8;
  private musicDuck = 1;
  private paused = false;

  private track: TrackDef | null = null;
  private step = 0;
  private bar = 0;
  private nextStepTime = 0;
  private timer: number | null = null;
  private readonly lookahead = 0.14;

  get ready(): boolean {
    return this.ctx !== null;
  }

  get contextState(): string {
    return this.ctx?.state ?? 'uninitialised';
  }

  /** Must be called from a user gesture. Safe to call many times. */
  async ensure(): Promise<boolean> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          /* ignore */
        }
      }
      return true;
    }
    const Ctor: typeof AudioContext | undefined =
      typeof window !== 'undefined'
        ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctor) return false;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;
      this.buildGraph(ctx);
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          /* the browser may need a second gesture */
        }
      }
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  private buildGraph(ctx: AudioContext): void {
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicTarget();
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.master);

    // Generated reverb impulse (no external file).
    const rate = ctx.sampleRate;
    const seconds = 2.4;
    const impulse = ctx.createBuffer(2, Math.floor(rate * seconds), rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
      }
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.24;
    this.reverb.connect(wet);
    wet.connect(this.musicBus);

    // Tempo-synced feedback delay for lead and arp.
    this.delay = ctx.createDelay(1.5);
    this.delay.delayTime.value = 0.32;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2100;
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.2;
    this.delaySend.connect(this.delay);
    this.delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(this.delay);
    tone.connect(this.musicBus);

    this.noiseBuffer = ctx.createBuffer(1, rate * 2, rate);
    const nd = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  private musicTarget(): number {
    return this.musicVolume * (this.paused ? 0 : 1) * this.musicDuck * 0.9;
  }

  private applyGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicBus?.gain.setTargetAtTime(this.musicTarget(), now, 0.04);
    this.sfxBus?.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
  }

  setMusicVolume(v: number): void {
    this.musicVolume = clamp01(v);
    this.applyGains();
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = clamp01(v);
    this.applyGains();
  }

  setDuck(factor: number): void {
    this.musicDuck = Math.max(0, Math.min(1, factor));
    this.applyGains();
  }

  applySettings(music: number, sfx: number): void {
    this.musicVolume = clamp01(music);
    this.sfxVolume = clamp01(sfx);
    this.applyGains();
  }

  // ──────────────────────────────────────────────────────── transport

  playMusic(trackId: string, restart = false): void {
    const def = trackFor(trackId);
    if (!this.ctx) {
      this.track = def;
      return;
    }
    if (this.track?.id === def.id && !restart) {
      if (this.timer === null) this.startScheduler();
      return;
    }
    this.track = def;
    this.step = 0;
    this.bar = 0;
    if (this.delay) {
      const stepDur = 60 / def.bpm / 4;
      this.delay.delayTime.setValueAtTime(Math.min(1.4, stepDur * 3), this.ctx.currentTime);
    }
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.startScheduler();
  }

  private startScheduler(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.schedulerTick(), 25);
  }

  private stopScheduler(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  pause(): void {
    this.paused = true;
    this.applyGains();
  }

  resume(): void {
    this.paused = false;
    if (this.ctx) this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.06);
    this.applyGains();
  }

  stopMusic(): void {
    this.stopScheduler();
    this.track = null;
  }

  introduceSilence(): void {
    this.paused = false;
    this.musicDuck = 1;
    this.applyGains();
  }

  private schedulerTick(): void {
    const ctx = this.ctx;
    const track = this.track;
    if (!ctx || !track || this.paused) return;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / track.bpm / 4;
    // If the tab slept for too long, jump back to "now" instead of bursting notes.
    if (this.nextStepTime < ctx.currentTime - 0.25) this.nextStepTime = ctx.currentTime + 0.05;
    let guard = 0;
    while (this.nextStepTime < ctx.currentTime + this.lookahead && guard++ < 32) {
      const swingOffset = this.step % 2 === 1 ? (track.swing ?? 0) * stepDur * 0.5 : 0;
      this.scheduleStep(track, this.step, this.bar, this.nextStepTime + swingOffset, stepDur);
      this.nextStepTime += stepDur;
      this.step++;
      if (this.step >= 16) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  // ──────────────────────────────────────────────────────── instruments

  private connectOut(node: AudioNode, time: number, reverb = 0, delay = 0): void {
    if (this.musicBus) node.connect(this.musicBus);
    if (reverb > 0 && this.reverb) {
      const send = this.ctx!.createGain();
      send.gain.value = reverb;
      node.connect(send);
      send.connect(this.reverb);
    }
    if (delay > 0 && this.delaySend) {
      const send = this.ctx!.createGain();
      send.gain.value = delay;
      node.connect(send);
      send.connect(this.delaySend);
    }
    void time;
  }

  private tone(
    midi: number,
    time: number,
    dur: number,
    wave: OscillatorType,
    vol: number,
    opts: { attack?: number; release?: number; cutoff?: number; detune?: number; reverb?: number; delay?: number; bus?: AudioNode; pan?: number } = {},
  ): void {
    const ctx = this.ctx!;
    if (vol <= 0.0001) return;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToHz(midi), time);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, time);
    const gain = ctx.createGain();
    const attack = opts.attack ?? 0.008;
    const release = opts.release ?? 0.08;
    const sustain = Math.max(0.0001, dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + attack);
    gain.gain.setValueAtTime(vol * 0.82, time + Math.max(attack, sustain * 0.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + sustain + release);
    osc.connect(gain);
    if (opts.cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.cutoff, time);
      filter.Q.value = 0.6;
      gain.connect(filter);
      if (opts.bus) filter.connect(opts.bus);
      else this.musicOut(filter, opts.reverb ?? 0, opts.delay ?? 0);
    } else if (opts.bus) {
      gain.connect(opts.bus);
    } else {
      this.musicOut(gain, opts.reverb ?? 0, opts.delay ?? 0);
    }
    osc.start(time);
    osc.stop(time + sustain + release + 0.03);
  }

  private musicOut(node: AudioNode, reverb: number, delay: number): void {
    if (this.musicBus) node.connect(this.musicBus);
    if (reverb > 0 && this.reverb) {
      const send = this.ctx!.createGain();
      send.gain.value = reverb;
      node.connect(send);
      send.connect(this.reverb);
    }
    if (delay > 0 && this.delaySend) {
      const send = this.ctx!.createGain();
      send.gain.value = delay;
      node.connect(send);
      send.connect(this.delaySend);
    }
  }

  private noiseHit(time: number, dur: number, vol: number, filterType: BiquadFilterType, freq: number, q = 0.8, bus?: AudioNode, busGain?: GainNode): void {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, vol), time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus ?? this.musicBus ?? ctx.destination);
    if (busGain) gain.connect(busGain);
    src.start(time, Math.random() * 1.5);
    src.stop(time + dur + 0.02);
  }

  private kick(time: number, vol: number, from = 150, to = 44): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(time);
    osc.stop(time + 0.27);
  }

  private snare(time: number, vol: number): void {
    const ctx = this.ctx!;
    this.noiseHit(time, 0.15, vol, 'bandpass', 1900, 0.7, this.musicBus!);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, time);
    osc.frequency.exponentialRampToValueAtTime(120, time + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.55, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(time);
    osc.stop(time + 0.13);
  }

  private hat(time: number, vol: number, open = false): void {
    this.noiseHit(time, open ? 0.16 : 0.035, vol, 'highpass', 7200, 0.7, this.musicBus!);
  }

  private tick(time: number, vol: number, freq: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  private scheduleStep(track: TrackDef, step: number, bar: number, time: number, stepDur: number): void {
    const chordIndex = bar % track.progression.length;
    const chord = track.progression[chordIndex];
    const nextChord = track.progression[(chordIndex + 1) % track.progression.length];
    const chordTones = [0, chord.minor ? 3 : 4, 7, 12];
    const loopPos = bar % 8;
    const lift = loopPos >= 4 ? 0 : 0; // reserved for future variation

    // Pad chord at each bar start.
    if (step === 0) {
      const length = stepDur * 16;
      const cutoff = 450 + track.brightness * 1500;
      const notes = [0, chord.minor ? 3 : 4, 7];
      for (let i = 0; i < notes.length; i++) {
        const midi = track.root + chord.deg + notes[i];
        this.tone(midi, time, length * 0.94, track.padWave, track.padVolume * (i === 0 ? 1 : 0.72), {
          attack: 0.35,
          release: 0.6,
          cutoff,
          detune: (i - 1) * 5,
          reverb: 0.3,
        });
      }
    }

    // Bass.
    const b = track.bass[step];
    if (b !== null) {
      const midi = track.root - 12 + chord.deg + b;
      this.tone(midi, time, stepDur * (b === 7 ? 1.6 : 1.25), track.bassWave, step === 0 || step === 8 ? 0.2 : 0.15, {
        attack: 0.006,
        release: 0.06,
        cutoff: 420 + track.brightness * 500,
      });
    }

    // Lead.
    const l = track.lead[step];
    if (l !== null) {
      const idx = ((l % track.scale.length) + track.scale.length) % track.scale.length;
      const midi = track.root + track.leadOctave * 12 + track.scale[idx] + lift;
      const bright = loopPos >= 4;
      this.tone(midi, time, stepDur * (bright ? 1.5 : 1.15), track.leadWave, track.leadVolume, {
        attack: 0.01,
        release: 0.12,
        cutoff: 1600 + track.brightness * 3400,
        reverb: 0.22,
        delay: 0.26,
      });
      // Soft octave shimmer on the second half of each 8-bar phrase.
      if (bright && step % 4 === 0) {
        this.tone(midi + 12, time, stepDur * 0.9, 'sine', track.leadVolume * 0.28, { attack: 0.01, release: 0.12, reverb: 0.3, delay: 0.2 });
      }
    }

    // Arpeggio.
    const a = track.arp[step];
    if (a !== null) {
      const oct = a >= 4 ? 12 : 0;
      const midi = track.root + 12 + chord.deg + chordTones[a % 4] + oct + (loopPos >= 4 ? 12 : 0) * 0;
      this.tone(midi, time, stepDur * 0.75, track.arpWave, track.arpVolume, {
        attack: 0.004,
        release: 0.09,
        reverb: 0.2,
        delay: 0.3,
      });
    }

    // Drums.
    switch (track.drums) {
      case 'dawn':
        if (step === 0 || step === 8) this.kick(time, 0.32, 130, 46);
        if (step === 4 || step === 12) this.noiseHit(time, 0.08, 0.09, 'bandpass', 2600, 0.6, this.musicBus!);
        if (step % 2 === 0) this.hat(time, step % 4 === 2 ? 0.035 : 0.022);
        if (bar % 4 === 3 && step === 14) this.noiseHit(time, 0.06, 0.07, 'bandpass', 3200, 0.7, this.musicBus!);
        break;
      case 'garden':
        if (step === 0 || step === 6 || step === 8) this.kick(time, 0.3, 120, 48);
        if (step === 4 || step === 12) this.tick(time, 0.09, 880);
        if (step % 2 === 1) this.hat(time, 0.03);
        if (step === 14 && bar % 2 === 1) this.snare(time, 0.06);
        break;
      case 'library':
        if (step === 0 || step === 8) this.kick(time, 0.24, 105, 52);
        if (step === 4 || step === 12) this.noiseHit(time, 0.07, 0.07, 'bandpass', 2100, 1.2, this.musicBus!);
        if (step % 4 === 2) this.hat(time, 0.035);
        if (step % 8 === 6) this.tick(time, 0.05, 1200);
        break;
      case 'clock':
        if (step === 0 || step === 8 || (step === 6 && bar % 2 === 1)) this.kick(time, 0.33, 140, 45);
        if (step === 4 || step === 12) this.snare(time, 0.11);
        if (step % 2 === 0) this.hat(time, step % 4 === 2 ? 0.045 : 0.026);
        this.tick(time, step % 2 === 0 ? 0.045 : 0.032, step % 2 === 0 ? 1480 : 1180);
        break;
      case 'zenith':
        if (step === 0 || step === 6 || step === 8 || step === 11) this.kick(time, 0.4, 155, 42);
        if (step === 4 || step === 12) this.snare(time, 0.14);
        if (step % 2 === 0) this.hat(time, step % 4 === 2 ? 0.055 : 0.032);
        if (bar % 4 === 3 && step >= 12) this.tom(time, 0.1 + (step - 12) * 0.012, 130 - (step - 12) * 12);
        break;
      case 'menu':
        if (step === 8) this.tick(time, 0.025, 1320);
        if (step === 0) this.noiseHit(time, 0.2, 0.02, 'bandpass', 2400, 0.6, this.musicBus!);
        break;
      case 'theatre': {
        // Stage curtain: soft timpani-like kicks, brushed snare, wooden ticks.
        if (step === 0 || step === 8 || (step === 6 && bar % 2 === 1)) this.kick(time, 0.3, 128, 46);
        if (step === 4 || step === 12) this.snare(time, step === 12 ? 0.07 : 0.05);
        if (step % 2 === 0) this.tick(time, step % 4 === 2 ? 0.04 : 0.026, step % 8 === 0 ? 1240 : 1560);
        if (step % 4 === 1) this.hat(time, 0.022);
        if (bar % 4 === 3 && step >= 12) this.tom(time, 0.08 + (step - 12) * 0.01, 132 - (step - 12) * 10);
        break;
      }
      case 'boss': {
        // Eight-bar phrase: 0-1 statement, 2-3 answer, 4-5 montée, 6-7 sommet, bar 8 = transition fill.
        const phrase = bar % 8;
        const lift = phrase >= 4 && phrase <= 6;
        const summit = phrase === 6 || phrase === 7;
        // Kick pattern grows with the phrase.
        if (step === 0 || step === 8) this.kick(time, summit ? 0.42 : 0.36, 150, 42);
        if (step === 4 || step === 12) this.snare(time, lift ? 0.13 : 0.1);
        if (summit && (step === 2 || step === 6 || step === 10 || step === 14)) this.kick(time, 0.24, 135, 46);
        if (lift && step % 2 === 0) this.hat(time, step % 4 === 2 ? 0.05 : 0.032);
        if (!lift && step % 2 === 1) this.hat(time, 0.026);
        if (phrase === 4 && step % 4 === 0) this.tom(time, 0.08, 150);
        if (phrase === 5 && step % 2 === 0 && step >= 8) this.snare(time, 0.045 + (step - 8) * 0.008);
        if (phrase === 7 && step >= 12) this.tom(time, 0.11 + (step - 12) * 0.014, 140 - (step - 12) * 14);
        // Transition fill: riser into the next phrase.
        if (step === 0) this.noiseHit(time, 0.32, phrase === 7 ? 0.1 : 0.045, 'bandpass', phrase === 7 ? 700 : 1800, 0.8, this.musicBus!);
        if (lift) this.tick(time, step % 2 === 0 ? 0.03 : 0.02, 1000 + (phrase - 4) * 160 + step * 12);
        // Extra lead an octave up during the climb and the summit.
        if (lift && step % 4 === 0) {
          const l2 = track.lead[step];
          if (l2 !== null) {
            const idx2 = ((l2 % track.scale.length) + track.scale.length) % track.scale.length;
            this.tone(track.root + (track.leadOctave + 1) * 12 + track.scale[idx2], time, stepDur * 0.9, 'sine', track.leadVolume * 0.34, { attack: 0.01, release: 0.12, reverb: 0.3, delay: 0.22 });
          }
        }
        break;
      }
    }
    void nextChord;
  }

  private tom(time: number, vol: number, freq: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.55), time + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
    osc.connect(g);
    g.connect(this.musicBus!);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  // ──────────────────────────────────────────────────────── SFX

  playSfx(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.004;
    switch (name) {
      case 'jump':
        this.sfxSweep(t, 420, 760, 0.13, 'triangle', 0.22);
        break;
      case 'double':
        this.sfxSweep(t, 640, 1040, 0.15, 'sine', 0.2);
        this.sfxSweep(t + 0.02, 1280, 1560, 0.11, 'sine', 0.08);
        break;
      case 'dash':
        this.sfxNoise(t, 0.2, 0.16, 'bandpass', 900, 2.2, 2600);
        this.sfxSweep(t, 300, 120, 0.18, 'sawtooth', 0.08);
        break;
      case 'land':
        this.sfxSweep(t, 150, 70, 0.09, 'sine', 0.16);
        break;
      case 'shard':
        [1318.5, 1661.2, 2217.5].forEach((f, i) => this.sfxTone(t + i * 0.055, f, 0.26, 'sine', 0.16));
        this.sfxTone(t + 0.16, 2637, 0.4, 'triangle', 0.07);
        break;
      case 'death':
        this.sfxSweep(t, 360, 75, 0.34, 'sawtooth', 0.16);
        this.sfxNoise(t, 0.28, 0.14, 'lowpass', 900, 0.7);
        break;
      case 'gravityUp':
        this.sfxSweep(t, 160, 760, 0.34, 'sine', 0.15);
        this.sfxSweep(t + 0.04, 240, 1140, 0.3, 'triangle', 0.06);
        break;
      case 'gravityDown':
        this.sfxSweep(t, 760, 160, 0.34, 'sine', 0.15);
        break;
      case 'phase':
        this.sfxTone(t, 880, 0.12, 'triangle', 0.12);
        this.sfxTone(t + 0.07, 1318.5, 0.2, 'sine', 0.12);
        break;
      case 'phaseBlocked':
        this.sfxSweep(t, 180, 140, 0.12, 'square', 0.06);
        break;
      case 'checkpoint':
        this.sfxTone(t, 659.3, 0.3, 'sine', 0.12);
        this.sfxTone(t + 0.12, 987.8, 0.45, 'triangle', 0.1);
        break;
      case 'bloom':
        this.sfxSweep(t, 280, 980, 0.22, 'sine', 0.2);
        this.sfxTone(t + 0.05, 1480, 0.2, 'triangle', 0.06);
        break;
      case 'finish':
        [392, 523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.sfxTone(t + i * 0.085, f, 0.55, 'triangle', 0.13));
        this.sfxTone(t + 0.5, 1568, 0.9, 'sine', 0.08);
        this.sfxNoise(t + 0.45, 0.6, 0.05, 'highpass', 5000, 0.6);
        break;
      case 'ui':
        this.sfxSweep(t, 540, 660, 0.05, 'sine', 0.1);
        break;
      case 'uiHover':
        this.sfxSweep(t, 760, 820, 0.035, 'sine', 0.035);
        break;
      case 'back':
        this.sfxSweep(t, 520, 360, 0.08, 'sine', 0.09);
        break;
      case 'start':
        this.sfxSweep(t, 260, 520, 0.16, 'triangle', 0.14);
        this.sfxTone(t + 0.12, 784, 0.35, 'sine', 0.12);
        break;
      case 'unlock':
        [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => this.sfxTone(t + i * 0.07, f, 0.5, 'triangle', 0.12));
        break;
      case 'medal':
        this.sfxTone(t, 1760, 0.3, 'sine', 0.12);
        this.sfxTone(t + 0.1, 2217.5, 0.45, 'triangle', 0.11);
        this.sfxNoise(t, 0.18, 0.05, 'highpass', 6000, 0.7);
        break;
      case 'miss':
        this.sfxSweep(t, 320, 220, 0.1, 'triangle', 0.07);
        break;
      case 'rewrite':
        this.sfxSweep(t, 900, 300, 0.2, 'triangle', 0.16);
        this.sfxNoise(t, 0.16, 0.08, 'bandpass', 1400, 1.6, 500);
        break;
      case 'erase':
        this.sfxNoise(t + 0.04, 0.3, 0.1, 'lowpass', 1800, 0.8, 300);
        this.sfxTone(t + 0.06, 587.3, 0.3, 'sine', 0.09);
        break;
      case 'echo':
        this.sfxTone(t, 880, 0.34, 'sine', 0.12);
        this.sfxTone(t + 0.09, 1318.5, 0.5, 'triangle', 0.09);
        this.sfxNoise(t, 0.25, 0.04, 'highpass', 5200, 0.6);
        break;
      case 'bossHit':
        this.sfxSweep(t, 420, 90, 0.35, 'sawtooth', 0.2);
        this.sfxNoise(t, 0.3, 0.14, 'lowpass', 1600, 0.7);
        this.sfxTone(t + 0.05, 1046.5, 0.4, 'triangle', 0.1);
        break;
      case 'bossDown':
        [261.6, 329.6, 392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => this.sfxTone(t + i * 0.09, f, 0.7, 'triangle', 0.13));
        this.sfxNoise(t + 0.5, 0.9, 0.06, 'highpass', 4200, 0.6);
        break;
    }
  }

  private sfxTone(time: number, freq: number, dur: number, wave: OscillatorType, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.sfxBus!);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private sfxSweep(time: number, from: number, to: number, dur: number, wave: OscillatorType, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, from), time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.sfxBus!);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  private sfxNoise(time: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q: number, sweepTo?: number): void {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, time);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), time + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus!);
    src.start(time, Math.random());
    src.stop(time + dur + 0.03);
  }

  dispose(): void {
    this.stopScheduler();
    this.track = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
