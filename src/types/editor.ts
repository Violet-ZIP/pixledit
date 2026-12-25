// ============================================================================
// PixlEdit — Comprehensive Photoshop-Class Editor Data Types
// Independent browser image editor (Not officially Adobe Photoshop).
// ============================================================================

export type BlendMode =
  // Normal
  | 'normal'
  | 'dissolve'
  // Darken
  | 'darken'
  | 'multiply'
  | 'color-burn'
  | 'linear-burn'
  | 'darker-color'
  // Lighten
  | 'lighten'
  | 'screen'
  | 'color-dodge'
  | 'linear-dodge'
  | 'lighter-color'
  // Contrast
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'vivid-light'
  | 'linear-light'
  | 'pin-light'
  | 'hard-mix'
  // Comparative
  | 'difference'
  | 'exclusion'
  | 'subtract'
  | 'divide'
  // Component
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export const BLEND_MODES: { value: BlendMode; label: string; group: string }[] = [
  { value: 'normal', label: 'Normal', group: 'Normal' },
  { value: 'dissolve', label: 'Dissolve', group: 'Normal' },
  { value: 'darken', label: 'Darken', group: 'Darken' },
  { value: 'multiply', label: 'Multiply', group: 'Darken' },
  { value: 'color-burn', label: 'Color Burn', group: 'Darken' },
  { value: 'linear-burn', label: 'Linear Burn', group: 'Darken' },
  { value: 'darker-color', label: 'Darker Color', group: 'Darken' },
  { value: 'lighten', label: 'Lighten', group: 'Lighten' },
  { value: 'screen', label: 'Screen', group: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge', group: 'Lighten' },
  { value: 'linear-dodge', label: 'Linear Dodge (Add)', group: 'Lighten' },
  { value: 'lighter-color', label: 'Lighter Color', group: 'Lighten' },
  { value: 'overlay', label: 'Overlay', group: 'Contrast' },
  { value: 'soft-light', label: 'Soft Light', group: 'Contrast' },
  { value: 'hard-light', label: 'Hard Light', group: 'Contrast' },
  { value: 'vivid-light', label: 'Vivid Light', group: 'Contrast' },
  { value: 'linear-light', label: 'Linear Light', group: 'Contrast' },
  { value: 'pin-light', label: 'Pin Light', group: 'Contrast' },
  { value: 'hard-mix', label: 'Hard Mix', group: 'Contrast' },
  { value: 'difference', label: 'Difference', group: 'Comparative' },
  { value: 'exclusion', label: 'Exclusion', group: 'Comparative' },
  { value: 'subtract', label: 'Subtract', group: 'Comparative' },
  { value: 'divide', label: 'Divide', group: 'Comparative' },
  { value: 'hue', label: 'Hue', group: 'Component' },
  { value: 'saturation', label: 'Saturation', group: 'Component' },
  { value: 'color', label: 'Color', group: 'Component' },
  { value: 'luminosity', label: 'Luminosity', group: 'Component' },
];

export type ColorMode = 'rgb' | 'cmyk' | 'grayscale' | 'lab' | 'indexed' | 'duotone' | 'bitmap';
export type BitDepth = 8 | 16 | 32;

export type LayerColorTag = 'none' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'violet' | 'gray';

export type LayerType =
  | 'raster'
  | 'vector'
  | 'text'
  | 'adjustment'
  | 'fill'
  | 'smart'
  | 'group';

export type ToolId =
  // 1. Move & Artboard
  | 'move'
  // 2. Marquee
  | 'rect-select'
  | 'ellipse-select'
  | 'row-select'
  | 'col-select'
  // 3. Lasso
  | 'lasso'
  | 'poly-lasso'
  | 'magnetic-lasso'
  // 4. Quick / Wand / Brush Select
  | 'quick-select'
  | 'magic-wand'
  | 'select-brush'
  // 5. Crop & Slice
  | 'crop'
  | 'slice'
  // 6. Eyedropper
  | 'eyedropper'
  // 7. Healing & Cleanup
  | 'spot-heal'
  | 'heal'
  | 'patch'
  | 'content-move'
  | 'red-eye'
  // 8. Painting
  | 'brush'
  | 'pencil'
  | 'color-replace'
  | 'mixer-brush'
  // 9. Clone
  | 'clone'
  // 10. History Brush
  | 'history-brush'
  // 11. Erasers
  | 'eraser'
  | 'bg-eraser'
  | 'magic-eraser'
  // 12. Gradient & Bucket
  | 'gradient'
  | 'fill'
  // 13. Blur / Sharpen / Smudge
  | 'blur-brush'
  | 'sharpen-brush'
  | 'smudge'
  // 14. Dodge / Burn / Sponge
  | 'dodge'
  | 'burn'
  | 'sponge'
  // 15. Pen / Vector Path
  | 'pen'
  | 'curvature-pen'
  | 'freeform-pen'
  // 16. Type
  | 'text'
  | 'vertical-text'
  | 'text-mask'
  // 17. Path Select
  | 'path-select'
  // 18. Shapes
  | 'shape'
  | 'line'
  // 19. Hand & Zoom
  | 'hand'
  | 'zoom';

export interface ToolGroupSlot {
  slotId: string;
  tools: ToolId[];
}

// Exact Photoshop left toolbar vertical tool slots (with sub-tool flyouts!)
export const TOOL_SLOTS: ToolGroupSlot[] = [
  { slotId: 'move', tools: ['move'] },
  { slotId: 'marquee', tools: ['rect-select', 'ellipse-select', 'row-select', 'col-select'] },
  { slotId: 'lasso', tools: ['lasso', 'poly-lasso', 'magnetic-lasso'] },
  { slotId: 'wand', tools: ['quick-select', 'magic-wand', 'select-brush'] },
  { slotId: 'crop', tools: ['crop', 'slice'] },
  { slotId: 'eyedropper', tools: ['eyedropper'] },
  { slotId: 'heal', tools: ['spot-heal', 'heal', 'patch', 'content-move', 'red-eye'] },
  { slotId: 'brush', tools: ['brush', 'pencil', 'color-replace', 'mixer-brush'] },
  { slotId: 'clone', tools: ['clone'] },
  { slotId: 'history-brush', tools: ['history-brush'] },
  { slotId: 'eraser', tools: ['eraser', 'bg-eraser', 'magic-eraser'] },
  { slotId: 'gradient', tools: ['gradient', 'fill'] },
  { slotId: 'smudge', tools: ['blur-brush', 'sharpen-brush', 'smudge'] },
  { slotId: 'dodge', tools: ['dodge', 'burn', 'sponge'] },
  { slotId: 'pen', tools: ['pen', 'curvature-pen', 'freeform-pen'] },
  { slotId: 'type', tools: ['text', 'vertical-text', 'text-mask'] },
  { slotId: 'path-select', tools: ['path-select'] },
  { slotId: 'shape', tools: ['shape', 'line'] },
  { slotId: 'hand', tools: ['hand'] },
  { slotId: 'zoom', tools: ['zoom'] },
];

export interface ToolMeta {
  id: ToolId;
  name: string;
  shortcut: string;
  description: string;
  tip: string;
}

export const TOOL_META: Record<ToolId, ToolMeta> = {
  move: {
    id: 'move',
    name: 'Move Tool',
    shortcut: 'V',
    description: 'Move layers, auto-select by clicking, or align & transform.',
    tip: 'Drag to move • Enable Show Transform Controls or press Ctrl+T to scale/rotate • Arrow keys nudge 1px',
  },
  'rect-select': {
    id: 'rect-select',
    name: 'Rectangular Marquee Tool',
    shortcut: 'M',
    description: 'Make rectangular selections.',
    tip: 'Drag to select • Hold Shift for square (or to Add) • Ctrl+D deselects',
  },
  'ellipse-select': {
    id: 'ellipse-select',
    name: 'Elliptical Marquee Tool',
    shortcut: 'M',
    description: 'Make circular or oval selections.',
    tip: 'Drag to select an ellipse • Hold Shift for a perfect circle',
  },
  'row-select': {
    id: 'row-select',
    name: 'Single Row Marquee Tool',
    shortcut: 'M',
    description: 'Select a crisp 1-pixel horizontal row across the canvas.',
    tip: 'Click anywhere to select a 1px horizontal row',
  },
  'col-select': {
    id: 'col-select',
    name: 'Single Column Marquee Tool',
    shortcut: 'M',
    description: 'Select a crisp 1-pixel vertical column across the canvas.',
    tip: 'Click anywhere to select a 1px vertical column',
  },
  lasso: {
    id: 'lasso',
    name: 'Lasso Tool',
    shortcut: 'L',
    description: 'Draw freehand selections around any shape.',
    tip: 'Click and drag around an object • Release to close the selection',
  },
  'poly-lasso': {
    id: 'poly-lasso',
    name: 'Polygonal Lasso Tool',
    shortcut: 'L',
    description: 'Click point-by-point to make straight-edged geometric selections.',
    tip: 'Click corners one by one • Double-click or press Enter to close selection • Esc cancels',
  },
  'magnetic-lasso': {
    id: 'magnetic-lasso',
    name: 'Magnetic Lasso Tool',
    shortcut: 'L',
    description: 'Automatically snaps your selection edge to nearby high-contrast borders.',
    tip: 'Drag loosely along an object boundary — points magnetically snap to edges',
  },
  'quick-select': {
    id: 'quick-select',
    name: 'Quick Selection Tool',
    shortcut: 'W',
    description: 'Paint over an object to automatically grow the selection across matching regions.',
    tip: 'Paint across an object to select it • Hold Alt while painting to subtract areas',
  },
  'magic-wand': {
    id: 'magic-wand',
    name: 'Magic Wand Tool',
    shortcut: 'W',
    description: 'Select uniformly colored areas with one click.',
    tip: 'Adjust Tolerance in the top options bar • Uncheck Contiguous to select all matching pixels',
  },
  'select-brush': {
    id: 'select-brush',
    name: 'Selection Brush Tool',
    shortcut: 'W',
    description: 'Paint or erase selections directly with a soft brush.',
    tip: 'Paint to add selection mask • Hold Alt to erase from selection',
  },
  crop: {
    id: 'crop',
    name: 'Crop Tool',
    shortcut: 'C',
    description: 'Trim, straighten, or reframe your image with rule-of-thirds & golden ratio guides.',
    tip: 'Drag handles to crop • Uncheck Delete Cropped Pixels for non-destructive framing • Enter applies',
  },
  slice: {
    id: 'slice',
    name: 'Slice Tool',
    shortcut: 'C',
    description: 'Define rectangular slices for batch web/UI asset export.',
    tip: 'Drag to create export slices • Export all slices from File > Export > Export Slices',
  },
  eyedropper: {
    id: 'eyedropper',
    name: 'Eyedropper Tool',
    shortcut: 'I',
    description: 'Sample any color directly from your image with a live magnified loupe.',
    tip: 'Click for Foreground color • Alt+Click or Right-click for Background color',
  },
  'spot-heal': {
    id: 'spot-heal',
    name: 'Spot Healing Brush Tool',
    shortcut: 'J',
    description: 'Algorithmically remove dust, blemishes, and small flaws in one stroke (no AI).',
    tip: 'Click or dab over small spots — smoothly blends surrounding pixels inward',
  },
  heal: {
    id: 'heal',
    name: 'Healing Brush Tool',
    shortcut: 'J',
    description: 'Copy texture from a sampled spot while matching target lighting and color.',
    tip: 'Alt+Click to pick clean source texture, then paint over the blemish',
  },
  patch: {
    id: 'patch',
    name: 'Patch Tool',
    shortcut: 'J',
    description: 'Circle an area, then drag it over clean pixels to seamlessly patch it.',
    tip: 'Draw a loop around the flaw, then drag the loop onto a clean source area and release',
  },
  'content-move': {
    id: 'content-move',
    name: 'Content-Aware Move Tool',
    shortcut: 'J',
    description: 'Move a selected area and algorithmically fill the empty space left behind.',
    tip: 'Make a selection first, then drag it to a new location to move & heal the old spot',
  },
  'red-eye': {
    id: 'red-eye',
    name: 'Red Eye Tool',
    shortcut: 'J',
    description: 'Remove flash red-eye naturally with one click or small drag.',
    tip: 'Click directly on a red pupil to darken & desaturate red reflections naturally',
  },
  brush: {
    id: 'brush',
    name: 'Brush Tool',
    shortcut: 'B',
    description: 'Full painting engine with hardness, smoothing, dynamics, stylus pressure, and symmetry.',
    tip: '[ and ] resize • Shift+Click draws straight lines • Open Brush Settings or Symmetry on the right!',
  },
  pencil: {
    id: 'pencil',
    name: 'Pencil Tool',
    shortcut: 'B',
    description: 'Draw razor-sharp aliased pixels for pixel art and crisp lines.',
    tip: 'Draws crisp hard-edge pixels with zero anti-aliasing',
  },
  'color-replace': {
    id: 'color-replace',
    name: 'Color Replacement Tool',
    shortcut: 'B',
    description: 'Paint a new hue onto objects while preserving shadows, highlights, and texture.',
    tip: 'Paints Foreground color onto matching tones without destroying underlying lighting',
  },
  'mixer-brush': {
    id: 'mixer-brush',
    name: 'Mixer Brush Tool',
    shortcut: 'B',
    description: 'Blend wet paint colors on the canvas like real oil or acrylic paint.',
    tip: 'Drag across neighboring colors to blend and smear wet pigment smoothly',
  },
  clone: {
    id: 'clone',
    name: 'Clone Stamp Tool',
    shortcut: 'S',
    description: 'Paint exact pixel copies from another location (with optional scale/rotation/flip).',
    tip: 'Hold Alt + Click to set clone source, then paint • Use Clone Source options to flip or rotate',
  },
  'history-brush': {
    id: 'history-brush',
    name: 'History Brush Tool',
    shortcut: 'Y',
    description: 'Paint areas back to the original untouched state of the document.',
    tip: 'Brush over filtered or edited spots to selectively restore the original pixels',
  },
  eraser: {
    id: 'eraser',
    name: 'Eraser Tool',
    shortcut: 'E',
    description: 'Erase pixels to transparency (or hide areas when editing a Layer Mask).',
    tip: 'Lower Hardness for smooth feathered erasing • [ and ] change size',
  },
  'bg-eraser': {
    id: 'bg-eraser',
    name: 'Background Eraser Tool',
    shortcut: 'E',
    description: 'Erase pixels matching the color under the brush center while protecting edges.',
    tip: 'Click on the background color and sweep along edges to clean around subjects',
  },
  'magic-eraser': {
    id: 'magic-eraser',
    name: 'Magic Eraser Tool',
    shortcut: 'E',
    description: 'Click any solid color to erase matching pixels to transparency in one click.',
    tip: 'Adjust Tolerance in the top options bar • Click any background color to remove it',
  },
  gradient: {
    id: 'gradient',
    name: 'Gradient Tool',
    shortcut: 'G',
    description: 'Draw smooth Linear, Radial, Angle, Reflected, or Diamond color blends.',
    tip: 'Click and drag to set gradient direction • Hold Shift to snap to 15° angles',
  },
  fill: {
    id: 'fill',
    name: 'Paint Bucket Tool',
    shortcut: 'G',
    description: 'Flood-fill matching pixels with Foreground color or a Pattern.',
    tip: 'Switch between Foreground and Pattern fill in the top bar • Adjust Tolerance as needed',
  },
  'blur-brush': {
    id: 'blur-brush',
    name: 'Blur Tool',
    shortcut: 'R',
    description: 'Soften hard edges or backgrounds locally by brushing.',
    tip: 'Brush over sharp edges to soften them subtly',
  },
  'sharpen-brush': {
    id: 'sharpen-brush',
    name: 'Sharpen Tool',
    shortcut: 'R',
    description: 'Increase local crispness and edge contrast where you paint.',
    tip: 'Use low Strength (20–40%) over eyes or textures for natural crispness',
  },
  smudge: {
    id: 'smudge',
    name: 'Smudge Tool',
    shortcut: 'R',
    description: 'Push and blend pixels smoothly like a finger across wet charcoal.',
    tip: 'Drag across edges to blend colors smoothly',
  },
  dodge: {
    id: 'dodge',
    name: 'Dodge Tool',
    shortcut: 'O',
    description: 'Lighten specific areas selectively.',
    tip: 'Brush gently over highlights or shadows to brighten without washing out the whole photo',
  },
  burn: {
    id: 'burn',
    name: 'Burn Tool',
    shortcut: 'O',
    description: 'Darken and deepen specific areas selectively.',
    tip: 'Brush over edges or bright spots to deepen shadows and add drama',
  },
  sponge: {
    id: 'sponge',
    name: 'Sponge Tool',
    shortcut: 'O',
    description: 'Boost saturation or desaturate localized spots by brushing.',
    tip: 'Switch between Saturate and Desaturate in the top options bar',
  },
  pen: {
    id: 'pen',
    name: 'Pen Tool',
    shortcut: 'P',
    description: 'Plot precision Bezier vector paths for razor-sharp cutouts, strokes, and masks.',
    tip: 'Click for corners • Click & drag for smooth Bezier curves • Enter converts path in Paths panel',
  },
  'curvature-pen': {
    id: 'curvature-pen',
    name: 'Curvature Pen Tool',
    shortcut: 'P',
    description: 'Click points effortlessly and automatically weave silky smooth vector curves.',
    tip: 'Just click points along a curve — smooth handles are calculated automatically',
  },
  'freeform-pen': {
    id: 'freeform-pen',
    name: 'Freeform Pen Tool',
    shortcut: 'P',
    description: 'Sketch vector paths freehand that stay editable in the Paths panel.',
    tip: 'Draw freely to record an editable vector Work Path',
  },
  text: {
    id: 'text',
    name: 'Horizontal Type Tool',
    shortcut: 'T',
    description: 'Add editable typography with leading, tracking, outlines, shadows, and Warp Text.',
    tip: 'Click anywhere to type • Select an existing Type layer and click to edit again anytime',
  },
  'vertical-text': {
    id: 'vertical-text',
    name: 'Vertical Type Tool',
    shortcut: 'T',
    description: 'Create vertical top-to-bottom editable typography.',
    tip: 'Click canvas to place vertical stacked text',
  },
  'text-mask': {
    id: 'text-mask',
    name: 'Horizontal Type Mask Tool',
    shortcut: 'T',
    description: 'Turn typed letters directly into a marching-ants pixel selection.',
    tip: 'Type text and click Place to create a selection shaped exactly like your words',
  },
  'path-select': {
    id: 'path-select',
    name: 'Path Selection Tool',
    shortcut: 'A',
    description: 'Select and reposition vector Work Paths or anchor points.',
    tip: 'Drag anchor points to refine your Bezier path • Use Paths panel to stroke, fill, or select',
  },
  shape: {
    id: 'shape',
    name: 'Shape Tool',
    shortcut: 'U',
    description: 'Draw crisp non-destructive Vector Shape layers (Rect, Rounded, Ellipse, Polygon, Star, Custom).',
    tip: 'Creates an editable Vector Shape layer • Hold Shift for 1:1 proportions',
  },
  line: {
    id: 'line',
    name: 'Line Tool',
    shortcut: 'U',
    description: 'Draw straight lines, dashed dividers, and arrows.',
    tip: 'Drag to draw • Hold Shift to snap to 15° angles',
  },
  hand: {
    id: 'hand',
    name: 'Hand Tool',
    shortcut: 'H',
    description: 'Pan smoothly around a zoomed canvas.',
    tip: 'Hold Spacebar anytime with any tool to pan temporarily',
  },
  zoom: {
    id: 'zoom',
    name: 'Zoom Tool',
    shortcut: 'Z',
    description: 'Zoom in or out of your canvas.',
    tip: 'Click zooms in • Alt+Click zooms out • Ctrl+0 fits screen • Ctrl+1 shows 100%',
  },
};

export type SymmetryMode =
  | 'off'
  | 'vertical'
  | 'horizontal'
  | 'dual'
  | 'diagonal'
  | 'wavy'
  | 'circle'
  | 'spiral'
  | 'parallel'
  | 'radial'
  | 'mandala';

export type PatternKind = 'checker' | 'stripes' | 'dots' | 'grid' | 'crosshatch' | 'brick';

export type GradientKind = 'linear' | 'radial' | 'angle' | 'reflected' | 'diamond';
export type ShapeKind =
  | 'rect'
  | 'rounded-rect'
  | 'ellipse'
  | 'triangle'
  | 'polygon'
  | 'star'
  | 'heart'
  | 'arrow-right'
  | 'speech-bubble'
  | 'shield';

export type TextWarpStyle =
  | 'none'
  | 'arc'
  | 'arc-lower'
  | 'arc-upper'
  | 'arch'
  | 'bulge'
  | 'wave'
  | 'flag'
  | 'rise'
  | 'fish';

export interface BrushDynamics {
  sizeJitter: number; // 0..100
  angleJitter: number; // 0..100
  scatter: number; // 0..200%
  hueJitter: number; // 0..100
  opacityJitter: number; // 0..100
  wetEdges: boolean;
  noise: boolean;
  spacing: number; // 5..200%
  roundness: number; // 10..100%
  angle: number; // 0..360
  smoothing: number; // 0..100 (pulled-string)
  pressureSize: boolean;
  pressureOpacity: boolean;
}

export interface BrushPreset {
  id: string;
  name: string;
  size: number;
  hardness: number;
  opacity: number;
  flow: number;
  dynamics: BrushDynamics;
}

export interface CloneSourceConfig {
  showOverlay: boolean;
  overlayOpacity: number;
  scale: number; // 25..400%
  rotation: number; // -180..180 deg
  flipH: boolean;
  flipV: boolean;
  sampleAll: boolean;
}

export interface ToolSettings {
  autoSelectLayer: boolean;
  showTransformControls: boolean;
  brushSize: number;
  brushHardness: number;
  brushOpacity: number;
  brushFlow: number;
  brushDynamics: BrushDynamics;
  symmetryMode: SymmetryMode;
  symmetryCount: number; // 3..12 for radial/mandala
  eraserSize: number;
  eraserHardness: number;
  eraserOpacity: number;
  bgEraserTolerance: number;
  pencilSize: number;
  selectionMode: 'replace' | 'add' | 'subtract' | 'intersect';
  selectionFeather: number;
  wandTolerance: number;
  wandContiguous: boolean;
  quickSelectSize: number;
  fillMode: 'foreground' | 'pattern';
  fillPattern: PatternKind;
  fillTolerance: number;
  fillContiguous: boolean;
  fillOpacity: number;
  gradientKind: GradientKind;
  gradientColorMode: 'fg-bg' | 'fg-transparent';
  gradientReverse: boolean;
  gradientOpacity: number;
  cloneSize: number;
  cloneHardness: number;
  cloneOpacity: number;
  cloneSource: CloneSourceConfig;
  healSize: number;
  healHardness: number;
  retouchSize: number;
  retouchStrength: number;
  spongeMode: 'saturate' | 'desaturate';
  lineWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  lineArrowEnd: boolean;
  lineArrowStart: boolean;
  shapeKind: ShapeKind;
  shapeStyle: 'fill' | 'stroke' | 'both';
  shapeStrokeWidth: number;
  shapeStrokeDash: 'solid' | 'dashed' | 'dotted';
  shapeCornerRadius: number;
  shapeSides: number;
  shapeBoolean: 'new' | 'combine' | 'subtract' | 'intersect' | 'exclude';
  textFont: string;
  textSize: number;
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
  textAllCaps: boolean;
  textAlign: 'left' | 'center' | 'right';
  textLeading: number; // multiplier 0.8..2.5
  textTracking: number; // px -10..40
  textScaleX: number; // 50..200%
  textScaleY: number; // 50..200%
  textBaselineShift: number; // -40..40px
  textOutlineWidth: number;
  textOutlineColor: string;
  textBlur: number; // 0..24px
  textGlossy: number; // 0..100%
  textShadow: boolean;
  textShadowColor: string;
  textShadowOpacity: number; // 0..100%
  textShadowBlur: number; // 0..50px
  textShadowOffsetX: number; // -60..60px
  textShadowOffsetY: number; // -60..60px
  textWarp: TextWarpStyle;
  textWarpBend: number; // -100..100
  eyedropperSampleAll: boolean;
  cropAspect: 'free' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16' | '4:5';
  cropOverlay: 'thirds' | 'golden' | 'grid' | 'diagonal' | 'none';
  cropDeletePixels: boolean;
  cropStraighten: number; // -45..45 deg
}

export const DEFAULT_BRUSH_DYNAMICS: BrushDynamics = {
  sizeJitter: 0,
  angleJitter: 0,
  scatter: 0,
  hueJitter: 0,
  opacityJitter: 0,
  wetEdges: false,
  noise: false,
  spacing: 16,
  roundness: 100,
  angle: 0,
  smoothing: 20,
  pressureSize: true,
  pressureOpacity: false,
};

export const BUILTIN_BRUSH_PRESETS: BrushPreset[] = [
  {
    id: 'hard-round',
    name: 'Hard Round',
    size: 18,
    hardness: 95,
    opacity: 100,
    flow: 100,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS },
  },
  {
    id: 'soft-round',
    name: 'Soft Round Airbrush',
    size: 48,
    hardness: 15,
    opacity: 85,
    flow: 65,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, spacing: 14 },
  },
  {
    id: 'ink-pen',
    name: 'Smooth Ink Pen',
    size: 8,
    hardness: 100,
    opacity: 100,
    flow: 100,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, smoothing: 60, spacing: 10 },
  },
  {
    id: 'calligraphy',
    name: 'Calligraphy Flat',
    size: 28,
    hardness: 96,
    opacity: 100,
    flow: 100,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, roundness: 28, angle: 35, spacing: 10, smoothing: 45 },
  },
  {
    id: 'chalk-grain',
    name: 'Dry Chalk / Charcoal',
    size: 32,
    hardness: 65,
    opacity: 88,
    flow: 85,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, noise: true, sizeJitter: 18, scatter: 16, spacing: 22 },
  },
  {
    id: 'spatter',
    name: 'Paint Spatter',
    size: 20,
    hardness: 85,
    opacity: 90,
    flow: 100,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, sizeJitter: 70, scatter: 120, spacing: 55, hueJitter: 12 },
  },
  {
    id: 'watercolor',
    name: 'Wet Watercolor',
    size: 42,
    hardness: 35,
    opacity: 55,
    flow: 60,
    dynamics: { ...DEFAULT_BRUSH_DYNAMICS, wetEdges: true, opacityJitter: 18, spacing: 15 },
  },
];

