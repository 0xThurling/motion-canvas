import {Layout, Rect, Txt} from '@motion-canvas/2d';
import * as THREE from 'three';

import type {Beat, Chart3D} from '../types';
import {ThreeLayer} from '../three-layer';
import {
  CONTENT_WIDTH,
  H,
  addAll,
  contentBox,
  header,
  scenes,
  theme,
  withAlpha,
  type BuiltBeat,
} from '../shared';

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

export function buildWebGLChart(
  beat: Beat,
  chrome: Layout,
  chart: Chart3D,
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
  const viewCues = (beat.cues ?? []).filter(
    cue => cue.type === 'view' && cue.at != null,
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
      let smoothTheta = -0.62;
      let smoothPhi = 0.79;
      let smoothRadius = 8.6;
      let smoothFocus = 0;
      let smoothGamma = 0;
      let smoothFov = 42;
      let lastLocal = 0;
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
        const activeView = viewCues.reduce<(typeof viewCues)[number] | null>(
          (current, cue) =>
            cue.at != null && cue.at - sceneStart <= local ? cue : current,
          null,
        );
        const viewColumn = activeView
          ? categories.indexOf(String(activeView.target))
          : -1;
        const activeColumn =
          viewColumn >= 0
            ? viewColumn
            : focusCues.reduce(
                (current, cue) =>
                  cue.at != null && cue.at - sceneStart <= local
                    ? (cue.index ?? current)
                    : current,
                0,
              );
        const targetFocus = (activeColumn - (columns - 1) / 2) * 1.45;
        const targetTheta = activeView?.theta ?? -0.62;
        const targetPhi = Math.max(0.12, Math.min(1.45, activeView?.phi ?? 0.79));
        const targetRadius =
          8.6 / Math.max(0.6, Math.min(2.5, activeView?.zoom ?? 1));
        const targetGamma = activeView?.gamma ?? 0;
        const targetFov = activeView?.fov ?? 42;
        const dt = Math.max(0.001, local - lastLocal);
        lastLocal = local;
        const blend = 1 - Math.exp(-7 * dt);
        smoothTheta += (targetTheta - smoothTheta) * blend;
        smoothPhi += (targetPhi - smoothPhi) * blend;
        smoothRadius += (targetRadius - smoothRadius) * blend;
        smoothFocus += (targetFocus - smoothFocus) * blend;
        smoothGamma += (targetGamma - smoothGamma) * blend;
        smoothFov += (targetFov - smoothFov) * blend;
        const orbit = activeView?.orbit ?? chart.orbit;
        const theta = orbit
          ? smoothTheta + Math.sin(time * 0.18) * 0.14
          : smoothTheta;
        camera.position.set(
          smoothFocus + Math.sin(smoothPhi) * Math.sin(theta) * smoothRadius,
          Math.cos(smoothPhi) * smoothRadius,
          Math.sin(smoothPhi) * Math.cos(theta) * smoothRadius,
        );
        camera.up.set(0, 1, 0);
        camera.lookAt(smoothFocus, 1.5, 0);
        if (smoothGamma) camera.rotateZ(smoothGamma);
        camera.fov = smoothFov;
        camera.updateProjectionMatrix();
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
    bbox: contentBox(0, 84, 1500, 560),
  };
}
