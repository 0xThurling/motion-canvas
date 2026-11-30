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
import {measureText} from '../text';
import {
  H,
  addAll,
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

interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function symbolOf(label: string): string {
  return label.split(/[ =]/)[0] || 'v';
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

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

  // ---- Label allocation ---------------------------------------------------
  // Labels get a measured pill and a greedy non-overlapping placement so a line
  // can never cut through the text that explains it.
  const placed: LabelBox[] = [];
  const anchors: [number, number][] = [];
  vectors.forEach(vector => {
    anchors.push([mapX(vector.from_x ?? 0), mapY(vector.from_y ?? 0)]);
    anchors.push([mapX(vector.x), mapY(vector.y)]);
  });
  const candidates: [number, number][] = [
    [76, -66],
    [76, 66],
    [-76, -66],
    [-76, 66],
    [112, 0],
    [-112, 0],
    [0, -88],
    [0, 88],
  ];
  // Reserve the vector tips so pills never sit on an arrowhead.
  anchors.forEach(point =>
    placed.push({x: point[0], y: point[1], width: 40, height: 40}),
  );
  const placeLabel = (
    text: string,
    end: [number, number],
    fontSize: number,
    avoid: [number, number][],
  ): LabelBox => {
    const width = measureText(text, theme.mono, fontSize) + 28;
    const height = fontSize + 18;
    let best: [number, number] = [end[0] + 52, end[1] - 52];
    let bestScore = -Infinity;
    for (const [ox, oy] of candidates) {
      const cx = clamp(end[0] + ox, left + width / 2 + 12, right - width / 2 - 12);
      const cy = clamp(end[1] + oy, top + height / 2 + 8, bottom - height / 2 - 8);
      let score = Infinity;
      for (const point of avoid) {
        score = Math.min(score, Math.hypot(cx - point[0], cy - point[1]));
      }
      for (const box of placed) {
        const overlapX = (width + box.width) / 2 + 10 - Math.abs(cx - box.x);
        const overlapY = (height + box.height) / 2 + 8 - Math.abs(cy - box.y);
        if (overlapX > 0 && overlapY > 0) score -= 500;
      }
      if (score > bestScore) {
        bestScore = score;
        best = [cx, cy];
      }
    }
    const box: LabelBox = {x: best[0], y: best[1], width, height};
    placed.push(box);
    return box;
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
    const pill = createRef<Rect>();
    const label = createRef<Txt>();
    const box = placeLabel(
      vector.label,
      end,
      19,
      anchors.filter(point => point !== end),
    );
    addAll(
      root,
      <Line
        ref={glow}
        zIndex={20 - vectorIndex}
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
        zIndex={20 - vectorIndex}
        points={[start, end]}
        stroke={color}
        lineWidth={5}
        radius={12}
        endArrow
        arrowSize={16}
        end={0}
      />,
      <Rect
        ref={pill}
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        radius={box.height / 2}
        fill={withAlpha(theme.background, 0.86)}
        stroke={withAlpha(color, 0.32)}
        lineWidth={1}
        opacity={0}
      />,
      <Txt
        ref={label}
        x={box.x}
        y={box.y}
        width={box.width}
        textAlign={'center'}
        text={vector.label}
        fill={color}
        fontFamily={theme.mono}
        fontSize={19}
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
    // Draw every line immediately, independent of narration cues. Cues are for
    // emphasis only; they must never gate whether geometry exists.
    const drawAt = 0.16 + vectorIndex * 0.12;
    extras.push(
      (function* () {
        const wait = drawAt - useTime();
        if (wait > 0) yield* waitFor(wait);
        yield* trace(value => line().end(value), 0.55, 0, 1);
        yield* all(pill().opacity(1, 0.2), label().opacity(1, 0.2));
      })(),
    );

    if (beat.components || vector.components) {
      const cx = [mapX(vector.x), mapY(fromY)] as [number, number];
      const cy = [mapX(vector.x), mapY(vector.y)] as [number, number];
      const h = createRef<Line>();
      const v = createRef<Line>();
      const hPill = createRef<Rect>();
      const vPill = createRef<Rect>();
      const hl = createRef<Txt>();
      const vl = createRef<Txt>();
      const hxText = `${symbol}ₓ`;
      const vyText = `${symbol}ᵧ`;
      const hxW = measureText(hxText, theme.mono, 16) + 22;
      const vyW = measureText(vyText, theme.mono, 16) + 22;
      const hxX = (start[0] + cx[0]) / 2;
      const hxY = start[1] + 28;
      const vyX = cx[0] + 40;
      const vyY = (cx[1] + cy[1]) / 2;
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
        <Rect
          ref={hPill}
          x={hxX}
          y={hxY}
          width={hxW}
          height={24}
          radius={12}
          fill={withAlpha(theme.background, 0.82)}
          opacity={0}
        />,
        <Txt
          ref={hl}
          x={hxX}
          y={hxY}
          width={hxW}
          textAlign={'center'}
          text={hxText}
          fill={withAlpha(color, 0.95)}
          fontFamily={theme.mono}
          fontSize={16}
          opacity={0}
        />,
        <Rect
          ref={vPill}
          x={vyX}
          y={vyY}
          width={vyW}
          height={24}
          radius={12}
          fill={withAlpha(theme.background, 0.82)}
          opacity={0}
        />,
        <Txt
          ref={vl}
          x={vyX}
          y={vyY}
          width={vyW}
          textAlign={'center'}
          text={vyText}
          fill={withAlpha(color, 0.95)}
          fontFamily={theme.mono}
          fontSize={16}
          opacity={0}
        />,
      );
      const highlightX = (active: boolean) =>
        all(
          h().opacity(active ? 1 : 0.6, 0.22, easeOutCubic),
          h().lineWidth(active ? 5 : 2, 0.22, easeOutCubic),
          hl().opacity(active ? 1 : 0.72, 0.22, easeOutCubic),
          hl().fontSize(active ? 19 : 16, 0.22, easeOutCubic),
          hPill().opacity(active ? 1 : 0.72, 0.22, easeOutCubic),
        );
      const highlightY = (active: boolean) =>
        all(
          v().opacity(active ? 1 : 0.6, 0.22, easeOutCubic),
          v().lineWidth(active ? 5 : 2, 0.22, easeOutCubic),
          vl().opacity(active ? 1 : 0.72, 0.22, easeOutCubic),
          vl().fontSize(active ? 19 : 16, 0.22, easeOutCubic),
          vPill().opacity(active ? 1 : 0.72, 0.22, easeOutCubic),
        );
      const hMid: [number, number] = [(start[0] + cx[0]) / 2, start[1]];
      const vMid: [number, number] = [cx[0], (cx[1] + cy[1]) / 2];
      register(`${symbol}.x`, hMid, highlightX);
      register(`${symbol}.component.x`, hMid, highlightX);
      register(`${symbol}.y`, vMid, highlightY);
      register(`${symbol}.component.y`, vMid, highlightY);
      extras.push(
        (function* () {
          const wait = drawAt + 0.45 - useTime();
          if (wait > 0) yield* waitFor(wait);
          yield* all(
            h().opacity(0.6, 0.25),
            v().opacity(0.6, 0.25),
            hl().opacity(0.72, 0.25),
            vl().opacity(0.72, 0.25),
            hPill().opacity(0.72, 0.25),
            vPill().opacity(0.72, 0.25),
          );
        })(),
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
    const thetaX = origin[0] + Math.cos(mid) * (radius + 40);
    const thetaY = origin[1] - Math.sin(mid) * (radius + 40);
    const arcLine = createRef<Line>();
    const thetaLabel = createRef<Txt>();
    addAll(
      root,
      <Line
        ref={arcLine}
        points={points}
        stroke={withAlpha(theme.warning, 0.85)}
        lineWidth={2}
      />,
      <Rect
        x={thetaX}
        y={thetaY}
        width={44}
        height={30}
        radius={15}
        fill={withAlpha(theme.background, 0.82)}
      />,
      <Txt
        ref={thetaLabel}
        x={thetaX}
        y={thetaY}
        width={44}
        textAlign={'center'}
        text={'θ'}
        fill={theme.warning}
        fontFamily={theme.mono}
        fontSize={22}
      />,
    );
    const highlightAngle = (active: boolean) =>
      all(
        arcLine().lineWidth(active ? 4 : 2, 0.22, easeOutCubic),
        arcLine().stroke(withAlpha(theme.warning, active ? 1 : 0.85), 0.22),
        thetaLabel().fontSize(active ? 27 : 22, 0.22, easeOutCubic),
        thetaLabel().fill(active ? theme.warning : withAlpha(theme.warning, 0.9), 0.22),
      );
    register('angle', arc, highlightAngle);
    register('theta', arc, highlightAngle);
  }
  if (beat.show_projection && vectors.length >= 2) {
    const base = vectors[0];
    const target = vectors[1];
    const lengthSq = base.x * base.x + base.y * base.y;
    if (lengthSq > 0) {
      const scale = (base.x * target.x + base.y * target.y) / lengthSq;
      const proj = [base.x * scale, base.y * scale] as [number, number];
      const point: [number, number] = [mapX(proj[0]), mapY(proj[1])];
      const labelX = point[0] - 96;
      const labelY = point[1] + 86;
      const projLine = createRef<Line>();
      const projDot = createRef<Circle>();
      addAll(
        root,
        <Line
          ref={projLine}
          points={[[mapX(target.x), mapY(target.y)], point]}
          stroke={withAlpha(theme.accent_alt, 0.75)}
          lineWidth={2}
          lineDash={[7, 8]}
        />,
        <Circle
          ref={projDot}
          x={point[0]}
          y={point[1]}
          size={11}
          fill={theme.accent_alt}
        />,
        <Rect
          x={labelX}
          y={labelY}
          width={132}
          height={28}
          radius={14}
          fill={withAlpha(theme.background, 0.9)}
          stroke={withAlpha(theme.accent_alt, 0.3)}
          lineWidth={1}
        />,
        <Txt
          x={labelX}
          y={labelY}
          width={132}
          textAlign={'center'}
          text={'projection'}
          fill={theme.accent_alt}
          fontFamily={theme.mono}
          fontSize={15}
        />,
      );
      const highlightProjection = (active: boolean) =>
        all(
          projLine().lineWidth(active ? 4 : 2, 0.22, easeOutCubic),
          projLine().stroke(withAlpha(theme.accent_alt, active ? 1 : 0.75), 0.22),
          projDot().size(active ? 17 : 11, 0.22, easeOutCubic),
        );
      register('projection', point, highlightProjection);
      register('dot', point, highlightProjection);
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
        <Rect
          x={tip[0] + 54}
          y={tip[1] - 24}
          width={112}
          height={28}
          radius={14}
          fill={withAlpha(theme.background, 0.86)}
        />,
        <Txt
          x={tip[0] + 54}
          y={tip[1] - 24}
          width={112}
          textAlign={'center'}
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
        zIndex={-1}
        stroke={withAlpha(formulaAccent, 0.9)}
        fill={withAlpha(formulaAccent, 0.1)}
        lineWidth={2}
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
      let litBind: string | null = null;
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
              const bind = cue.bind ?? null;
              const target = bind ? targets.get(bind) : undefined;
              if (!target) {
                litBind = null;
                return paintParts(partIndex);
              }
              // Consecutive terms can describe the same object. Keep one
              // continuous highlight instead of pulsing the same line again.
              const same = bind === litBind;
              litBind = bind;
              const useHalo = bind !== 'angle' && bind !== 'theta';
              if (!same) {
                halo().position(target.position);
                halo().size(20);
              }
              return all(
                paintParts(partIndex),
                same || !useHalo ? waitFor(0.01) : halo().opacity(0.75, 0.2, easeOutCubic),
                same || !useHalo ? waitFor(0.01) : halo().size(44, 0.3, easeOutCubic),
                same ? waitFor(0.01) : target.highlight(true),
              );
            },
            ({cue}, cueIndex) => {
              const bind = cue.bind ?? null;
              const nextBind = scheduled[cueIndex + 1]?.cue.bind ?? null;
              if (bind && nextBind === bind) {
                // Hold the highlight while the next term stays on this target.
                return paintParts(activePart);
              }
              litBind = null;
              const target = bind ? targets.get(bind) : undefined;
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
