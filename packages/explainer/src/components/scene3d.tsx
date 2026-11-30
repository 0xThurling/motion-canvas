/**
 * Generic 3D diagram scene.
 *
 * A camera, a set of primitives (points, lines, polygons, planes, rays,
 * projections, frustums), and narration-timed actions. This is the first
 * vertical slice of the node-graph layer: geometry and cues are data, not a
 * fixed scene kind.
 */

import {Layout, Node, type NodeProps} from '@motion-canvas/2d';
import * as THREE from 'three';
import type {Beat, Scene3DAction, Scene3DObject} from '../types';
import {ThreeLayer} from '../three-layer';
import {addAll, header, scenes, type BuiltBeat} from '../shared';

type Vec3 = [number, number, number];

interface ObjectState {
  visible: boolean;
  opacity: number;
  draw: number;
  highlight: number;
  translate: Vec3;
  scale: number;
  points: Vec3[];
  position: Vec3;
}

interface LocalAction extends Scene3DAction {
  localAt: number;
  localUntil: number;
}

const ease = (value: number) => 1 - Math.pow(1 - value, 3);
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const add3 = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

function rectanglePoints(position: Vec3, size: [number, number]): Vec3[] {
  const [x, y, z] = position;
  const [w, h] = size;
  return [
    [x - w / 2, y - h / 2, z],
    [x + w / 2, y - h / 2, z],
    [x + w / 2, y + h / 2, z],
    [x - w / 2, y + h / 2, z],
  ];
}

function labelSprite(text: string, color = '#f3f4f6', scale = 1.8): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'rgba(23, 25, 29, 0.78)';
  context.beginPath();
  context.roundRect(10, 16, 492, 96, 24);
  context.fill();
  context.font = '600 42px Inter, system-ui, sans-serif';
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

