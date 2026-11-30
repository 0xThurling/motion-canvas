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

export function buildDiagram(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const items = sceneItems(beat).slice(0, 4);
  const cardWidth = 290;
  const gap = 100;
  const totalWidth = items.length * cardWidth + (items.length - 1) * gap;
  const startX = -totalWidth / 2 + cardWidth / 2;
  const nodes: Node[] = [];
  const arrows: ThreadGenerator[] = [];
  const y = 100;

  items.forEach((item, i) => {
    const x = startX + i * (cardWidth + gap);
    const card = textOpacity(
      <Rect layout
        x={x}
        y={y}
        width={cardWidth}
        height={250}
        radius={26}
        fill={withAlpha(theme.surface, 0.42)}
        stroke={withAlpha(accent, 0.5)}
        lineWidth={1.5}
        padding={26}
        direction={'column'}
        alignItems={'center'}
        justifyContent={'center'}
        gap={14}
      >
        <Txt
          text={item.label}
          fill={theme.foreground}
          fontFamily={theme.font}
          fontSize={27}
          fontWeight={700}
          textAlign={'center'}
          width={'100%'}
          textWrap
        />
        {item.detail ? (
          <Txt
            text={item.detail}
            fill={theme.muted}
            fontFamily={theme.font}
            fontSize={20}
            textAlign={'center'}
            lineHeight={'135%'}
            width={'100%'}
            textWrap
          />
        ) : null}
      </Rect>,
    );
    nodes.push(card);
    addAll(root, card);

    if (i < items.length - 1) {
      const line = createRef<Line>();
      addAll(root, 
        <Line
          ref={line}
          points={[
            [x + cardWidth / 2 + 14, y],
            [x + cardWidth / 2 + gap - 14, y],
          ]}
          stroke={accent}
          lineWidth={3}
          endArrow
          arrowSize={12}
          end={0}
        />,
      );
      arrows.push(
        chain(
          waitFor(cueDelay(beat, i, 0.15)),
          trace(value => line().end(value), 0.35),
        ),
      );
    }
  });

  arrows.push(focusFlow(beat, nodes, true));
  recordCueMotion(Math.min(nodes.length, 6));
  return {
    root,
    staggered: nodes,
    extras: arrows,
    bbox: contentBox(0, -20, CONTENT_WIDTH - 60, 440),
  };
}
