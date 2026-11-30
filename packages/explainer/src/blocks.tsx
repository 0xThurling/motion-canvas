/**
 * Reusable block and grid primitives.
 *
 * The matrix-multiplication scene introduced a useful visual unit: a labelled
 * rectangular cell with a value, a state, and a place in a row/column grid.
 * This module generalises that unit so dashboards, matrices, comparisons, and
 * timelines can all share the same heading, spacing, and cell animation
 * protocol.
 */

import {Layout, Rect, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeOutCubic,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import {addAll, theme, withAlpha} from './shared';
import {fitFontSize} from './text';

export type CellState = 'normal' | 'positive' | 'negative' | 'muted';

export interface CellSpec {
  label?: string;
  value?: string;
  detail?: string;
  color?: string;
  state?: CellState;
}

export interface CellGridOptions {
  x: number;
  y: number;
  cells: CellSpec[][];
  rowLabels?: string[];
  colLabels?: string[];
  cellWidth?: number;
  cellHeight?: number;
  gap?: number;
  baseFill?: string;
  baseStroke?: string;
  valueFontSize?: number;
  labelFontSize?: number;
}

export interface CellGridRefs {
  cells: Rect[][];
  values: Txt[][];
  width: number;
  height: number;
  left: number;
  top: number;
  centers: [number, number][][];
  rowCenters: number[];
  colCenters: number[];
}

export function cellColor(cell: CellSpec, fallback: string): string {
  if (cell.color) return cell.color;
  switch (cell.state ?? 'normal') {
    case 'positive':
      return theme.accent_alt;
    case 'negative':
      return theme.accent_warm;
    case 'muted':
      return theme.muted;
    default:
      return fallback;
  }
}

/**
 * Draw a labelled cell grid at a canvas position. Returns refs so a scene can
 * animate focus, fill values, or move a camera to a specific block.
 */
export function createCellGrid(
  parent: Layout,
  options: CellGridOptions,
): CellGridRefs {
  const rows = options.cells.length;
  const cols = options.cells[0]?.length ?? 0;
  const cellWidth = options.cellWidth ?? 168;
  const cellHeight = options.cellHeight ?? 96;
  const gap = options.gap ?? 16;
  const width = cols * cellWidth + Math.max(0, cols - 1) * gap;
  const height = rows * cellHeight + Math.max(0, rows - 1) * gap;
  const left = options.x - width / 2;
  const top = options.y - height / 2;
  const baseFill = options.baseFill ?? withAlpha(theme.surface, 0.55);
  const baseStroke = options.baseStroke ?? withAlpha(theme.muted, 0.18);
  const valueFontSize = options.valueFontSize ?? 26;
  const labelFontSize = options.labelFontSize ?? 15;

  const cells: Rect[][] = [];
  const values: Txt[][] = [];
  const centers: [number, number][][] = [];
  const rowCenters: number[] = [];
  const colCenters: number[] = [];

  for (let col = 0; col < cols; col++) {
    colCenters.push(left + cellWidth / 2 + col * (cellWidth + gap));
    if (options.colLabels?.[col]) {
      addAll(
        parent,
        <Txt
          x={colCenters[col]}
          y={top - 28}
          width={cellWidth + 30}
          textAlign={'center'}
          text={options.colLabels[col]}
          fill={theme.muted}
          fontFamily={theme.mono}
          fontSize={15}
          letterSpacing={1.5}
        />,
      );
    }
  }

  for (let row = 0; row < rows; row++) {
    rowCenters.push(top + cellHeight / 2 + row * (cellHeight + gap));
    if (options.rowLabels?.[row]) {
      addAll(
        parent,
        <Txt
          x={left - 66}
          y={rowCenters[row]}
          width={110}
          textAlign={'right'}
          text={options.rowLabels[row]}
          fill={theme.muted}
          fontFamily={theme.mono}
          fontSize={15}
          letterSpacing={1.2}
        />,
      );
    }

    const rowCells: Rect[] = [];
    const rowValues: Txt[][] = [];
    const rowCentersList: [number, number][] = [];
    for (let col = 0; col < cols; col++) {
      const cell = options.cells[row][col];
      const color = cellColor(cell, theme.accent);
      const valueRef = createRef<Txt>();
      const card = (
        <Rect
          layout
          x={colCenters[col]}
          y={rowCenters[row]}
          width={cellWidth}
          height={cellHeight}
          radius={14}
          fill={cell.state === 'muted' ? withAlpha(theme.surface, 0.3) : baseFill}
          stroke={withAlpha(color, cell.state === 'normal' ? 0.4 : 0.7)}
          lineWidth={1.5}
          padding={[14, 18]}
          direction={'column'}
          alignItems={'start'}
          justifyContent={'center'}
          gap={4}
        >
          {cell.label ? (
            <Txt
              text={cell.label}
              fill={theme.muted}
              fontFamily={theme.mono}
              fontSize={fitFontSize(
                cell.label,
                theme.mono,
                cellWidth - 36,
                labelFontSize,
                10,
              )}
              letterSpacing={0.5}
            />
          ) : null}
          {cell.value ? (
            <Txt
              ref={valueRef}
              text={cell.value}
              fill={
                cell.state === 'normal' ? theme.foreground : color
              }
              fontFamily={theme.mono}
              fontSize={fitFontSize(
                cell.value,
                theme.mono,
                cellWidth - 36,
                valueFontSize,
                12,
                650,
              )}
              fontWeight={650}
            />
          ) : null}
          {cell.detail ? (
            <Txt
              text={cell.detail}
              fill={theme.muted}
              fontFamily={theme.font}
              fontSize={13}
              textWrap
              width={'100%'}
            />
          ) : null}
        </Rect>
      ) as Rect;
      parent.add(card);
      rowCells.push(card);
      rowValues.push([valueRef()]);
      rowCentersList.push([colCenters[col], rowCenters[row]]);
      void valueRef;
    }
    cells.push(rowCells);
    values.push(rowValues.map(item => item[0]));
    centers.push(rowCentersList);
  }

  return {cells, values, width, height, left, top, centers, rowCenters, colCenters};
}

export interface GridPanelRefs extends CellGridRefs {
  panel: Rect;
  heading?: Txt;
  subheading?: Txt;
  rule: Rect;
  panelWidth: number;
  panelHeight: number;
}

/**
 * A titled panel around a cell grid. The panel owns the spacing contract:
 * heading, rule, column labels, cells, and footer all sit inside one frame.
 */
export function createGridPanel(
  parent: Layout,
  grid: {
    heading?: string | null;
    subheading?: string | null;
    rows: string[];
    columns: string[];
    cells: CellSpec[][];
    cell_width?: number;
    cell_height?: number;
    gap?: number;
    unit?: string | null;
  },
  options: {x?: number; y?: number; accent?: string} = {},
): GridPanelRefs {
  const accent = options.accent ?? theme.accent;
  const cellWidth = grid.cell_width ?? 168;
  const cellHeight = grid.cell_height ?? 96;
  const gap = grid.gap ?? 16;
  const gridWidth =
    grid.columns.length * cellWidth + Math.max(0, grid.columns.length - 1) * gap;
  const gridHeight =
    grid.rows.length * cellHeight + Math.max(0, grid.rows.length - 1) * gap;
  const headingSpace = grid.heading ? 86 : grid.subheading ? 62 : 24;
  const panelWidth = Math.max(gridWidth + 220, 720);
  const panelHeight = gridHeight + headingSpace + 64;
  const x = options.x ?? 0;
  const y = options.y ?? Math.max(80, panelHeight / 2 - 188);

  const panel = (
    <Rect
      x={x}
      y={y}
      width={panelWidth}
      height={panelHeight}
      radius={22}
      fill={withAlpha(theme.surface, 0.22)}
      stroke={withAlpha(theme.muted, 0.12)}
      lineWidth={1}
    />
  ) as Rect;
  parent.add(panel);

  let heading: Txt | undefined;
  let subheading: Txt | undefined;
  const top = y - panelHeight / 2;
  const headingY = top + 34;
  if (grid.heading) {
    heading = (
      <Txt
        x={x - panelWidth / 2 + 34}
        y={headingY}
        width={panelWidth - 68}
        textAlign={'left'}
        text={grid.heading}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={fitFontSize(grid.heading, theme.font, panelWidth - 68, 30, 20, 700)}
        fontWeight={700}
        offset={[-1, -0.5]}
      />
    ) as Txt;
    parent.add(heading);
  }
  if (grid.subheading) {
    subheading = (
      <Txt
        x={x - panelWidth / 2 + 34}
        y={headingY + 34}
        width={panelWidth - 68}
        textAlign={'left'}
        text={grid.subheading}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={17}
        offset={[-1, -0.5]}
      />
    ) as Txt;
    parent.add(subheading);
  }

  const ruleWidth = 92;
  const rule = (
    <Rect
      x={x - panelWidth / 2 + 34}
      y={top + headingSpace + 4}
      width={ruleWidth}
      height={4}
      radius={2}
      fill={accent}
      offset={[-1, 0]}
    />
  ) as Rect;
  parent.add(rule);

  const gridY = top + headingSpace + 44 + gridHeight / 2;
  const gridRefs = createCellGrid(parent, {
    x,
    y: gridY,
    cells: grid.cells,
    rowLabels: grid.rows,
    colLabels: grid.columns,
    cellWidth,
    cellHeight,
    gap,
    valueFontSize: 26,
  });

  return {
    ...gridRefs,
    panel,
    heading,
    subheading,
    rule,
    panelWidth,
    panelHeight,
  };
}

/** Fade/scale a grid panel in, then reveal its cells in a soft diagonal. */
export function* revealGrid(
  refs: GridPanelRefs,
  options: {duration?: number; stagger?: number; order?: [number, number][]} = {},
): ThreadGenerator {
  const duration = options.duration ?? 0.42;
  const stagger = options.stagger ?? 0.045;
  refs.panel.opacity(0);
  refs.panel.scale(0.98);
  refs.heading?.opacity(0);
  refs.subheading?.opacity(0);
  refs.rule.opacity(0);
  refs.cells.flat().forEach(cell => {
    cell.opacity(0);
    cell.scale(0.96);
  });
  yield* all(refs.panel.opacity(1, duration), refs.panel.scale(1, duration, easeOutCubic));
  yield* all(
    refs.heading?.opacity(1, 0.3) ?? waitFor(0),
    refs.subheading?.opacity(1, 0.3) ?? waitFor(0),
    refs.rule.opacity(1, 0.3),
  );
  const cells = options.order
    ? options.order.map(([row, col]) => refs.cells[row]?.[col]).filter(Boolean)
    : refs.cells.flat();
  yield* all(
    ...cells.map((cell, index) =>
      all(
        waitFor(0.1 + index * stagger),
        cell.opacity(1, 0.3, easeOutCubic),
        cell.scale(1, 0.3, easeOutCubic),
      ),
    ),
  );
  const revealed = new Set(cells);
  const remaining = refs.cells.flat().filter(cell => !revealed.has(cell));
  if (remaining.length > 0) {
    yield* all(
      ...remaining.map((cell, index) =>
        all(
          waitFor(index * 0.02),
          cell.opacity(0.9, 0.25),
          cell.scale(1, 0.25),
        ),
      ),
    );
  }
}
