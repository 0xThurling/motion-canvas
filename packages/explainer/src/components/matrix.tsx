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

export function buildMatrix(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const rows = beat.row_labels ?? [];
  const cols = beat.col_labels ?? [];
  const values = beat.values ?? [];
  const cell = Math.min(84, 660 / Math.max(rows.length, cols.length, 1));
  const gridW = cell * cols.length;
  const gridH = cell * rows.length;
  const gridX = 90;
  const gridY = 90;
  const left = gridX - gridW / 2;
  const top = gridY - gridH / 2;
  const highlighted = new Set(
    (beat.highlights ?? []).map(item => `${item.row}-${item.col}`),
  );
  const cells: Rect[] = [];

  cols.forEach((label, col) => {
    addAll(
      root,
      <Txt
        x={left + (col + 0.5) * cell}
        y={top - 34}
        width={cell - 4}
        textAlign={'center'}
        text={label}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={18}
        textWrap
      />,
    );
  });

  rows.forEach((label, row) => {
    addAll(
      root,
      <Txt
        x={left - 30 - 95}
        y={top + (row + 0.5) * cell}
        width={190}
        textAlign={'right'}
        text={label}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={20}
        fontWeight={500}
        textWrap
      />,
    );
    cols.forEach((_col, col) => {
      const value = Math.max(0, Math.min(1, Number(values[row]?.[col] ?? 0)));
      const isHighlighted = highlighted.has(`${row}-${col}`);
      const cellNode = (
        <Rect
          layout
          x={left + (col + 0.5) * cell}
          y={top + (row + 0.5) * cell}
          width={cell - 6}
          height={cell - 6}
          radius={8}
          fill={mixHex(theme.surface, value > 0.45 ? theme.warning : accent, 0.12 + value * 0.82)}
          stroke={isHighlighted ? theme.accent_alt : withAlpha(theme.muted, 0.16)}
          lineWidth={isHighlighted ? 3 : 1}
          alignItems={'center'}
          justifyContent={'center'}
        >
          <Txt
            text={value.toFixed(2)}
            fill={value > 0.55 ? theme.background : theme.foreground}
            fontFamily={theme.mono}
            fontSize={Math.max(12, cell * 0.22)}
          />
        </Rect>
      );
      textOpacity(cellNode);
      cells.push(cellNode as Rect);
    });
  });
  root.add(cells);

  const note =
    beat.caption ??
    (beat.highlights ?? [])
      .map(item => item.label)
      .filter(Boolean)
      .join(' · ');
  if (note) {
    addAll(
      root,
      <Txt
        x={gridX}
        y={top + gridH + 60}
        width={CONTENT_WIDTH - 80}
        textAlign={'center'}
        text={note}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={23}
        textWrap
      />,
    );
  }

  return {
    root,
    staggered: cells,
    extras: [],
    bbox: contentBox(0, 90, CONTENT_WIDTH - 100, 520),
  };
}
