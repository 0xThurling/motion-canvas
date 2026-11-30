import {Layout, Line, Txt} from '@motion-canvas/2d';
import * as THREE from 'three';
import {all, useTime, waitFor} from '@motion-canvas/core';

import type {Beat, Surface3D} from '../types';
import {ThreeLayer} from '../three-layer';
import {
  CONTENT_WIDTH,
  H,
  addAll,
  contentBox,
  header,
  scenes,
  theme,
  type BuiltBeat,
} from '../shared';

function labelSprite(text: string, color = '#f3f4f6', scale = 1.9): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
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
  sprite.scale.set(scale, scale * 0.25, 1);
  return sprite;
}

export function buildSurface3D(
  beat: Beat,
  index: number,
  chrome: Layout,
): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const surface = beat.surface3d;
  if (
    !surface ||
    ((surface.shape ?? 'grid') === 'grid' && surface.z.length < 4)
  ) {
    return {root, staggered: [], extras: []};
  }

  if (surface.heading) {
    addAll(
      chrome,
      <Txt
        x={-CONTENT_WIDTH / 2 + 160}
        y={-H / 2 + 302}
        width={CONTENT_WIDTH - 320}
        textAlign={'left'}
        offset={[-1, -0.5]}
        text={surface.heading}
        fill={theme.foreground}
        fontFamily={theme.font}
        fontSize={28}
        fontWeight={700}
      />,
    );
  }
  if (surface.subheading) {
    addAll(
      chrome,
      <Txt
        x={-CONTENT_WIDTH / 2 + 160}
        y={-H / 2 + 334}
        width={CONTENT_WIDTH - 320}
        textAlign={'left'}
        offset={[-1, -0.5]}
        text={surface.subheading}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={17}
      />,
    );
  }

  const sceneStart = beat.start ?? 0;
  const viewCues = (beat.cues ?? []).filter(
    cue => cue.type === 'view' && cue.at != null,
  );
  const xRange = surface.x_range ?? [-2, 2];
  const yRange = surface.y_range ?? [-2, 2];
  const shape = surface.shape ?? 'grid';
  const shaped = shape !== 'grid';
  const rows = shaped ? (surface.resolution?.[1] ?? 41) : surface.z.length;
  const cols = shaped ? (surface.resolution?.[0] ?? 41) : surface.z[0]?.length ?? 0;
  const minZ = surface.z.length ? Math.min(...surface.z.flat()) : 0;
  const maxZ = surface.z.length ? Math.max(...surface.z.flat()) : 1;
  const spanZ = Math.max(1e-6, maxZ - minZ);
  const height = (value: number) => ((value - minZ) / spanZ) * 2.6;
  const worldX = (value: number) =>
    -3 + ((value - xRange[0]) / (xRange[1] - xRange[0])) * 6;
  const worldZ = (value: number) =>
    -3 + ((value - yRange[0]) / (yRange[1] - yRange[0])) * 6;

  const layer = new ThreeLayer({
    x: 0,
    y: 34,
    layerWidth: 1500,
    layerHeight: 720,
    opacity: 0,
    setup: (scene, camera) => {
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const key = new THREE.DirectionalLight(0xffffff, 2.0);
      key.position.set(5, 9, 6);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x6e9bff, 1.0);
      rim.position.set(-7, 5, -6);
      scene.add(rim);

      const positions: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];
      const cold = new THREE.Color('#6E9BFF');
      const mid = new THREE.Color('#44D7C4');
      const warm = new THREE.Color('#F5C451');

      const sampleCols = Math.max(8, surface.resolution?.[0] ?? 41);
      const sampleRows = Math.max(8, surface.resolution?.[1] ?? 41);
      const points: {position: [number, number, number]; value: number}[] = [];

      if (shape === 'grid' || shape === 'paraboloid' || shape === 'saddle') {
        const values = shape === 'grid'
          ? surface.z
          : Array.from({length: sampleRows}, (_row, row) => {
              const y = yRange[0] + (row / (sampleRows - 1)) * (yRange[1] - yRange[0]);
              return Array.from({length: sampleCols}, (_col, col) => {
                const x = xRange[0] + (col / (sampleCols - 1)) * (xRange[1] - xRange[0]);
                return shape === 'paraboloid'
                  ? (x * x + y * y) / 4
                  : (x * x - y * y) / 6;
              });
            });
        const flat = values.flat();
        const lo = Math.min(...flat);
        const hi = Math.max(...flat);
        const span = Math.max(1e-6, hi - lo);
        for (let row = 0; row < values.length; row++) {
          const yValue = yRange[0] + (row / (values.length - 1)) * (yRange[1] - yRange[0]);
          for (let col = 0; col < values[0].length; col++) {
            const xValue = xRange[0] + (col / (values[0].length - 1)) * (xRange[1] - xRange[0]);
            const value = values[row][col];
            points.push({
              position: [worldX(xValue), ((value - lo) / span) * 2.6, worldZ(yValue)],
              value,
            });
          }
        }
      } else {
        for (let row = 0; row < sampleRows; row++) {
          const v = row / (sampleRows - 1);
          for (let col = 0; col < sampleCols; col++) {
            const u = (col / (sampleCols - 1)) * Math.PI * 2;
            let position: [number, number, number];
            if (shape === 'sphere') {
              const polar = v * Math.PI;
              position = [
                Math.sin(polar) * Math.cos(u) * 1.8,
                Math.cos(polar) * 1.8 + 1.5,
                Math.sin(polar) * Math.sin(u) * 1.8,
              ];
            } else if (shape === 'torus') {
              const tube = v * Math.PI * 2;
              const ring = 1.55 + 0.55 * Math.cos(tube);
              position = [
                ring * Math.cos(u),
                0.55 * Math.sin(tube) + 1.4,
                ring * Math.sin(u),
              ];
            } else {
              position = [
                1.15 * Math.cos(u),
                (v * 2 - 1) * 1.2 + 1.25,
                1.15 * Math.sin(u),
              ];
            }
            points.push({position, value: position[1]});
          }
        }
      }

      const values = points.map(point => point.value);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      const span = Math.max(1e-6, hi - lo);
      const colorAt = (value: number) => {
        const t = (value - lo) / span;
        if (t < 0.55) return cold.clone().lerp(mid, t / 0.55);
        return mid.clone().lerp(warm, (t - 0.55) / 0.45);
      };
      const cols = shape === 'grid' || shape === 'paraboloid' || shape === 'saddle'
        ? (shape === 'grid' ? surface.z[0].length : sampleCols)
        : sampleCols;
      for (const point of points) {
        positions.push(...point.position);
        const color = colorAt(point.value);
        colors.push(color.r, color.g, color.b);
      }
      for (let row = 0; row < rows - 1; row++) {
        for (let col = 0; col < cols - 1; col++) {
          const a = row * cols + col;
          const b = a + 1;
          const c = a + cols;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3),
      );
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.52,
          metalness: 0.04,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.94,
        }),
      );
      scene.add(mesh);
      scene.add(
        new THREE.LineSegments(
          new THREE.WireframeGeometry(geometry),
          new THREE.LineBasicMaterial({
            color: 0x10151d,
            transparent: true,
            opacity: 0.28,
          }),
        ),
      );

      const axes = new THREE.Group();
      const axisMaterial = new THREE.LineBasicMaterial({
        color: 0x9aa1ab,
        transparent: true,
        opacity: 0.6,
      });
      const cornerX = -3.4;
      const cornerZ = 3.4;
      [
        [
          [cornerX, 0, cornerZ],
          [3.4, 0, cornerZ],
        ],
        [
          [cornerX, 0, cornerZ],
          [cornerX, 0, -3.4],
        ],
        [
          [cornerX, 0, cornerZ],
          [cornerX, 3.0, cornerZ],
        ],
      ].forEach(points => {
        const axis = new THREE.BufferGeometry().setFromPoints(
          points.map(point => new THREE.Vector3(point[0], point[1], point[2])),
        );
        axes.add(new THREE.Line(axis, axisMaterial));
      });
      scene.add(axes);

      const xLabel = labelSprite(surface.x_label ?? 'x');
      xLabel.position.set(3.8, 0.1, cornerZ);
      scene.add(xLabel);
      const yLabel = labelSprite(surface.y_label ?? 'y');
      yLabel.position.set(cornerX, 0.1, -3.9);
      scene.add(yLabel);
      const zLabel = labelSprite(surface.z_label ?? 'z', '#44D7C4');
      zLabel.position.set(cornerX - 0.35, 3.3, cornerZ);
      scene.add(zLabel);

      const xTicks = 4;
      for (let index = 0; index <= xTicks; index++) {
        const value = xRange[0] + ((xRange[1] - xRange[0]) * index) / xTicks;
        const tick = labelSprite(String(Math.round(value * 10) / 10), '#9aa1ab', 0.58);
        tick.position.set(worldX(value), 0.12, cornerZ + 0.32);
        scene.add(tick);
        const yValue = yRange[0] + ((yRange[1] - yRange[0]) * index) / xTicks;
        const yTick = labelSprite(String(Math.round(yValue * 10) / 10), '#9aa1ab', 0.58);
        yTick.position.set(cornerX - 0.32, 0.12, worldZ(yValue));
        scene.add(yTick);
      }
      if (shape === 'grid' && surface.z.length) {
        for (let index = 0; index <= 4; index++) {
          const value = minZ + ((maxZ - minZ) * index) / 4;
          const tick = labelSprite(String(Math.round(value * 10) / 10), '#9aa1ab', 0.58);
          tick.position.set(cornerX - 0.35, height(value), cornerZ);
          scene.add(tick);
        }
      }

      let pathLine: THREE.Line | null = null;
      let pathPoints = 0;
      const markers: THREE.Mesh[] = [];
      if (surface.path && surface.path.length > 1) {
        const pathVectors = surface.path.map(
          point =>
            new THREE.Vector3(
              worldX(point[0]),
              height(point[2]) + 0.05,
              worldZ(point[1]),
            ),
        );
        pathPoints = pathVectors.length;
        const pathGeometry = new THREE.BufferGeometry().setFromPoints(pathVectors);
        pathLine = new THREE.Line(
          pathGeometry,
          new THREE.LineBasicMaterial({color: 0xffffff, linewidth: 2}),
        );
        pathLine.geometry.setDrawRange(0, 0);
        scene.add(pathLine);
        for (const [index, point] of surface.path.entries()) {
          const marker = new THREE.Mesh(
            new THREE.SphereGeometry(index === surface.path!.length - 1 ? 0.09 : 0.045, 12, 12),
            new THREE.MeshBasicMaterial({
              color: index === surface.path!.length - 1 ? 0xf5c451 : 0xffffff,
            }),
          );
          marker.position.set(
            worldX(point[0]),
            height(point[2]) + 0.06,
            worldZ(point[1]),
          );
          markers.push(marker);
          marker.visible = false;
          scene.add(marker);
        }
      }

      const ease = (value: number) => 1 - Math.pow(1 - value, 3);
      const start = (beat.start ?? 0) + 0.8;
      const end = (beat.start ?? 0) + Math.max(2.4, (beat.duration ?? 8) - 1.2);
      let smoothTheta = -0.66;
      let smoothPhi = 0.6;
      let smoothRadius = 9.4;
      let smoothLookX = 0;
      let smoothLookZ = 0;
      let smoothGamma = 0;
      let smoothFov = 42;
      let lastLocal = 0;
      return (time: number) => {
        const local = time - sceneStart;
        const activeView = viewCues.reduce<(typeof viewCues)[number] | null>(
          (current, cue) =>
            cue.at != null && cue.at - sceneStart <= local ? cue : current,
          null,
        );
        const targetTheta = activeView?.theta ?? -0.66;
        const targetPhi = Math.max(0.12, Math.min(1.45, activeView?.phi ?? 0.6));
        const targetRadius = 9.4 / Math.max(0.6, Math.min(2.4, activeView?.zoom ?? 1));
        const target = activeView?.target ?? 'overview';
        let targetLookX = 0;
        let targetLookZ = 0;
        if (target === 'minimum' && surface.path?.length) {
          const last = surface.path[surface.path.length - 1];
          targetLookX = worldX(last[0]);
          targetLookZ = worldZ(last[1]);
        }
        const targetGamma = activeView?.gamma ?? 0;
        const targetFov = activeView?.fov ?? 42;
        const dt = Math.max(0.001, local - lastLocal);
        lastLocal = local;
        const blend = 1 - Math.exp(-7 * dt);
        smoothTheta += (targetTheta - smoothTheta) * blend;
        smoothPhi += (targetPhi - smoothPhi) * blend;
        smoothRadius += (targetRadius - smoothRadius) * blend;
        smoothLookX += (targetLookX - smoothLookX) * blend;
        smoothLookZ += (targetLookZ - smoothLookZ) * blend;
        smoothGamma += (targetGamma - smoothGamma) * blend;
        smoothFov += (targetFov - smoothFov) * blend;
        const orbit = activeView?.orbit ?? surface.orbit;
        const theta = orbit
          ? smoothTheta + Math.sin(time * 0.14) * 0.12
          : smoothTheta;
        camera.position.set(
          smoothLookX + Math.sin(smoothPhi) * Math.sin(theta) * smoothRadius,
          Math.cos(smoothPhi) * smoothRadius,
          smoothLookZ + Math.sin(smoothPhi) * Math.cos(theta) * smoothRadius,
        );
        camera.up.set(0, 1, 0);
        camera.lookAt(smoothLookX, 1.1, smoothLookZ);
        if (smoothGamma) camera.rotateZ(smoothGamma);
        camera.fov = smoothFov;
        camera.updateProjectionMatrix();
        if (pathLine) {
          const progress = ease(
            Math.max(0, Math.min(1, (time - start) / Math.max(1, end - start))),
          );
          pathLine.geometry.setDrawRange(
            0,
            Math.max(2, Math.floor(pathPoints * progress)),
          );
          markers.forEach((marker, index) => {
            const threshold = index / Math.max(1, markers.length - 1);
            marker.visible = progress >= threshold - 0.01;
            const emphasis = index === markers.length - 1 ? 1.25 : 1;
            marker.scale.setScalar(emphasis);
          });
        }
      };
    },
  });
  root.add(layer);

  const extras: any[] = [layer.opacity(1, 0.5)];
  const anchors = surface.anchors ?? [];
  if (anchors.length > 0) {
    const items = anchors.map(anchor => {
      const world: [number, number, number] =
        anchor.space === 'world' || shape !== 'grid'
          ? [anchor.x, anchor.y, anchor.z]
          : [worldX(anchor.x), height(anchor.z), worldZ(anchor.y)];
      const label = new Txt({
        text: anchor.text,
        fill: anchor.color ?? theme.accent_alt,
        fontFamily: theme.mono,
        fontSize: 17,
        opacity: 0,
      });
      const leader = new Line({
        points: [[0, 0], [0, 0]],
        stroke: anchor.color ?? theme.accent_alt,
        lineWidth: 1.5,
        opacity: 0,
      });
      chrome.add(leader);
      chrome.add(label);
      return {label, leader, world};
    });
    extras.push((function* () {
      yield* waitFor(0.5);
      yield* all(
        ...items.map(item => item.label.opacity(1, 0.3)),
        ...items.map(item => item.leader.opacity(0.55, 0.3)),
      );
      while (useTime() < (beat.duration ?? 8) - 0.2) {
        for (const item of items) {
          const point = layer.projectPoint(item.world);
          const x = point.x;
          const y = point.y + 34;
          item.label.position([x + 34, y - 30]);
          item.leader.points([[x, y], [x + 30, y - 28]]);
        }
        yield* waitFor(1 / 30);
      }
    })());
  }

  return {
    root,
    staggered: [],
    extras,
    bbox: contentBox(0, 84, 1500, 560),
  };
}