export const DEFAULT_TOOL_SETTINGS: ToolSettings = {
  autoSelectLayer: false,
  showTransformControls: false,
  brushSize: 22,
  brushHardness: 75,
  brushOpacity: 100,
  brushFlow: 100,
  brushDynamics: { ...DEFAULT_BRUSH_DYNAMICS },
  symmetryMode: 'off',
  symmetryCount: 6,
  eraserSize: 28,
  eraserHardness: 80,
  eraserOpacity: 100,
  bgEraserTolerance: 36,
  pencilSize: 2,
  selectionMode: 'replace',
  selectionFeather: 0,
  wandTolerance: 32,
  wandContiguous: true,
  quickSelectSize: 26,
  fillMode: 'foreground',
  fillPattern: 'stripes',
  fillTolerance: 32,
  fillContiguous: true,
  fillOpacity: 100,
  gradientKind: 'linear',
  gradientColorMode: 'fg-bg',
  gradientReverse: false,
  gradientOpacity: 100,
  cloneSize: 32,
  cloneHardness: 60,
  cloneOpacity: 100,
  cloneSource: {
    showOverlay: true,
    overlayOpacity: 40,
    scale: 100,
    rotation: 0,
    flipH: false,
    flipV: false,
    sampleAll: true,
  },
  healSize: 26,
  healHardness: 55,
  retouchSize: 36,
  retouchStrength: 40,
  spongeMode: 'saturate',
  lineWidth: 4,
  lineStyle: 'solid',
  lineArrowEnd: false,
  lineArrowStart: false,
  shapeKind: 'rounded-rect',
  shapeStyle: 'both',
  shapeStrokeWidth: 3,
  shapeStrokeDash: 'solid',
  shapeCornerRadius: 16,
  shapeSides: 5,
  shapeBoolean: 'new',
  textFont: '"Plus Jakarta Sans", sans-serif',
  textSize: 54,
  textBold: true,
  textItalic: false,
  textUnderline: false,
  textAllCaps: false,
  textAlign: 'left',
  textLeading: 1.2,
  textTracking: 0,
  textScaleX: 100,
  textScaleY: 100,
  textBaselineShift: 0,
  textOutlineWidth: 0,
  textOutlineColor: '#000000',
  textBlur: 0,
  textGlossy: 0,
  textShadow: false,
  textShadowColor: '#000000',
  textShadowOpacity: 65,
  textShadowBlur: 10,
  textShadowOffsetX: 4,
  textShadowOffsetY: 5,
  textWarp: 'none',
  textWarpBend: 35,
  eyedropperSampleAll: true,
  cropAspect: 'free',
  cropOverlay: 'thirds',
  cropDeletePixels: true,
  cropStraighten: 0,
};

