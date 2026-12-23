/**
 * Zero-dependency Web Audio API sound effects for the Host TV and Player screens.
 * Warm harp/chime tones suited for a 50th Golden Anniversary celebration,
 * plus a classic game-show buzzer for incorrect answers.
 */
const LAST_SFX_STORAGE_KEY = 'golden50_last_sfx_v1';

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

  /** Call inside a user click/tap handler so mobile browsers unlock Web Audio. */
  unlock() {
    this.ensureContext();
  }

  /**
   * Prevents duplicate echoes when Host + Player tabs are open side-by-side
   * on the same computer, while never affecting separate devices.
   */
  private shouldSkipCrossTabDuplicate(sfxName: string, windowMs = 450): boolean {
    if (!this.enabled || typeof window === 'undefined') return false;
    try {
      const now = Date.now();
      const raw = localStorage.getItem(LAST_SFX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string; at?: number };
        if (parsed.name === sfxName && typeof parsed.at === 'number' && now - parsed.at < windowMs) {
          return true;
        }
      }
      localStorage.setItem(LAST_SFX_STORAGE_KEY, JSON.stringify({ name: sfxName, at: now }));
    } catch {
      // ignore storage errors in private browsing
    }
    return false;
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

  private playBuzzPulse(
    startOffset: number,
    duration: number,
    baseFreq: number,
    endFreq: number,
    gainPeak = 0.12
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + startOffset;
    const end = start + duration;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780, start);
    filter.frequency.exponentialRampToValueAtTime(520, end);
    filter.Q.setValueAtTime(2.2, start);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, start);
    masterGain.gain.linearRampToValueAtTime(gainPeak, start + 0.014);
    masterGain.gain.setValueAtTime(gainPeak * 0.9, Math.max(start + 0.02, end - 0.05));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, end);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Detuned sawtooth + square pair gives the classic "errr" game-show rattle
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(baseFreq, start);
    osc1.frequency.exponentialRampToValueAtTime(endFreq, end);

    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(baseFreq * 1.06, start);
    osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.06, end);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.55, start);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);

    osc1.start(start);
    osc2.start(start);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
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
    if (this.shouldSkipCrossTabDuplicate('reveal')) return;
    this.playTone(523.25, 0, 0.25, 0.08); // C5
    this.playTone(659.25, 0.08, 0.25, 0.08); // E5
    this.playTone(783.99, 0.16, 0.25, 0.08); // G5
    this.playTone(1046.5, 0.24, 0.5, 0.09); // C6
  }

  playCorrect() {
    if (this.shouldSkipCrossTabDuplicate('correct')) return;
    this.playTone(659.25, 0, 0.18, 0.07); // E5
    this.playTone(783.99, 0.08, 0.2, 0.07); // G5
    this.playTone(1046.5, 0.16, 0.42, 0.085); // C6
  }

  /** Classic two-beat "eh-errr!" game-show buzzer for incorrect answers */
  playWrong() {
    if (this.shouldSkipCrossTabDuplicate('wrong')) return;
    this.playBuzzPulse(0, 0.13, 152, 146, 0.11);
    this.playBuzzPulse(0.16, 0.34, 134, 118, 0.12);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.playTone(n, i * 0.11, 0.55, 0.08, 'triangle');
    });
  }
}

export const sound = new SoundEngine();
