/**
 * Fixed overlay text and formulas.
 *
 * Overlays live on the chrome layer above the camera. A zoom or pan moves the
 * diagram, never the explanation text, formula, metric, or badge.
 */

import {Latex, Layout, Rect, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeOutCubic,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat, Overlay} from './types';
import {addAll, theme, withAlpha} from './shared';

function buildOverlay(overlay: Overlay, accent: string): Layout {
  const kind = overlay.kind ?? 'text';
  const width = overlay.width ?? 520;
  const x = overlay.x ?? 0;
  const y = overlay.y ?? 0;
  const node = new Layout({layout: false, x, y, width, opacity: 0, scale: 0.98});

  if (kind === 'formula') {
    node.add(
      <Latex
        tex={overlay.content}
        fill={accent}
        fontSize={overlay.font_size ?? 30}
      />,
    );
  } else if (kind === 'metric') {
    node.add(
      <Txt
        text={overlay.content}
        fill={overlay.accent ?? accent}
        fontFamily={theme.mono}
        fontSize={overlay.font_size ?? 46}
        fontWeight={700}
        width={width}
        textAlign={'center'}
      />,
    );
  } else if (kind === 'badge') {
    const badgeWidth = Math.max(130, overlay.content.length * 12 + 40);
    addAll(
      node,
      <Rect
        width={badgeWidth}
        height={42}
        radius={21}
        fill={withAlpha(overlay.accent ?? accent, 0.16)}
        stroke={withAlpha(overlay.accent ?? accent, 0.55)}
        lineWidth={1.5}
      />,
      <Txt
        text={overlay.content}
        fill={overlay.accent ?? accent}
        fontFamily={theme.font}
        fontSize={18}
        width={badgeWidth}
        textAlign={'center'}
      />,
    );
  } else {
    node.add(
      <Txt
        text={overlay.content}
        fill={overlay.accent ?? theme.foreground}
        fontFamily={theme.font}
        fontSize={overlay.font_size ?? 24}
        width={width}
        textWrap
        textAlign={'left'}
      />,
    );
  }
  return node;
}

export function overlayLayer(chrome: Layout, beat: Beat): ThreadGenerator[] {
  const overlays = beat.overlays ?? [];
  if (overlays.length === 0) return [];
  const sceneStart = beat.start ?? 0;
  const accent = beat.accent ?? theme.accent;
  const built = overlays.map(overlay => buildOverlay(overlay, accent));
  built.forEach(node => chrome.add(node));

  return built.map((node, index) => {
    const overlay = overlays[index];
    return (function* () {
      const at = (overlay.at ?? sceneStart + 0.4) - sceneStart;
      const wait = at - useTime();
      if (wait > 0) yield* waitFor(wait);
      yield* all(node.opacity(1, 0.35, easeOutCubic), node.scale(1, 0.35, easeOutCubic));
      const until = overlay.until != null ? overlay.until - sceneStart : beat.duration ?? 0;
      const hold = until - useTime() - 0.2;
      if (hold > 0) yield* waitFor(hold);
      yield* node.opacity(0, 0.3, easeOutCubic);
    })();
  });
}
