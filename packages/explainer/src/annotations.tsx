/**
 * Semantic annotations: callouts, brackets, value tags, and state badges.
 *
 * Annotations are part of the explanation, not decoration. Each one is pinned
 * to a coordinate on the 1920x1080 canvas and revealed by narration cues.
 */

import {Circle, Layout, Line, Rect, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeOutCubic,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat, Callout} from './types';
import {runCues, scheduleCues, cuesFor} from './cues';
import {storyboard, theme, withAlpha} from './shared';

interface BuiltCallout {
  node: Layout;
  show: () => ThreadGenerator;
  hide: () => ThreadGenerator;
}

function buildCallout(callout: Callout): BuiltCallout {
  const accent = callout.accent ?? theme.warning;
  const x = callout.x ?? 0;
  const y = callout.y ?? 0;
  const kind = callout.kind ?? 'callout';
  const body = createRef<Layout>();
  const width = kind === 'badge' ? undefined : 330;
  const fontSize = kind === 'badge' ? 18 : kind === 'value' ? 21 : 20;
  const text = callout.text;

  const pieces: any[] = [];
  if (kind === 'bracket') {
    pieces.push(
      <Line
        points={[
          [x - 54, y - 34],
          [x - 70, y - 34],
          [x - 70, y + 34],
          [x - 54, y + 34],
        ]}
        stroke={accent}
        lineWidth={3}
        radius={8}
      />,
    );
  } else if (kind === 'value') {
    pieces.push(
      <Rect
        x={x}
        y={y}
        width={Math.max(120, text.length * 13 + 36)}
        height={44}
        radius={22}
        fill={withAlpha(accent, 0.16)}
        stroke={withAlpha(accent, 0.55)}
        lineWidth={1.5}
      />,
    );
  } else if (kind === 'badge') {
    pieces.push(
      <Rect
        x={x}
        y={y}
        width={Math.max(110, text.length * 11 + 46)}
        height={38}
        radius={19}
        fill={withAlpha(accent, 0.18)}
        stroke={withAlpha(accent, 0.5)}
        lineWidth={1.5}
      />,
      <Circle x={x - Math.max(110, text.length * 11 + 46) / 2 + 20} y={y} size={9} fill={accent} />,
    );
  } else {
    pieces.push(
      <Rect
        x={x}
        y={y}
        width={width}
        height={72}
        radius={12}
        fill={withAlpha(theme.background, 0.92)}
        stroke={withAlpha(accent, 0.45)}
        lineWidth={1.5}
      />,
      <Rect
        x={x - 165}
        y={y}
        width={5}
        height={48}
        radius={2.5}
        fill={accent}
      />,
    );
  }

  if (callout.target_x != null && callout.target_y != null) {
    pieces.push(
      <Line
        points={[
          [x, y],
          [callout.target_x, callout.target_y],
        ]}
        stroke={withAlpha(accent, 0.6)}
        lineWidth={1.5}
        lineDash={[5, 7]}
      />,
      <Circle x={callout.target_x} y={callout.target_y} size={7} fill={accent} />,
    );
  }

  pieces.push(
    <Txt
      x={
        kind === 'badge'
          ? x + 10
          : kind === 'value'
            ? x
            : x + (kind === 'bracket' ? 22 : 12)
      }
      y={y}
      width={kind === 'badge' || kind === 'value' ? undefined : 300}
      textAlign={kind === 'badge' || kind === 'value' ? 'center' : 'left'}
      text={text}
      fill={kind === 'callout' ? theme.foreground : accent}
      fontFamily={kind === 'value' ? theme.mono : theme.font}
      fontSize={fontSize}
      fontWeight={kind === 'value' ? 600 : 500}
      textWrap={kind === 'callout'}
    />,
  );

  const node = new Layout({layout: false, opacity: 0, scale: 0.94});
  node.add(pieces);
  return {
    node,
    show: () => all(node.opacity(1, 0.28, easeOutCubic), node.scale(1, 0.28, easeOutCubic)),
    hide: () => node.opacity(0, 0.24),
  };
}

/**
 * Attach the beat's callouts to its root and return the cue generator.
 *
 * The caller pushes the returned generator into the scene extras, so notes
 * appear after the transition and follow the narration timeline.
 */
export function calloutLayer(beat: Beat, root: Layout): ThreadGenerator[] {
  const callouts = beat.callouts ?? [];
  if (callouts.length === 0) return [];

  const built = callouts.map(buildCallout);
  for (const item of built) root.add(item.node);

  const timeline = cuesFor(beat, 'callout');
  const items: Callout[] = timeline.length
    ? timeline
        .map(cue => callouts[cue.index ?? -1])
        .filter((item): item is Callout => Boolean(item))
    : callouts;

  const steps = scheduleCues(items, beat, storyboard.lead_in ?? 0.45, {
    maxHold: 2.2,
    tail: 0.2,
  });

  return [
    (function* () {
      yield* runCues(
        steps,
        step => {
          const index = items.indexOf(step.cue);
          return index >= 0 ? built[index].show() : waitFor(0);
        },
        step => {
          const index = items.indexOf(step.cue);
          return index >= 0 ? built[index].hide() : waitFor(0);
        },
      );
    })(),
  ];
}
