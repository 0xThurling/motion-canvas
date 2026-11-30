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
import {recordCueMotion} from '../motion';

export function buildFlow(beat: Beat, index: number, chrome: Layout): BuiltBeat {
  const root = new Layout({layout: false, width: W, height: H});
  header(chrome, beat, index, scenes.length);
  const accent = beat.accent ?? theme.accent;
  const nodes = beat.nodes ?? [];
  const links = beat.flow_links ?? [];
  const groups = beat.groups ?? [];
  const progressive = beat.progressive ?? beat.kind === 'graph';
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
  const groupRefs = new Map<
    string,
    {box: Rect; label: Txt; nodes: string[]; color: string}
  >();
  const linkRefs: {path: Line; link: FlowLink; label?: Txt}[] = [];
  const extras: ThreadGenerator[] = [];
  const stepLabel = createRef<Txt>();
  const revealed = new Set<string>();
  const visibleLinks = new Set<number>();

  if (nodes.length === 0 || links.length === 0) {
    return {root, staggered: [], extras: []};
  }

  const nodeHalfWidth = 143;
  const nodeHalfHeight = 62;
  const bounds = {
    minX: Math.min(...nodes.map(node => node.x)) - nodeHalfWidth,
    maxX: Math.max(...nodes.map(node => node.x)) + nodeHalfWidth,
    minY: Math.min(...nodes.map(node => node.y)) - nodeHalfHeight,
    maxY: Math.max(...nodes.map(node => node.y)) + nodeHalfHeight,
  };

  for (const group of groups) {
    const members = group.nodes
      .map(id => positions.get(id))
      .filter((point): point is Vector2 => Boolean(point));
    if (members.length === 0) continue;
    const color = group.color ?? accent;
    const minX = Math.min(...members.map(point => point.x)) - nodeHalfWidth - 26;
    const maxX = Math.max(...members.map(point => point.x)) + nodeHalfWidth + 26;
    const minY = Math.min(...members.map(point => point.y)) - nodeHalfHeight - 40;
    const maxY = Math.max(...members.map(point => point.y)) + nodeHalfHeight + 26;
    const box = (
      <Rect
        x={(minX + maxX) / 2}
        y={(minY + maxY) / 2}
        width={progressive ? 12 : maxX - minX}
        height={progressive ? 12 : maxY - minY}
        radius={20}
        fill={withAlpha(color, 0.05)}
        stroke={withAlpha(color, 0.28)}
        lineWidth={1.5}
        opacity={progressive ? 0 : 1}
      />
    ) as Rect;
    const label = (
      <Txt
        x={(minX + maxX) / 2}
        y={progressive ? 0 : minY - 18}
        width={maxX - minX}
        textAlign={'center'}
        text={group.label.toUpperCase()}
        fill={withAlpha(color, 0.85)}
        fontFamily={theme.mono}
        fontSize={15}
        letterSpacing={2}
        opacity={progressive ? 0 : 1}
      />
    ) as Txt;
    groupRefs.set(group.id, {box, label, nodes: group.nodes, color});
    root.add(box);
    root.add(label);
  }

  // Links live behind the cards. This is what keeps a large diagram from
  // looking like lines are painted over the nodes.
  const linkLayer = new Layout({layout: false});
  root.add(linkLayer);

  for (const node of nodes) {
    const color = node.color ?? accent;
    const card = (
      <Rect
        layout
        x={node.x}
        y={node.y}
        width={nodeHalfWidth * 2}
        height={nodeHalfHeight * 2}
        radius={16}
        fill={withAlpha(theme.surface, 0.5)}
        stroke={withAlpha(color, 0.55)}
        lineWidth={1.5}
        padding={[18, 24]}
        direction={'column'}
        alignItems={'start'}
        justifyContent={'center'}
        gap={8}
        opacity={progressive ? 0 : 1}
        scale={progressive ? 0.94 : 1}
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

  const routeLink = (
    source: Vector2,
    target: Vector2,
    link: FlowLink,
    lane = 0,
  ) => {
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
  };

  const laneUse = new Map<string, number>();
  for (const [linkIndex, link] of links.entries()) {
    const source = positions.get(link.source);
    const target = positions.get(link.target);
    if (!source || !target) continue;
    if (Math.hypot(target.x - source.x, target.y - source.y) < 1) continue;
    const channelKey = `${Math.round((source.x + target.x) / 60)}:${Math.round((source.y + target.y) / 60)}`;
    const laneIndex = laneUse.get(channelKey) ?? 0;
    laneUse.set(channelKey, laneIndex + 1);
    const lane = (laneIndex % 3) - 1;
    const points = routeLink(source, target, link, lane);
    const color = link.color ?? theme.accent_alt;
    const path = (
      <Line
        points={points}
        stroke={withAlpha(color, 0.55)}
        lineWidth={2.5}
        radius={14}
        endArrow
        arrowSize={12}
        end={progressive ? 0 : 1}
        opacity={progressive ? 0 : 1}
      />
    ) as Line;
    linkLayer.add(path);
    let label: Txt | undefined;
    if (link.label) {
      const longest = points.reduce(
        (best, point, index) => {
          if (index === 0) return best;
          const previous = points[index - 1];
          const length = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
          return length > best.length
            ? {length, x: (point[0] + previous[0]) / 2, y: (point[1] + previous[1]) / 2}
            : best;
        },
        {length: 0, x: points[0][0], y: points[0][1]},
      );
      const vertical = points.length > 3;
      const x = vertical ? points[1][0] + 12 : longest.x;
      const y = vertical ? (points[1][1] + points[2][1]) / 2 : longest.y - 16;
      label = (
        <Txt
          x={x}
          y={y + (linkIndex % 3) * 14}
          width={vertical ? 220 : 360}
          textAlign={vertical ? 'left' : 'center'}
          text={link.label}
          fill={withAlpha(color, 0.9)}
          fontFamily={theme.mono}
          fontSize={16}
          opacity={progressive ? 0 : 1}
        />
      ) as Txt;
      linkLayer.add(label);
    }
    linkRefs.push({path, link, label});
  }

  addAll(
    chrome,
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
      chrome,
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

  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const wholeFit = Math.min(1, Math.min((CONTENT_WIDTH - 40) / width, 600 / height));
  const progressiveBuild = progressive && nodes.length >= 4;
  const veryLarge = width > 2400 || height > 900;
  const cameraEnabled = beat.camera ?? (veryLarge || progressiveBuild || wholeFit < 0.999);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.maxY + bounds.minY) / 2;

  const validSteps = steps
    .map(step => ({step, link: linkRefs[step.link]?.link}))
    .filter(entry => Boolean(entry.link));
  const cumulative = new Set<string>();
  const frames = new Map<number, {x: number; y: number; zoom: number}>();
  for (const {step, link} of validSteps) {
    if (!link) continue;
    cumulative.add(link.source);
    cumulative.add(link.target);
    const points = [...cumulative]
      .map(id => positions.get(id))
      .filter((point): point is Vector2 => Boolean(point));
    if (points.length === 0) continue;
    const revealGroups = groups.filter(group =>
      group.nodes.some(id => cumulative.has(id)),
    );
    let minX = Math.min(...points.map(point => point.x)) - nodeHalfWidth - 40;
    let maxX = Math.max(...points.map(point => point.x)) + nodeHalfWidth + 40;
    let minY = Math.min(...points.map(point => point.y)) - nodeHalfHeight - 60;
    let maxY = Math.max(...points.map(point => point.y)) + nodeHalfHeight + 30;
    if (revealGroups.length > 0) {
      minY -= 24;
      maxY += 18;
    }
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    const zoom = Math.max(
      0.58,
      Math.min(1.28, (CONTENT_WIDTH - 80) / bw, 420 / bh),
    );
    frames.set(step.link, {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2 + 40,
      zoom,
    });
  }

  const targets: Record<string, {x: number; y: number; zoom: number}> = {};
  if (cameraEnabled) {
    for (const node of nodes) {
      const frame = [...frames.values()].find(target => target.zoom > 0);
      targets[`node:${node.id}`] = frame
        ? {x: node.x, y: node.y + 40, zoom: Math.min(1.5, frame.zoom)}
        : {x: node.x, y: node.y, zoom: 1.2};
    }
    linkRefs.forEach((_ref, linkIndex) => {
      const frame = frames.get(linkIndex);
      if (frame) targets[`link:${linkIndex}`] = frame;
    });
    for (const group of groups) {
      const members = group.nodes
        .map(id => positions.get(id))
        .filter((point): point is Vector2 => Boolean(point));
      if (members.length === 0) continue;
      const minX = Math.min(...members.map(point => point.x)) - nodeHalfWidth - 40;
      const maxX = Math.max(...members.map(point => point.x)) + nodeHalfWidth + 40;
      const minY = Math.min(...members.map(point => point.y)) - nodeHalfHeight - 60;
      const maxY = Math.max(...members.map(point => point.y)) + nodeHalfHeight + 30;
      targets[`group:${group.id}`] = {
        x: (minX + maxX) / 2,
        y: (minY + maxY) / 2 + 30,
        zoom: Math.max(
          0.7,
          Math.min(1.5, (CONTENT_WIDTH - 100) / Math.max(1, maxX - minX), 520 / Math.max(1, maxY - minY)),
        ),
      };
    }
  }

  const opening =
    (validSteps.length > 0 && frames.get(validSteps[0].step.link)) || {
      x: centerX,
      y: centerY,
      zoom: Math.max(0.55, wholeFit),
    };
  const camera = cameraEnabled
    ? {
        enabled: true,
        initial: opening,
        targets,
        bounds: {
          minX: bounds.minX - 40,
          maxX: bounds.maxX + 40,
          minY: bounds.minY - 60,
          maxY: bounds.maxY + 30,
        },
        restore: false,
      }
    : undefined;

  const flowAnimation = function* (): ThreadGenerator {
    const valid = steps.filter(step => Boolean(linkRefs[step.link]));
    const scheduled = scheduleCues(valid, beat, storyboard.lead_in ?? 0.45, {
      maxHold: 2.0,
      tail: 0.2,
      lead: 0.18,
    });
    const revealNode = function* (id: string): ThreadGenerator {
      if (revealed.has(id)) return;
      revealed.add(id);
      const card = nodeRefs.get(id);
      if (!card) return;
      yield* all(card.opacity(1, 0.32, easeOutCubic), card.scale(1, 0.32, easeOutCubic));
    };
    let focusNodes = new Set<string>();
    let focusLink: number | null = null;
    const groupFor = (id: string) =>
      groups.filter(group => group.nodes.includes(id)).map(group => group.id);
    const updateGroup = function* (
      id: string,
      visible: Set<string>,
    ): ThreadGenerator {
      const ref = groupRefs.get(id);
      if (!ref) return;
      const members = ref.nodes
        .filter(nodeId => visible.has(nodeId))
        .map(nodeId => positions.get(nodeId))
        .filter((point): point is Vector2 => Boolean(point));
      if (members.length === 0) return;
      const minX = Math.min(...members.map(point => point.x)) - nodeHalfWidth - 26;
      const maxX = Math.max(...members.map(point => point.x)) + nodeHalfWidth + 26;
      const minY = Math.min(...members.map(point => point.y)) - nodeHalfHeight - 40;
      const maxY = Math.max(...members.map(point => point.y)) + nodeHalfHeight + 26;
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const w = maxX - minX;
      const h = maxY - minY;
      yield* all(
        ref.box.position([cx, cy], 0.32, easeOutCubic),
        ref.box.width(w, 0.32, easeOutCubic),
        ref.box.height(h, 0.32, easeOutCubic),
        ref.label.position([cx, minY - 18], 0.32, easeOutCubic),
        ref.label.width(w, 0.32, easeOutCubic),
        ref.box.opacity(1, 0.3),
        ref.label.opacity(1, 0.3),
      );
    };

    if (!progressive) {
      revealed.clear();
      nodes.forEach(node => revealed.add(node.id));
      links.forEach((_link, linkIndex) => visibleLinks.add(linkIndex));
    }

    yield* runCues(
      scheduled,
      ({cue: step}) => {
        const linkData = linkRefs[step.link];
        const sourceId = linkData.link.source;
        const targetId = linkData.link.target;
        stepLabel().text(step.label ?? linkData.link.label ?? '');
        const willReveal = new Set([...revealed, sourceId, targetId]);
        const nextFocus = new Set([sourceId, targetId]);
        const fading = [...focusNodes].filter(id => !nextFocus.has(id));
        const previousLink = focusLink;
        focusNodes = nextFocus;
        focusLink = step.link;
        recordCueMotion(4 + groupFor(sourceId).length + groupFor(targetId).length);
        visibleLinks.add(step.link);
        linkData.path.end(0);
        if (previousLink != null && previousLink !== step.link) {
          linkRefs[previousLink].path.opacity(0.3, 0.2);
          linkRefs[previousLink].label?.opacity(0.55, 0.2);
        }
        return all(
          revealNode(sourceId),
          revealNode(targetId),
          ...groupFor(sourceId).map(groupId => updateGroup(groupId, willReveal)),
          ...groupFor(targetId).map(groupId => updateGroup(groupId, willReveal)),
          ...fading.map(id => nodeRefs.get(id)!.opacity(0.55, 0.22)),
          ...[...nextFocus].map(id => nodeRefs.get(id)!.opacity(1, 0.22)),
          linkData.path.opacity(1, 0.2),
          linkData.label?.opacity(1, 0.2) ?? waitFor(0),
          // Let the cards finish revealing before the connection starts.
          chain(
            waitFor(0.22),
            all(
              linkData.path.end(1, 0.9, easeInOutCubic),
              chain(
                waitFor(0.7),
                nodeRefs.get(targetId)?.scale(1.04, 0.3, easeOutCubic) ?? waitFor(0),
                nodeRefs.get(targetId)?.scale(1, 0.45, easeOutCubic) ?? waitFor(0),
              ),
            ),
          ),
        );
      },
      () =>
        all(
          ...[...focusNodes].map(id => nodeRefs.get(id)!.opacity(0.82, 0.2)),
          focusLink != null
            ? all(
                linkRefs[focusLink].path.opacity(0.55, 0.2),
                linkRefs[focusLink].label?.opacity(0.9, 0.2) ?? waitFor(0),
              )
            : waitFor(0),
        ),
    );
  };
  extras.push(flowAnimation());
  return {root, staggered: [], extras, camera};
}
