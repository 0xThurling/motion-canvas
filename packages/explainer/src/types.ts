import type {Theme} from './theme';

export interface Item {
  label: string;
  detail?: string;
}

export interface Side {
  title?: string;
  points: string[];
}

export interface CodeSample {
  language: string;
  content: string;
}

export interface TokenLink {
  source: number;
  target: number;
  weight?: number;
  label?: string;
}

export interface MatrixHighlight {
  row: number;
  col: number;
  label?: string;
}

export interface Layer {
  label: string;
  detail?: string;
}

export interface Focus {
  index: number;
  label?: string;
  at?: number;
  until?: number;
}

export interface MatrixInput {
  label: string;
  values: number[][];
  row_labels?: string[];
  col_labels?: string[];
}

export interface MatMulStep {
  row: number;
  col: number;
  label?: string;
  at?: number;
  until?: number;
}

export interface FlowNode {
  id: string;
  label: string;
  detail?: string;
  x: number;
  y: number;
  color?: string;
}

export interface FlowLink {
  source: string;
  target: string;
  label?: string;
  color?: string;
  curve?: number;
}

export interface FlowStep {
  link: number;
  direction?: 'forward' | 'backward';
  label?: string;
  at?: number;
  until?: number;
}

export interface PlotSeries {
  label: string;
  points: number[][];
  color?: string;
}

export interface PlotAnnotation {
  x: number;
  y: number;
  text: string;
}

export interface Bar {
  label: string;
  value: number;
  detail?: string;
  color?: string;
}

export interface Anchor3D {
  text: string;
  x: number;
  y: number;
  z: number;
  space?: 'data' | 'world';
  color?: string;
}

export interface ViewStep {
  target: string;
  at?: number;
  until?: number;
  zoom?: number;
  orbit?: boolean;
  theta?: number;
  phi?: number;
  gamma?: number;
  fov?: number;
}

export interface Chart3DSeries {
  label: string;
  values: number[];
  color?: string;
}

export interface Chart3D {
  heading?: string;
  subheading?: string;
  categories: string[];
  series: Chart3DSeries[];
  y_label?: string;
  y_max?: number;
  unit?: string;
  yaw?: number;
  tilt?: number;
  renderer?: 'isometric' | 'webgl';
  orbit?: boolean;
  view_steps?: ViewStep[];
}

export interface Overlay {
  kind?: 'formula' | 'text' | 'metric' | 'badge';
  content: string;
  x?: number;
  y?: number;
  width?: number;
  font_size?: number;
  accent?: string;
  at?: number;
  until?: number;
}

export interface FormulaPart {
  id?: string;
  tex: string;
  label?: string;
  bind?: string;
  at?: number;
  until?: number;
}

export interface VectorItem {
  id?: string;
  label: string;
  x: number;
  y: number;
  from_x?: number;
  from_y?: number;
  color?: string;
  components?: boolean;
}

export interface Scene3DCamera {
  position: [number, number, number];
  look_at: [number, number, number];
  fov?: number;
  near?: number;
  far?: number;
}

export interface Scene3DObject {
  id: string;
  type: 'point' | 'line' | 'polygon' | 'plane' | 'rays' | 'projection' | 'frustum' | 'label';
  position?: [number, number, number];
  start?: [number, number, number] | null;
  end?: [number, number, number] | null;
  points?: [number, number, number][];
  size?: [number, number];
  color?: string;
  fill?: string;
  opacity?: number;
  label?: string;
  source?: string;
  plane_z?: number;
  radius?: number;
  width?: number;
  dashed?: boolean;
}

export interface Scene3DAction {
  target: string;
  action: 'appear' | 'draw' | 'highlight' | 'move' | 'scale' | 'label';
  anchor_word?: string;
  label?: string;
  offset?: number;
  at?: number;
  until?: number;
  to?: [number, number, number];
  value?: number;
}

export interface Scene3DInset {
  enabled?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  title?: string;
  scale?: number;
}

export interface Scene3D {
  camera: Scene3DCamera;
  objects: Scene3DObject[];
  actions: Scene3DAction[];
  inset?: Scene3DInset;
  background_grid?: boolean;
}

