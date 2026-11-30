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
import {trace} from '../motion-primitives';
import {recordCueMotion} from '../motion';

export function buildBars(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const palette = [accent, theme.accent_alt, theme.warning, theme.accent_pink];
  const bars = (beat.bars ?? []).slice(0, 5);
  const maxValue = Math.max(1, ...bars.map(bar => Math.abs(bar.value)));
  const gap = 42;
  const available = CONTENT_WIDTH - 220;
  const barWidth = Math.min(170, (available - gap * (bars.length - 1)) / Math.max(1, bars.length));
  const totalWidth = bars.length * barWidth + gap * (bars.length - 1);
  const startX = -totalWidth / 2 + barWidth / 2;
  const baseline = 300;
  const maxHeight = 390;
  const refs: { bar: Rect; value: Txt; label: Txt; detail?: Txt }[] = [];
  const animations: ThreadGenerator[] = [];

  addAll(
    root,
    <Line
      points={[[-totalWidth / 2 - 40, baseline], [totalWidth / 2 + 40, baseline]]}
      stroke={withAlpha(theme.foreground, 0.45)}
      lineWidth={2}
    />,
  );

  bars.forEach((item, i) => {
    const color = item.color ?? palette[i % palette.length];
    const x = startX + i * (barWidth + gap);
    const height = (Math.abs(item.value) / maxValue) * maxHeight;
    const bar = createRef<Rect>();
    const value = createRef<Txt>();
    const label = createRef<Txt>();
    const detail = item.detail ? createRef<Txt>() : undefined;
    addAll(
      root,
      <Rect
        ref={bar}
        x={x}
        y={baseline}
        width={barWidth}
        height={0}
        offset={[0, 1]}
        radius={12}
        fill={color}
        opacity={0.92}
      />,
      <Txt
        ref={value}
        x={x}
        y={baseline - height - 32}
        width={barWidth + 40}
        textAlign={'center'}
        text={beat.unit ? `${formatTick(item.value)} ${beat.unit}` : formatTick(item.value)}
        fill={theme.foreground}
        fontFamily={theme.mono}
        fontSize={22}
        fontWeight={600}
      />,
      <Txt
        ref={label}
        x={x}
        y={baseline + 38}
        width={barWidth + 60}
        textAlign={'center'}
        text={item.label}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={24}
        fontWeight={600}
        textWrap
      />,
      detail
        ? <Txt
            ref={detail}
            x={x}
            y={baseline + 96}
            width={barWidth + 60}
            textAlign={'center'}
            text={item.detail ?? ''}
            fill={theme.muted}
            fontFamily={theme.font}
            fontSize={18}
            textWrap
          />
        : undefined,
    );
    refs.push({bar: bar(), value: value(), label: label(), detail: detail?.()});
    value().opacity(0);
    label().opacity(0);
    if (detail) detail().opacity(0);
    animations.push(
      chain(
        waitFor(cueDelay(beat, i, 0.15 + i * 0.12)),
        all(
          trace(value => bar().height(height * value), 0.8),
          chain(
            waitFor(0.45),
            all(
              value().opacity(1, 0.3),
              label().opacity(1, 0.3),
              detail ? detail().opacity(1, 0.3) : waitFor(0),
            ),
          ),
        ),
      ),
    );
  });

  if (beat.caption) {
    addAll(
      chrome,
      <Txt
        x={0}
        y={H / 2 - 60}
        width={CONTENT_WIDTH - 160}
        textAlign={'center'}
        text={beat.caption}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={22}
        textWrap
      />,
    );
  }

  recordCueMotion(Math.min(bars.length, 5));
  return {
    root,
    staggered: [],
    extras: animations,
    bbox: contentBox(0, 170, totalWidth + 100, maxHeight + 220),
  };
}
