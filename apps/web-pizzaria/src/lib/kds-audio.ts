/**
 * Web Audio API synthesizer for Industrial Kitchen Display System (KDS).
 * Generates an authentic, clear and pleasant kitchen chime / bell ("ding")
 * without requiring external MP3 audio files or suffering from CORS/network delays.
 */

class KitchenAudioAlert {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('kds_audio_muted');
        this.isMuted = stored === 'true';
      } catch {
        this.isMuted = false;
      }
    }
  }

  /**
   * Initializes or resumes the AudioContext upon user gesture.
   */
  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        this.ctx = new AudioCtxClass();
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Handled silently if user hasn't interacted yet
      });
    }

    return this.ctx;
  }

  /**
   * Dispatches a clear, melodic harmonic brass kitchen bell ("ding").
   * Composed of:
   * 1. Metallic strike transient (fast high burst)
   * 2. Pure primary pitch (1046.5 Hz - High C / A5 880 Hz harmonic)
   * 3. Resonant upper harmonics (1568 Hz, 2093 Hz, 2637 Hz) with natural exponential decay.
   */
  public playDing(): void {
    if (this.isMuted) return;

    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Master gain node for master volume safety
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.7, now);
      masterGain.connect(ctx.destination);

      // Strike 1: Fundamental frequency (~987 Hz - B5, pleasant restaurant service bell)
      // Strike 2: Second harmonic (~1974 Hz)
      // Strike 3: Metallic sheen (~3136 Hz)
      // Strike 4: Warm undertone (~493 Hz)
      const harmonics = [
        { freq: 987.77, gain: 0.5, decay: 1.4 },
        { freq: 1975.53, gain: 0.3, decay: 1.0 },
        { freq: 2963.3, gain: 0.15, decay: 0.7 },
        { freq: 493.88, gain: 0.25, decay: 1.6 },
        { freq: 3951.07, gain: 0.08, decay: 0.4 },
      ];

      harmonics.forEach(({ freq, gain, decay }) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        // Subtle pitch shift down on strike (physical bell deformation)
        osc.frequency.exponentialRampToValueAtTime(freq * 0.998, now + decay);

        // Instant attack, exponential decay
        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.linearRampToValueAtTime(gain, now + 0.008);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + decay);

        osc.connect(gainNode);
        gainNode.connect(masterGain);

        osc.start(now);
        osc.stop(now + decay);
      });

      // Quick metallic hammer "ping" (bandpass filtered white noise burst)
      const bufferSize = ctx.sampleRate * 0.025; // 25ms burst
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        // eslint-disable-next-line security/detect-object-injection
        output[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(4500, now);
      noiseFilter.Q.setValueAtTime(3.0, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.12, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(masterGain);

      noise.start(now);
      noise.stop(now + 0.03);
    } catch (err) {
      console.warn('[KDS Audio] Failed to play audio alert:', err);
    }
  }

  /**
   * Toggles audio mute state and persists choice in localStorage.
   */
  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kds_audio_muted', String(this.isMuted));
      } catch {
        // Ignore
      }
    }
    // If unmuting, make sure context is primed
    if (!this.isMuted) {
      this.getAudioContext();
    }
    return this.isMuted;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('kds_audio_muted', String(muted));
      } catch {
        // Ignore
      }
    }
  }
}

export const kdsAudio = new KitchenAudioAlert();
