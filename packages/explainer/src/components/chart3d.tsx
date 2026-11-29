import {
  Layout,
  Line,
  Rect,
  Txt,
} from '@motion-canvas/2d';
import {
  all,
  easeOutCubic,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat} from '../types';
import {focusFlow} from '../shared';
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

export function buildChart3D(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const chart = beat.chart3d;
  if (!chart || chart.categories.length === 0 || chart.series.length === 0) {
    return {root, staggered: [], extras: []};
  }

  const accent = beat.accent ?? theme.accent;
  const palette = [accent, theme.accent_alt, theme.warning, theme.accent_pink, theme.accent_warm];
  const categories = chart.categories;
  const series = chart.series;
  const rows = series.length;
  const columns = categories.length;
  const maxValue = chart.y_max ?? Math.max(1, ...series.flatMap(item => item.values));
  const barHeight = 3.1;
  const barWidth = 0.54;
  const barDepth = 0.48;
  const gapX = 1.15;
  const gapZ = 0.95;
  const yaw = chart.yaw ?? -0.62;
  const tilt = chart.tilt ?? 0.52;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const rawProject = (x: number, y: number, z: number): [number, number] => {
    const px = x * cosY - z * sinY;
    const pz = x * sinY + z * cosY;
    return [px, -y + pz * tilt];
  };

  // Fit the projected chart into the content area under the fixed header.
  const samples: [number, number][] = [];
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const x = (column - (columns - 1) / 2) * gapX;
      const z = (row - (rows - 1) / 2) * gapZ;
      const value = series[row].values[column] ?? 0;
      const height = (value / maxValue) * barHeight;
      for (const dx of [-barWidth / 2, barWidth / 2]) {
        for (const dz of [-barDepth / 2, barDepth / 2]) {
          for (const dy of [0, height]) {
            samples.push(rawProject(x + dx, dy, z + dz));
          }
        }
      }
    }
  }
  const minX = Math.min(...samples.map(point => point[0]));
  const maxX = Math.max(...samples.map(point => point[0]));
  const minY = Math.min(...samples.map(point => point[1]));
  const maxY = Math.max(...samples.map(point => point[1]));
  const scale = Math.min(
    130,
    (CONTENT_WIDTH - 280) / Math.max(1, maxX - minX),
    540 / Math.max(1, maxY - minY),
  );
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const project = (x: number, y: number, z: number): [number, number] => {
    const [px, py] = rawProject(x, y, z);
    return [(px - centerX) * scale, (py - centerY) * scale + 60];
  };

  if (chart.heading) {
    chrome.add(
      <Txt
        x={-CONTENT_WIDTH / 2 + 160}
        y={-H / 2 + 302}
        width={CONTENT_WIDTH - 320}
        textAlign={'left'}
        offset={[-1, -0.5]}
        text={chart.heading}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={28}
        fontWeight={700}
      />,
    );
  }
  if (chart.subheading) {
    chrome.add(
      <Txt
        x={-CONTENT_WIDTH / 2 + 160}
        y={-H / 2 + 334}
        width={CONTENT_WIDTH - 320}
        textAlign={'left'}
        offset={[-1, -0.5]}
        text={chart.subheading}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={17}
      />,
    );
  }

  // Floor grid.
  for (let column = 0; column < columns; column++) {
    const x = (column - (columns - 1) / 2) * gapX;
    const a = project(x, 0, -(rows / 2) * gapZ - 0.25);
    const b = project(x, 0, (rows / 2) * gapZ + 0.25);
    addAll(
      root,
      <Line points={[a, b]} stroke={withAlpha(theme.muted, 0.16)} lineWidth={1} />,
    );
  }
  for (let row = 0; row < rows; row++) {
    const z = (row - (rows - 1) / 2) * gapZ;
    const a = project(-(columns / 2) * gapX - 0.25, 0, z);
    const b = project((columns / 2) * gapX + 0.25, 0, z);
    addAll(
      root,
      <Line points={[a, b]} stroke={withAlpha(theme.muted, 0.16)} lineWidth={1} />,
    );
  }

  // Y axis and ticks.
  const axisX = -(columns / 2) * gapX - 0.55;
  const axisZ = -(rows / 2) * gapZ - 0.35;
  const axisBottom = project(axisX, 0, axisZ);
  const axisTop = project(axisX, barHeight * 1.08, axisZ);
  addAll(
    root,
    <Line
      points={[axisBottom, axisTop]}
      stroke={withAlpha(theme.foreground, 0.45)}
      lineWidth={2}
      endArrow
      arrowSize={9}
    />,
  );
  for (let tick = 0; tick <= 4; tick++) {
    const value = (maxValue * tick) / 4;
    const y = (tick / 4) * barHeight;
    const point = project(axisX, y, axisZ);
    addAll(
      root,
      <Txt
        x={point[0] - 58}
        y={point[1]}
        width={90}
        textAlign={'right'}
        text={`${Math.round(value)}`}
        fill={theme.muted}
        fontFamily={theme.mono}
        fontSize={13}
      />,
    );
  }
  if (chart.y_label) {
    addAll(
      root,
      <Txt
        x={axisTop[0] - 120}
        y={(axisTop[1] + axisBottom[1]) / 2}
        width={220}
        textAlign={'center'}
        text={chart.y_label}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={16}
        rotation={-90}
      />,
    );
  }

  // Categories, sorted far-to-near so the painter's order reads correctly.
  const categoryEntries = categories.map((label, column) => {
    const x = (column - (columns - 1) / 2) * gapX;
    const base = project(x, 0, 0);
    return {label, column, x, base};
  });
  categoryEntries.sort((a, b) => a.base[1] - b.base[1]);

  const categoryNodes: Layout[] = [];
  const barAnimations: ThreadGenerator[] = [];
  for (const entry of categoryEntries) {
    const categoryLayout = new Layout({
      layout: false,
      x: entry.base[0],
      y: entry.base[1],
    });
    categoryNodes.push(categoryLayout);
    root.add(categoryLayout);

    const bars = series
      .map((item, row) => {
        const z = (row - (rows - 1) / 2) * gapZ;
        const value = item.values[entry.column] ?? 0;
        const height = (value / maxValue) * barHeight;
        const color = item.color ?? palette[row % palette.length];
        const base = project(entry.x, 0, z);
        return {row, z, value, height, color, base};
      })
      .sort((a, b) => a.base[1] - b.base[1]);

    for (const bar of bars) {
      const relative = (point: [number, number]): [number, number] => [
        point[0] - bar.base[0],
        point[1] - bar.base[1],
      ];
      const x0 = entry.x - barWidth / 2;
      const x1 = entry.x + barWidth / 2;
      const z0 = bar.z - barDepth / 2;
      const z1 = bar.z + barDepth / 2;
      const top = [
        project(x0, bar.height, z0),
        project(x1, bar.height, z0),
        project(x1, bar.height, z1),
        project(x0, bar.height, z1),
      ].map(relative);
      const front = [
        project(x0, 0, z1),
        project(x1, 0, z1),
        project(x1, bar.height, z1),
        project(x0, bar.height, z1),
      ].map(relative);
      const side = [
        project(x1, 0, z0),
        project(x1, 0, z1),
        project(x1, bar.height, z1),
        project(x1, bar.height, z0),
      ].map(relative);

      const barNode = new Layout({
        layout: false,
        x: bar.base[0] - entry.base[0],
        y: bar.base[1] - entry.base[1],
        opacity: 0,
        scale: [1, 0.02],
      });
      categoryLayout.add(barNode);
      addAll(
        barNode,
        <Line
          points={top}
          closed
          fill={withAlpha(bar.color, 0.95)}
          stroke={withAlpha(theme.background, 0.35)}
          lineWidth={1}
        />,
        <Line
          points={front}
          closed
          fill={withAlpha(bar.color, 0.55)}
          stroke={withAlpha(theme.background, 0.3)}
          lineWidth={1}
        />,
        <Line
          points={side}
          closed
          fill={withAlpha(bar.color, 0.36)}
          stroke={withAlpha(theme.background, 0.3)}
          lineWidth={1}
        />,
      );
      const topPoint = relative(project(entry.x, bar.height + 0.08, bar.z));
      const valueLabel = (
        <Txt
          x={topPoint[0]}
          y={topPoint[1]}
          width={120}
          textAlign={'center'}
          text={chart.unit ? `${bar.value}${chart.unit}` : `${bar.value}`}
          fill={withAlpha(bar.color, 0.95)}
          fontFamily={theme.mono}
          fontSize={13}
          opacity={0}
        />
      ) as Txt;
      barNode.add(valueLabel);
      barAnimations.push(
        all(
          waitFor(0.15 + entry.column * 0.09 + bar.row * 0.04),
          barNode.opacity(1, 0.25, easeOutCubic),
          barNode.scale([1, 1], 0.55, easeOutCubic),
          waitFor(0.4),
          valueLabel.opacity(1, 0.25),
        ),
      );
    }

    const labelPoint = project(entry.x, 0, (rows / 2) * gapZ + 0.55);
    addAll(
      root,
      <Txt
        x={labelPoint[0]}
        y={labelPoint[1] + 18}
        width={160}
        textAlign={'center'}
        text={entry.label}
        fill={theme.foreground}
        fontFamily={theme.mono}
        fontSize={15}
        letterSpacing={1}
      />,
    );
  }

  // Legend in the fixed top-right corner of the chart.
  const legendX = CONTENT_WIDTH / 2 - 280;
  const legendY = -H / 2 + 340;
  series.forEach((item, row) => {
    const color = item.color ?? palette[row % palette.length];
    addAll(
      chrome,
      <Rect x={legendX} y={legendY + row * 28} width={18} height={18} radius={4} fill={color} />,
      <Txt
        x={legendX + 34}
        y={legendY + row * 28}
        width={220}
        textAlign={'left'}
        text={item.label}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={15}
      />,
    );
  });

  const extras: ThreadGenerator[] = [all(...barAnimations)];
  const focus = focusFlow(beat, categoryNodes, true);
  if (focus) extras.push(focus);

  return {root, staggered: [], extras};
}
