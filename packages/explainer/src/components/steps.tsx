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

export function buildSteps(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const items = sceneItems(beat).slice(0, 5);
  const startX = -660;
  const endX = 660;
  const y = 40;
  const spacing = items.length > 1 ? (endX - startX) / (items.length - 1) : 0;
  const line = createRef<Line>();
  const groups: Node[] = [];
  const extras: ThreadGenerator[] = [];

  addAll(
    root,
    <Line
      ref={line}
      points={[[startX, y], [endX, y]]}
      stroke={withAlpha(theme.muted, 0.55)}
      lineWidth={2}
      endArrow
      arrowSize={10}
      end={0}
    />,
  );
  extras.push(chain(waitFor(0.15), line().end(1, 0.8, easeOutCubic)));

  items.forEach((item, i) => {
    const x = startX + spacing * i;
    const group = textOpacity(
      <Layout layout={false} x={x} y={0} width={300} height={340}>
        <Circle x={0} y={y} size={48} fill={theme.background} stroke={accent} lineWidth={2.5}>
          <Txt
            text={pad(i + 1)}
            fill={accent}
            fontFamily={theme.mono}
            fontSize={18}
            fontWeight={500}
          />
        </Circle>
        <Txt
          x={0}
          y={y + 86}
          width={280}
          textAlign={'center'}
          text={item.label}
          fill={theme.foreground}
          fontFamily={theme.font}
          fontSize={28}
          fontWeight={700}
          textWrap
        />
        {item.detail ? (
          <Txt
            x={0}
            y={y + 146}
            width={260}
            textAlign={'center'}
            text={item.detail}
            fill={theme.muted}
            fontFamily={theme.font}
            fontSize={20}
            lineHeight={'135%'}
            textWrap
          />
        ) : null}
      </Layout>,
    );
    groups.push(group);
    root.add(group);
  });

  extras.push(focusFlow(beat, groups, true));
  return {
    root,
    staggered: groups,
    extras,
    bbox: contentBox(0, 60, CONTENT_WIDTH, 460),
  };
}
