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
import {recordCueMotion} from '../motion';

export function buildMatMul(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const alt = theme.accent_alt;
  const a = beat.matrix_a;
  const b = beat.matrix_b;
  if (!a || !b || a.values.length === 0 || b.values.length === 0) {
    return {root, staggered: [], extras: []};
  }
  const timelineCues = cuesFor(beat, 'matmul');
  const steps: MatMulStep[] = timelineCues.length
    ? timelineCues.map(cue => ({
        row: cue.row ?? 0,
        col: cue.col ?? 0,
        label: cue.label,
        at: cue.at,
        until: cue.until,
      }))
    : beat.matmul_steps ?? [];
  const cell = 84;
  const gap = 8;
  const aCols = a.values[0].length;
  const bCols = b.values[0].length;
  const aWidth = aCols * cell + (aCols - 1) * gap;
  const bWidth = bCols * cell + (bCols - 1) * gap;
  const aHeight = a.values.length * cell + (a.values.length - 1) * gap;
  const bHeight = b.values.length * cell + (b.values.length - 1) * gap;
  const aX = -690;
  const bX = 0;
  const cX = 690;
  const centerY = 30;

  const product = a.values.map(row =>
    Array.from({length: bCols}, (_unused, j) =>
      row.reduce((sum, value, k) => sum + value * (b.values[k]?.[j] ?? 0), 0),
    ),
  );
  let aCells: Rect[][] = [];
  let bCells: Rect[][] = [];
  let cCells: Rect[][] = [];
  let cTexts: Txt[][] = [];
  const allCells: Rect[] = [];
  const baseFill = withAlpha(theme.surface, 0.55);
  const baseStroke = withAlpha(theme.muted, 0.18);

  const addMatrix = (
    matrix: MatrixInput,
    x: number,
    y: number,
    rows: number,
    cols: number,
    isProduct = false,
  ) => {
    addAll(
      root,
      <Txt
        x={x}
        y={y - (rows * cell + (rows - 1) * gap) / 2 - 38}
        width={cols * cell + (cols - 1) * gap + 80}
        textAlign={'center'}
        text={`${matrix.label}  ${rows}×${cols}`}
        fill={theme.muted}
        fontFamily={theme.mono}
        fontSize={18}
        letterSpacing={2}
      />,
    );
    const rowLabels = matrix.row_labels ?? [];
    const colLabels = matrix.col_labels ?? [];
    for (let row = 0; row < rows; row++) {
      if (rowLabels[row]) {
        addAll(
          root,
          <Txt
            x={x - (cols * cell + (cols - 1) * gap) / 2 - 24}
            y={y - (rows * cell + (rows - 1) * gap) / 2 + cell / 2 + row * (cell + gap)}
            width={42}
            textAlign={'right'}
            text={rowLabels[row]}
            fill={theme.muted}
            fontFamily={theme.mono}
            fontSize={14}
          />,
        );
      }
    }
    for (let col = 0; col < cols; col++) {
      if (colLabels[col]) {
        addAll(
          root,
          <Txt
            x={x - (cols * cell + (cols - 1) * gap) / 2 + cell / 2 + col * (cell + gap)}
            y={y - (rows * cell + (rows - 1) * gap) / 2 - 26}
            width={cell + 10}
            textAlign={'center'}
            text={colLabels[col]}
            fill={theme.muted}
            fontFamily={theme.mono}
            fontSize={14}
          />,
        );
      }
    }
    const cellRefs: Rect[][] = [];
    const textRefs: Txt[][] = [];
    for (let row = 0; row < rows; row++) {
      const rowRefs: Rect[] = [];
      const rowTexts: Txt[] = [];
      for (let col = 0; col < cols; col++) {
        const x0 = x - (cols * cell + (cols - 1) * gap) / 2 + cell / 2 + col * (cell + gap);
        const y0 = y - (rows * cell + (rows - 1) * gap) / 2 + cell / 2 + row * (cell + gap);
        const rect = (
          <Rect
            layout
            x={x0}
            y={y0}
            width={cell}
            height={cell}
            radius={7}
            fill={baseFill}
            stroke={baseStroke}
            lineWidth={1}
            alignItems={'center'}
            justifyContent={'center'}
          >
            <Txt
              text={isProduct ? '' : formatNumber(matrix.values[row]?.[col] ?? 0)}
              fill={theme.foreground}
              fontFamily={theme.mono}
              fontSize={20}
            />
          </Rect>
        ) as Rect;
        root.add(rect);
        rowRefs.push(rect);
        allCells.push(rect);
        rowTexts.push(rect.children()[0] as Txt);
      }
      cellRefs.push(rowRefs);
      textRefs.push(rowTexts);
    }
    return {cells: cellRefs, texts: textRefs};
  };

  aCells = addMatrix(a, aX, centerY, a.values.length, aCols).cells;
  bCells = addMatrix(b, bX, centerY, b.values.length, bCols).cells;
  const productCells = addMatrix(
    {
      label: 'C',
      values: product,
      row_labels: a.row_labels,
      col_labels: b.col_labels,
    },
    cX,
    centerY,
    product.length,
    bCols,
    true,
  );
  cCells = productCells.cells;
  cTexts = productCells.texts;

  addAll(
    root,
    <Txt
      x={(aX + aWidth / 2 + bX - bWidth / 2) / 2}
      y={centerY}
      width={80}
      textAlign={'center'}
      text={'×'}
      fill={theme.muted}
      fontFamily={theme.mono}
      fontSize={38}
    />,
    <Txt
      x={(bX + bWidth / 2 + cX - bWidth / 2) / 2}
      y={centerY}
      width={80}
      textAlign={'center'}
      text={'='}
      fill={theme.muted}
      fontFamily={theme.mono}
      fontSize={38}
    />,
  );

  const equation = createRef<Txt>();
  const stepLabel = createRef<Txt>();
  addAll(
    chrome,
    <Txt
      ref={stepLabel}
      x={0}
      y={H / 2 - 155}
      width={CONTENT_WIDTH - 120}
      textAlign={'center'}
      text={''}
      fill={theme.muted}
      fontFamily={theme.mono}
      fontSize={20}
      letterSpacing={1}
    />,
    <Txt
      ref={equation}
      x={0}
      y={330}
      width={CONTENT_WIDTH - 120}
      textAlign={'center'}
      text={''}
      fill={theme.foreground}
      fontFamily={theme.mono}
      fontSize={26}
    />,
  );

  const extras: ThreadGenerator[] = [];
  const animate = function* (): ThreadGenerator {
    const valid = steps.filter(
      step =>
        step.row >= 0 &&
        step.row < a.values.length &&
        step.col >= 0 &&
        step.col < bCols,
    );
    const scheduled = scheduleCues(valid, beat, storyboard.lead_in ?? 0.45, {
      maxHold: 2.0,
      tail: 0.2,
    });
    yield* runCues(
      scheduled,
      ({cue: step}) => {
        const rowValues = a.values[step.row];
        const terms = rowValues.map(
          (value, k) => `${formatNumber(value)}×${formatNumber(b.values[k][step.col])}`,
        );
        equation().text(`${terms.join(' + ')} = ${formatNumber(product[step.row][step.col])}`);
        stepLabel().text(step.label ?? `row ${step.row + 1} × column ${step.col + 1}`);
        const highlight = all(
          ...aCells[step.row].map(cellRef =>
            all(cellRef.fill(withAlpha(accent, 0.24), 0.25), cellRef.stroke(accent, 0.25)),
          ),
          ...bCells.map(row => row[step.col]).map(cellRef =>
            all(cellRef.fill(withAlpha(alt, 0.24), 0.25), cellRef.stroke(alt, 0.25)),
          ),
          ...allCells
            .filter(
              cellRef =>
                !aCells[step.row].includes(cellRef) &&
                !bCells.some(row => row[step.col] === cellRef),
            )
            .map(cellRef => cellRef.opacity(0.34, 0.2)),
        );
        const out = cCells[step.row]?.[step.col];
        const outText = cTexts[step.row]?.[step.col];
        if (!out || !outText) return highlight;
        outText.text(formatNumber(product[step.row][step.col]));
        return all(
          highlight,
          out.fill(withAlpha(alt, 0.3), 0.2),
          out.stroke(alt, 0.2),
          out.scale(1.12, 0.25, easeOutCubic),
          out.scale(1, 0.4, easeOutCubic),
        );
      },
      ({cue: step}) =>
        all(
          ...aCells[step.row].map(cellRef =>
            all(cellRef.fill(baseFill, 0.2), cellRef.stroke(baseStroke, 0.2)),
          ),
          ...bCells.map(row => row[step.col]).map(cellRef =>
            all(cellRef.fill(baseFill, 0.2), cellRef.stroke(baseStroke, 0.2)),
          ),
          ...allCells.map(cellRef => cellRef.opacity(1, 0.2)),
        ),
    );
  };
  extras.push(animate());
  return {
    root,
    staggered: [],
    extras,
    bbox: contentBox(0, 20, aWidth + bWidth * 2 + 300, 560),
  };
}
