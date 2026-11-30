/** Browser text measurement used before layout. */

let context: CanvasRenderingContext2D | null = null;

function measureContext(): CanvasRenderingContext2D | null {
  if (context) return context;
  if (typeof document === 'undefined') return null;
  context = document.createElement('canvas').getContext('2d');
  return context;
}

export function measureText(
  text: string,
  fontFamily: string,
  fontSize: number,
  fontWeight: number | string = 400,
): number {
  const ctx = measureContext();
  if (!ctx) return text.length * fontSize * 0.56;
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  return ctx.measureText(text).width;
}

export function fitFontSize(
  text: string,
  fontFamily: string,
  maxWidth: number,
  base: number,
  minimum = 14,
  fontWeight: number | string = 400,
): number {
  const width = measureText(text, fontFamily, base, fontWeight);
  if (width <= maxWidth) return base;
  return Math.max(minimum, (base * maxWidth) / Math.max(1, width));
}
