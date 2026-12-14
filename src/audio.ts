// All sound is synthesized live with Web Audio: no audio files, nothing borrowed.
import { chordNotes, Instrument, midiToHz, noteToMidi, Song } from './songs';

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private timer: number | null = null;
  private song: Song | null = null;
  private startTime = 0;
  private nextBeat = 0;
  musicOn = true;
  sfxOn = true;

  /** Must be called from a user gesture (tap). */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applyToggles();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyToggles() {
    if (!this.ctx) return;
    this.musicBus.gain.value = this.musicOn ? 0.55 : 0;
    this.sfxBus.gain.value = this.sfxOn ? 0.9 : 0;
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  // ---------- song playback (backing track) ----------
  /** Starts the backing track so that beat 0 lands at `ctx.currentTime + lead`. Returns that time. */
  startSong(song: Song, lead = 0.6): number {
    this.unlock();
    this.stopSong();
    this.song = song;
    this.startTime = this.now + lead;
    this.nextBeat = 0;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
    return this.startTime;
  }

  stopSong() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.song = null;
  }

  pause() {
    this.ctx?.suspend();
  }
  resume() {
    this.ctx?.resume();
  }

  private schedule() {
    const song = this.song;
    if (!song || !this.ctx) return;
    const spb = 60 / song.bpm;
    const total = song.melody.length;
    while (this.nextBeat <= total && this.startTime + this.nextBeat * spb < this.now + 0.15) {
      const b = this.nextBeat;
      const t = this.startTime + b * spb;
      if (b < total) {
        const bar = Math.floor(b / 4);
        const chord = chordNotes(song.chords[bar % song.chords.length]);
        const inBar = b % 4;
        // soft kick on 1 and 3, shaker on every beat + offbeat, little clap on 2 and 4
        if (inBar % 2 === 0) this.kick(t);
        else this.clap(t);
        this.shaker(t, 0.05);
        this.shaker(t + spb / 2, 0.035);
        // bass
        this.bass(t, midiToHz(chord[0] - 12), spb * (inBar === 0 ? 1.6 : 0.8));
        // chord pad at start of each bar
        if (inBar === 0) chord.forEach((n) => this.pad(t, midiToHz(n + 12), spb * 4));
        // light arpeggio on the "and"
        this.arp(t + spb / 2, midiToHz(chord[(b + 1) % 3] + 24));
      } else {
        // final chord
        chordNotes(song.chords[0]).forEach((n) => this.pad(t, midiToHz(n + 12), 2.5));
      }
      this.nextBeat++;
    }
  }

  private env(t: number, peak: number, attack: number, decay: number, bus: GainNode) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(bus);
    return g;
  }

  private osc(type: OscillatorType, hz: number, t: number, dur: number, out: AudioNode) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  private kick(t: number) {
    const g = this.env(t, 0.5, 0.005, 0.25, this.musicBus);
    const o = this.osc('sine', 120, t, 0.3, g);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.2);
  }

  private clap(t: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx!.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 1.2;
    const g = this.env(t, 0.12, 0.003, 0.12, this.musicBus);
    src.connect(f).connect(g);
    src.start(t, Math.random() * 0.5, 0.2);
  }

  private shaker(t: number, vol: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx!.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = this.env(t, vol, 0.004, 0.05, this.musicBus);
    src.connect(f).connect(g);
    src.start(t, Math.random() * 0.5, 0.08);
  }

  private bass(t: number, hz: number, dur: number) {
    const g = this.env(t, 0.32, 0.01, dur, this.musicBus);
    this.osc('triangle', hz, t, dur, g);
  }

  private pad(t: number, hz: number, dur: number) {
    const f = this.ctx!.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.15);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(this.musicBus);
    this.osc('sawtooth', hz, t, dur, f).detune.value = -6;
    this.osc('sawtooth', hz, t, dur, f).detune.value = 6;
  }

  private arp(t: number, hz: number) {
    const g = this.env(t, 0.05, 0.005, 0.18, this.musicBus);
    this.osc('sine', hz, t, 0.2, g);
  }

  // ---------- melody & sound effects ----------
  /** The melody note: played when the buddy lands on a tile. */
  playNote(note: string, instrument: Instrument, when = this.now) {
    if (!this.ctx) return;
    const hz = midiToHz(noteToMidi(note) + 12);
    const t = when;
    switch (instrument) {
      case 'marimba': {
        const g = this.env(t, 0.5, 0.004, 0.45, this.sfxBus);
        this.osc('sine', hz, t, 0.5, g);
        const g2 = this.env(t, 0.12, 0.002, 0.08, this.sfxBus);
        this.osc('sine', hz * 4, t, 0.1, g2);
        break;
      }
      case 'bell': {
        const g = this.env(t, 0.35, 0.003, 0.9, this.sfxBus);
        this.osc('sine', hz, t, 1, g);
        const g2 = this.env(t, 0.12, 0.003, 0.5, this.sfxBus);
        this.osc('sine', hz * 2.76, t, 0.6, g2);
        break;
      }
      case 'pluck': {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(4000, t);
        f.frequency.exponentialRampToValueAtTime(500, t + 0.3);
        const g = this.env(t, 0.35, 0.003, 0.4, this.sfxBus);
        f.connect(g);
        this.osc('triangle', hz, t, 0.45, f);
        this.osc('square', hz, t, 0.45, f).detune.value = 4;
        break;
      }
      case 'flute': {
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.32, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        g.connect(this.sfxBus);
        const o = this.osc('sine', hz, t, 0.65, g);
        const lfo = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lfo.frequency.value = 5.5;
        lg.gain.value = hz * 0.006;
        lfo.connect(lg).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + 0.7);
        break;
      }
    }
  }

  /** Friendly "boing" when the buddy misses and the cloud catches it. */
  boing() {
    if (!this.ctx) return;
    const t = this.now;
    const g = this.env(t, 0.3, 0.01, 0.5, this.sfxBus);
    const o = this.osc('sine', 220, t, 0.55, g);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.18);
    o.frequency.exponentialRampToValueAtTime(330, t + 0.5);
  }

  sparkle() {
    if (!this.ctx) return;
    const t = this.now;
    [0, 0.06, 0.12].forEach((d, i) => {
      const g = this.env(t + d, 0.15, 0.003, 0.25, this.sfxBus);
      this.osc('sine', 1568 * Math.pow(1.26, i), t + d, 0.3, g);
    });
  }

  pop() {
    if (!this.ctx) return;
    const t = this.now;
    const g = this.env(t, 0.3, 0.003, 0.12, this.sfxBus);
    const o = this.osc('sine', 500, t, 0.15, g);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.08);
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.now + 0.05;
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.playNote(n.replace(/\d/, (d) => String(+d - 1)), 'bell', t + i * 0.14));
    ['E5', 'G5', 'C6'].forEach((n) => this.playNote(n.replace(/\d/, (d) => String(+d - 1)), 'marimba', t + 0.6));
  }
}

export const audio = new AudioEngine();
