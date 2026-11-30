/** Shared content frame, layout measurement, and safe-band auditing. */

import type {Node} from '@motion-canvas/2d';

export interface FrameRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ContentBounds extends FrameRect {}

/** Content area below the header and above the caption. */
export const CONTENT_FRAME: FrameRect = {
  left: -840,
  right: 840,
  top: -250,
  bottom: 402,
  width: 1680,
  height: 652,
};

export const CHROME_TOP = -540;
export const CHROME_BOTTOM = 540;

export function inset(rect: FrameRect, amount: number): FrameRect {
  return {
    left: rect.left + amount,
    right: rect.right - amount,
    top: rect.top + amount,
    bottom: rect.bottom - amount,
    width: Math.max(1, rect.width - amount * 2),
    height: Math.max(1, rect.height - amount * 2),
  };
}

export function measureContent(root: Node): ContentBounds | null {
  try {
    const box = root.cacheBBox();
    if (!box || box.width <= 0 || box.height <= 0) return null;
    const corners = box.transformCorners(root.localToWorld());
    const xs = corners.map(point => point.x);
    const ys = corners.map(point => point.y);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    return {left, right, top, bottom, width: right - left, height: bottom - top};
  } catch {
    return null;
  }
}

export function contentBox(
  x: number,
  y: number,
  width: number,
  height: number,
): ContentBounds {
  return {
    left: x - width / 2,
    right: x + width / 2,
    top: y - height / 2,
    bottom: y + height / 2,
    width,
    height,
  };
}

export function auditBounds(
  bounds: ContentBounds | null,
  frame: FrameRect = CONTENT_FRAME,
  tolerance = 2,
): string[] {
  if (!bounds) return [];
  const issues: string[] = [];
  if (bounds.left < frame.left - tolerance) issues.push('content leaves the left edge');
  if (bounds.right > frame.right + tolerance) issues.push('content leaves the right edge');
  if (bounds.top < frame.top - tolerance) issues.push('content enters the header band');
  if (bounds.bottom > frame.bottom + tolerance) issues.push('content enters the caption band');
  return issues;
}
