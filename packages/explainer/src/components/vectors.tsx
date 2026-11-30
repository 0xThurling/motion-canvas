import {Circle, Latex, Layout, Line, Rect, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  easeOutCubic,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat} from '../types';
import {cuesFor, runCues, scheduleCues} from '../cues';
import {drawCartesianAxes, makeCartesianFrame} from '../cartesian';
import {trace} from '../motion-primitives';
import {
  H,
  addAll,
  cueDelay,
  header,
  scenes,
  storyboard,
  theme,
  withAlpha,
  type BuiltBeat,
} from '../shared';

interface BindTarget {
  position: [number, number];
  highlight: (active: boolean) => ThreadGenerator;
}

function symbolOf(label: string): string {
  return label.split(/[ =]/)[0] || 'v';
}

export function buildVectors(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const vectors = beat.vectors ?? [];
  // Leave the top band clear for the bound formula panel.
  const xRange = beat.x_range ?? [-1, 5];
  const yRange = beat.y_range ?? [-1, 4];
  const left = -610;
  const right = 690;
  const top = -100;
  const bottom = 335;
  const frame = makeCartesianFrame({
    left,
    right,
    top,
    bottom,
    xRange: [xRange[0], xRange[1]],
    yRange: [yRange[0], yRange[1]],
  });
  const mapX = frame.mapX;
  const mapY = frame.mapY;
  const accent = beat.accent ?? theme.accent;
  drawCartesianAxes(root, frame, {x: beat.x_label ?? 'x', y: beat.y_label ?? 'y'});

  const extras: ThreadGenerator[] = [];
  const targets = new Map<string, BindTarget>();
  const register = (
    id: string,
    position: [number, number],
    highlight: (active: boolean) => ThreadGenerator,
  ) => {
    targets.set(id, {position, highlight});
  };

  vectors.forEach((vector, vectorIndex) => {
    const color = vector.color ?? accent;
    const fromX = vector.from_x ?? 0;
    const fromY = vector.from_y ?? 0;
    const start = [mapX(fromX), mapY(fromY)] as [number, number];
    const end = [mapX(vector.x), mapY(vector.y)] as [number, number];
    const mid: [number, number] = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    const symbol = vector.id ?? symbolOf(vector.label);
    const line = createRef<Line>();
    const glow = createRef<Line>();
    const label = createRef<Txt>();
    addAll(
      root,
      <Line
        ref={glow}
        points={[start, end]}
        stroke={withAlpha(color, 0.28)}
        lineWidth={18}
        lineCap={'round'}
        endArrow
        arrowSize={18}
        end={0}
        opacity={0}
      />,
      <Line
        ref={line}
        points={[start, end]}
        stroke={color}
        lineWidth={5}
        radius={12}
        endArrow
        arrowSize={16}
        end={0}
      />,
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
    const highlightArrow = (active: boolean) =>
      all(
        line().lineWidth(active ? 7 : 5, 0.22, easeOutCubic),
        glow().opacity(active ? 1 : 0, 0.22, easeOutCubic),
      );
    register(symbol, mid, highlightArrow);
    register(`${symbol}.vector`, mid, highlightArrow);
    extras.push(
      (function* () {
        const wait = cueDelay(beat, vectorIndex, 0.25 + vectorIndex * 0.3) - useTime();
        if (wait > 0) yield* waitFor(wait);
        yield* trace(value => line().end(value), 0.65);
        yield* glow().end(1, 0.2);
        yield* label().opacity(1, 0.25);
      })(),
    );

    if (beat.components || vector.components) {
      const cx = [mapX(vector.x), mapY(fromY)] as [number, number];
      const cy = [mapX(vector.x), mapY(vector.y)] as [number, number];
      const h = createRef<Line>();
      const v = createRef<Line>();
      const hl = createRef<Txt>();
      const vl = createRef<Txt>();
      addAll(
        root,
        <Line
          ref={h}
          points={[start, cx]}
          stroke={withAlpha(color, 0.6)}
          lineWidth={2}
          lineDash={[7, 8]}
          opacity={0}
        />,
        <Line
          ref={v}
          points={[cx, cy]}
          stroke={withAlpha(color, 0.6)}
          lineWidth={2}
          lineDash={[7, 8]}
          opacity={0}
        />,
        <Txt
          ref={hl}
          x={(start[0] + cx[0]) / 2}
          y={start[1] + 26}
          width={110}
          textAlign={'center'}
          text={`${symbol}ₓ`}
          fill={withAlpha(color, 0.9)}
          fontFamily={theme.mono}
          fontSize={17}
          opacity={0}
        />,
        <Txt
          ref={vl}
          x={cx[0] + 30}
          y={(cx[1] + cy[1]) / 2}
          width={110}
          textAlign={'left'}
          text={`${symbol}ᵧ`}
          fill={withAlpha(color, 0.9)}
          fontFamily={theme.mono}
          fontSize={17}
          opacity={0}
        />,
      );
      const highlightX = (active: boolean) =>
        all(
          h().opacity(active ? 1 : 0.55, 0.22, easeOutCubic),
          h().lineWidth(active ? 5 : 2, 0.22, easeOutCubic),
          hl().opacity(active ? 1 : 0.7, 0.22, easeOutCubic),
          hl().fontSize(active ? 20 : 17, 0.22, easeOutCubic),
        );
      const highlightY = (active: boolean) =>
        all(
          v().opacity(active ? 1 : 0.55, 0.22, easeOutCubic),
          v().lineWidth(active ? 5 : 2, 0.22, easeOutCubic),
          vl().opacity(active ? 1 : 0.7, 0.22, easeOutCubic),
          vl().fontSize(active ? 20 : 17, 0.22, easeOutCubic),
        );
      const hMid: [number, number] = [(start[0] + cx[0]) / 2, start[1]];
      const vMid: [number, number] = [cx[0], (cx[1] + cy[1]) / 2];
      register(`${symbol}.x`, hMid, highlightX);
      register(`${symbol}.component.x`, hMid, highlightX);
      register(`${symbol}.y`, vMid, highlightY);
      register(`${symbol}.component.y`, vMid, highlightY);
      extras.push(
        all(
          waitFor(cueDelay(beat, vectorIndex, 0.25 + vectorIndex * 0.3)),
          h().opacity(0.55, 0.3),
          v().opacity(0.55, 0.3),
          hl().opacity(0.7, 0.3),
          vl().opacity(0.7, 0.3),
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
    const arc = [origin[0] + Math.cos(mid) * radius, origin[1] - Math.sin(mid) * radius] as [
      number,
      number,
    ];
    addAll(
      root,
      <Line points={points} stroke={withAlpha(theme.warning, 0.85)} lineWidth={2} />,
      <Txt
        x={origin[0] + Math.cos(mid) * (radius + 26)}
        y={origin[1] - Math.sin(mid) * (radius + 26)}
        width={60}
        textAlign={'center'}
        text={'θ'}
        fill={theme.warning}
        fontFamily={theme.mono}
        fontSize={22}
      />,
    );
    register('angle', arc, () => waitFor(0.01));
    register('theta', arc, () => waitFor(0.01));
  }
  if (beat.show_projection && vectors.length >= 2) {
    const base = vectors[0];
    const target = vectors[1];
    const lengthSq = base.x * base.x + base.y * base.y;
    if (lengthSq > 0) {
      const scale = (base.x * target.x + base.y * target.y) / lengthSq;
      const proj = [base.x * scale, base.y * scale] as [number, number];
      const point: [number, number] = [mapX(proj[0]), mapY(proj[1])];
      addAll(
        root,
        <Line
          points={[[mapX(target.x), mapY(target.y)], point]}
          stroke={withAlpha(theme.accent_alt, 0.75)}
          lineWidth={2}
          lineDash={[7, 8]}
        />,
        <Rect x={point[0]} y={point[1]} width={11} height={11} radius={5.5} fill={theme.accent_alt} />,
        <Txt
          x={point[0] + 20}
          y={point[1] - 26}
          width={220}
          textAlign={'left'}
          text={'projection'}
          fill={theme.accent_alt}
          fontFamily={theme.mono}
          fontSize={15}
        />,
      );
      register('projection', point, () => waitFor(0.01));
      register('dot', point, () => waitFor(0.01));
    }
  }
  if (beat.show_unit && vectors.length >= 1) {
    const unit = vectors[0];
    const length = Math.hypot(unit.x, unit.y);
    if (length > 0) {
      const tip: [number, number] = [mapX(unit.x / length), mapY(unit.y / length)];
      addAll(
        root,
        <Line
          points={[origin, tip]}
          stroke={withAlpha(theme.warning, 0.9)}
          lineWidth={4}
          lineDash={[6, 6]}
          endArrow
          arrowSize={10}
        />,
        <Txt
          x={tip[0] + 14}
          y={tip[1] - 20}
          width={150}
          textAlign={'left'}
          text={'v / |v|'}
          fill={theme.warning}
          fontFamily={theme.mono}
          fontSize={15}
        />,
      );
      register('unit', tip, () => waitFor(0.01));
    }
  }

  // ---- Bound formula panel ------------------------------------------------
  // The formula lives inside the graph scene. Each term has an id and a `bind`
  // target; speaking the term recolours it and pulses the geometry it names.
  // Two pre-rendered rows (muted + accent) avoid re-typesetting LaTeX on every
  // cue, which keeps playback smooth.
  const parts = beat.formula_parts ?? [];
  const hasFormula = parts.length > 0 || Boolean(beat.formula);
  const panelY = -196;
  if (hasFormula) {
    const formulaAccent = beat.accent ?? theme.accent;
    const panelWidth = Math.min(1240, Math.max(560, 210 * Math.max(1, parts.length) + 100));
    const panel = new Layout({layout: false, x: 0, y: panelY, opacity: 0});
    const rowOptions = {
      layout: true,
      direction: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 8,
      width: panelWidth - 60,
      x: 0,
      y: 0,
    };
    const mutedRow = new Layout(rowOptions);
    const accentRow = new Layout(rowOptions);
    const mutedRefs = parts.map(() => createRef<Latex>());
    const accentRefs = parts.map(() => createRef<Latex>());
    if (parts.length) {
      parts.forEach((part, partIndex) => {
        mutedRow.add(
          <Latex
            ref={mutedRefs[partIndex]}
            tex={part.tex}
            fill={theme.foreground}
            fontSize={30}
            opacity={partIndex === 0 ? 0.92 : 0}
          />,
        );
        accentRow.add(
          <Latex
            ref={accentRefs[partIndex]}
            tex={part.tex}
            fill={formulaAccent}
            fontSize={30}
            opacity={0}
          />,
        );
      });
    } else {
      mutedRow.add(<Latex tex={beat.formula ?? ''} fill={theme.foreground} fontSize={34} />);
    }
    panel.add(
      <Rect
        width={panelWidth}
        height={88}
        radius={24}
        fill={withAlpha(theme.surface, 0.92)}
        stroke={withAlpha(formulaAccent, 0.28)}
        lineWidth={1.5}
        y={0}
      />,
    );
    panel.add(mutedRow);
    if (parts.length) panel.add(accentRow);
    root.add(panel);

    const halo = createRef<Circle>();
    addAll(
      root,
      <Circle
        ref={halo}
        x={0}
        y={0}
        size={0}
        stroke={withAlpha(formulaAccent, 0.9)}
        fill={withAlpha(formulaAccent, 0.12)}
        lineWidth={2.5}
        opacity={0}
      />,
    );

    if (parts.length === 0) {
      extras.push(
        (function* () {
          yield* panel.opacity(1, 0.4, easeOutCubic);
        })(),
      );
    } else {
      const timeline = cuesFor(beat, 'formula');
      const scheduled = scheduleCues(timeline, beat, storyboard.lead_in ?? 0.45, {
        maxHold: 1.9,
        tail: 0.2,
        lead: 0.12,
      });
      let activePart = 0;
      const paintParts = (active: number) =>
        all(
          ...mutedRefs.map((ref, other) =>
            ref().opacity(other < active ? 0.5 : other === active ? 0 : 0, 0.2),
          ),
          ...accentRefs.map((ref, other) =>
            ref().opacity(other === active ? 1 : 0, 0.2),
          ),
        );
      extras.push(
        (function* () {
          yield* panel.opacity(1, 0.4, easeOutCubic);
          yield* runCues(
            scheduled,
            ({cue}) => {
              const partIndex = Math.min(parts.length - 1, cue.index ?? 0);
              activePart = partIndex;
              const target = cue.bind ? targets.get(cue.bind) : undefined;
              if (!target) return paintParts(partIndex);
              halo().position(target.position);
              halo().size(16);
              return all(
                paintParts(partIndex),
                halo().opacity(0.85, 0.2, easeOutCubic),
                halo().size(44, 0.3, easeOutCubic),
                target.highlight(true),
              );
            },
            ({cue}) => {
              const target = cue.bind ? targets.get(cue.bind) : undefined;
              if (!target) return paintParts(activePart);
              return all(
                halo().opacity(0, 0.25, easeOutCubic),
                target.highlight(false),
                paintParts(activePart),
              );
            },
          );
        })(),
      );
    }
  }

  const bboxTop = hasFormula ? panelY - 48 : top - 20;
  const bboxBottom = bottom + 36;
  return {
    root,
    staggered: [],
    extras,
    bbox: {
      left: left - 40,
      right: right + 40,
      top: bboxTop,
      bottom: bboxBottom,
      width: right - left + 80,
      height: bboxBottom - bboxTop,
    },
  };
}
