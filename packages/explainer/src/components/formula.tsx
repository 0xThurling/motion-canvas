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
import {cuesFor} from '../cues';

export function buildFormula(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const formula = createRef<Latex>();
  const tex = beat.formula ?? '';
  const parts = beat.formula_parts ?? [];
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
      tex={parts.length ? `{{${parts[0].tex}}}` : tex}
      fill={theme.foreground}
      fontSize={formulaSize}
      y={80}
    />,
  );

  const formulaNode = formula();
  const extras: ThreadGenerator[] = [];
  if (parts.length > 1) {
    const cues = cuesFor(beat, 'formula');
    const sceneStart = beat.start ?? 0;
    let revealed = 1;
    const rendered = () =>
      parts
        .slice(0, Math.max(1, revealed))
        .map(part => `{{${part.tex}}}`)
        .join('');
    extras.push(
      (function* () {
        for (let index = 1; index < parts.length; index++) {
          const cue = cues.find(item => (item.index ?? 0) === index);
          const at = cue?.at != null ? cue.at - sceneStart - 0.18 : 0.5 + index * 0.8;
          const wait = at - useTime();
          if (wait > 0) yield* waitFor(wait);
          revealed = index + 1;
          yield* all(
            formula().tex(rendered(), 0.45),
            formula().scale(1.03, 0.18, easeOutCubic),
            formula().scale(1, 0.3, easeOutCubic),
          );
        }
      })(),
    );
  } else {
    extras.push(focusFlow(beat, [formulaNode], true));
  }
  return {
    root,
    staggered: [textOpacity(formulaNode)],
    extras,
    bbox: contentBox(0, 90, CONTENT_WIDTH - 120, 360),
  };
}
