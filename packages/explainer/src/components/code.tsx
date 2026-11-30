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
import {cuesFor, runCues, scheduleCues} from '../cues';

export function buildCode(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const code = beat.code?.content ?? '';
  const codeLines = code.replace(/\t/g, '  ').split('\n');
  const fontSize = codeFontSize(codeLines);
  const panelHeight = 610;
  const panelTop = -panelHeight / 2 + 120;
  const codeRef = createRef<Code>();
  const band = createRef<Rect>();
  const fullSelection = codeLinesRange(0, Math.max(0, codeLines.length - 1));
  const lineHeight = fontSize * 1.5;
  const codeTop = panelTop + 34;
  const extras: ThreadGenerator[] = [];

  const focusFlowForCode = function* (): ThreadGenerator {
    yield* codeRef().selection(fullSelection, 0.01);
    const timelineCues = cuesFor(beat, 'code');
    const focus = timelineCues.length
      ? timelineCues.map(cue => ({
          line: cue.line ?? 1,
          at: cue.at,
          until: cue.until,
        }))
      : (beat.code_focus ?? []).map((line, index) => ({
          line,
          at: beat.code_focus_at?.[index],
          until: beat.code_focus_until?.[index],
        }));
    if (focus.length === 0 || typeof beat.duration !== 'number') return;
    const steps = scheduleCues(focus, beat, storyboard.lead_in ?? 0.45, {
      maxHold: 1.8,
    lead: 0.12,
    });
    yield* runCues(
      steps,
      step => {
        const lineIndex = step.cue.line - 1;
        if (lineIndex < 0 || lineIndex >= codeLines.length) return waitFor(0);
        return all(
          codeRef().selection(codeLinesRange(lineIndex, lineIndex), 0.3),
          band().y(codeTop + (lineIndex + 0.5) * lineHeight, 0.25, easeInCubic),
          band().opacity(1, 0.2),
        );
      },
      () =>
        all(
          codeRef().selection(fullSelection, 0.2),
          band().opacity(0, 0.2),
        ),
    );
  };

  addAll(
    root,
    <Rect
      x={0}
      y={120}
      width={CONTENT_WIDTH}
      height={panelHeight}
      radius={18}
      fill={mixHex(theme.background, theme.surface, 0.42)}
      stroke={withAlpha(theme.muted, 0.14)}
      lineWidth={1}
    />,
    <Rect
      ref={band}
      x={0}
      y={codeTop + lineHeight / 2}
      width={CONTENT_WIDTH - 20}
      height={lineHeight - 2}
      radius={5}
      fill={withAlpha(accent, 0.12)}
      opacity={0}
    />,
    <Code
      ref={codeRef}
      code={code}
      highlighter={highlighterFor(beat.code?.language)}
      selection={fullSelection}
      drawHooks={{
        token(ctx, text, position, color, selection) {
          ctx.fillStyle = color ?? theme.foreground;
          ctx.globalAlpha *= 0.7 + 0.3 * selection;
          ctx.fillText(text, position.x, position.y);
        },
      }}
      x={-CONTENT_WIDTH / 2 + 42}
      y={codeTop}
      offset={[-1, -1]}
      fontSize={fontSize}
      fontFamily={theme.mono}
      lineHeight={'150%'}
      fill={theme.foreground}
    />,
  );
  codeRef().selection(fullSelection);

  extras.push(focusFlowForCode());
  return {
    root,
    staggered: [],
    extras,
    bbox: contentBox(0, 120, CONTENT_WIDTH, 610),
  };
}
