/** Shared Cartesian frame for 2D charts and vector diagrams. */

import {Line, Rect, Txt} from '@motion-canvas/2d';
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

export function niceTicks(min: number, max: number): number[] {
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
    xTicks: niceTicks(xRange[0], xRange[1]),
    yTicks: niceTicks(yRange[0], yRange[1]),
    axisX: Math.max(left, Math.min(right, mapX(0))),
    axisY: Math.max(top, Math.min(bottom, mapY(0))),
  };
}

/**
 * Draw a Cartesian frame with tick labels *outside* the plot area.
 *
 * Labels never sit inside the data region, so a vector, curve, or bar can never
 * cross the numbers that explain the axes. The origin label is omitted because
 * the two axes already meet there and every vector starts there.
 */
export function drawCartesianAxes(
  parent: Node,
  frame: CartesianFrame,
  labels: {x?: string; y?: string} = {},
): void {
  const grid = withAlpha(theme.muted, 0.12);
  const axes = withAlpha(theme.foreground, 0.5);
  const labelFill = withAlpha(theme.background, 0.9);
  const tickWidth = 58;
  const tickHeight = 20;

  for (const value of frame.xTicks) {
    const x = frame.mapX(value);
    addAll(
      parent,
      <Line points={[[x, frame.top], [x, frame.bottom]]} stroke={grid} lineWidth={1} />,
    );
    if (value !== 0) {
      addAll(
        parent,
        <Rect
          x={x}
          y={frame.bottom + 24}
          width={tickWidth}
          height={tickHeight}
          radius={6}
          fill={labelFill}
          zIndex={49}
        />,
        <Txt
          x={x}
          y={frame.bottom + 24}
          width={tickWidth}
          textAlign={'center'}
          text={String(value)}
          fill={theme.muted}
          fontFamily={theme.mono}
          fontSize={14}
          zIndex={50}
        />,
      );
    }
  }
  for (const value of frame.yTicks) {
    const y = frame.mapY(value);
    addAll(
      parent,
      <Line points={[[frame.left, y], [frame.right, y]]} stroke={grid} lineWidth={1} />,
    );
    if (value !== 0) {
      addAll(
        parent,
        <Rect
          x={frame.left - 32}
          y={y}
          width={tickWidth}
          height={tickHeight}
          radius={6}
          fill={labelFill}
          zIndex={49}
        />,
        <Txt
          x={frame.left - 32}
          y={y}
          width={tickWidth}
          textAlign={'center'}
          text={String(value)}
          fill={theme.muted}
          fontFamily={theme.mono}
          fontSize={14}
          zIndex={50}
        />,
      );
    }
  }
  addAll(
    parent,
    <Line
      points={[[frame.left, frame.axisY], [frame.right, frame.axisY]]}
      stroke={axes}
      lineWidth={2}
      endArrow
      arrowSize={10}
      zIndex={3}
    />,
    <Line
      points={[[frame.axisX, frame.bottom], [frame.axisX, frame.top]]}
      stroke={axes}
      lineWidth={2}
      endArrow
      arrowSize={10}
      zIndex={3}
    />,
    <Txt
      x={frame.right}
      y={frame.bottom + 52}
      width={80}
      textAlign={'center'}
      text={labels.x ?? 'x'}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={20}
      zIndex={50}
    />,
    <Txt
      x={frame.axisX + 30}
      y={frame.top - 26}
      width={80}
      textAlign={'left'}
      text={labels.y ?? 'y'}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={20}
      zIndex={50}
    />,
  );
}
