import {
  Circle,
  type CodeHighlighter,
  LezerHighlighter,
  Layout,
  Node,
  Rect,
  Txt,
} from '@motion-canvas/2d';
import {
  all,
  easeInCubic,
  easeOutCubic,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';
import {parser as javascriptParser} from '@lezer/javascript';
import {parser as jsonParser} from '@lezer/json';
import {parser as pythonParser} from '@lezer/python';

import type {
  Beat,
  Focus,
  Item,
  Storyboard,
} from './types';
import {cuesFor, runCues, scheduleCues} from './cues';
import {fitFontSize} from './text';
import {contentBox} from './frame';
import {
  clampedDuration,
  configureRuntime,
  scenes,
  storyboard,
  theme,
  totalDuration,
} from './context';

export type * from './types';

const plainCodeHighlighter: CodeHighlighter<string> = {
  initialize: () => true,
  prepare: code => code,
  highlight: () => ({color: null, skipAhead: 0}),
  tokenize: code => code.split(''),
};

const CODE_HIGHLIGHTERS: Record<string, CodeHighlighter<any>> = {
  python: new LezerHighlighter(pythonParser),
  javascript: new LezerHighlighter(javascriptParser),
  typescript: new LezerHighlighter(javascriptParser),
  json: new LezerHighlighter(jsonParser),
  text: plainCodeHighlighter,
  http: plainCodeHighlighter,
};

function highlighterFor(language?: string): CodeHighlighter<any> {
  return CODE_HIGHLIGHTERS[(language ?? 'text').toLowerCase()] ?? plainCodeHighlighter;
}
// Every layout is authored on a 1920x1080 canvas. Output resolution is handled
// by the renderer's resolution scale, so the design never reflows.
const W = 1920;
const H = 1080;
const MARGIN = 120;
const LEFT = -W / 2 + MARGIN;
const CONTENT_WIDTH = W - MARGIN * 2;

function addAll(parent: Node, ...children: (Node | null | undefined)[]): void {
  parent.add(children.filter(Boolean) as Node[]);
}

function sceneItems(beat: Beat): Item[] {
  if (beat.items && beat.items.length > 0) return beat.items;
  return (beat.bullets ?? []).map(label => ({label}));
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function fitTitle(text: string, base = 88): number {
  return fitFontSize(text, theme.font, CONTENT_WIDTH, base, 44, 700);
}

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').slice(0, 6);
  const rgb = clean.length === 3
    ? clean.split('').map(char => char + char).join('')
    : clean;
  if (!/^[0-9a-f]{6}$/i.test(rgb)) return hex;
  const value = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${rgb}${value}`;
}

function mixHex(from: string, to: string, amount: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace('#', '').slice(0, 6);
    const value = clean.length === 3
      ? clean.split('').map(char => char + char).join('')
      : clean;
    return /^[0-9a-f]{6}$/i.test(value) ? value : '0F1830';
  };
  const a = parse(from);
  const b = parse(to);
  const t = Math.max(0, Math.min(1, amount));
  const channel = (offset: number) => {
    const av = parseInt(a.slice(offset, offset + 2), 16);
    const bv = parseInt(b.slice(offset, offset + 2), 16);
    return Math.round(av + (bv - av) * t)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}

function formatTick(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}m`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  if (abs > 0 && abs < 1) return value.toFixed(2).replace(/0+$/, '');
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

function fitBody(text: string, base = 38): number {
  return fitFontSize(text, theme.font, CONTENT_WIDTH - 160, base, 22);
}

function codeFontSize(lines: string[]): number {
  const longest = Math.max(1, ...lines.map(line => line.length));
  const byWidth = (CONTENT_WIDTH - 120) / (longest * 0.61);
  const byHeight = 520 / (Math.max(1, lines.length) * 1.5);
  return Math.max(15, Math.min(30, byWidth, byHeight));
}

function textOpacity(node: Node): Node {
  node.opacity(0);
  node.scale(0.965);
  return node;
}

function* focusFlow(
  beat: Beat,
  nodes: Node[],
  defaultAll = false,
): ThreadGenerator {
  const fromTimeline = cuesFor(beat, 'focus');
  const focuses: Focus[] = fromTimeline.length
    ? fromTimeline.map(cue => ({
        index: cue.index ?? 0,
        label: cue.label,
        at: cue.at,
        until: cue.until,
      }))
    : beat.focus?.length
      ? beat.focus
      : defaultAll
        ? nodes.map((_node, i) => ({index: i}))
        : [];
  if (focuses.length === 0 || nodes.length === 0 || typeof beat.duration !== 'number') {
    return;
  }

  const steps = scheduleCues(focuses, beat, storyboard.lead_in ?? 0.45, {
    maxHold: 1.8,
    lead: 0.14,
  });
  yield* runCues(
    steps,
    step => {
      const focus = step.cue;
      return all(
        ...nodes.map((node, i) =>
          all(
            node.opacity(i === focus.index ? 1 : 0.3, 0.24, easeInCubic),
            node.scale(i === focus.index ? 1.04 : 1, 0.24, easeInCubic),
          ),
        ),
      );
    },
    () =>
      all(
        ...nodes.map(node =>
          all(node.opacity(1, 0.22, easeOutCubic), node.scale(1, 0.22, easeOutCubic)),
        ),
      ),
  );
}


interface BuiltBeat {
  root: Layout;
  staggered: Node[];
  extras: ThreadGenerator[];
  camera?: import('./camera').CameraPlan;
  bbox?: import('./frame').ContentBounds;
}

function header(root: Layout, beat: Beat, index: number, total: number): void {
  const accent = beat.accent ?? theme.accent;
  addAll(root, 
    <Circle x={LEFT + 8} y={-H / 2 + 88} size={12} fill={accent} />,
    <Txt
      x={LEFT + 280}
      y={-H / 2 + 86}
      width={520}
      textAlign={'left'}
      text={`SCENE ${pad(index + 1)} / ${pad(total)}`}
      fill={theme.muted}
      fontFamily={theme.mono}
      fontSize={19}
      letterSpacing={3}
    />,
    <Txt
      x={W / 2 - MARGIN - 360}
      y={-H / 2 + 86}
      width={720}
      textAlign={'right'}
      text={storyboard.topic}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={20}
      textWrap
    />,
    <Txt
      x={LEFT + CONTENT_WIDTH / 2}
      y={-H / 2 + 190}
      width={CONTENT_WIDTH}
      textAlign={'left'}
      text={beat.title ?? ''}
      fill={theme.foreground}
      fontFamily={theme.font}
      fontSize={fitTitle(beat.title ?? '', 58)}
      fontWeight={700}
      lineHeight={'108%'}
    />,
    <Rect layout
      x={LEFT}
      y={-H / 2 + 272}
      width={84}
      height={5}
      radius={2.5}
      fill={accent}
      offset={[-1, 0]}
    />,
  );

  if (beat.subtitle) {
    addAll(root, 
      <Txt
        x={LEFT + CONTENT_WIDTH / 2}
        y={-H / 2 + 316}
        width={CONTENT_WIDTH}
        textAlign={'left'}
        text={beat.subtitle}
        fill={theme.muted}
        fontFamily={theme.font}
        fontSize={24}
        textWrap
      />,
    );
  }
}

function caption(root: Layout, beat: Beat): void {
  if (!storyboard.show_narration || !beat.narration) return;
  if (['title', 'quote', 'outro'].includes(beat.kind)) return;
  const text = beat.narration.length > 190 ? `${beat.narration.slice(0, 187)}…` : beat.narration;
  addAll(root, 
    <Txt
      x={0}
      y={H / 2 - 62}
      width={W - 320}
      textAlign={'center'}
      text={text}
      fill={theme.muted}
      fontFamily={theme.font}
      fontSize={21}
      opacity={0.8}
    />,
  );
}

function cueDelay(beat: Beat, index: number, fallback = 0.12): number {
  const cue = cuesFor(beat, 'focus')[index];
  if (!cue || cue.at == null) return fallback;
  return Math.max(
    0.05,
    cue.at - (beat.start ?? 0) - (storyboard.transition_duration ?? 0.45) - 0.08,
  );
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return value.toFixed(0);
  return value.toFixed(1);
}

export {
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
  configureRuntime,
  contentBox,
  cueDelay,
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
};
export type {BuiltBeat};
