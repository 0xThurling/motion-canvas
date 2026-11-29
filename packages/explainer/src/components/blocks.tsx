import {Layout, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeInCubic,
  easeOutCubic,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat, BlockStep} from '../types';
import {cuesFor, runCues, scheduleCues} from '../cues';
import {
  cellColor,
  createGridPanel,
  revealGrid,
  type GridPanelRefs,
} from '../blocks';
import {
  CONTENT_WIDTH,
  H,
  addAll,
  header,
  scenes,
  storyboard,
  theme,
  withAlpha,
  type BuiltBeat,
} from '../shared';

export function buildBlocks(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const grid = beat.grid;
  if (!grid || grid.cells.length === 0) {
    return {root, staggered: [], extras: []};
  }
  const accent = beat.accent ?? theme.accent;
  const refs: GridPanelRefs = createGridPanel(root, grid, {accent});
  const stepLabel = createRef<Txt>();
  addAll(
    chrome,
    <Txt
      ref={stepLabel}
      x={0}
      y={H / 2 - 112}
      width={CONTENT_WIDTH - 120}
      textAlign={'center'}
      text={''}
      fill={theme.foreground}
      fontFamily={theme.mono}
      fontSize={22}
      letterSpacing={2}
    />,
  );

  const timeline = cuesFor(beat, 'block');
  const steps: BlockStep[] = timeline.length
    ? timeline.map(cue => ({
        row: cue.row ?? 0,
        col: cue.col ?? 0,
        label: cue.label,
        at: cue.at,
        until: cue.until,
      }))
    : beat.grid_steps ?? [];
  const valid = steps.filter(
    step => refs.cells[step.row]?.[step.col] !== undefined,
  );

  const baseFills = refs.cells.map(row =>
    row.map(cell => withAlpha(theme.surface, 0.55)),
  );
  const baseStrokes = refs.cells.map((row, rowIndex) =>
    row.map((_cell, colIndex) =>
      withAlpha(
        cellColor(grid.cells[rowIndex][colIndex], accent),
        (grid.cells[rowIndex][colIndex].state ?? 'normal') === 'normal' ? 0.4 : 0.7,
      ),
    ),
  );

  const order: [number, number][] = valid.length
    ? valid.map(step => [step.row, step.col] as [number, number])
    : refs.cells.flatMap((row, rowIndex) =>
        row.map((_cell, colIndex) => [rowIndex, colIndex] as [number, number]),
      );

  const extras: ThreadGenerator[] = [
    revealGrid(refs, {order}),
    (function* () {
      const scheduled = scheduleCues(valid, beat, storyboard.lead_in ?? 0.45, {
        maxHold: 2.1,
        tail: 0.2,
      });
      yield* runCues(
        scheduled,
        ({cue: step}) => {
          const cell = grid.cells[step.row][step.col];
          const color = cellColor(cell, accent);
          stepLabel().text(
            step.label ??
              [cell.label, cell.value].filter(Boolean).join(' · ') ??
              '',
          );
          return all(
            ...refs.cells.map((row, rowIndex) =>
              all(
                ...row.map((item, colIndex) => {
                  const active = rowIndex === step.row && colIndex === step.col;
                  return all(
                    item.fill(
                      active ? withAlpha(color, 0.24) : baseFills[rowIndex][colIndex],
                      0.22,
                      easeInCubic,
                    ),
                    item.stroke(
                      active ? color : baseStrokes[rowIndex][colIndex],
                      0.22,
                    ),
                    item.lineWidth(active ? 2.5 : 1.5, 0.22),
                    item.scale(active ? 1.05 : 1, 0.26, easeOutCubic),
                    item.opacity(active ? 1 : 0.55, 0.22),
                  );
                }),
              ),
            ),
          );
        },
        () =>
          all(
            ...refs.cells.map((row, rowIndex) =>
              all(
                ...row.map((item, colIndex) =>
                  all(
                    item.fill(baseFills[rowIndex][colIndex], 0.2),
                    item.stroke(baseStrokes[rowIndex][colIndex], 0.2),
                    item.lineWidth(1.5, 0.2),
                    item.scale(1, 0.2, easeOutCubic),
                    item.opacity(0.82, 0.2),
                  ),
                ),
              ),
            ),
          ),
      );
    })(),
  ];

  const width = refs.width;
  const height = refs.height;
  const fit = Math.min(1, Math.min((CONTENT_WIDTH - 80) / Math.max(1, width + 220), 580 / Math.max(1, height + 150)));
  const large = grid.columns.length >= 6 || grid.rows.length >= 5;
  let camera;
  if (large) {
    const targets: Record<string, {x: number; y: number; zoom: number}> = {};
    const focusZoom = Math.min(1.5, Math.max(1.15, fit * 1.6));
    refs.centers.forEach((row, rowIndex) =>
      row.forEach((center, colIndex) => {
        targets[`block:${rowIndex}:${colIndex}`] = {
          x: center[0],
          y: center[1],
          zoom: focusZoom,
        };
      }),
    );
    camera = {
      enabled: true,
      initial: {x: 0, y: 60, zoom: Math.max(0.62, fit)},
      targets,
      bounds: {
        minX: -Math.max(1, width + 220) / 2 - 30,
        maxX: Math.max(1, width + 220) / 2 + 30,
        minY: -Math.max(1, height + 150) / 2,
        maxY: Math.max(1, height + 150) / 2 + 80,
      },
      restore: false,
    };
  }

  return {root, staggered: [], extras, camera};
}