// ---------------- Layer Styles (fx) & Blend If ----------------
export interface BlendIfConfig {
  thisMin: number; // 0..255
  thisMax: number; // 0..255
  thisFeather: number; // 0..100
  underMin: number; // 0..255
  underMax: number; // 0..255
  underFeather: number; // 0..100
}

export interface LayerStyles {
  enabled: boolean;
  globalLightAngle: number; // default 120 deg
  dropShadow: {
    enabled: boolean;
    color: string;
    opacity: number;
    angle: number;
    distance: number;
    blur: number;
    useGlobalLight: boolean;
  };
  outerGlow: {
    enabled: boolean;
    color: string;
    opacity: number;
    size: number;
  };
  stroke: {
    enabled: boolean;
    size: number;
    position: 'outside' | 'inside' | 'center';
    color: string;
    opacity: number;
  };
  innerShadow: {
    enabled: boolean;
    color: string;
    opacity: number;
    angle: number;
    distance: number;
    blur: number;
  };
  innerGlow: {
    enabled: boolean;
    color: string;
    opacity: number;
    size: number;
  };
  bevelEmboss: {
    enabled: boolean;
    depth: number; // 1..100
    size: number; // 1..30
    angle: number;
    highlightOpacity: number;
    shadowOpacity: number;
  };
  satin: {
    enabled: boolean;
    color: string;
    opacity: number;
    distance: number;
    size: number;
  };
  colorOverlay: {
    enabled: boolean;
    color: string;
    opacity: number;
  };
  gradientOverlay: {
    enabled: boolean;
    color1: string;
    color2: string;
    angle: number;
    opacity: number;
  };
  patternOverlay: {
    enabled: boolean;
    pattern: PatternKind;
    scale: number;
    opacity: number;
  };
  blendIf: BlendIfConfig;
}

