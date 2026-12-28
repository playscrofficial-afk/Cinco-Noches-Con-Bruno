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

  public playJumpscare(): void {
    this.stopOfficeAmbience();
    this.setLightBuzz(false);
    this.stopMusicBox();
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = 1.65;

    // Brutal multi-layered screech
    [340, 515, 790, 1140].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * (i % 2 === 0 ? 1.45 : 0.72), now + dur);

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 34 + i * 9;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    });

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1800;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(f).connect(ng).connect(out);
      n.start(now);
      n.stop(now + dur + 0.05);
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
