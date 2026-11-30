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

export function buildOutro(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  const accent = beat.accent ?? theme.accent;
  const points = (beat.bullets?.length ? beat.bullets : sceneItems(beat).map(item => item.label)).slice(0, 4);
  const rows = points.map((point, i) =>
    textOpacity(
      <Layout layout direction={'row'} gap={22} alignItems={'center'} width={W - 500}>
        <Circle size={12} fill={i % 2 === 0 ? accent : theme.accent_alt} />
        <Txt
          text={point}
          fill={theme.foreground}
          fontFamily={theme.font}
          fontSize={34}
          lineHeight={'130%'}
          textWrap
          width={W - 560}
        />
      </Layout>,
    ),
  );

  addAll(root, 
    <Txt
      x={LEFT + 300}
      y={-H / 2 + 90}
      width={500}
      textAlign={'left'}
      text={'WRAP-UP'}
      fill={accent}
      fontFamily={theme.mono}
      fontSize={20}
      letterSpacing={4}
    />,
    <Txt
      x={0}
      y={-250}
      width={W - 360}
      textAlign={'center'}
      text={beat.title ?? 'Key takeaways'}
      fill={theme.foreground}
      fontFamily={theme.font}
      fontSize={fitTitle(beat.title ?? 'Key takeaways', 72)}
      fontWeight={800}
      textWrap
    />,
    <Layout layout
      x={0}
      y={80}
      direction={'column'}
      gap={28}
      alignItems={'start'}
      width={W - 500}
    >
      {rows}
    </Layout>,
    <Txt
      x={0}
      y={H / 2 - 100}
      width={W - 400}
      textAlign={'center'}
      text={storyboard.topic}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={22}
      opacity={0.65}
    />,
  );

  return {
    root,
    staggered: rows,
    extras: [],
    bbox: contentBox(0, 20, CONTENT_WIDTH, 460),
  };
}
