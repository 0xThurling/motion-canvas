/**
 * Camera choreography for large diagrams.
 *
 * Builders publish named targets (a node, a link, a group, a code block). This
 * module follows the same narration cues as the components, panning and zooming
 * before the explanation reaches each target.
 */

import type {Node} from '@motion-canvas/2d';
import {
  all,
  easeInOutCubic,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat, Cue} from './types';
import {recordCueMotion} from './motion';

export interface CameraTarget {
  x: number;
  y: number;
  zoom: number;
}

export interface CameraBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface CameraPlan {
  enabled: boolean;
  /** Overview framing, applied before the first cue. */
  initial?: CameraTarget;
  targets: Record<string, CameraTarget>;
  bounds?: CameraBounds;
  /** Return to the opening frame at the end of the scene. */
  restore?: boolean;
}

/** Keep content below the header and above the caption. */
const SAFE_LEFT = -820;
const SAFE_RIGHT = 820;
const SAFE_TOP = -270;
const SAFE_BOTTOM = 430;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function framedTarget(
  target: CameraTarget,
  bounds: CameraBounds | undefined,
  viewWidth: number,
  viewHeight: number,
): CameraTarget {
  if (!bounds) return target;
  const zoom = target.zoom;
  const halfWidth = viewWidth / (2 * zoom);
  const halfHeight = viewHeight / (2 * zoom);
  let x = target.x;
  let y = target.y;
  const minCenterX = bounds.minX - SAFE_LEFT / zoom;
  const maxCenterX = bounds.maxX - SAFE_RIGHT / zoom;
  if (minCenterX <= maxCenterX) x = clamp(x, minCenterX, maxCenterX);
  else x = (bounds.minX + bounds.maxX) / 2;
  const minCenterY = bounds.maxY - SAFE_BOTTOM / zoom;
  const maxCenterY = bounds.minY - SAFE_TOP / zoom;
  if (minCenterY <= maxCenterY) y = clamp(y, minCenterY, maxCenterY);
  else y = (bounds.minY + bounds.maxY) / 2;
  return {x, y, zoom};
}

export function cueCameraKey(cue: Cue): string | null {
  switch (cue.type) {
    case 'focus':
      return `focus:${cue.index ?? 0}`;
    case 'flow':
      return `link:${cue.link ?? 0}`;
    case 'matmul':
      return `cell:${cue.row ?? 0}:${cue.col ?? 0}`;
    case 'block':
      return `block:${cue.row ?? 0}:${cue.col ?? 0}`;
    case 'callout':
      return `callout:${cue.index ?? 0}`;
    default:
      return null;
  }
}

export function applyCameraFraming(rig: Node, plan: CameraPlan): void {
  if (!plan.enabled || !plan.initial) return;
  rig.scale(plan.initial.zoom);
  rig.position([
    -plan.initial.x * plan.initial.zoom,
    -plan.initial.y * plan.initial.zoom,
  ]);
}

/**
 * Follow narration cues with the camera.
 *
 * A move starts slightly before the cue (`lead = 0.35s`) so the target is
 * already framed when its highlight or connection begins.
 */
export function* runCamera(
  rig: Node,
  beat: Beat,
  plan: CameraPlan,
  leadIn = 0.45,
  viewWidth = 1920,
  viewHeight = 1080,
): ThreadGenerator {
  if (!plan.enabled) return;
  const sceneStart = beat.start ?? 0;
  const cues = (beat.cues ?? [])
    .filter(cue => cue.at != null && plan.targets[cueCameraKey(cue) ?? ''])
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  if (cues.length === 0) return;

  const initial = plan.initial;
  let previous: CameraTarget | null = null;
  for (const cue of cues) {
    const raw = plan.targets[cueCameraKey(cue)!];
    const target = framedTarget(raw, plan.bounds, viewWidth, viewHeight);
    const at = Math.max(leadIn, (cue.at ?? sceneStart) - sceneStart - 0.55);
    const wait = at - useTime();
    if (wait > 0) yield* waitFor(wait);
    const unchanged =
      previous != null &&
      Math.hypot(target.x - previous.x, target.y - previous.y) < 120 &&
      Math.abs(target.zoom - previous.zoom) < 0.12;
    if (unchanged) continue;
    previous = target;
    recordCueMotion(1);
    yield* all(
      rig.position(
        [-target.x * target.zoom, -target.y * target.zoom],
        0.45,
        easeInOutCubic,
      ),
      rig.scale(target.zoom, 0.45, easeInOutCubic),
    );
  }

  if (!plan.restore) return;
  const restoreAt = Math.max(leadIn, (beat.duration ?? 0) - 0.9);
  const wait = restoreAt - useTime();
  if (wait > 0) yield* waitFor(wait);
  if (initial) {
    yield* all(
      rig.position(
        [-initial.x * initial.zoom, -initial.y * initial.zoom],
        0.7,
        easeInOutCubic,
      ),
      rig.scale(initial.zoom, 0.7, easeInOutCubic),
    );
  }
}
