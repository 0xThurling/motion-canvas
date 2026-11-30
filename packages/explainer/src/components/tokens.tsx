import {
  Circle,
  Code,
  type CodeHighlighter,
  Gradient,
  Latex,
  LezerHighlighter,
  lines as codeLinesRange,
  Layout,
  Line,
  Node,
  Rect,
  Spline,
  Txt,
} from '@motion-canvas/2d';
import {
  all,
  Vector2,
  chain,
  createRef,
  createSignal,
  Direction,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  fadeTransition,
  linear,
  slideTransition,
  useTime,
  useTransition,
  ValueDispatcher,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';
import {parser as javascriptParser} from '@lezer/javascript';
import {parser as jsonParser} from '@lezer/json';
import {parser as pythonParser} from '@lezer/python';

import type {
  Bar,
  Beat,
  CodeSample,
  FlowLink,
  FlowNode,
  FlowStep,
  Focus,
  Item,
  Layer,
  MatMulStep,
  MatrixHighlight,
  MatrixInput,
  PlotAnnotation,
  PlotSeries,
  Side,
  Storyboard,
  TokenLink,
} from '../types';
import {
  CODE_HIGHLIGHTERS,
  CONTENT_WIDTH,
  H,
  LEFT,
  MARGIN,
  W,
  addAll,
  contentBox,
  caption,
  clampedDuration,
  codeFontSize,
  cueDelay,
  fitBody,
  fitTitle,
  focusFlow,
  formatNumber,
  formatTick,
  header,
  highlighterFor,
  mixHex,
  pad,
  plainCodeHighlighter,
  sceneItems,
  scenes,
  storyboard,
  textOpacity,
  theme,
  totalDuration,
  withAlpha,
  type BuiltBeat,
} from '../shared';
import {cuesFor, runCues, scheduleCues} from '../cues';
import {trace} from '../motion-primitives';
import {recordCueMotion} from '../motion';

export function buildTokens(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const tokens = (beat.tokens ?? []).slice(0, 8);
  const gap = 18;
  const rawWidths = tokens.map(token =>
    Math.max(96, Math.min(230, 48 + token.length * 17)),
  );
  const available = CONTENT_WIDTH - 80;
  const rawTotal =
    rawWidths.reduce((sum, width) => sum + width, 0) + gap * (tokens.length - 1);
  const scale = Math.min(1, available / Math.max(1, rawTotal));
  const widths = rawWidths.map(width => width * scale);
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (tokens.length - 1);
  let cursor = -total / 2;
  const centers = widths.map(width => {
    const center = cursor + width / 2;
    cursor += width + gap;
    return center;
  });
  const pillY = 90;
  const arcs: ThreadGenerator[] = [];
  const pills: Rect[] = [];
  const baseFills: string[] = [];
  const baseStrokes: string[] = [];
  const marker = createRef<Rect>();
  const linkPalette = [accent, theme.accent_alt, theme.warning, theme.accent_pink];

  (beat.links ?? []).forEach((link, linkIndex) => {
    if (
      link.source < 0 ||
      link.source >= tokens.length ||
      link.target < 0 ||
      link.target >= tokens.length ||
      link.source === link.target
    ) {
    return;
    }
    const weight = Math.max(0, Math.min(1, link.weight ?? 0.5));
    const linkColor = linkPalette[linkIndex % linkPalette.length];
    const x1 = centers[link.source];
    const x2 = centers[link.target];
    const lift = Math.max(90, Math.min(250, 80 + Math.abs(x2 - x1) * 0.32));
    const line = createRef<Line>();
    addAll(
      root,
      <Line
        ref={line}
        points={[
          [x1, pillY - 38],
          [(x1 + x2) / 2, pillY - 38 - lift],
          [x2, pillY - 38],
        ]}
        radius={70}
        stroke={linkColor}
        lineWidth={2 + weight * 5}
        opacity={0.3 + weight * 0.65}
        endArrow={weight >= 0.6}
        arrowSize={10 + weight * 8}
        end={0}
      />,
    );
    if (link.label) {
      addAll(
        root,
        <Txt
          x={(x1 + x2) / 2}
          y={pillY - 52 - lift}
          text={link.label}
          fill={linkColor}
          fontFamily={theme.mono}
          fontSize={18}
          opacity={0.85}
        />,
      );
    }
    arcs.push(
      chain(
        waitFor(cueDelay(beat, link.target, 0.2)),
        all(
          trace(value => line().end(value), 0.55),
          line().opacity(0.3 + weight * 0.65, 0.4),
        ),
      ),
    );
  });

  tokens.forEach((token, i) => {
    const highlighted = (beat.links ?? []).some(
      link => link.source === i || link.target === i,
    );
    const fill = highlighted ? withAlpha(accent, 0.16) : theme.surface;
    const stroke = highlighted ? accent : withAlpha(theme.muted, 0.35);
    baseFills.push(fill);
    baseStrokes.push(stroke);
    const pill = (
      <Rect
        layout
        x={centers[i]}
        y={pillY}
        width={widths[i]}
        height={62}
        radius={16}
        fill={fill}
        stroke={stroke}
        lineWidth={highlighted ? 2 : 1}
        alignItems={'center'}
        justifyContent={'center'}
      >
        <Txt
          text={token}
          fill={theme.foreground}
          fontFamily={theme.font}
          fontSize={Math.max(18, Math.min(30, 30 * scale))}
          fontWeight={600}
        />
      </Rect>
    );
    textOpacity(pill);
    pills.push(pill as Rect);
  });
  addAll(
    root,
    <Rect
      ref={marker}
      x={centers[0] ?? 0}
      y={pillY + 52}
      width={widths[0] ?? 100}
      height={4}
      radius={2}
      fill={accent}
      opacity={0}
    />,
  );
  root.add(pills);

  if (beat.caption) {
    addAll(
      chrome,
      <Txt
        x={0}
        y={360}
        width={CONTENT_WIDTH - 120}
        textAlign={'center'}
        text={beat.caption}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={24}
        textWrap
      />,
    );
  }

  const tokenFocus = function* (): ThreadGenerator {
    const timelineCues = cuesFor(beat, 'focus');
    const items: Focus[] = timelineCues.length
      ? timelineCues.map(cue => ({
          index: cue.index ?? 0,
          label: cue.label,
          at: cue.at,
          until: cue.until,
        }))
      : beat.focus ?? [];
    const valid = items.filter(item => item.index >= 0 && item.index < pills.length);
    if (valid.length === 0 || typeof beat.duration !== 'number') return;
    const scheduled = scheduleCues(valid, beat, storyboard.lead_in ?? 0.45, {
      maxHold: 1.8,
    });
    yield* runCues(
      scheduled,
      ({cue: item}) => {
        const index = item.index;
        return all(
          marker().x(centers[index], 0.22, easeInCubic),
          marker().width(widths[index], 0.22, easeInCubic),
          marker().opacity(1, 0.18),
          ...pills.map((pill, i) =>
            all(
              pill.opacity(i === index ? 1 : 0.28, 0.22, easeInCubic),
              pill.scale(i === index ? 1.06 : 1, 0.22, easeInCubic),
              pill.fill(i === index ? withAlpha(accent, 0.26) : baseFills[i], 0.22),
              pill.stroke(i === index ? accent : baseStrokes[i], 0.22),
            ),
          ),
        );
      },
      () =>
        all(
          marker().opacity(0, 0.2),
          ...pills.map((pill, i) =>
            all(
              pill.opacity(1, 0.22),
              pill.scale(1, 0.22),
              pill.fill(baseFills[i], 0.22),
              pill.stroke(baseStrokes[i], 0.22),
            ),
          ),
        ),
    );
  };
  arcs.push(tokenFocus());
  recordCueMotion(Math.min((beat.links?.length ?? 0) + 1, 6));
  return {
    root,
    staggered: pills,
    extras: arcs,
    bbox: contentBox(0, pillY, total, 420),
  };
}