export function createDefaultLayerStyles(): LayerStyles {
  return {
    enabled: true,
    globalLightAngle: 120,
    dropShadow: { enabled: false, color: '#000000', opacity: 65, angle: 120, distance: 10, blur: 14, useGlobalLight: true },
    outerGlow: { enabled: false, color: '#38bdf8', opacity: 75, size: 14 },
    stroke: { enabled: false, size: 4, position: 'outside', color: '#ffffff', opacity: 100 },
    innerShadow: { enabled: false, color: '#000000', opacity: 55, angle: 120, distance: 6, blur: 8 },
    innerGlow: { enabled: false, color: '#fef08a', opacity: 55, size: 10 },
    bevelEmboss: { enabled: false, depth: 60, size: 6, angle: 120, highlightOpacity: 65, shadowOpacity: 55 },
    satin: { enabled: false, color: '#000000', opacity: 35, distance: 12, size: 14 },
    colorOverlay: { enabled: false, color: '#2680eb', opacity: 100 },
    gradientOverlay: { enabled: false, color1: '#06b6d4', color2: '#6366f1', angle: 90, opacity: 80 },
    patternOverlay: { enabled: false, pattern: 'stripes', scale: 100, opacity: 35 },
    blendIf: { thisMin: 0, thisMax: 255, thisFeather: 0, underMin: 0, underMax: 255, underFeather: 0 },
  };
}

