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

export function buildFormula(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const formula = createRef<Node>();
  const tex = beat.formula ?? '';
  const formulaSize = Math.max(40, Math.min(88, 1400 / Math.max(12, tex.length * 0.32)));

  addAll(root, 
    <Rect layout
      x={0}
      y={90}
      width={CONTENT_WIDTH - 120}
      height={340}
      radius={36}
      fill={new Gradient({
        type: 'radial',
        from: [0, 0],
        to: [0, 0],
        fromRadius: 0,
        toRadius: 640,
        stops: [
          {offset: 0, color: `${accent}18`},
          {offset: 1, color: `${theme.surface}dd`},
        ],
      })}
      stroke={`${accent}33`}
      lineWidth={1.5}
    />,
    <Latex
      ref={formula}
      tex={tex}
      fill={theme.foreground}
      fontSize={formulaSize}
      y={80}
    />,
  );

  const formulaNode = formula();
  return {
    root,
    staggered: [textOpacity(formulaNode)],
    extras: [focusFlow(beat, [formulaNode], true)],
  };
}
