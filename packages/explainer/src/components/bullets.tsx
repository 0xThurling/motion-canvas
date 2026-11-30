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

export function buildBullets(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const bullets = (beat.bullets?.length ? beat.bullets : sceneItems(beat).map(item => item.label)).slice(0, 5);
  const fontSize = fitBody(bullets.reduce((a, b) => (b.length > a.length ? b : a), ''), 42);
  const rows: Node[] = [];

  const list = (
    <Layout layout
      x={LEFT + CONTENT_WIDTH / 2}
      y={20}
      width={CONTENT_WIDTH}
      direction={'column'}
      gap={36}
      alignItems={'start'}
    >
      {bullets.map((bullet, i) => {
        const row = textOpacity(
          <Layout layout direction={'row'} gap={24} alignItems={'start'} width={CONTENT_WIDTH}>
            <Txt
              text={pad(i + 1)}
              width={56}
              textAlign={'left'}
              fill={accent}
              fontFamily={theme.mono}
              fontSize={22}
              fontWeight={500}
              marginTop={8}
            />
            <Txt
              width={CONTENT_WIDTH - 90}
              textAlign={'left'}
              text={bullet}
              fill={theme.foreground}
              fontFamily={theme.font}
              fontSize={fontSize}
              lineHeight={'135%'}
              textWrap
            />
          </Layout>,
        );
        rows.push(row);
        return row;
      })}
    </Layout>
  );

  addAll(
    root,
    <Line
      points={[
        [LEFT + 12, -190],
        [LEFT + 12, 260],
      ]}
      stroke={withAlpha(accent, 0.35)}
      lineWidth={2}
    />,
    list,
  );

  return {
    root,
    staggered: rows,
    extras: [focusFlow(beat, rows, true)],
    bbox: contentBox(0, 20, CONTENT_WIDTH, 460),
  };
}
