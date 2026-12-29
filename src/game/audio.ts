/**
 * Procedural Web Audio API sound engine for Cinco Noches con Bruno.
 * Synthesizes office hum, fan whir, doors, lights, cameras, footsteps,
 * Bruno's laugh, kitchen pans, Rocco's sprint/banging, Toreador music box,
 * nose honk, 6 AM bells & cheer, and multi-layer jumpscare screech.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private ambientNodes: { stop: () => void } | null = null;
  private lightBuzzNodes: { stop: () => void } | null = null;
  private musicBoxTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ensureReady(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    if (!this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  public startOfficeAmbience(): void {
    this.stopOfficeAmbience();
    const ready = this.ensureReady();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, out } = ready;

    // Low eerie electrical drone
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 115;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.055;
    osc.connect(droneFilter).connect(droneGain).connect(out);
    osc.start();

    // Desk fan steady filtered noise
    const fan = ctx.createBufferSource();
    fan.buffer = this.noiseBuffer;
    fan.loop = true;
    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 260;
    fanFilter.Q.value = 0.8;
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.045;
    fan.connect(fanFilter).connect(fanGain).connect(out);
    fan.start();

    this.ambientNodes = {
      stop: () => {
        try {
          osc.stop();
          fan.stop();
          osc.disconnect();
          fan.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  public stopOfficeAmbience(): void {
    if (this.ambientNodes) {
      this.ambientNodes.stop();
      this.ambientNodes = null;
    }
  }

  public setLightBuzz(active: boolean): void {
    if (!active) {
      if (this.lightBuzzNodes) {
        this.lightBuzzNodes.stop();
        this.lightBuzzNodes = null;
      }
      return;
    }
    if (this.lightBuzzNodes) return;
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 120;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 2;
    const gain = ctx.createGain();
    gain.gain.value = 0.032;
    osc.connect(filter).connect(gain).connect(out);
    osc.start();

    this.lightBuzzNodes = {
      stop: () => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      },
    };
  }

  public playDoorSlam(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Deep hydraulic impact thud
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.6, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.35);

    // Metallic clank burst
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(850, now);
      f.frequency.exponentialRampToValueAtTime(220, now + 0.2);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      n.connect(f).connect(ng).connect(out);
      n.start(now);
      n.stop(now + 0.26);
    }
  }

  public playButtonError(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.setValueAtTime(74, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playMonitorFlip(opening: boolean): void {
    const ready = this.ensureReady();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(opening ? 350 : 1200, now);
    f.frequency.exponentialRampToValueAtTime(opening ? 1300 : 280, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    n.connect(f).connect(g).connect(out);
    n.start(now);
    n.stop(now + 0.18);
  }

  public playCameraBlip(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1040, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playStaticBurst(duration = 0.25): void {
    const ready = this.ensureReady();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    n.connect(f).connect(g).connect(out);
    n.start(now);
    n.stop(now + duration + 0.02);
  }

  public playWindowScare(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const freqs = [185, 247, 311, 466];
    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.65);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(filter).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.75);
    });
  }

  public playFootsteps(count = 3, fast = false): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const step = fast ? 0.14 : 0.34;
    for (let i = 0; i < count; i++) {
      const t = ctx.currentTime + i * step;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fast ? 110 : 88, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(fast ? 0.34 : 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  public playRoccoSprintFootsteps(durationSec = 2.4): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const steps = 9;
    const stepInterval = (durationSec - 0.15) / steps;

    for (let i = 0; i < steps; i++) {
      const progress = i / (steps - 1);
      const t = ctx.currentTime + i * stepInterval;
      // Alternating heavy stride slight pitch variation + crescendo as Rocco nears the left door
      const isRight = i % 2 === 0;
      const vol = 0.14 + Math.pow(progress, 1.35) * 0.56;

      // Deep tile-pounding bass thud
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(isRight ? 116 : 104, t);
      thud.frequency.exponentialRampToValueAtTime(26, t + 0.14);
      const thudGain = ctx.createGain();
      thudGain.gain.setValueAtTime(vol, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      thud.connect(thudGain).connect(out);
      thud.start(t);
      thud.stop(t + 0.17);

      // Metallic endo-foot clank / hook rattle rising sharply as he gets close
      if (this.noiseBuffer) {
        const clank = ctx.createBufferSource();
        clank.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.2;
        bp.frequency.setValueAtTime(isRight ? 620 : 880, t);
        bp.frequency.exponentialRampToValueAtTime(240, t + 0.1);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(vol * 0.58, t);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        clank.connect(bp).connect(cg).connect(out);
        clank.start(t);
        clank.stop(t + 0.13);
      }
    }
  }

  public playBrunoLaugh(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const syllables = [132, 118, 126, 108, 96];
    syllables.forEach((f, idx) => {
      const t = ctx.currentTime + idx * 0.23;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.75, t + 0.17);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(filter).connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playKitchenClatter(): void {
    const ready = this.ensureReady();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, out } = ready;
    for (let i = 0; i < 4; i++) {
      const t = ctx.currentTime + i * (0.12 + Math.random() * 0.14);
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(920 + Math.random() * 680, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.17);
    }
  }

  public playDoorBang(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    for (let i = 0; i < 4; i++) {
      const t = ctx.currentTime + i * 0.22;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(26, t + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  public playNoseHonk(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPowerDown(): void {
    this.stopOfficeAmbience();
    this.setLightBuzz(false);
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 2.2);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(600, now);
    f.frequency.exponentialRampToValueAtTime(60, now + 2.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
    osc.connect(f).connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 2.35);
  }

  public startMusicBox(): void {
    this.stopMusicBox();
    // Haunting Toreador March music box motif
    const melody = [
      392, 440, 392, 330, 330, 330, 392, 440, 392, 330, 293.66, 261.63,
      293.66, 330, 293.66, 246.94, 246.94, 246.94, 293.66, 330, 392, 330, 261.63,
    ];
    let idx = 0;
    const playNote = () => {
      const ready = this.ensureReady();
      if (!ready) return;
      const { ctx, out } = ready;
      const now = ctx.currentTime;
      const freq = melody[idx % melody.length];
      idx += 1;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.value = freq * 2.005;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      const og = ctx.createGain();
      og.gain.setValueAtTime(0.06, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(g).connect(out);
      overtone.connect(og).connect(out);
      osc.start(now);
      overtone.start(now);
      osc.stop(now + 0.54);
      overtone.stop(now + 0.28);
    };

    playNote();
    this.musicBoxTimer = window.setInterval(playNote, 470);
  }

  public stopMusicBox(): void {
    if (this.musicBoxTimer !== null) {
      window.clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
  }

  private makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 2048;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  public playJumpscare(): void {
    this.stopOfficeAmbience();
    this.setLightBuzz(false);
    this.stopMusicBox();
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = 1.6;

    // Master limiter + harsh overdrive bus for massive horror shriek without digital clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, now);
    compressor.knee.setValueAtTime(6, now);
    compressor.ratio.setValueAtTime(14, now);
    compressor.attack.setValueAtTime(0.002, now);
    compressor.release.setValueAtTime(0.18, now);

    const busGain = ctx.createGain();
    busGain.gain.setValueAtTime(0.01, now);
    busGain.gain.linearRampToValueAtTime(0.95, now + 0.015);
    busGain.gain.setValueAtTime(0.92, now + 0.95);
    busGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.05);

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.makeDistortionCurve(42);
    shaper.oversample = '4x';

    shaper.connect(compressor).connect(busGain).connect(out);

    // 1. Massive chest-slam sub-bass drop (hits hard straight into the speakers)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(155, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(1.15, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    subOsc.connect(subGain).connect(compressor);
    subOsc.start(now);
    subOsc.stop(now + 0.5);

    // 2. Guttural mechanical throat roar (low FM sawtooth straight through overdrive)
    const growl = ctx.createOscillator();
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(108, now);
    growl.frequency.linearRampToValueAtTime(76, now + dur);
    const growlMod = ctx.createOscillator();
    growlMod.type = 'square';
    growlMod.frequency.value = 43;
    const growlModGain = ctx.createGain();
    growlModGain.gain.value = 62;
    growlMod.connect(growlModGain).connect(growl.frequency);
    const growlGain = ctx.createGain();
    growlGain.gain.setValueAtTime(0.65, now);
    growlGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    growl.connect(growlGain).connect(shaper);
    growl.start(now);
    growlMod.start(now);
    growl.stop(now + dur + 0.04);
    growlMod.stop(now + dur + 0.04);

    // 3. Classic dissonant animatronic shriek cluster (heavy FM rasp + pitch tear)
    const voices = [
      { start: 310, end: 520, modFreq: 52, modDepth: 190, type: 'sawtooth' as OscillatorType, gain: 0.42 },
      { start: 465, end: 365, modFreq: 67, modDepth: 230, type: 'sawtooth' as OscillatorType, gain: 0.38 },
      { start: 785, end: 1120, modFreq: 41, modDepth: 280, type: 'square' as OscillatorType, gain: 0.34 },
      { start: 1380, end: 940, modFreq: 59, modDepth: 360, type: 'sawtooth' as OscillatorType, gain: 0.28 },
      { start: 2140, end: 1580, modFreq: 38, modDepth: 420, type: 'sawtooth' as OscillatorType, gain: 0.22 },
    ];

    voices.forEach((v) => {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.setValueAtTime(v.start, now);
      osc.frequency.exponentialRampToValueAtTime(v.end, now + dur * 0.9);

      const lfo = ctx.createOscillator();
      lfo.type = 'sawtooth';
      lfo.frequency.value = v.modFreq;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = v.modDepth;
      lfo.connect(lfoGain).connect(osc.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(v.gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(g).connect(shaper);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);
    });

    // 4. Sweeping resonant metal-tear white noise scream + air blast
    if (this.noiseBuffer) {
      const nMid = ctx.createBufferSource();
      nMid.buffer = this.noiseBuffer;
      nMid.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.6;
      bp.frequency.setValueAtTime(2900, now);
      bp.frequency.exponentialRampToValueAtTime(860, now + dur);
      const nMidGain = ctx.createGain();
      nMidGain.gain.setValueAtTime(0.95, now);
      nMidGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      nMid.connect(bp).connect(nMidGain).connect(shaper);
      nMid.start(now);
      nMid.stop(now + dur + 0.04);

      const nHigh = ctx.createBufferSource();
      nHigh.buffer = this.noiseBuffer;
      nHigh.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2200, now);
      const nHighGain = ctx.createGain();
      nHighGain.gain.setValueAtTime(0.45, now);
      nHighGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.88);
      nHigh.connect(hp).connect(nHighGain).connect(shaper);
      nHigh.start(now);
      nHigh.stop(now + dur + 0.04);
    }
  }

  public play6AMChime(): void {
    this.stopOfficeAmbience();
    this.setLightBuzz(false);
    this.stopMusicBox();
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const notes = [659.25, 523.25, 587.33, 392, 392, 587.33, 659.25, 523.25];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.42;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.88);
    });

    // Distant celebratory cheer noise swell
    if (this.noiseBuffer) {
      const t = ctx.currentTime + 1.8;
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100;
      f.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.14, t + 0.7);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
      n.connect(f).connect(ng).connect(out);
      n.start(t);
      n.stop(t + 2.5);
    }
  }
}

export const soundEngine = new SoundEngine();
