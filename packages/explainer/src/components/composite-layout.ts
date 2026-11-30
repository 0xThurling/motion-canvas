import type {CompositePanel} from '../types';
import {CONTENT_FRAME} from '../frame';

export interface RectSpec {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const GAP = 18;
export const X0 = CONTENT_FRAME.left;
export const X1 = CONTENT_FRAME.right;
export const Y0 = CONTENT_FRAME.top + 4;
export const Y1 = CONTENT_FRAME.bottom;

export const REGIONS: Record<string, RectSpec> = {
  left: {x: 0, y: 0, width: 0.5, height: 1},
  right: {x: 0.5, y: 0, width: 0.5, height: 1},
  top: {x: 0, y: 0, width: 1, height: 0.5},
  bottom: {x: 0, y: 0.5, width: 1, height: 0.5},
  main: {x: 0, y: 0, width: 0.68, height: 1},
  sidebar: {x: 0.68, y: 0, width: 0.32, height: 1},
};

export function defaultRegion(index: number, count: number): RectSpec {
  if (count === 2) return index === 0 ? REGIONS.left : REGIONS.right;
  if (count === 3) {
    if (index === 0) return REGIONS.left;
    return {x: 0.5, y: index === 1 ? 0 : 0.5, width: 0.5, height: 0.5};
  }
  if (count === 4) {
    return {
      x: index % 2 === 0 ? 0 : 0.5,
      y: index < 2 ? 0 : 0.5,
      width: 0.5,
      height: 0.5,
    };
  }
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  return {
    x: (index % columns) / columns,
    y: Math.floor(index / columns) / rows,
    width: 1 / columns,
    height: 1 / rows,
  };
}

export function rectFor(panel: CompositePanel, index: number, count: number): RectSpec {
  const normalized =
    panel.x != null && panel.y != null && panel.width != null && panel.height != null
      ? {
          x: panel.x,
          y: panel.y,
          width: panel.width,
          height: panel.height,
        }
      : panel.region
        ? REGIONS[panel.region]
        : defaultRegion(index, count);
  const totalW = X1 - X0;
  const totalH = Y1 - Y0;
  const x = X0 + normalized.x * totalW + GAP / 2;
  const y = Y0 + normalized.y * totalH + GAP / 2;
  return {
    x,
    y,
    width: Math.max(180, normalized.width * totalW - GAP),
    height: Math.max(120, normalized.height * totalH - GAP),
  };
}

