/** The persistent Motion Canvas scene runtime.

Every beat is a real Motion Canvas scene. The semantic builder for a beat is
looked up from the component registry; the scene shell here only handles the
canvas, the transition, and the narration-synchronised cue schedule.
 */

import {
  Circle,
  Gradient,
  Layout,
  Rect,
  makeScene2D,
} from '@motion-canvas/2d';
import {
  Direction,
  ValueDispatcher,
  all,
  chain,
  createSignal,
  easeInOutCubic,
  easeOutCubic,
  fadeTransition,
  slideTransition,
  useTime,
  useTransition,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import {calloutLayer} from './annotations';
import {applyCameraFraming, runCamera} from './camera';
import {CONTENT_FRAME, auditBounds, measureContent} from './frame';
import {captionLayer} from './captions';
import {setMotionBudget} from './motion';
import {overlayLayer} from './overlays';
import {BUILDERS, DEFAULT_BUILDER} from './components';
import type {Beat, Storyboard} from './types';
import {
  W,
  H,
  addAll,
  configureRuntime,
  mixHex,
  storyboard,
  theme,
} from './shared';

function buildBeat(beat: Beat, index: number, chrome: Layout) {
  const builder = BUILDERS[beat.kind] ?? DEFAULT_BUILDER;
  const built = builder(beat, index, chrome);
  built.extras.push(...calloutLayer(beat, built.root));
  return built;
}

function* zoomSceneTransition(duration = 0.45, reverse = false): ThreadGenerator {
  const progress = createSignal(0);
  const endTransition = useTransition(
    ctx => {
      const scale = reverse ? 1.06 - 0.06 * progress() : 0.94 + 0.06 * progress();
      ctx.globalAlpha = progress();
      ctx.scale(scale, scale);
    },
    ctx => {
      const scale = reverse ? 0.94 + 0.06 * progress() : 1 + 0.06 * progress();
      ctx.globalAlpha = 1 - progress();
      ctx.scale(scale, scale);
    },
  );
  yield* progress(1, duration, easeInOutCubic);
  endTransition();
}

export function makeBeatScene(board: Storyboard, beat: Beat, index: number) {
  configureRuntime(board);
  const description = makeScene2D(function* (view) {
    view.fill(theme.background);
    addAll(
      view,
      <Rect width={W} height={H} fill={theme.background} />,
      <Circle
        x={0}
        y={0}
        size={2200}
        fill={new Gradient({
          type: 'radial',
          from: [0, 0],
          to: [0, 0],
          fromRadius: 0,
          toRadius: 1100,
          stops: [
            {offset: 0, color: mixHex(theme.background, theme.surface, 0.28)},
            {offset: 0.75, color: theme.background},
            {offset: 1, color: theme.background},
          ],
        })}
      />,
    );

    setMotionBudget(beat.max_moving ?? 6);
    const chrome = new Layout({layout: false, width: W, height: H});
    const built = buildBeat(beat, index, chrome);
    const bounds = built.bbox ?? measureContent(built.root);
    built.bbox = bounds ?? undefined;
    (globalThis as any).__layout = {
      scene: index,
      kind: beat.kind,
      bbox: bounds,
      frame: CONTENT_FRAME,
      issues: auditBounds(bounds),
    };
    built.extras.push(...captionLayer(chrome, beat));
    built.extras.push(...overlayLayer(chrome, beat));
    for (const node of built.staggered) {
      node.opacity(1);
      node.scale(1);
    }

    const reduced = Boolean((globalThis as any).__reducedMotion);
    if (built.camera?.enabled) {
      const viewport = new Layout({layout: false, width: W, height: H});
      viewport.add(built.root);
      view.add(viewport);
      applyCameraFraming(viewport, built.camera);
      if (!reduced) built.extras.push(runCamera(viewport, beat, built.camera));
    } else {
      view.add(built.root);
    }
    view.add(chrome);

    const transitionDuration = reduced
      ? 0.12
      : storyboard.transition_duration ?? 0.45;
    if (index === 0) {
      built.root.opacity(0);
      yield* built.root.opacity(1, reduced ? 0.12 : 0.5, easeOutCubic);
    } else {
      const transition = beat.transition ?? 'slide';
      const direction =
        transition === 'slide-right'
          ? Direction.Right
          : transition === 'slide-up'
            ? Direction.Top
            : transition === 'slide-down'
              ? Direction.Bottom
              : Direction.Left;
      if (transition === 'fade') {
        yield* fadeTransition(transitionDuration);
      } else if (transition === 'zoom') {
        yield* zoomSceneTransition(transitionDuration);
      } else if (transition === 'zoom-out') {
        yield* zoomSceneTransition(transitionDuration, true);
      } else {
        yield* slideTransition(direction, transitionDuration);
      }
    }

    if (built.extras.length > 0) {
      yield* all(
        ...built.extras.map((generator, extraIndex) =>
          chain(waitFor(extraIndex * 0.04), generator),
        ),
      );
    }

    const remaining = beat.duration - useTime();
    if (remaining > 0) yield* waitFor(remaining);
  });
  (description as any).name = `beat-${String(index).padStart(2, '0')}-${beat.kind}`;
  (description as any).onReplaced = new ValueDispatcher(description.config);
  return description as any;
}

export default makeBeatScene;
