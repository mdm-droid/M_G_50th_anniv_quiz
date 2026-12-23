/**
 * Zero-dependency Web Audio API sound effects for the Host TV screen.
 * Warm harp/chime tones suited for a 50th Golden Anniversary celebration.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(freq: number, startOffset: number, duration: number, gainPeak = 0.08, type: OscillatorType = 'triangle') {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJoin() {
    this.playTone(587.33, 0, 0.16, 0.05, 'sine'); // D5
    this.playTone(880, 0.07, 0.22, 0.05, 'sine'); // A5
  }

  playQuestionStart() {
    this.playTone(523.25, 0, 0.2, 0.07); // C5
    this.playTone(659.25, 0.1, 0.22, 0.07); // E5
    this.playTone(783.99, 0.2, 0.32, 0.08); // G5
  }

  playCountdownTick(urgent = false) {
    this.playTone(urgent ? 880 : 660, 0, 0.08, urgent ? 0.07 : 0.04, 'sine');
  }

  playReveal() {
    this.playTone(523.25, 0, 0.25, 0.08); // C5
    this.playTone(659.25, 0.08, 0.25, 0.08); // E5
    this.playTone(783.99, 0.16, 0.25, 0.08); // G5
    this.playTone(1046.5, 0.24, 0.5, 0.09); // C6
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, i * 0.11, 0.55, 0.08, 'triangle');
    });
  }
}

export const sound = new SoundEngine();