export function hasAnyLayerStyle(styles?: LayerStyles): boolean {
  if (!styles || !styles.enabled) return false;
  return (
    styles.dropShadow.enabled ||
    styles.outerGlow.enabled ||
    styles.stroke.enabled ||
    styles.innerShadow.enabled ||
    styles.innerGlow.enabled ||
    styles.bevelEmboss.enabled ||
    styles.satin.enabled ||
    styles.colorOverlay.enabled ||
    styles.gradientOverlay.enabled ||
    styles.patternOverlay.enabled ||
    styles.blendIf.thisMin > 0 ||
    styles.blendIf.thisMax < 255 ||
    styles.blendIf.underMin > 0 ||
    styles.blendIf.underMax < 255
  );
}

// ---------------- Layer Specific Payloads ----------------
export interface TextLayerData {
  text: string;
  x: number;
  y: number;
  font: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  allCaps?: boolean;
  vertical?: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
  leading?: number;
  tracking?: number;
  scaleX?: number;
  scaleY?: number;
  baselineShift?: number;
  outlineWidth: number;
  outlineColor: string;
  blur?: number; // 0..24px
  glossy?: number; // 0..100%
  shadow: boolean;
  shadowColor?: string;
  shadowOpacity?: number; // 0..100%
  shadowBlur?: number; // 0..50px
  shadowOffsetX?: number; // -60..60px
  shadowOffsetY?: number; // -60..60px
  warp?: TextWarpStyle;
  warpBend?: number;
}

