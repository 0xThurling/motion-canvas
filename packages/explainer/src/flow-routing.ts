import {Vector2} from '@motion-canvas/core';
import type {FlowLink, FlowNode} from './types';

export function routeLink(
  source: Vector2,
  target: Vector2,
  link: FlowLink,
  nodes: FlowNode[],
  nodeHalfWidth: number,
  nodeHalfHeight: number,
  lane = 0,
): [number, number][] {
    const sx = source.x;
    const sy = source.y;
    const tx = target.x;
    const ty = target.y;
    const sameColumn = Math.abs(tx - sx) < 70;
    const sameRow = Math.abs(ty - sy) < 40;
    const points: [number, number][] = [];

    if (sameColumn) {
      const direction = ty >= sy ? 1 : -1;
      let clearance = nodeHalfHeight + 2;
      const blocking = nodes.some(node => {
        if (Math.abs(node.x - sx) > 20) return false;
        const between =
          direction > 0 ? node.y > sy + 20 && node.y < ty - 20 : node.y < sy - 20 && node.y > ty + 20;
        return between;
      });
      if (blocking) {
        const side = sx >= 0 ? 1 : -1;
        const channel = sx + side * (nodeHalfWidth + 46) + lane * 14;
        points.push(
          [sx, sy],
          [channel, sy],
          [channel, ty],
          [tx, ty],
        );
      } else {
        points.push([sx, sy + direction * clearance], [tx, ty - direction * clearance]);
      }
    } else if (sameRow) {
      const direction = tx >= sx ? 1 : -1;
      points.push([sx + direction * (nodeHalfWidth + 2), sy], [tx - direction * (nodeHalfWidth + 2), ty]);
    } else {
      const direction = tx >= sx ? 1 : -1;
      const startX = sx + direction * (nodeHalfWidth + 2);
      const endX = tx - direction * (nodeHalfWidth + 2);
      const midX = (startX + endX) / 2 + lane * 14;
      points.push([startX, sy], [midX, sy], [midX, ty], [endX, ty]);
    }

  return points;
}
