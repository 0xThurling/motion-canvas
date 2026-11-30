/**
 * A Motion Canvas node backed by a real WebGL scene.
 *
 * Three.js renders into an offscreen canvas and the result is composited into
 * Motion Canvas with `drawImage`. That keeps Motion Canvas transitions, opacity,
 * and scene playback intact while allowing true 3D geometry, lighting, and
 * camera movement.
 */

import {Node, type NodeProps} from '@motion-canvas/2d';
import * as THREE from 'three';

export interface ThreeLayerProps extends NodeProps {
  layerWidth?: number;
  layerHeight?: number;
  setup: (
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ) => (time: number) => void;
}

export class ThreeLayer extends Node {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly update: (time: number) => void;
  private readonly layerWidth: number;
  private readonly layerHeight: number;

  public constructor({
    layerWidth = 1440,
    layerHeight = 720,
    setup,
    ...props
  }: ThreeLayerProps) {
    super(props);
    this.layerWidth = layerWidth;
    this.layerHeight = layerHeight;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(layerWidth, layerHeight, false);
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, layerWidth / layerHeight, 0.1, 100);
    this.update = setup(this.scene, this.camera);
  }

  protected draw(context: CanvasRenderingContext2D): void {
    const time = this.view()?.globalTime?.() ?? 0;
    this.update(time);
    this.renderer.render(this.scene, this.camera);
    context.drawImage(
      this.renderer.domElement,
      -this.layerWidth / 2,
      -this.layerHeight / 2,
      this.layerWidth,
      this.layerHeight,
    );
    this.drawChildren(context);
  }

  public projectPoint(point: [number, number, number]): {
    x: number;
    y: number;
    visible: boolean;
  } {
    const vector = new THREE.Vector3(...point).project(this.camera);
    return {
      x: (vector.x * this.layerWidth) / 2,
      y: (-vector.y * this.layerHeight) / 2,
      visible: vector.z < 1,
    };
  }

  public dispose(): void {
    this.renderer.dispose();
    this.scene.traverse(object => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach(item => item.dispose());
      else material?.dispose?.();
    });
    super.dispose();
  }
}
