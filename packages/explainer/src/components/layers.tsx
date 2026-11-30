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

export function buildLayers(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const layers = (beat.layers ?? []).slice(0, 7);
  const gap = 24;
  const available = 560;
  const blockHeight = Math.min(96, (available - gap * (layers.length - 1)) / layers.length);
  const top = -H / 2 + 365;
  const blocks: Node[] = [];
  const arrows: ThreadGenerator[] = [];

  layers.forEach((layer, i) => {
    const y = top + blockHeight / 2 + i * (blockHeight + gap);
    const block = textOpacity(
      <Rect
        layout
        x={0}
        y={y}
        width={1180}
        height={blockHeight}
        radius={14}
        fill={withAlpha(theme.surface, 0.38)}
        stroke={withAlpha(accent, 0.38)}
        lineWidth={1.2}
        padding={[0, 30]}
        direction={'row'}
        alignItems={'center'}
        justifyContent={'space-between'}
      >
        <Layout layout direction={'row'} alignItems={'center'} gap={18}>
          <Txt
            text={pad(i + 1)}
            fill={accent}
            fontFamily={theme.mono}
            fontSize={17}
          />
          <Txt
            text={layer.label}
            fill={theme.foreground}
            fontFamily={theme.font}
            fontSize={29}
            fontWeight={600}
          />
        </Layout>
        {layer.detail ? (
          <Txt
            text={layer.detail}
            fill={theme.muted}
            fontFamily={theme.font}
            fontSize={21}
            textAlign={'right'}
            width={540}
            textWrap
          />
        ) : null}
      </Rect>,
    );
    blocks.push(block);
    root.add(block);

    if (i < layers.length - 1) {
      const line = createRef<Line>();
      addAll(
        root,
        <Line
          ref={line}
          points={[
            [0, y + blockHeight / 2 + 3],
            [0, y + blockHeight / 2 + gap - 3],
          ]}
          stroke={accent}
          lineWidth={2}
          endArrow
          arrowSize={10}
          end={0}
        />,
      );
      arrows.push(
        chain(
          waitFor(cueDelay(beat, i, 0.1)),
          trace(value => line().end(value), 0.25),
        ),
      );
    }
  });

  if (beat.caption) {
    const captionY = top + layers.length * blockHeight + (layers.length - 1) * gap + 38;
    addAll(
      root,
      <Txt
        x={0}
        y={Math.min(H / 2 - 70, captionY)}
        width={CONTENT_WIDTH - 120}
        textAlign={'center'}
        text={beat.caption}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={23}
        textWrap
      />,
    );
  }

  arrows.push(focusFlow(beat, blocks, true));
  recordCueMotion(Math.min(blocks.length, 6));
  return {
    root,
    staggered: blocks,
    extras: arrows,
    bbox: contentBox(0, 40, CONTENT_WIDTH - 80, 520),
  };
}