function setCylinder(mesh: THREE.Mesh, from: Vec3, to: Vec3): void {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const delta = new THREE.Vector3().subVectors(end, start);
  const length = delta.length();
  if (length < 1e-5) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.set(1, length, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
}

interface InsetProps extends NodeProps {
  width: number;
  height: number;
  title: string;
  scale: number;
  sample: (time: number) => Vec3[];
}

/** A 2D panel drawn directly on the canvas, showing the projected shape. */
class ProjectionInset extends Node {
  private readonly panelWidth: number;
  private readonly panelHeight: number;
  private readonly title: string;
  private readonly extent: number;
  private readonly sample: (time: number) => Vec3[];

  public constructor({width, height, title, scale, sample, ...props}: InsetProps) {
    super(props);
    this.panelWidth = width;
    this.panelHeight = height;
    this.title = title;
    this.extent = scale;
    this.sample = sample;
  }

  protected draw(context: CanvasRenderingContext2D): void {
    const time = this.view()?.globalTime?.() ?? 0;
    const points = this.sample(time);
    const width = this.panelWidth;
    const height = this.panelHeight;
    context.save();
    context.translate(-width / 2, -height / 2);

    context.beginPath();
    context.roundRect(0, 0, width, height, 22);
    context.fillStyle = 'rgba(35, 38, 44, 0.94)';
    context.fill();
    context.strokeStyle = 'rgba(68, 215, 196, 0.35)';
    context.lineWidth = 1.5;
    context.stroke();

    context.fillStyle = '#9AA1AB';
    context.font = '600 15px Inter, system-ui, sans-serif';
    context.textAlign = 'left';
    context.textBaseline = 'top';
    context.fillText(this.title.toUpperCase(), 22, 16);

    const cx = width / 2;
    const cy = height / 2 + 10;
    const half = Math.min(width, height) / 2 - 34;
    context.strokeStyle = 'rgba(154, 161, 171, 0.25)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(cx - half, cy);
    context.lineTo(cx + half, cy);
    context.moveTo(cx, cy - half);
    context.lineTo(cx, cy + half);
    context.stroke();

    if (points.length >= 3) {
      context.beginPath();
      points.forEach((point, index) => {
        const x = cx + (point[0] / this.extent) * half;
        const y = cy - (point[1] / this.extent) * half;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fillStyle = 'rgba(68, 215, 196, 0.16)';
      context.fill();
      context.strokeStyle = '#44D7C4';
      context.lineWidth = 2.5;
      context.stroke();
    }

    context.restore();
  }
}

function evaluate(
  objects: Scene3DObject[],
  actions: LocalAction[],
  time: number,
): Map<string, ObjectState> {
  const states = new Map<string, ObjectState>();
  const byId = new Map(objects.map(item => [item.id, item]));

  const basePoints = (item: Scene3DObject): Vec3[] => {
    if (item.type === 'plane') return rectanglePoints(item.position ?? [0, 0, 0], (item.size ?? [2, 2]) as [number, number]);
    if (item.type === 'polygon') return (item.points ?? []) as Vec3[];
    if (item.type === 'projection') {
      const source = item.source ? byId.get(item.source) : undefined;
      const planeZ = item.plane_z ?? 2;
      if (!source) return [];
      const sourceState = states.get(source.id);
      const sourcePoints =
        sourceState?.points ??
        (source.type === 'polygon' ? ((source.points ?? []) as Vec3[]) : []);
      return sourcePoints.map(point =>
        point[2] === 0 ? [0, 0, planeZ] : scale3(point, planeZ / point[2]),
      );
    }
    if (item.type === 'line') return [item.start ?? [0, 0, 0], item.end ?? [0, 0, 0]] as Vec3[];
    return [];
  };

  for (const item of objects) {
    const own = actions.filter(action => action.target === item.id);
    const appear = own.find(action => action.action === 'appear');
    const draw = own.find(action => action.action === 'draw');
    const move = own.find(action => action.action === 'move');
    const scaleAction = own.find(action => action.action === 'scale');
    const highlights = own.filter(action => action.action === 'highlight');

    const visible = appear ? time >= appear.localAt : true;
    const opacity = appear
      ? (item.opacity ?? 1) * ease(clamp01((time - appear.localAt) / 0.35))
      : item.opacity ?? 1;
    const drew = draw ? ease(clamp01((time - draw.localAt) / Math.max(0.2, draw.localUntil - draw.localAt))) : 1;
    let translate: Vec3 = [0, 0, 0];
    if (move?.to) {
      const span = Math.max(0.2, move.localUntil - move.localAt);
      translate = scale3(move.to as Vec3, ease(clamp01((time - move.localAt) / span)));
    }
    let scale = 1;
    if (scaleAction) {
      const target = scaleAction.value ?? 1;
      const span = Math.max(0.2, scaleAction.localUntil - scaleAction.localAt);
      scale = 1 + (target - 1) * ease(clamp01((time - scaleAction.localAt) / span));
    }
    let highlight = 0;
    for (const action of highlights) {
      if (time < action.localAt) continue;
      const span = Math.max(0.2, action.localUntil - action.localAt);
      highlight = Math.max(highlight, 1 - clamp01((time - action.localUntil) / span));
    }

    const position = add3(item.position ?? [0, 0, 0], translate);
    let points = basePoints(item).map(point => add3(scale3(point, scale), translate));
    states.set(item.id, {
      visible,
      opacity,
      draw: drew,
      highlight,
      translate,
      scale,
      points,
      position,
    });
  }

  // Rays and frustums resolve after their sources, so a moving object updates
  // the rays and the projected polygon in the same frame.
  for (const item of objects) {
    if (item.type !== 'rays' && item.type !== 'frustum') continue;
    const state = states.get(item.id)!;
    const source = item.source ? states.get(item.source) : undefined;
    if (item.type === 'rays') {
      const targets = source?.points ?? [];
      state.points = [];
      for (const point of targets) {
        state.points.push(state.position, point);
      }
    } else {
      const origin = state.position;
      const z = item.plane_z ?? 6;
      const [w, h] = (item.size ?? [3, 2]) as [number, number];
      const corners: Vec3[] = [
        [origin[0] - w / 2, origin[1] - h / 2, z],
        [origin[0] + w / 2, origin[1] - h / 2, z],
        [origin[0] + w / 2, origin[1] + h / 2, z],
        [origin[0] - w / 2, origin[1] + h / 2, z],
      ];
      state.points = [corners[0], corners[1], corners[1], corners[2], corners[2], corners[3], corners[3], corners[0]];
      for (const corner of corners) state.points.push(origin, corner);
    }
  }
  return states;
}

export function buildScene3D(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const scene = beat.scene3d;
  if (!scene) return {root, staggered: [], extras: []};

  const sceneStart = beat.start ?? 0;
  const objects = scene.objects ?? [];
  const actions: LocalAction[] = (scene.actions ?? []).map((action, position) => {
    const at = action.at ?? sceneStart + 0.5 + position * 0.9;
    return {
      ...action,
      localAt: Math.max(0, at - sceneStart),
      localUntil: Math.max(0.2, (action.until ?? at + 1.6) - sceneStart),
    };
  });

  const camera = scene.camera ?? {
    position: [9, 7, 12] as Vec3,
    look_at: [0, 0, 3] as Vec3,
    fov: 42,
  };

  const layer = new ThreeLayer({
    x: -250,
    y: 30,
    layerWidth: 1180,
    layerHeight: 680,
    setup: (threeScene, threeCamera) => {
      threeCamera.position.set(...(camera.position as Vec3));
      threeCamera.lookAt(...(camera.look_at as Vec3));
      threeCamera.fov = camera.fov ?? 42;
      threeCamera.updateProjectionMatrix();

      if (scene.background_grid !== false) {
        const grid = new THREE.GridHelper(24, 24, 0x343841, 0x343841);
        grid.position.set(0, -2.4, 3);
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = 0.22;
        threeScene.add(grid);
      }

      interface Built {
        object: Scene3DObject;
        mesh?: THREE.Mesh;
        edge?: THREE.Line;
        cylinders?: THREE.Mesh[];
        label?: THREE.Sprite;
      }
      const built: Built[] = [];

      for (const item of objects) {
        const color = new THREE.Color(item.color ?? '#6E9BFF');
        const fill = new THREE.Color(item.fill ?? item.color ?? '#6E9BFF');
        if (item.type === 'point') {
          const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(item.radius ?? 0.09, 20, 20),
            new THREE.MeshBasicMaterial({color, transparent: true, depthWrite: false}),
          );
          threeScene.add(mesh);
          const label = item.label
            ? labelSprite(item.label, item.color ?? '#f3f4f6', 2.6)
            : undefined;
          if (label) {
            label.position.set(item.position?.[0] ?? 0, (item.position?.[1] ?? 0) + 0.5, item.position?.[2] ?? 0);
            threeScene.add(label);
          }
          built.push({object: item, mesh, label});
        } else if (item.type === 'plane' || item.type === 'polygon' || item.type === 'projection') {
          const base = rectanglePoints(item.position ?? [0, 0, 0], (item.size ?? [2, 2]) as [number, number]);
          const geometry = new THREE.BufferGeometry();
          const positions = new Float32Array(Math.max(3, base.length) * 3);
          geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          geometry.setIndex(
            base.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2],
          );
          const mesh = new THREE.Mesh(
            geometry,
            new THREE.MeshBasicMaterial({
              color: fill,
              transparent: true,
              opacity: item.type === 'plane' ? 0.16 : 0.22,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          const edge = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(
              base.map(point => new THREE.Vector3(...point)),
            ),
            new THREE.LineBasicMaterial({color, transparent: true, opacity: 0.9}),
          );
          threeScene.add(mesh, edge);
          const label = item.label
            ? labelSprite(item.label, item.color ?? '#f3f4f6', 2.6)
            : undefined;
          if (label) threeScene.add(label);
          built.push({object: item, mesh, edge, label});
        } else if (item.type === 'line') {
          const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(item.width ? item.width / 220 : 0.022, item.width ? item.width / 220 : 0.022, 1, 8),
            new THREE.MeshBasicMaterial({color, transparent: true}),
          );
          threeScene.add(mesh);
          built.push({object: item, mesh});
        } else if (item.type === 'rays' || item.type === 'frustum') {
          const count = item.type === 'rays' ? Math.max(1, (item.source ? 4 : 1)) : 8;
          const cylinders: THREE.Mesh[] = [];
          for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(
              new THREE.CylinderGeometry(0.018, 0.018, 1, 8),
              new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.6}),
            );
            threeScene.add(mesh);
            cylinders.push(mesh);
          }
          built.push({object: item, cylinders});
        } else if (item.type === 'label' && item.label) {
          const label = labelSprite(item.label, item.color ?? '#f3f4f6', 1.7);
          label.position.set(...(item.position ?? [0, 0, 0]));
          threeScene.add(label);
          built.push({object: item, label});
        }
      }

      return (time: number) => {
        const states = evaluate(objects, actions, time);
        for (const entry of built) {
          const state = states.get(entry.object.id);
          if (!state) continue;
          const opacity = state.visible ? state.opacity : 0;
          if (entry.mesh) {
            const isFill = entry.object.type !== 'point' && entry.object.type !== 'line';
            entry.mesh.visible = opacity > 0.001 && (isFill ? state.draw > 0.01 : true);
            (entry.mesh.material as THREE.MeshBasicMaterial).opacity =
              entry.object.type === 'plane'
                ? 0.16 * opacity
                : (entry.object.type === 'projection' ? 0.22 : 0.85) * opacity;
            if (entry.object.type === 'point') {
              entry.mesh.position.set(...state.position);
              entry.mesh.scale.setScalar(1 + state.highlight * 0.5);
            } else if (entry.object.type === 'line') {
              setCylinder(
                entry.mesh,
                entry.object.start as Vec3,
                entry.object.end as Vec3,
              );
            }
          }
          if (entry.edge && state.points.length >= 3) {
            const positions = entry.edge.geometry.getAttribute('position') as THREE.BufferAttribute;
            const array = positions.array as Float32Array;
            state.points.forEach((point, i) => {
              array[i * 3] = point[0];
              array[i * 3 + 1] = point[1];
              array[i * 3 + 2] = point[2];
            });
            positions.needsUpdate = true;
            entry.edge.geometry.computeBoundingSphere();
            entry.edge.geometry.setDrawRange(0, Math.max(2, Math.ceil(state.points.length * state.draw)));
            (entry.edge.material as THREE.LineBasicMaterial).opacity = 0.9 * opacity;
            (entry.edge.material as THREE.LineBasicMaterial).color.set(
              entry.object.color ?? '#6E9BFF',
            );
            if (entry.object.type === 'projection' && state.highlight > 0) {
              (entry.edge.material as THREE.LineBasicMaterial).color.set('#44D7C4');
            }
          }
          if (entry.mesh && state.points.length >= 3) {
            const positions = entry.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
            const array = positions.array as Float32Array;
            state.points.forEach((point, i) => {
              array[i * 3] = point[0];
              array[i * 3 + 1] = point[1];
              array[i * 3 + 2] = point[2];
            });
            positions.needsUpdate = true;
            entry.mesh.geometry.computeVertexNormals();
            entry.mesh.geometry.computeBoundingSphere();
          }
          if (entry.cylinders && state.points.length >= 2) {
            for (let i = 0; i < entry.cylinders.length; i++) {
              const from = state.points[i * 2];
              const to = state.points[i * 2 + 1];
              if (!from || !to) {
                entry.cylinders[i].visible = false;
                continue;
              }
              setCylinder(entry.cylinders[i], from, to);
              entry.cylinders[i].visible = opacity > 0.001 && state.draw > 0.01;
              (entry.cylinders[i].material as THREE.MeshBasicMaterial).opacity = 0.62 * opacity;
            }
          }
          if (entry.label) {
            entry.label.visible = opacity > 0.01;
            (entry.label.material as THREE.SpriteMaterial).opacity = opacity;
            if (entry.object.type === 'plane') {
              const [w, h] = (entry.object.size ?? [2, 2]) as [number, number];
              entry.label.position.set(
                state.position[0] - w / 2 - 0.35,
                state.position[1] + h / 2 + 0.25,
                state.position[2],
              );
            } else if (state.points.length) {
              const centroid = state.points.reduce(
                (acc, point) => [acc[0] + point[0], acc[1] + point[1], acc[2] + point[2]] as Vec3,
                [0, 0, 0] as Vec3,
              );
              entry.label.position.set(
                centroid[0] / state.points.length,
                centroid[1] / state.points.length + 0.78,
                centroid[2] / state.points.length,
              );
            } else {
              entry.label.position.set(
                state.position[0],
                state.position[1] + 0.55,
                state.position[2],
              );
            }
          }
        }
      };
    },
  });
  root.add(layer);

  // Projection inset.
  const inset = scene.inset ?? {enabled: true};
  const projection = objects.find(item => item.type === 'projection');
  if (inset.enabled !== false && projection) {
    const sample = (time: number) => {
      const states = evaluate(objects, actions, time);
      return states.get(projection.id)?.points ?? [];
    };
    const panelWidth = inset.width ?? 380;
    const panelHeight = inset.height ?? 300;
    addAll(
      root,
      <ProjectionInset
        x={inset.x ?? 560}
        y={inset.y ?? 190}
        width={panelWidth}
        height={panelHeight}
        title={inset.title ?? 'what the screen sees'}
        scale={inset.scale ?? 2.6}
        sample={sample}
      />,
    );
  }

  return {
    root,
    staggered: [],
    extras: [],
    bbox: {
      left: -840,
      right: 760,
      top: -240,
      bottom: 380,
      width: 1660,
      height: 620,
    },
  };
}
