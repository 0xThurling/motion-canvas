import {
  Circle,
  Code,
  type CodeHighlighter,
  Gradient,
  Latex,
  LezerHighlighter,
  lines as codeLinesRange,
  Layout,
  Line,
  Node,
  Rect,
  Spline,
  Txt,
} from '@motion-canvas/2d';
import {
  all,
  Vector2,
  chain,
  createRef,
  createSignal,
  Direction,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  fadeTransition,
  linear,
  slideTransition,
  useTime,
  useTransition,
  ValueDispatcher,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';
import {parser as javascriptParser} from '@lezer/javascript';
import {parser as jsonParser} from '@lezer/json';
import {parser as pythonParser} from '@lezer/python';

import type {
  Bar,
  Beat,
  CodeSample,
  FlowLink,
  FlowNode,
  FlowStep,
  Focus,
  Item,
  Layer,
  MatMulStep,
  MatrixHighlight,
  MatrixInput,
  PlotAnnotation,
  PlotSeries,
  Side,
  Storyboard,
  TokenLink,
} from '../types';
import {
  CODE_HIGHLIGHTERS,
  CONTENT_WIDTH,
  H,
  LEFT,
  MARGIN,
  W,
  addAll,
  caption,
  clampedDuration,
  codeFontSize,
  fitBody,
  fitTitle,
  focusFlow,
  formatNumber,
  formatTick,
  header,
  highlighterFor,
  mixHex,
  pad,
  plainCodeHighlighter,
  sceneItems,
  scenes,
  storyboard,
  textOpacity,
  theme,
  totalDuration,
  withAlpha,
  type BuiltBeat,
} from '../shared';
import {cuesFor, runCues, scheduleCues} from '../cues';

export function buildFlow(beat: Beat, index: number): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(root, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const nodes = beat.nodes ?? [];
  const links = beat.flow_links ?? [];
  const timelineCues = cuesFor(beat, 'flow');
  const steps: FlowStep[] = timelineCues.length
    ? timelineCues.map(cue => ({
        link: cue.link ?? 0,
        label: cue.label,
        at: cue.at,
        until: cue.until,
      }))
    : beat.flow_steps ?? [];
  const positions = new Map(nodes.map(node => [node.id, new Vector2(node.x, node.y)]));
  const nodeRefs = new Map<string, Rect>();
  const linkRefs: {path: Spline; link: FlowLink}[] = [];
  const extras: ThreadGenerator[] = [];
  const stepLabel = createRef<Txt>();

  if (nodes.length === 0 || links.length === 0) {
    return {root, staggered: [], extras: []};
  }

  for (const node of nodes) {
    const color = node.color ?? accent;
    const card = (
      <Rect
        layout
        x={node.x}
        y={node.y}
        width={286}
        height={124}
        radius={16}
        fill={withAlpha(theme.surface, 0.5)}
        stroke={withAlpha(color, 0.55)}
        lineWidth={1.5}
        padding={[18, 24]}
        direction={'column'}
        alignItems={'start'}
        justifyContent={'center'}
        gap={8}
      >
        <Txt
          text={node.label}
          fill={theme.foreground}
          fontFamily={theme.font}
          fontSize={27}
          fontWeight={700}
        />
        {node.detail ? (
          <Txt
            text={node.detail}
            fill={theme.muted}
            fontFamily={theme.font}
            fontSize={18}
            textWrap
            width={'100%'}
          />
        ) : null}
      </Rect>
    );
    nodeRefs.set(node.id, card as Rect);
    root.add(card as Rect);
  }

  for (const link of links) {
    const source = positions.get(link.source);
    const target = positions.get(link.target);
    if (!source || !target) continue;
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) continue;
    const ux = dx / distance;
    const uy = dy / distance;
    const nx = -uy;
    const ny = ux;
    const bow = (link.curve ?? 0.2) * distance;
    const start: [number, number] = [source.x + ux * 155, source.y + uy * 70];
    const end: [number, number] = [target.x - ux * 155, target.y - uy * 70];
    const mid: [number, number] = [
      (start[0] + end[0]) / 2 + nx * bow,
      (start[1] + end[1]) / 2 + ny * bow,
    ];
    const color = link.color ?? theme.accent_alt;
    const path = (
      <Spline
        points={[start, mid, end]}
        stroke={withAlpha(color, 0.55)}
        lineWidth={2.5}
        smoothness={0.5}
        endArrow
        arrowSize={12}
      />
    ) as Spline;
    linkRefs.push({path, link});
    root.add(path);
    if (link.label) {
      root.add(
        <Txt
          x={mid[0]}
          y={mid[1] - 24}
          width={360}
          textAlign={'center'}
          text={link.label}
          fill={withAlpha(color, 0.85)}
          fontFamily={theme.mono}
          fontSize={18}
        />,
      );
    }
  }

  addAll(
    root,
    <Txt
      ref={stepLabel}
      x={0}
      y={H / 2 - 155}
      width={CONTENT_WIDTH - 120}
      textAlign={'center'}
      text={''}
      fill={theme.foreground}
      fontFamily={theme.mono}
      fontSize={22}
      letterSpacing={2}
    />,
  );

  if (beat.caption) {
    addAll(
      root,
      <Txt
        x={0}
        y={H / 2 - 70}
        width={CONTENT_WIDTH - 120}
        textAlign={'center'}
        text={beat.caption}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={21}
      />,
    );
  }

  const flowAnimation = function* (): ThreadGenerator {
    const valid = steps.filter(step => Boolean(linkRefs[step.link]));
    const scheduled = scheduleCues(valid, beat, storyboard.lead_in ?? 0.45, {
      maxHold: 2.0,
      tail: 0.2,
    });
    yield* runCues(
      scheduled,
      ({cue: step}) => {
        const linkData = linkRefs[step.link];
        const sourceId = linkData.link.source;
        const targetId = linkData.link.target;
        stepLabel().text(step.label ?? linkData.link.label ?? '');
        linkData.path.end(0);
        return all(
          ...nodes.map(node =>
            nodeRefs
              .get(node.id)!
              .opacity(node.id === sourceId || node.id === targetId ? 1 : 0.35, 0.25),
          ),
          ...linkRefs.map(({path}) => path.opacity(0.18, 0.25)),
          linkData.path.opacity(1, 0.2),
          // Draw the active connection itself from source to target. No
          // decorative travelling dot: the line and arrow are the explanation.
          linkData.path.end(1, 0.9, easeInOutCubic),
          chain(
            waitFor(0.9),
            nodeRefs.get(targetId)?.scale(1.04, 0.3, easeOutCubic) ?? waitFor(0),
            nodeRefs.get(targetId)?.scale(1, 0.45, easeOutCubic) ?? waitFor(0),
          ),
        );
      },
      () =>
        all(
          ...nodes.map(node => nodeRefs.get(node.id)!.opacity(1, 0.2)),
          ...linkRefs.map(({path}) => path.opacity(0.55, 0.2)),
        ),
    );
  };
  extras.push(flowAnimation());
  return {root, staggered: [], extras};
}
