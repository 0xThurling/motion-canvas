/**
 * Narration-synced captions.
 *
 * The transcript is split into sentence-sized chunks. Only the chunk being
 * spoken is visible, and the spoken word is highlighted using the exact Kokoro
 * timestamps embedded in the IR. This keeps the caption readable instead of
 * dumping a wall of text at the bottom of every scene.
 */

import {Layout, Txt} from '@motion-canvas/2d';
import {
  all,
  createRef,
  useTime,
  waitFor,
  type ThreadGenerator,
} from '@motion-canvas/core';

import type {Beat, WordTiming} from './types';
import {H, W, storyboard, theme} from './shared';

interface Chunk {
  layout: Layout;
  words: {word: WordTiming; index: number; ref: ReturnType<typeof createRef<Txt>>}[];
}

export function captionLayer(root: Layout, beat: Beat): ThreadGenerator[] {
  if ((globalThis as any).__captionsEnabled === false) return [];
  if (!storyboard.show_narration || !beat.narration) return [];
  if (['title', 'quote', 'outro'].includes(beat.kind)) return [];

  const words = beat.words ?? [];
  if (words.length === 0) {
    const text =
      beat.narration.length > 190 ? `${beat.narration.slice(0, 187)}…` : beat.narration;
    const fallback = (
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
      />
    ) as Txt;
    root.add(fallback);
    (globalThis as any).__captionRoot = fallback;
    return [];
  }

  const accent = beat.accent ?? theme.accent;
  const normalized: WordTiming[] = [];
  for (const word of words) {
    if (/^[.,!?;:…]+$/.test(word.text) && normalized.length > 0) {
      const previous = normalized[normalized.length - 1];
      previous.text += word.text;
      previous.end = word.end;
      continue;
    }
    normalized.push({...word});
  }
  const strip = new Layout({
    layout: false,
    width: W - 280,
    height: 96,
    x: 0,
    y: H / 2 - 66,
  });

  const chunks: Chunk[] = [];
  let current: Chunk | null = null;
  let previousEnded = true;
  normalized.forEach((word, index) => {
    if (!current || previousEnded || current.words.length >= 18) {
      current = {
        layout: new Layout({
          layout: true,
          direction: 'row',
          wrap: 'wrap',
          width: W - 300,
          rowGap: 4,
          columnGap: 9,
          justifyContent: 'center',
          alignItems: 'center',
          opacity: 0,
        }),
        words: [],
      };
      chunks.push(current);
      strip.add(current.layout);
    }
    const ref = createRef<Txt>();
    current.layout.add(
      <Txt
        ref={ref}
        text={`${word.text}${word.whitespace ?? ' '}`}
        fill={theme.muted}
        opacity={0.55}
        fontFamily={theme.font}
        fontSize={21}
      />,
    );
    current.words.push({word, index, ref});
    previousEnded = /[.!?…]$/.test(word.text);
  });
  root.add(strip);
  (globalThis as any).__captionRoot = strip;

  const sceneStart = beat.start ?? 0;

  return [
    (function* () {
      let activeChunk = -1;
      let previousRef: ReturnType<typeof createRef<Txt>> | null = null;
      for (let index = 0; index < normalized.length; index++) {
        const word = normalized[index];
        const chunkIndex = chunks.findIndex(chunk =>
          chunk.words.some(item => item.index === index),
        );
        if (chunkIndex >= 0 && chunkIndex !== activeChunk) {
          const previous = activeChunk >= 0 ? chunks[activeChunk] : null;
          activeChunk = chunkIndex;
          yield* all(
            previous ? previous.layout.opacity(0, 0.2) : waitFor(0),
            chunks[chunkIndex].layout.opacity(1, 0.22),
          );
        }
        const wait = word.start - sceneStart - useTime();
        if (wait > 0) yield* waitFor(wait);
        const entry = chunks[activeChunk]?.words.find(item => item.index === index);
        if (entry) {
          yield* all(
            previousRef ? previousRef().fill(theme.muted, 0.1) : waitFor(0),
            previousRef ? previousRef().opacity(0.72, 0.1) : waitFor(0),
            entry.ref().fill(accent, 0.1),
            entry.ref().opacity(1, 0.1),
          );
          previousRef = entry.ref;
        }
      }
      const tail = Math.max(0, (beat.duration ?? 0) - useTime() - 0.3);
      if (tail > 0) yield* waitFor(tail);
      if (activeChunk >= 0) {
        yield* chunks[activeChunk].layout.opacity(0, 0.4);
      }
    })(),
  ];
}
