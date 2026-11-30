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

export function buildTitle(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  const accent = beat.accent ?? theme.accent;
  const title = beat.title ?? storyboard.title ?? storyboard.topic;
  const underline = createRef<Rect>();
  const titleRef = createRef<Txt>();
  const subtitleRef = createRef<Txt>();

  addAll(root, 
    <Circle x={0} y={-40} size={1100} fill={new Gradient({
      type: 'radial',
      from: [0, 0],
      to: [0, 0],
      fromRadius: 0,
      toRadius: 560,
      stops: [
        {offset: 0, color: withAlpha(accent, 0.18)},
        {offset: 1, color: withAlpha(accent, 0)},
      ],
    })} />,
    <Circle x={0} y={-40} size={720} stroke={withAlpha(accent, 0.16)} lineWidth={1.2} />,
    <Circle x={0} y={-40} size={920} stroke={withAlpha(theme.accent_alt, 0.12)} lineWidth={1} />,
    <Circle x={0} y={-40} size={1120} stroke={withAlpha(theme.accent_pink, 0.09)} lineWidth={1} />,
    <Layout layout
      x={0}
      y={-H / 2 + 150}
      direction={'row'}
      alignItems={'center'}
      gap={16}
    >
      <Rect layout width={8} height={8} radius={4} fill={accent} />
      <Txt
        text={`A VISUAL EXPLAINER  ·  ${pad(index + 1)}`}
        fill={theme.muted}
        fontFamily={theme.mono}
        fontSize={20}
        letterSpacing={4}
      />
    </Layout>,
    <Txt
      ref={titleRef}
      x={0}
      y={-60}
      width={W - 300}
      textAlign={'center'}
      text={title}
      fill={theme.foreground}
      fontFamily={theme.font}
      fontSize={fitTitle(title, 100)}
      fontWeight={800}
      lineHeight={'105%'}
      textWrap
    />,
    <Rect layout
      ref={underline}
      x={0}
      y={110}
      width={0}
      height={6}
      radius={3}
      fill={accent}
    />,
    beat.subtitle
      ? <Txt
          ref={subtitleRef}
          x={0}
          y={190}
          width={W - 420}
          textAlign={'center'}
          text={beat.subtitle}
          fill={theme.muted}
          fontFamily={theme.font}
          fontSize={32}
          lineHeight={'145%'}
          textWrap
        />
      : undefined,
    <Txt
      x={0}
      y={H / 2 - 110}
      width={W - 400}
      textAlign={'center'}
      text={storyboard.topic}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={22}
      opacity={0.75}
    />,
  );

  const staggered: Node[] = [textOpacity(titleRef())];
  if (beat.subtitle) staggered.push(textOpacity(subtitleRef()));

  return {
    root,
    staggered,
    bbox: contentBox(0, 0, CONTENT_WIDTH, 620),
    extras: [
      chain(
        waitFor(0.35),
        all(
          underline().width(240, 0.8, easeOutCubic),
          underline().opacity(1, 0.4),
        ),
      ),
    ],
  };
}
