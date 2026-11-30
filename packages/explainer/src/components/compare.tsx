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

export function buildCompare(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const groups: Node[] = [];

  const column = (side: Side, x: number, color: string) => {
    const points = side.points.slice(0, 4);
    const group = textOpacity(
      <Layout layout
        x={x}
        y={70}
        width={680}
        direction={'column'}
        alignItems={'start'}
        gap={24}
      >
        <Txt
          text={side.title ?? ''}
          fill={color}
          fontFamily={theme.font}
          fontSize={38}
          fontWeight={700}
          width={'100%'}
          textWrap
        />
        <Rect width={76} height={4} radius={2} fill={color} />
        {points.map(point => (
          <Layout layout direction={'row'} gap={18} alignItems={'start'} width={'100%'}>
            <Circle size={11} fill={color} marginTop={12} />
            <Txt
              text={point}
              fill={theme.foreground}
              fontFamily={theme.font}
              fontSize={28}
              lineHeight={'135%'}
              textWrap
              width={'94%'}
            />
          </Layout>
        ))}
      </Layout>,
    );
    groups.push(group);
    return group;
  };

  addAll(
    root,
    column(beat.left as Side, -390, accent),
    column(beat.right as Side, 390, theme.accent_alt),
    <Line
      points={[[0, -80], [0, 420]]}
      stroke={withAlpha(theme.muted, 0.28)}
      lineWidth={1.5}
    />,
    <Circle x={0} y={150} size={72} fill={theme.background} stroke={withAlpha(theme.muted, 0.35)} lineWidth={1.5}>
      <Txt text={'VS'} fill={theme.muted} fontFamily={theme.mono} fontSize={20} />
    </Circle>,
  );

  return {
    root,
    staggered: groups,
    extras: [focusFlow(beat, groups, true)],
    bbox: contentBox(0, 80, CONTENT_WIDTH, 500),
  };
}
