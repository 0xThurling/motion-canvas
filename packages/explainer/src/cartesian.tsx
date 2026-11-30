/** Shared Cartesian frame for 2D charts and vector diagrams. */

import {Line, Txt} from '@motion-canvas/2d';
import type {Node} from '@motion-canvas/2d';
import {addAll, theme, withAlpha} from './shared';

export interface CartesianOptions {
  left: number;
  right: number;
  top: number;
  bottom: number;
  xRange: [number, number];
  yRange: [number, number];
}

export interface CartesianFrame extends CartesianOptions {
  mapX: (value: number) => number;
  mapY: (value: number) => number;
  xTicks: number[];
  yTicks: number[];
  axisX: number;
  axisY: number;
}

function niceStep(span: number): number {
  const raw = span / 6;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1e-6, raw))));
  const normalized = raw / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

function ticks(min: number, max: number): number[] {
  const step = niceStep(max - min);
  const result: number[] = [];
  for (let value = Math.ceil(min / step) * step; value <= max + 1e-9; value += step) {
    result.push(Number(value.toFixed(6)));
  }
  return result;
}

export function makeCartesianFrame(options: CartesianOptions): CartesianFrame {
  const {left, right, top, bottom, xRange, yRange} = options;
  const mapX = (value: number) =>
    left + ((value - xRange[0]) / (xRange[1] - xRange[0])) * (right - left);
  const mapY = (value: number) =>
    bottom - ((value - yRange[0]) / (yRange[1] - yRange[0])) * (bottom - top);
  return {
    ...options,
    mapX,
    mapY,
    xTicks: ticks(xRange[0], xRange[1]),
    yTicks: ticks(yRange[0], yRange[1]),
    axisX: Math.max(left, Math.min(right, mapX(0))),
    axisY: Math.max(top, Math.min(bottom, mapY(0))),
  };
}

export function drawCartesianAxes(
  parent: Node,
  frame: CartesianFrame,
  labels: {x?: string; y?: string} = {},
): void {
  const grid = withAlpha(theme.muted, 0.12);
  const axes = withAlpha(theme.foreground, 0.5);
  for (const value of frame.xTicks) {
    const x = frame.mapX(value);
    addAll(
      parent,
      <Line points={[[x, frame.top], [x, frame.bottom]]} stroke={grid} lineWidth={1} />,
      value !== 0
        ? <Txt x={x} y={frame.axisY + 26} width={80} textAlign={'center'} text={String(value)} fill={theme.muted} fontFamily={theme.mono} fontSize={14} />
        : undefined,
    );
  }
  for (const value of frame.yTicks) {
    const y = frame.mapY(value);
    addAll(
      parent,
      <Line points={[[frame.left, y], [frame.right, y]]} stroke={grid} lineWidth={1} />,
      value !== 0
        ? <Txt x={frame.axisX - 26} y={y} width={64} textAlign={'right'} text={String(value)} fill={theme.muted} fontFamily={theme.mono} fontSize={14} />
        : undefined,
    );
  }
  addAll(
    parent,
    <Line points={[[frame.left, frame.axisY], [frame.right, frame.axisY]]} stroke={axes} lineWidth={2} endArrow arrowSize={10} />,
    <Line points={[[frame.axisX, frame.bottom], [frame.axisX, frame.top]]} stroke={axes} lineWidth={2} endArrow arrowSize={10} />,
    <Txt x={frame.right} y={frame.axisY + 50} width={80} textAlign={'center'} text={labels.x ?? 'x'} fill={theme.muted} fontFamily={theme.font} fontSize={20} />,
    <Txt x={frame.axisX + 38} y={frame.top + 8} width={80} textAlign={'left'} text={labels.y ?? 'y'} fill={theme.muted} fontFamily={theme.font} fontSize={20} />,
    <Txt x={frame.axisX - 18} y={frame.axisY + 22} width={40} textAlign={'right'} text={'0'} fill={theme.muted} fontFamily={theme.mono} fontSize={14} />,
  );
}
