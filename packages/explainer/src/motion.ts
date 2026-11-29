/** Lightweight motion instrumentation for the player and audits. */

export interface MotionSnapshot {
  last: number;
  peak: number;
  cues: number;
  budget: number;
}

let last = 0;
let peak = 0;
let cues = 0;
let budget = 8;

export function setMotionBudget(value: number): void {
  budget = Math.max(1, value);
}

export function recordCueMotion(count: number): void {
  last = count;
  cues += 1;
  peak = Math.max(peak, count);
  const snapshot: MotionSnapshot = {last, peak, cues, budget};
  (globalThis as any).__motion = snapshot;
}

export function motionSnapshot(): MotionSnapshot {
  return {last, peak, cues, budget};
}
