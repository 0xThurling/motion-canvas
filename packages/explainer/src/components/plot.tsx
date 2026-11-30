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
import {cuesFor} from '../cues';
import {niceTicks} from '../cartesian';
import {trace as traceMotion} from '../motion-primitives';
import {recordCueMotion} from '../motion';

export function buildPlot(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const palette = [accent, theme.accent_alt, theme.warning, theme.accent_pink];
  const series = beat.series ?? [];
  const plotLeft = -620;
  const plotRight = 700;
  const plotTop = -70;
  const plotBottom = 350;

  const xs = series.flatMap(item => item.points.map(point => point[0]));
  const ys = series.flatMap(item => item.points.map(point => point[1]));
  const xMin = beat.x_range?.[0] ?? Math.min(...xs);
  const xMax = beat.x_range?.[1] ?? Math.max(...xs);
  const yMin = beat.y_range?.[0] ?? Math.min(0, ...ys);
  const yMax = beat.y_range?.[1] ?? Math.max(...ys);
  const xPad = (xMax - xMin) * 0.05 || 1;
  const yPad = (yMax - yMin) * 0.12 || 1;
  const x0 = xMin - xPad;
  const x1 = xMax + xPad;
  const y0 = Math.min(yMin, yMin - yPad);
  const y1 = yMax + yPad;
  const mapX = (value: number) =>
    plotLeft + ((value - x0) / Math.max(1e-9, x1 - x0)) * (plotRight - plotLeft);
  const mapY = (value: number) =>
    plotBottom - ((value - y0) / Math.max(1e-9, y1 - y0)) * (plotBottom - plotTop);

  for (const value of niceTicks(x0, x1)) {
    const tx = mapX(value);
    if (tx < plotLeft - 1 || tx > plotRight + 1) continue;
    addAll(
      root,
      <Line
        points={[[tx, plotTop], [tx, plotBottom]]}
        stroke={withAlpha(theme.muted, 0.12)}
        lineWidth={1}
      />,
      <Txt
        x={tx}
        y={plotBottom + 30}
        width={90}
        textAlign={'center'}
        text={formatTick(value)}
        fill={theme.muted}
        fontFamily={theme.mono}
        fontSize={16}
      />,
    );
  }
  for (const value of niceTicks(y0, y1)) {
    const ty = mapY(value);
    if (ty < plotTop - 1 || ty > plotBottom + 1) continue;
    addAll(
      root,
      <Line
        points={[[plotLeft, ty], [plotRight, ty]]}
        stroke={withAlpha(theme.muted, 0.12)}
        lineWidth={1}
      />,
      <Txt
        x={plotLeft - 26}
        y={ty}
        width={90}
        textAlign={'right'}
        text={formatTick(value)}
        fill={theme.muted}
        fontFamily={theme.mono}
        fontSize={16}
      />,
    );
  }

  addAll(
    root,
    <Line
      points={[[plotLeft, plotBottom], [plotRight + 12, plotBottom]]}
      stroke={withAlpha(theme.foreground, 0.55)}
      lineWidth={2}
      endArrow
      arrowSize={10}
    />,
    <Line
      points={[[plotLeft, plotBottom], [plotLeft, plotTop - 12]]}
      stroke={withAlpha(theme.foreground, 0.55)}
      lineWidth={2}
      endArrow
      arrowSize={10}
    />,
    <Txt
      x={(plotLeft + plotRight) / 2}
      y={plotBottom + 72}
      width={plotRight - plotLeft}
      textAlign={'center'}
      text={beat.x_label ?? ''}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={22}
    />,
    beat.y_label
      ? <Txt
          x={plotLeft - 120}
          y={(plotTop + plotBottom) / 2}
          width={500}
          textAlign={'center'}
          text={beat.y_label}
          fill={theme.muted}
          fontFamily={theme.font}
          fontSize={22}
          rotation={-90}
        />
      : undefined,
  );

  const curveAnimations: ThreadGenerator[] = [];
  const dots: Node[] = [];
  series.forEach((item, seriesIndex) => {
    const color = item.color ?? palette[seriesIndex % palette.length];
    const points = item.points.map(([x, y]) => [mapX(x), mapY(y)] as [number, number]);
    const glow = createRef<Line>();
    const line = createRef<Line>();
    const trace = createRef<Circle>();
    addAll(
      root,
      <Circle
        ref={trace}
        x={points[0][0]}
        y={points[0][1]}
        size={13}
        fill={color}
        opacity={0}
      />,
      <Line
        ref={glow}
        points={points}
        stroke={color}
        lineWidth={16}
        opacity={0.16}
        radius={24}
        end={0}
      />,
      <Line
        ref={line}
        points={points}
        stroke={color}
        lineWidth={5}
        radius={24}
        end={0}
      />,
    );
    item.points.forEach(([x, y]) => {
      const dot = textOpacity(
        <Circle x={mapX(x)} y={mapY(y)} size={10} fill={color} />,
      );
      dots.push(dot);
      root.add(dot);
    });
    curveAnimations.push(
      chain(
        waitFor(0.18 + seriesIndex * 0.15),
        all(
          traceMotion(value => {
            glow().end(value);
            line().end(value);
          }, 1.0),
          chain(
            trace().opacity(1, 0.15),
            ...points
              .slice(1)
              .map(point => trace().position(point, 0.09, linear)),
            trace().opacity(0, 0.2),
          ),
          ...dots
            .slice(-item.points.length)
            .map((dot, i) =>
              chain(
                waitFor((i / Math.max(1, item.points.length - 1)) * 0.95),
                dot.opacity(1, 0.25),
              ),
            ),
        ),
      ),
    );

    const legendX = plotLeft + 20;
    const legendY = plotTop - 46 + seriesIndex * 30;
    addAll(
      root,
      <Line
        points={[[legendX, legendY], [legendX + 34, legendY]]}
        stroke={color}
        lineWidth={5}
      />,
      <Txt
        x={legendX + 48}
        y={legendY}
        width={420}
        textAlign={'left'}
        text={item.label}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={18}
      />,
    );
  });

  const annotationCues = cuesFor(beat, 'focus');
  for (const [annotationIndex, annotation] of (beat.annotations ?? []).entries()) {
    const ax = mapX(annotation.x);
    const ay = mapY(annotation.y);
    const note = textOpacity(
      <Layout layout={false} x={0} y={0}>
        <Line
          points={[[ax, plotBottom], [ax, ay]]}
          stroke={withAlpha(theme.warning, 0.55)}
          lineWidth={1.5}
          lineDash={[6, 8]}
        />
        <Circle x={ax} y={ay} size={14} fill={theme.warning} />
        <Txt
          x={ax + 18}
          y={ay - 26}
          width={360}
          textAlign={'left'}
          text={annotation.text}
          fill={theme.warning}
          fontFamily={theme.font}
          fontSize={19}
        />
      </Layout>,
    );
    root.add(note);
    const cue = annotationCues[annotationIndex];
    const at =
      cue?.at != null
        ? Math.max(0.1, cue.at - (beat.start ?? 0) - 0.45 - 0.15)
        : 1.0 + annotationIndex * 0.3;
    curveAnimations.push(chain(waitFor(at), note.opacity(1, 0.4)));
  }

  if (beat.caption) {
    addAll(
      chrome,
      <Txt
        x={0}
        y={H / 2 - 58}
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

  recordCueMotion(Math.min(series.length + (beat.annotations?.length ?? 0), 6));
  return {
    root,
    staggered: dots,
    extras: curveAnimations,
    bbox: contentBox(
      (plotLeft + plotRight) / 2,
      (plotTop + plotBottom) / 2,
      plotRight - plotLeft + 260,
      plotBottom - plotTop + 180,
    ),
  };
}
