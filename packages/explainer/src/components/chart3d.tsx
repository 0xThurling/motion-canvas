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
import * as THREE from 'three';
import {ThreeLayer} from '../three-layer';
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

  if (chart.renderer === 'webgl') {
    return buildWebGLChart(beat, chrome, chart, index);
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
      barAnimations.push(
        all(
          waitFor(0.15 + entry.column * 0.09 + bar.row * 0.04),
          barNode.opacity(1, 0.25, easeOutCubic),
          barNode.scale([1, 1], 0.55, easeOutCubic),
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


function labelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = '600 44px Inter, system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({map: texture, transparent: true, depthWrite: false}),
  );
  sprite.scale.set(1.9, 0.48, 1);
  return sprite;
}

function buildWebGLChart(
  beat: Beat,
  chrome: Layout,
  chart: NonNullable<Beat['chart3d']>,
  index: number,
): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const palette = [accent, theme.accent_alt, theme.warning, theme.accent_pink, theme.accent_warm];
  const categories = chart.categories;
  const series = chart.series;
  const maxValue = chart.y_max ?? Math.max(1, ...series.flatMap(item => item.values));
  const sceneStart = beat.start ?? 0;
  const duration = beat.duration ?? 8;
  const focusCues = (beat.cues ?? []).filter(
    cue => cue.type === 'focus' && cue.at != null,
  );
  const cueForColumn = (column: number) =>
    focusCues.find(cue => (cue.index ?? -1) === column)?.at as number | undefined;
  const revealAt = (column: number) =>
    cueForColumn(column) != null
      ? Math.max(0.35, (cueForColumn(column) as number) - sceneStart - 0.2)
      : 0.35 + (column / Math.max(1, categories.length)) * Math.max(1, duration - 2);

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

  const layer = new ThreeLayer({
    x: 0,
    y: 30,
    layerWidth: 1500,
    layerHeight: 720,
    opacity: 0,
    setup: (scene, camera) => {
      scene.add(new THREE.AmbientLight(0xffffff, 1.25));
      const key = new THREE.DirectionalLight(0xffffff, 2.1);
      key.position.set(6, 10, 4);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x88aaff, 0.9);
      fill.position.set(-8, 6, -6);
      scene.add(fill);

      const floor = new THREE.GridHelper(14, 14, 0x3a4150, 0x2a303a);
      floor.position.y = -0.01;
      scene.add(floor);

      const bars: {
        mesh: THREE.Mesh;
        height: number;
        revealAt: number;
        column: number;
        color: THREE.Color;
      }[] = [];
      const columns = categories.length;
      const rows = series.length;
      series.forEach((entry, row) => {
        entry.values.forEach((value, column) => {
          const height = Math.max(0.05, (value / maxValue) * 5.2);
          const color = new THREE.Color(entry.color ?? palette[row % palette.length]);
          const geometry = new THREE.BoxGeometry(0.62, 1, 0.62);
          geometry.translate(0, 0.5, 0);
          const material = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.42,
            metalness: 0.08,
            transparent: true,
            opacity: 0.96,
          });
          const mesh = new THREE.Mesh(geometry, material);
          mesh.position.set(
            (column - (columns - 1) / 2) * 1.45,
            0,
            (row - (rows - 1) / 2) * 1.2,
          );
          scene.add(mesh);
          bars.push({
            mesh,
            height,
            revealAt: revealAt(column) + row * 0.04,
            column,
            color,
          });
        });
      });

      categories.forEach((label, column) => {
        const sprite = labelSprite(
          label,
          '#f3f4f6',
        );
        sprite.position.set(
          (column - (columns - 1) / 2) * 1.45,
          0.2,
          (rows / 2) * 1.2 + 0.55,
        );
        scene.add(sprite);
      });

      const ease = (value: number) => 1 - Math.pow(1 - value, 3);
      return (time: number) => {
        for (const bar of bars) {
          const local = time - sceneStart;
          const progress = ease(
            Math.max(0, Math.min(1, (local - bar.revealAt) / 0.85)),
          );
          bar.mesh.scale.y = Math.max(0.001, bar.height * progress);
          const active =
            focusCues.length > 0 &&
            (focusCues[focusCues.length - 1].index ?? 0) === bar.column;
          const material = bar.mesh.material as THREE.MeshStandardMaterial;
          material.emissive.setHex(active ? 0x1c2410 : 0x000000);
        }
        const local = time - sceneStart;
        const activeColumn = focusCues.reduce(
          (current, cue) =>
            cue.at != null && cue.at - sceneStart <= local
              ? (cue.index ?? current)
              : current,
          0,
        );
        const focusX = (activeColumn - (columns - 1) / 2) * 1.45;
        const angle = chart.orbit ? -0.62 + Math.sin(time * 0.18) * 0.14 : -0.62;
        const radius = 8.6;
        camera.position.set(
          focusX + Math.sin(angle) * radius,
          6.0,
          Math.cos(angle) * radius,
        );
        camera.lookAt(focusX, 1.5, 0);
      };
    },
  });
  root.add(layer);

  const legendX = CONTENT_WIDTH / 2 - 280;
  const legendY = -H / 2 + 340;
  series.forEach((entry, row) => {
    const color = entry.color ?? palette[row % palette.length];
    addAll(
      chrome,
      <Rect x={legendX} y={legendY + row * 28} width={18} height={18} radius={4} fill={color} />,
      <Txt
        x={legendX + 34}
        y={legendY + row * 28}
        width={220}
        textAlign={'left'}
        text={entry.label}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={15}
      />,
    );
  });

  return {
    root,
    staggered: [],
    extras: [layer.opacity(1, 0.45)],
  };
}
