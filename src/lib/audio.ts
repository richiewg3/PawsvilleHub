/**
 * Lightweight WebAudio sound manager.
 *
 * - Never autoplays. Sounds only fire when the user has enabled audio.
 * - Uses procedurally-generated tones (oscillators), so there are NO required
 *   audio asset files — the site works with zero binary audio. Optional custom
 *   audio can be layered later (see README).
 * - Fails silently if WebAudio is unavailable.
 */

export type SoundName = "hover" | "click" | "open" | "yay" | "ha" | "pop";

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = false;
  private volume = 0.6;
  private musicOsc: OscillatorNode[] = [];
  private musicGain: GainNode | null = null;
  private musicPlaying = false;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    // Browsers suspend contexts until a user gesture; resume opportunistically.
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.stopMusic();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  play(name: SoundName): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    try {
      const now = ctx.currentTime;
      const spec = SOUNDS[name];
      const gain = ctx.createGain();
      gain.connect(this.master);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(spec.gain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration);

      spec.notes.forEach((note, i) => {
        const osc = ctx.createOscillator();
        osc.type = spec.type;
        const t = now + i * spec.stagger;
        osc.frequency.setValueAtTime(note, t);
        if (spec.slideTo) {
          osc.frequency.exponentialRampToValueAtTime(spec.slideTo, t + spec.duration);
        }
        osc.connect(gain);
        osc.start(t);
        osc.stop(now + spec.duration + 0.05);
      });
    } catch {
      /* ignore */
    }
  }

  startMusic(): void {
    if (!this.enabled || this.musicPlaying) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    try {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.06;
      this.musicGain.connect(this.master);
      // A slow, calm ambient chord (two detuned sines + a low pad).
      const freqs = [110, 164.81, 220];
      this.musicOsc = freqs.map((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.value = f;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.05 + i * 0.03;
        lfoGain.gain.value = 1.5;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(this.musicGain!);
        osc.start();
        lfo.start();
        return osc;
      });
      this.musicPlaying = true;
    } catch {
      /* ignore */
    }
  }

  stopMusic(): void {
    this.musicOsc.forEach((o) => {
      try {
        o.stop();
      } catch {
        /* ignore */
      }
    });
    this.musicOsc = [];
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        /* ignore */
      }
      this.musicGain = null;
    }
    this.musicPlaying = false;
  }

  isMusicPlaying(): boolean {
    return this.musicPlaying;
  }
}

interface SoundSpec {
  notes: number[];
  type: OscillatorType;
  duration: number;
  gain: number;
  stagger: number;
  slideTo?: number;
}

const SOUNDS: Record<SoundName, SoundSpec> = {
  hover: { notes: [880], type: "sine", duration: 0.08, gain: 0.08, stagger: 0 },
  click: { notes: [523.25], type: "triangle", duration: 0.12, gain: 0.14, stagger: 0 },
  open: { notes: [523.25, 659.25, 783.99], type: "sine", duration: 0.28, gain: 0.16, stagger: 0.05 },
  yay: { notes: [523.25, 659.25, 783.99, 1046.5], type: "triangle", duration: 0.5, gain: 0.2, stagger: 0.08 },
  ha: { notes: [392, 293.66], type: "sawtooth", duration: 0.35, gain: 0.18, stagger: 0.12, slideTo: 130 },
  pop: { notes: [660], type: "sine", duration: 0.1, gain: 0.12, stagger: 0, slideTo: 990 },
};

export const audio = new AudioManager();
