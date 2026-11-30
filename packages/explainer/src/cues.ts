/**
 * One generic cue runner for every semantic component.
 *
 * Cues are absolute timeline entries generated from narration timestamps.
 * Components declare *what* to change and *how* to restore it; this module owns
 * the wall-clock arithmetic so no component re-implements timing loops.
 */

import {useTime, waitFor, type ThreadGenerator} from '@motion-canvas/core';

import type {Beat, Cue} from './types';

export interface CueLike {
  at?: number;
  until?: number;
}

export interface CueStep<T extends CueLike> {
  cue: T;
  /** Scene-local time at which the cue starts. */
  at: number;
  /** Scene-local time at which the cue releases focus. */
  until: number;
}

/** Return the cues for a beat that belong to one component. */
export function cuesFor(beat: Beat, type: string): Cue[] {
  return (beat.cues ?? []).filter(cue => cue.type === type);
}

/**
 * Resolve cue times to scene-local seconds.
 *
 * Missing times fall back to an even spread across the spoken window, which
 * keeps hand-written storyboards usable while generated timelines stay exact.
 */
export function scheduleCues<T extends CueLike>(
  items: T[],
  beat: Beat,
  leadIn: number,
  options: {
    maxHold?: number;
    tail?: number;
    restoreGap?: number;
    lead?: number;
  } = {},
): CueStep<T>[] {
  const sceneStart = beat.start ?? 0;
  const duration = beat.duration ?? 0;
  const speechStart = sceneStart + leadIn;
  const speechEnd = speechStart + (beat.audio_duration ?? duration * 0.8);
  const maxHold = options.maxHold ?? 1.8;
  const tail = options.tail ?? 0.25;
  // Leave room for the restore animation before the next cue starts.
  const restoreGap = options.restoreGap ?? 0.32;
  const lead = options.lead ?? 0;
  const restoreAt = Math.max(speechStart + 0.2, speechEnd + tail);
  const steps: CueStep<T>[] = [];

  items.forEach((cue, position) => {
    const fallbackAt =
      speechStart + ((position + 0.5) / Math.max(1, items.length)) * (speechEnd - speechStart);
    const absoluteAt = cue.at ?? fallbackAt;
    const at = Math.max(
      position > 0 ? steps[position - 1].at + 0.55 : 0,
      Math.min(absoluteAt - sceneStart - lead, Math.max(0.1, duration - 0.2)),
    );
    const absoluteUntil = cue.until ?? absoluteAt + maxHold;
    const until = Math.max(
      at + 0.15,
      Math.min(absoluteUntil - sceneStart, restoreAt - sceneStart),
    );
    steps.push({cue, at, until});
  });

  for (let index = 0; index < steps.length - 1; index++) {
    const next = steps[index + 1];
    steps[index].until = Math.max(
      steps[index].at + 0.05,
      Math.min(steps[index].until, next.at - restoreGap),
    );
  }

  return steps;
}

/**
 * Play a cue sequence.
 *
 * `apply` animates the cue into focus; `restore` returns the scene to its
 * neutral state. Both run in scene time, after the transition has finished.
 */
export interface CueFire {
  type: string;
  label?: string;
  at: number;
  start: number;
  latency: number;
}

function recordCueFire(step: CueStep<CueLike>): void {
  const globals = globalThis as any;
  const log: CueFire[] = (globals.__cueLog ??= []);
  const cue = step.cue as any;
  log.push({
    type: String(cue.type ?? 'cue'),
    label: cue.label,
    at: step.at,
    start: useTime(),
    latency: useTime() - step.at,
  });
  if (log.length > 200) log.shift();
}

export function* runCues<T extends CueLike>(
  steps: CueStep<T>[],
  apply: (step: CueStep<T>, index: number) => ThreadGenerator,
  restore: (step: CueStep<T>, index: number) => ThreadGenerator,
): ThreadGenerator {
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    const wait = step.at - useTime();
    if (wait > 0) yield* waitFor(wait);
    recordCueFire(step);
    yield* apply(step, index);
    const hold = step.until - useTime();
    if (hold > 0) yield* waitFor(hold);
    yield* restore(step, index);
  }
}
