/**
 * Per-render runtime context.
 *
 * The explainer package is a library: it never imports a project's storyboard
 * directly. A project calls `configureRuntime(storyboard)` once before its
 * scenes are created, and the live bindings below are shared by every builder.
 */

import {defaultTheme, type Theme} from './theme';
import type {Beat, Storyboard} from './types';
import {setMotionBudget} from './motion';

export let storyboard: Storyboard = {topic: '', scenes: []};
export let theme: Theme = defaultTheme;
export let scenes: Beat[] = [];
export let totalDuration = 0;

export const clampedDuration = (beat: Beat) => Math.max(2.5, beat.duration ?? 8);

export function configureRuntime(board: Storyboard): void {
  storyboard = board;
  theme = {...defaultTheme, ...(board.theme ?? {})};
  scenes = board.scenes ?? [];
  totalDuration =
    board.total_duration ??
    scenes.reduce((sum, beat) => sum + clampedDuration(beat), 0);
  setMotionBudget(6);
}
