class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delaySec = 0,
    slideToFreq?: number
  ): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime + delaySec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + durationSec);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore audio errors
    }
  }

  public playPop(): void {
    this.playTone(520, 0.08, 'triangle', 0.07, 0, 680);
  }

  public playSelectSim(): void {
    this.playTone(440, 0.09, 'sine', 0.07, 0);
    this.playTone(660, 0.12, 'triangle', 0.07, 0.055);
  }

  public playPlaceObject(): void {
    this.playTone(190, 0.11, 'triangle', 0.1, 0, 130);
    this.playTone(587.33, 0.11, 'sine', 0.06, 0.05);
  }

  public playCash(): void {
    this.playTone(784, 0.09, 'triangle', 0.08, 0);
    this.playTone(1046.5, 0.18, 'sine', 0.09, 0.07);
    this.playTone(1318.5, 0.22, 'sine', 0.07, 0.14);
  }

  public playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.08, idx * 0.085);
    });
  }

  public playSimlishChat(voicePitch = 1.0): void {
    const base = 310 * voicePitch;
    this.playTone(base, 0.09, 'triangle', 0.05, 0, base * 1.24);
    this.playTone(base * 1.18, 0.08, 'sine', 0.05, 0.1, base * 0.92);
    this.playTone(base * 1.32, 0.11, 'triangle', 0.05, 0.2, base * 1.1);
  }

  public playWarning(): void {
    this.playTone(280, 0.14, 'sawtooth', 0.045, 0, 220);
    this.playTone(220, 0.18, 'sawtooth', 0.045, 0.14, 180);
  }
}

export const soundEngine = new SoundEngine();
