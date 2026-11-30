import {Circle, Layout, Line, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeOutCubic,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat} from '../types';
import {cuesFor} from '../cues';
import {drawCartesianAxes, makeCartesianFrame} from '../cartesian';
import {trace} from '../motion-primitives';
import {
  CONTENT_WIDTH,
  H,
  addAll,
  contentBox,
  cueDelay,
  header,
  scenes,
  theme,
  withAlpha,
  type BuiltBeat,
} from '../shared';

export function buildVectors(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const vectors = beat.vectors ?? [];
  const xRange = beat.x_range ?? [-1, 5];
  const yRange = beat.y_range ?? [-1, 4];
  const left = -610;
  const right = 690;
  const top = -170;
  const bottom = 310;
  const frame = makeCartesianFrame({
    left, right, top, bottom,
    xRange: [xRange[0], xRange[1]],
    yRange: [yRange[0], yRange[1]],
  });
  const mapX = frame.mapX;
  const mapY = frame.mapY;
  const accent = beat.accent ?? theme.accent;
  drawCartesianAxes(root, frame, {x: beat.x_label ?? 'x', y: beat.y_label ?? 'y'});

  const extras: ThreadGenerator[] = [];
  vectors.forEach((vector, vectorIndex) => {
    const color = vector.color ?? accent;
    const fromX = vector.from_x ?? 0;
    const fromY = vector.from_y ?? 0;
    const start = [mapX(fromX), mapY(fromY)] as [number, number];
    const end = [mapX(vector.x), mapY(vector.y)] as [number, number];
    const line = createRef<Line>();
    const label = createRef<Txt>();
    addAll(
      root,
      <Line ref={line} points={[start, end]} stroke={color} lineWidth={5} radius={12} endArrow arrowSize={16} end={0} />,
      <Txt
        ref={label}
        x={end[0] + 22}
        y={end[1] - 24}
        width={240}
        textAlign={'left'}
        text={vector.label}
        fill={color}
        fontFamily={theme.mono}
        fontSize={20}
        opacity={0}
      />,
    );
    extras.push(
      (function* () {
        const wait = cueDelay(beat, vectorIndex, 0.25 + vectorIndex * 0.3) - useTime();
        if (wait > 0) yield* waitFor(wait);
        yield* trace(value => line().end(value), 0.65);
        yield* label().opacity(1, 0.25);
      })(),
    );
    if (beat.components || vector.components) {
      const cx = [mapX(vector.x), mapY(fromY)] as [number, number];
      const cy = [mapX(vector.x), mapY(vector.y)] as [number, number];
      const h = createRef<Line>();
      const v = createRef<Line>();
      const symbol = vector.label.split(/[ =]/)[0] || 'v';
      addAll(
        root,
        <Line ref={h} points={[start, cx]} stroke={withAlpha(color, 0.5)} lineWidth={2} lineDash={[7, 8]} opacity={0} />,
        <Line ref={v} points={[cx, cy]} stroke={withAlpha(color, 0.5)} lineWidth={2} lineDash={[7, 8]} opacity={0} />,
        <Txt x={(start[0] + cx[0]) / 2} y={start[1] + 24} width={100} textAlign={'center'} text={`${symbol}ₓ`} fill={withAlpha(color, 0.85)} fontFamily={theme.mono} fontSize={16} ref={createRef<Txt>()} />,
        <Txt x={cx[0] + 28} y={(cx[1] + cy[1]) / 2} width={100} textAlign={'left'} text={`${symbol}ᵧ`} fill={withAlpha(color, 0.85)} fontFamily={theme.mono} fontSize={16} ref={createRef<Txt>()} />,
      );
      extras.push(
        all(
          waitFor(cueDelay(beat, vectorIndex, 0.25 + vectorIndex * 0.3)),
          h().opacity(1, 0.3),
          v().opacity(1, 0.3),
        ),
      );
    }
  });

  const origin = [mapX(0), mapY(0)] as [number, number];
  if (beat.show_angle && vectors.length >= 2) {
    const a = Math.atan2(vectors[0].y, vectors[0].x);
    const b = Math.atan2(vectors[1].y, vectors[1].x);
    let delta = b - a;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const radius = 96;
    const points: [number, number][] = [];
    for (let step = 0; step <= 20; step++) {
      const angle = a + (delta * step) / 20;
      points.push([origin[0] + Math.cos(angle) * radius, origin[1] - Math.sin(angle) * radius]);
    }
    const mid = a + delta / 2;
    addAll(
      root,
      <Line points={points} stroke={withAlpha(theme.warning, 0.8)} lineWidth={2} />,
      <Txt x={origin[0] + Math.cos(mid) * (radius + 26)} y={origin[1] - Math.sin(mid) * (radius + 26)} width={60} textAlign={'center'} text={'θ'} fill={theme.warning} fontFamily={theme.mono} fontSize={22} />,
    );
  }
  if (beat.show_projection && vectors.length >= 2) {
    const base = vectors[0];
    const target = vectors[1];
    const lengthSq = base.x * base.x + base.y * base.y;
    if (lengthSq > 0) {
      const scale = (base.x * target.x + base.y * target.y) / lengthSq;
      const proj = [base.x * scale, base.y * scale] as [number, number];
      addAll(
        root,
        <Line points={[[mapX(target.x), mapY(target.y)], [mapX(proj[0]), mapY(proj[1])]]} stroke={withAlpha(theme.accent_alt, 0.7)} lineWidth={2} lineDash={[7, 8]} />,
        <Circle x={mapX(proj[0])} y={mapY(proj[1])} size={9} fill={theme.accent_alt} />,
        <Txt x={mapX(proj[0]) + 20} y={mapY(proj[1]) - 24} width={200} textAlign={'left'} text={'projection'} fill={theme.accent_alt} fontFamily={theme.mono} fontSize={15} />,
      );
    }
  }
  if (beat.show_unit && vectors.length >= 1) {
    const unit = vectors[0];
    const length = Math.hypot(unit.x, unit.y);
    if (length > 0) {
      addAll(
        root,
        <Line points={[origin, [mapX(unit.x / length), mapY(unit.y / length)]]} stroke={withAlpha(theme.warning, 0.85)} lineWidth={4} lineDash={[6, 6]} endArrow arrowSize={10} />,
        <Txt x={mapX(unit.x / length) + 14} y={mapY(unit.y / length) - 20} width={150} textAlign={'left'} text={'v / |v|'} fill={theme.warning} fontFamily={theme.mono} fontSize={15} />,
      );
    }
  }

  return {
    root,
    staggered: [],
    extras,
    bbox: contentBox((left + right) / 2, (top + bottom) / 2, right - left + 80, bottom - top + 120),
  };
}
