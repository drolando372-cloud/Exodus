import type { WeaponFamily } from './types';

class AudioSystem {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.55;
  private lastShotTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public configure(muted: boolean, volume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainAmt: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    const vol = Math.max(0.001, gainAmt * this.volume);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playShoot(family: WeaponFamily): void {
    const now = performance.now();
    if (now - this.lastShotTime < 55) return;
    this.lastShotTime = now;
    const jitter = 0.92 + Math.random() * 0.16;

    if (family === 'escopeta') {
      this.tone(180 * jitter, 48, 0.13, 'sawtooth', 0.22);
    } else if (family === 'rifle_plasma') {
      this.tone(620 * jitter, 180, 0.11, 'triangle', 0.18);
    } else if (family === 'arma_electrica') {
      this.tone(920 * jitter, 340, 0.09, 'square', 0.1);
    } else if (family === 'ametralladora') {
      this.tone(240 * jitter, 90, 0.06, 'sawtooth', 0.12);
    } else {
      this.tone(330 * jitter, 110, 0.075, 'triangle', 0.14);
    }
  }

  public playHit(isCrit: boolean): void {
    const jitter = 0.92 + Math.random() * 0.16;
    if (isCrit) {
      this.tone(760 * jitter, 280, 0.09, 'triangle', 0.16);
    } else {
      this.tone(220 * jitter, 85, 0.05, 'sine', 0.08);
    }
  }

  public playKill(isElite: boolean): void {
    if (isElite) {
      this.tone(260, 52, 0.28, 'sawtooth', 0.26);
      this.tone(520, 740, 0.16, 'triangle', 0.14);
    } else {
      const jitter = 0.9 + Math.random() * 0.2;
      this.tone(190 * jitter, 55, 0.11, 'square', 0.1);
    }
  }

  public playExplosion(): void {
    this.tone(140, 32, 0.34, 'sawtooth', 0.32);
    this.tone(90, 28, 0.42, 'triangle', 0.26);
  }

  public playSkill(kind: 'tech' | 'heal' | 'dash'): void {
    if (kind === 'heal') {
      this.tone(420, 840, 0.22, 'sine', 0.2);
    } else if (kind === 'dash') {
      this.tone(320, 780, 0.12, 'triangle', 0.16);
    } else {
      this.tone(480, 140, 0.2, 'sawtooth', 0.18);
    }
  }

  public playPlayerHurt(): void {
    this.tone(150, 52, 0.2, 'sawtooth', 0.28);
  }

  public playPickup(): void {
    this.tone(540, 880, 0.1, 'sine', 0.14);
  }

  public playLevelUp(): void {
    this.tone(440, 554, 0.14, 'triangle', 0.22);
    setTimeout(() => this.tone(554, 659, 0.14, 'triangle', 0.22), 90);
    setTimeout(() => this.tone(659, 880, 0.24, 'triangle', 0.24), 180);
  }

  public playBossWarning(): void {
    this.tone(120, 88, 0.45, 'sawtooth', 0.28);
    setTimeout(() => this.tone(110, 78, 0.45, 'sawtooth', 0.28), 320);
  }

  public playExtractComplete(): void {
    this.tone(392, 523, 0.18, 'triangle', 0.2);
    setTimeout(() => this.tone(523, 659, 0.18, 'triangle', 0.22), 140);
    setTimeout(() => this.tone(659, 987, 0.36, 'triangle', 0.25), 280);
  }

  public playDefeat(): void {
    this.tone(240, 140, 0.28, 'sawtooth', 0.22);
    setTimeout(() => this.tone(180, 62, 0.46, 'sawtooth', 0.24), 220);
  }

  public playUiClick(): void {
    this.tone(520, 380, 0.045, 'sine', 0.1);
  }
}

export const audio = new AudioSystem();
