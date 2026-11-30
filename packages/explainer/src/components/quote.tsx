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

export function buildQuote(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  const accent = beat.accent ?? theme.accent;
  const quote = textOpacity(
    <Txt
      x={0}
      y={0}
      width={W - 360}
      textAlign={'center'}
      text={beat.title ?? beat.subtitle ?? ''}
      fill={theme.foreground}
      fontFamily={theme.font}
      fontSize={54}
      fontStyle={'italic'}
      fontWeight={500}
      lineHeight={'140%'}
      textWrap
    />,
  );

  addAll(root, 
    <Txt
      x={LEFT + 120}
      y={-H / 2 + 90}
      width={400}
      textAlign={'left'}
      text={`${pad(index + 1)} · QUOTE`}
      fill={theme.muted}
      fontFamily={theme.mono}
      fontSize={19}
      letterSpacing={3}
    />,
    <Txt
      x={-W / 2 + 320}
      y={-250}
      text={'“'}
      fill={accent}
      fontFamily={'Georgia, serif'}
      fontSize={260}
      opacity={0.35}
    />,
    quote,
    beat.attribution
      ? <Txt
          x={0}
          y={250}
          width={900}
          textAlign={'center'}
          text={`— ${beat.attribution}`}
          fill={accent}
          fontFamily={theme.font}
          fontSize={28}
          letterSpacing={1}
        />
      : undefined,
  );

  return {
    root,
    staggered: [quote],
    extras: [],
    bbox: contentBox(0, 40, CONTENT_WIDTH - 120, 500),
  };
}
