"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  options: {
    type?: OscillatorType;
    gain?: number;
    delay?: number;
    slideTo?: number;
  } = {}
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + (options.delay ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = options.type ?? "sine";
  osc.frequency.setValueAtTime(freq, now);
  if (options.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(options.slideTo, now + duration);
  }
  const peak = options.gain ?? 0.08;
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(peak, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFx = {
  diceRoll(muted: boolean) {
    if (muted) return;
    const freqs = [240, 320, 280, 390, 310, 440];
    freqs.forEach((f, idx) => {
      playTone(f, 0.055, { type: "triangle", gain: 0.055, delay: idx * 0.065 });
    });
  },
  rolledSix(muted: boolean) {
    if (muted) return;
    playTone(523.25, 0.14, { type: "sine", gain: 0.08, delay: 0.02 });
    playTone(659.25, 0.14, { type: "sine", gain: 0.08, delay: 0.1 });
    playTone(783.99, 0.24, { type: "sine", gain: 0.09, delay: 0.18 });
  },
  step(muted: boolean, index = 0) {
    if (muted) return;
    playTone(420 + index * 24, 0.065, {
      type: "sine",
      gain: 0.05,
      slideTo: 520 + index * 24,
    });
  },
  capture(muted: boolean) {
    if (muted) return;
    playTone(620, 0.12, { type: "triangle", gain: 0.09, slideTo: 290 });
    playTone(740, 0.18, { type: "sine", gain: 0.08, delay: 0.1, slideTo: 980 });
  },
  safeStar(muted: boolean) {
    if (muted) return;
    playTone(587.33, 0.12, { type: "sine", gain: 0.06 });
    playTone(880, 0.2, { type: "sine", gain: 0.06, delay: 0.08 });
  },
  homeFinish(muted: boolean) {
    if (muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      playTone(n, 0.2, { type: "sine", gain: 0.08, delay: i * 0.075 });
    });
  },
  chat(muted: boolean) {
    if (muted) return;
    playTone(680, 0.09, { type: "sine", gain: 0.055 });
    playTone(910, 0.14, { type: "sine", gain: 0.05, delay: 0.06 });
  },
  emoji(muted: boolean) {
    if (muted) return;
    playTone(540, 0.08, { type: "sine", gain: 0.045, slideTo: 820 });
  },
  partnerJoined(muted: boolean) {
    if (muted) return;
    playTone(440, 0.15, { type: "sine", gain: 0.07 });
    playTone(554.37, 0.15, { type: "sine", gain: 0.07, delay: 0.1 });
    playTone(659.25, 0.25, { type: "sine", gain: 0.08, delay: 0.2 });
  },
  win(muted: boolean) {
    if (muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      playTone(n, i === notes.length - 1 ? 0.55 : 0.18, {
        type: "triangle",
        gain: 0.09,
        delay: i * 0.11,
      });
    });
  },
};
