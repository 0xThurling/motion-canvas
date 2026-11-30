/** Generic motion primitives shared by scene components. */

import type {Node} from '@motion-canvas/2d';
import {
  all,
  easeOutCubic,
  tween,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

export interface CueAdapter<T = unknown> {
  type: string;
  apply: (cue: T) => ThreadGenerator;
  release: (cue: T) => ThreadGenerator;
}

/** Reveal nodes in order while keeping a bounded number moving at once. */
export function* revealStagger(
  nodes: Node[],
  options: {duration?: number; stagger?: number; maxMoving?: number} = {},
): ThreadGenerator {
  const duration = options.duration ?? 0.32;
  const stagger = options.stagger ?? 0.06;
  const maxMoving = Math.max(1, options.maxMoving ?? 4);
  for (let start = 0; start < nodes.length; start += maxMoving) {
    yield* all(
      ...nodes.slice(start, start + maxMoving).map((node, index) =>
        all(
          waitFor(index * stagger),
          node.opacity(1, duration, easeOutCubic),
          node.scale(1, duration, easeOutCubic),
        ),
      ),
    );
  }
}

/** Drive an arbitrary value from 0 to 1 over a cue window. */
export function* trace(
  update: (value: number) => void,
  duration: number,
  from = 0,
  to = 1,
): ThreadGenerator {
  yield* tween(duration, value => update(from + (to - from) * value));
}

/** Cross-fade and scale between two visual states. */
export function* morph(
  from: Node,
  to: Node,
  duration = 0.5,
): ThreadGenerator {
  yield* all(
    from.opacity(0, duration * 0.5),
    from.scale(0.97, duration * 0.5),
    to.opacity(1, duration * 0.5),
    to.scale(1, duration * 0.5, easeOutCubic),
  );
}