export interface VectorShapeData {
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  style: 'fill' | 'stroke' | 'both';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  strokeDash: 'solid' | 'dashed' | 'dotted';
  cornerRadius: number;
  sides: number;
}

export type AdjustmentKind =
  | 'brightness-contrast'
  | 'levels'
  | 'curves'
  | 'exposure'
  | 'vibrance'
  | 'hue-saturation'
  | 'color-balance'
  | 'black-white'
  | 'photo-filter'
  | 'channel-mixer'
  | 'color-lookup'
  | 'invert'
  | 'posterize'
  | 'threshold'
  | 'gradient-map'
  | 'selective-color'
  | 'shadows-highlights'
  | 'clarity-dehaze'
  | 'grain'
  | 'relight';

export interface AdjustmentLayerData {
  kind: AdjustmentKind;
  params: Record<string, number | string | boolean>;
}

export interface FillLayerData {
  fillType: 'solid' | 'gradient' | 'pattern';
  color: string;
  color2: string;
  gradientKind: GradientKind;
  angle: number;
  pattern: PatternKind;
  patternScale: number;
}

export interface SmartFilterEntry {
  id: string;
  filterId: string;
  name: string;
  enabled: boolean;
  params: Record<string, number | string | boolean>;
}

export interface LayerLocks {
  transparent: boolean;
  pixels: boolean;
  position: boolean;
  all: boolean;
}

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  parentGroupId?: string | null;
  groupExpanded?: boolean;
  colorTag: LayerColorTag;
  visible: boolean;
  locked: boolean; // shorthand or all-lock
  locks: LayerLocks;
  opacity: number; // 0..100
  fillOpacity: number; // 0..100 (Fill separates pixels from Layer Styles fx!)
  blendMode: BlendMode;
  clippingMask: boolean;
  canvas: HTMLCanvasElement;
  mask: HTMLCanvasElement | null;
  maskEnabled: boolean;
  maskDensity: number; // 0..100
  maskFeather: number; // 0..40px
  styles: LayerStyles;
  textData?: TextLayerData;
  vectorData?: VectorShapeData;
  adjustmentData?: AdjustmentLayerData;
  fillData?: FillLayerData;
  smartSourceCanvas?: HTMLCanvasElement;
  smartFilters?: SmartFilterEntry[];
}

