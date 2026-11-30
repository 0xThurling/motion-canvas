import {Latex, Layout, Line, Rect, Txt} from '@motion-canvas/2d';

import type {CompositePanel} from '../types';
import {createCellGrid} from '../blocks';
import {addAll, theme, withAlpha} from '../shared';
import {fitFontSize} from '../text';
import type {RectSpec} from './composite-layout';

export function panelContent(
  panel: CompositePanel,
  rect: RectSpec,
  accent: string,
): Layout {
  const node = new Layout({
    layout: false,
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    width: rect.width,
    height: rect.height,
    opacity: 0,
    scale: 0.98,
  });

  const heading = panel.heading;
  const top = -rect.height / 2;
  const contentTop = top + (heading ? 58 : 22);

  addAll(
    node,
    <Rect
      width={rect.width}
      height={rect.height}
      radius={18}
      fill={withAlpha(theme.surface, 0.2)}
      stroke={withAlpha(theme.muted, 0.12)}
      lineWidth={1}
    />,
  );
  if (heading) {
    addAll(
      node,
      <Txt
        x={0}
        y={top + 28}
        width={rect.width - 48}
        textAlign={'left'}
        text={heading}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={fitFontSize(heading, theme.font, rect.width - 48, 20, 14, 650)}
        fontWeight={650}
      />,
      <Rect
        x={-rect.width / 2 + 24}
        y={top + 46}
        width={54}
        height={3}
        radius={1.5}
        fill={accent}
        offset={[-1, 0]}
      />,
    );
  }

  const contentHeight = rect.height - (contentTop - top) - 22;
  const contentY = contentTop + contentHeight / 2;
  const kind = panel.kind ?? 'text';
  if (kind === 'formula') {
    addAll(
      node,
      <Latex
        tex={panel.content ?? ''}
        fill={panel.accent ?? accent}
        fontSize={panel.font_size ?? Math.min(32, contentHeight / 3.2)}
        y={contentY}
      />,
    );
  } else if (kind === 'metric') {
    addAll(
      node,
      <Txt
        x={0}
        y={contentY}
        width={rect.width - 40}
        textAlign={'center'}
        text={panel.content ?? ''}
        fill={panel.accent ?? accent}
        fontFamily={theme.mono}
        fontSize={panel.font_size ?? Math.min(58, contentHeight / 1.8)}
        fontWeight={700}
      />,
    );
  } else if (kind === 'badge') {
    const width = Math.min(rect.width - 40, Math.max(140, (panel.content?.length ?? 0) * 12 + 40));
    addAll(
      node,
      <Rect
        x={0}
        y={contentY}
        width={width}
        height={42}
        radius={21}
        fill={withAlpha(panel.accent ?? accent, 0.16)}
        stroke={withAlpha(panel.accent ?? accent, 0.55)}
        lineWidth={1.5}
      />,
      <Txt
        x={0}
        y={contentY}
        width={width}
        textAlign={'center'}
        text={panel.content ?? ''}
        fill={panel.accent ?? accent}
        fontFamily={theme.font}
        fontSize={18}
      />,
    );
  } else if (kind === 'blocks' && panel.grid) {
    const grid = panel.grid;
    const rows = grid.rows.length;
    const columns = grid.columns.length;
    const cellWidth = Math.max(
      48,
      Math.min(140, (rect.width - 150 - (columns - 1) * 10) / Math.max(1, columns)),
    );
    const cellHeight = Math.max(
      44,
      Math.min(86, (contentHeight - (rows - 1) * 10) / Math.max(1, rows)),
    );
    createCellGrid(node, {
      x: 30,
      y: contentY,
      cells: grid.cells.map(row =>
        row.map(cell => ({
          label: cell.label,
          value: cell.value,
          state: cell.state,
          color: cell.color,
        })),
      ),
      rowLabels: grid.rows,
      colLabels: grid.columns,
      cellWidth,
      cellHeight,
      gap: 10,
      valueFontSize: Math.min(22, cellHeight / 3),
      labelFontSize: 12,
    });
  } else if (kind === 'plot' && panel.series && panel.series.length > 0) {
    const series = panel.series;
    const xs = series.flatMap(item => item.points.map(point => point[0]));
    const ys = series.flatMap(item => item.points.map(point => point[1]));
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(0, ...ys);
    const y1 = Math.max(...ys);
    const width = rect.width - 90;
    const height = contentHeight - 40;
    const mapPoint = (x: number, y: number): [number, number] => [
      -width / 2 + ((x - x0) / Math.max(1e-9, x1 - x0)) * width,
      contentY + height / 2 - ((y - y0) / Math.max(1e-9, y1 - y0)) * height,
    ];
    addAll(
      node,
      <Line
        points={[
          [-width / 2, contentY + height / 2],
          [width / 2, contentY + height / 2],
        ]}
        stroke={theme.muted}
        lineWidth={1.5}
        endArrow
      />,
      <Line
        points={[
          [-width / 2, contentY + height / 2],
          [-width / 2, contentY - height / 2],
        ]}
        stroke={theme.muted}
        lineWidth={1.5}
        endArrow
      />,
    );
    const palette = [accent, theme.accent_alt, theme.warning, theme.accent_pink];
    series.forEach((item, seriesIndex) => {
      const points = item.points.map(point => mapPoint(point[0], point[1]));
      addAll(
        node,
        <Line
          points={points}
          stroke={item.color ?? palette[seriesIndex % palette.length]}
          lineWidth={4}
          radius={16}
        />,
        ...points.map(point =>
          <Rect
            x={point[0]}
            y={point[1]}
            width={7}
            height={7}
            radius={3.5}
            fill={item.color ?? palette[seriesIndex % palette.length]}
          />,
        ),
      );
    });
  } else if (kind === 'code' && panel.code) {
    addAll(
      node,
      <Txt
        x={0}
        y={contentY}
        width={rect.width - 44}
        textAlign={'left'}
        text={panel.code.content}
        fill={theme.foreground}
        fontFamily={theme.mono}
        fontSize={panel.font_size ?? Math.min(18, contentHeight / 6)}
        lineHeight={'150%'}
      />,
    );
  } else {
    addAll(
      node,
      <Txt
        x={0}
        y={contentY}
        width={rect.width - 48}
        textAlign={'left'}
        text={panel.content ?? ''}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={panel.font_size ?? 22}
        textWrap
        lineHeight={'135%'}
      />,
    );
  }
  return node;
}