export interface Surface3D {
  shape?: 'grid' | 'sphere' | 'torus' | 'cylinder' | 'paraboloid' | 'saddle';
  resolution?: [number, number];
  heading?: string;
  subheading?: string;
  x_label?: string;
  y_label?: string;
  z_label?: string;
  x_range?: [number, number];
  y_range?: [number, number];
  z: number[][];
  path?: number[][];
  anchors?: Anchor3D[];
  orbit?: boolean;
  view_steps?: ViewStep[];
}

export interface CompositePanel {
  kind?: 'formula' | 'text' | 'metric' | 'badge' | 'blocks' | 'plot' | 'code';
  region?: 'left' | 'right' | 'top' | 'bottom' | 'main' | 'sidebar';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  heading?: string;
  content?: string;
  grid?: BlockGrid;
  series?: PlotSeries[];
  code?: CodeSample;
  accent?: string;
  font_size?: number;
}

export interface BlockCell {
  label?: string;
  value?: string;
  detail?: string;
  color?: string;
  state?: 'normal' | 'positive' | 'negative' | 'muted';
}

export interface BlockGrid {
  heading?: string;
  subheading?: string;
  columns: string[];
  rows: string[];
  cells: BlockCell[][];
  cell_width?: number;
  cell_height?: number;
  gap?: number;
  unit?: string;
}

export interface BlockStep {
  row: number;
  col: number;
  label?: string;
  at?: number;
  until?: number;
}

export interface WordTiming {
  text: string;
  whitespace?: string;
  start: number;
  end: number;
}

export interface GraphGroup {
  id: string;
  label: string;
  nodes: string[];
  color?: string;
}

export interface Callout {
  text: string;
  x?: number;
  y?: number;
  kind?: 'callout' | 'bracket' | 'value' | 'badge';
  target_x?: number;
  target_y?: number;
  accent?: string;
  at?: number;
  until?: number;
}

export interface Cue {
  type: string;
  index?: number;
  line?: number;
  link?: number;
  row?: number;
  col?: number;
  label?: string;
  id?: string;
  tex?: string;
  bind?: string;
  target?: string;
  zoom?: number;
  orbit?: boolean;
  theta?: number;
  phi?: number;
  gamma?: number;
  fov?: number;
  at?: number;
  until?: number;
}

export interface Beat {
  id?: string;
  max_moving?: number;
  kind: string;
  title?: string;
  subtitle?: string;
  narration?: string;
  bullets?: string[];
  items?: Item[];
  left?: Side;
  right?: Side;
  code?: CodeSample;
  formula?: string;
  formula_parts?: FormulaPart[];
  attribution?: string;
  accent?: string;
  caption?: string;
  transition?: 'fade' | 'slide' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down' | 'zoom' | 'zoom-out';
  tokens?: string[];
  links?: TokenLink[];
  row_labels?: string[];
  col_labels?: string[];
  values?: number[][];
  highlights?: MatrixHighlight[];
  layers?: Layer[];
  x_label?: string;
  y_label?: string;
  x_range?: number[];
  y_range?: number[];
  series?: PlotSeries[];
  annotations?: PlotAnnotation[];
  bars?: Bar[];
  unit?: string;
  nodes?: FlowNode[];
  flow_links?: FlowLink[];
  flow_steps?: FlowStep[];
  matrix_a?: MatrixInput;
  matrix_b?: MatrixInput;
  matmul_steps?: MatMulStep[];
  focus?: Focus[];
  callouts?: Callout[];
  grid?: BlockGrid;
  chart3d?: Chart3D;
  composite?: CompositePanel[];
  surface3d?: Surface3D;
  vectors?: VectorItem[];
  scene3d?: Scene3D;
  components?: boolean;
  show_angle?: boolean;
  show_projection?: boolean;
  show_unit?: boolean;
  overlays?: Overlay[];
  grid_steps?: BlockStep[];
  words?: WordTiming[];
  groups?: GraphGroup[];
  progressive?: boolean;
  camera?: boolean;
  cues?: Cue[];
  code_focus?: number[];
  code_focus_at?: number[];
  code_focus_until?: number[];
  audio_duration?: number;
  start?: number;
  duration?: number;
}

export interface Storyboard {
  topic: string;
  title?: string;
  theme?: Partial<Theme>;
  show_narration?: boolean;
  width?: number;
  height?: number;
  total_duration?: number;
  lead_in?: number;
  tail?: number;
  transition_duration?: number;
  scenes: Beat[];
}