// ---------------- Vector Paths ----------------
export interface PathAnchor {
  x: number;
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
}

export interface VectorPath {
  id: string;
  name: string;
  points: PathAnchor[];
  closed: boolean;
}

// ---------------- Artboards & Slices ----------------
export interface Artboard {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bgColor: string;
}

export interface ExportSlice {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// ---------------- Frame Animation Timeline ----------------
export interface TimelineFrame {
  id: string;
  delayMs: number;
  layerVisibility: Record<string, boolean>;
  layerOpacity: Record<string, number>;
}

// ---------------- Actions / Macros ----------------
export interface RecordedActionStep {
  type: 'filter' | 'instant-adj' | 'add-adjustment' | 'transform-doc' | 'flatten' | 'resize';
  label: string;
  payload: Record<string, unknown>;
}

export interface EditorAction {
  id: string;
  name: string;
  steps: RecordedActionStep[];
}

// ---------------- Selection, Geometry & Document ----------------
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EdgeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SelectionMask {
  width: number;
  height: number;
  data: Uint8Array;
  bounds: Rect | null;
  edges: EdgeSegment[];
}

export interface LayerSnapshot {
  id: string;
  name: string;
  type: LayerType;
  parentGroupId?: string | null;
  groupExpanded?: boolean;
  colorTag: LayerColorTag;
  visible: boolean;
  locked: boolean;
  locks: LayerLocks;
  opacity: number;
  fillOpacity: number;
  blendMode: BlendMode;
  clippingMask: boolean;
  styles: LayerStyles;
  textData?: TextLayerData;
  vectorData?: VectorShapeData;
  adjustmentData?: AdjustmentLayerData;
  fillData?: FillLayerData;
  smartFilters?: SmartFilterEntry[];
  imageData: ImageData;
  smartSourceData?: ImageData | null;
  maskData: ImageData | null;
  maskEnabled: boolean;
  maskDensity: number;
  maskFeather: number;
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  width: number;
  height: number;
  layers: LayerSnapshot[];
  activeLayerId: string;
  editingMask: boolean;
  selectionData: Uint8Array | null;
}

export interface ChannelVisibility {
  r: boolean;
  g: boolean;
  b: boolean;
}

export interface DocumentState {
  id: string;
  name: string;
  width: number;
  height: number;
  colorMode: ColorMode;
  bitDepth: BitDepth;
  gamutWarning: boolean;
  channelVis: ChannelVisibility;
  layers: Layer[]; // bottom-to-top
  activeLayerId: string;
  editingMask: boolean;
  quickMaskMode: boolean;
  selection: SelectionMask | null;
  paths: VectorPath[];
  activePathId: string | null;
  artboards: Artboard[];
  slices: ExportSlice[];
  timelineFrames: TimelineFrame[];
  activeFrameIndex: number;
  initialSnapshotCanvas?: HTMLCanvasElement; // for History Brush (Y)
  history: HistoryEntry[];
  historyIndex: number;
  zoom: number;
  panX: number;
  panY: number;
  dirty: boolean;
  revision: number;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSV {
  h: number;
  s: number;
  v: number;
}

export interface TransformState {
  layerId: string;
  originalCanvas: HTMLCanvasElement;
  origBounds: Rect;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  skewX: number; // -45..45 deg
  skewY: number; // -45..45 deg
  flipH: boolean;
  flipV: boolean;
  warpPreset: 'none' | 'arc' | 'bulge' | 'wave' | 'flag' | 'fisheye';
  warpBend: number; // -100..100
}
