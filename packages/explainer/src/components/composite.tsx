import {Layout} from '@motion-canvas/2d';
import {
  all,
  easeOutCubic,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat} from '../types';
import {rectFor} from './composite-layout';
import {panelContent} from './composite-panels';

import {focusFlow} from '../shared';

import {recordCueMotion} from '../motion';
import {
  CONTENT_WIDTH,
  H,
  LEFT,
  addAll,
  header,
  scenes,
  theme,
  withAlpha,
  type BuiltBeat,
} from '../shared';

export function buildComposite(
  beat: Beat,
  index: number,
  chrome: Layout,
): BuiltBeat {
  const root = new Layout({layout: false, width: 1920, height: 1080});
  header(chrome, beat, index, scenes.length);
  const panels = beat.composite ?? [];
  const accent = beat.accent ?? theme.accent;
  const nodes: Layout[] = [];
  panels.forEach((panel, panelIndex) => {
    const rect = rectFor(panel, panelIndex, panels.length);
    const node = panelContent(panel, rect, panel.accent ?? accent);
    nodes.push(node);
    root.add(node);
  });

  const extras: ThreadGenerator[] = [
    all(
      ...nodes.map((node, nodeIndex) =>
        all(
          waitFor(nodeIndex * 0.07),
          node.opacity(1, 0.35, easeOutCubic),
          node.scale(1, 0.35, easeOutCubic),
        ),
      ),
    ),
    focusFlow(beat, nodes, true),
  ];
  recordCueMotion(Math.min(nodes.length, 8));
  return {root, staggered: [], extras};
}
