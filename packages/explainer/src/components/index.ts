/** Semantic beat builders, registered by scene kind. */

import type {Layout} from '@motion-canvas/2d';
import type {Beat} from '../types';
import type {BuiltBeat} from '../shared';

import {buildBars} from './bars';
import {buildBlocks} from './blocks';
import {buildChart3D} from './chart3d';
import {buildComposite} from './composite';
import {buildScene3D} from './scene3d';
import {buildSurface3D} from './surface3d';
import {buildVectors} from './vectors';
import {buildBullets} from './bullets';
import {buildCode} from './code';
import {buildCompare} from './compare';
import {buildDiagram} from './diagram';
import {buildFlow} from './flow';
import {buildFormula} from './formula';
import {buildLayers} from './layers';
import {buildMatMul} from './matmul';
import {buildMatrix} from './matrix';
import {buildOutro} from './outro';
import {buildPlot} from './plot';
import {buildQuote} from './quote';
import {buildSteps} from './steps';
import {buildTitle} from './title';
import {buildTokens} from './tokens';

export type Builder = (beat: Beat, index: number, chrome: Layout) => BuiltBeat;

/** Map scene kinds to their semantic builder. */
export const BUILDERS: Record<string, Builder> = {
  graph: buildFlow,
  blocks: buildBlocks,
  chart3d: buildChart3D,
  composite: buildComposite,
  scene3d: buildScene3D,
  surface3d: buildSurface3D,
  vectors: buildVectors,
  bars: buildBars,
  bullets: buildBullets,
  code: buildCode,
  compare: buildCompare,
  diagram: buildDiagram,
  flow: buildFlow,
  formula: buildFormula,
  layers: buildLayers,
  matmul: buildMatMul,
  matrix: buildMatrix,
  outro: buildOutro,
  plot: buildPlot,
  quote: buildQuote,
  steps: buildSteps,
  title: buildTitle,
  tokens: buildTokens,
};

export const DEFAULT_BUILDER: Builder = BUILDERS.bullets;
