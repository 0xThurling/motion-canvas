/** Visualiser explainer runtime built on the Motion Canvas fork. */

export {configureRuntime} from './context';
export {motionSnapshot, recordCueMotion, setMotionBudget} from './motion';
export {createCellGrid, createGridPanel, revealGrid} from './blocks';
export {ThreeLayer} from './three-layer';
export {morph, revealStagger, trace, type CueAdapter} from './motion-primitives';
export {CONTENT_FRAME, auditBounds, contentBox, measureContent, inset} from './frame';
export {makeBeatScene, makeBeatScene as default} from './scene';
export type {Beat, Storyboard} from './types';
