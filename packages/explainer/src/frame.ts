/** Shared content frame and safe bands for layout. */

export interface FrameRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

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

export function rect(x: number, y: number, width: number, height: number) {
  return {x, y, width, height};
}
