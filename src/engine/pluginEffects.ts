import { SelectionMask } from '../types/editor';
import { clamp, hexToRgb } from './color';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/**
 * Ported Paint.NET Community Plugin Packs:
 *  - Pyrochild's Plugin Pack (Outline Object, Jitter, Film, Splatter, Pixelate+,
 *    Borders 'N Shapes, Gradient Bars, Gradient Blocks, Twist+, Stitch, Random Shape Fill)
 *  - BoltBait's Plugin Pack (Black & White+, Combined Adjustments, Transparency, Dream,
 *    Bevel Object, Feather Object, Inner Shadow, Switch Alpha to Gray, Switch Gray to Alpha,
 *    Vignette+, Remove Dust, Meme Maker, Level Horizon, Flames, Calendar Creator,
 *    Bevel Selection, Feather Selection)
 */

export type PluginFilterId =
  // Pyrochild Pack
  | 'pyro-outline'
  | 'pyro-jitter'
  | 'pyro-film'
  | 'pyro-splatter'
  | 'pyro-pixelate-plus'
  | 'pyro-borders-shapes'
  | 'pyro-gradient-bars'
  | 'pyro-gradient-blocks'
  | 'pyro-twist'
  | 'pyro-stitch'
  | 'pyro-random-shape-fill'
  // BoltBait Pack — Adjustments
  | 'bb-bw-plus'
  | 'bb-combined-adj'
  | 'bb-transparency'
  // BoltBait Pack — Artistic & Object
  | 'bb-dream'
  | 'bb-bevel-object'
  | 'bb-feather-object'
  | 'bb-inner-shadow'
  | 'bb-alpha-to-gray'
  | 'bb-gray-to-alpha'
  // BoltBait Pack — Photo
  | 'bb-vignette-plus'
  | 'bb-remove-dust'
  | 'bb-meme-maker'
  | 'bb-level-horizon'
  // BoltBait Pack — Render
  | 'bb-flames'
  | 'bb-calendar'
  // BoltBait Pack — Selection
  | 'bb-bevel-selection'
  | 'bb-feather-selection';

export interface PluginParamDef {
  key: string;
  label: string;
  type: 'slider' | 'color' | 'toggle' | 'select' | 'text';
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
  defaultValue: number | string | boolean;
}

export interface PluginFilterDef {
  id: PluginFilterId;
  name: string;
  pack: 'pyrochild' | 'boltbait';
  category: 'adjustments' | 'blur' | 'sharpen' | 'distort' | 'noise' | 'stylize' | 'render' | 'object' | 'photo' | 'selection';
  description: string;
  params: PluginParamDef[];
}

export const PLUGIN_FILTER_DEFINITIONS: Record<PluginFilterId, PluginFilterDef> = {
  // ======================= PYROCHILD PLUGIN PACK =======================
  'pyro-outline': {
    id: 'pyro-outline',
    name: 'Outline Object (Pyrochild)',
    pack: 'pyrochild',
    category: 'object',
    description: 'Draws a crisp or soft colored outline around non-transparent objects on this layer.',
    params: [
      { key: 'width', label: 'Outline Width', type: 'slider', min: 1, max: 40, step: 1, unit: 'px', defaultValue: 6 },
      { key: 'softness', label: 'Softness', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 25 },
      { key: 'color', label: 'Outline Color', type: 'color', defaultValue: '#000000' },
      { key: 'angleOnly', label: 'Directional Angle Mode', type: 'toggle', defaultValue: false },
      { key: 'angle', label: 'Angle', type: 'slider', min: 0, max: 360, step: 1, unit: '°', defaultValue: 135 },
    ],
  },
  'pyro-jitter': {
    id: 'pyro-jitter',
    name: 'Jitter (Pyrochild)',
    pack: 'pyrochild',
    category: 'distort',
    description: 'Displaces slices of the image randomly along an angle for kinetic glitch & distressed textures.',
    params: [
      { key: 'maxDist', label: 'Maximum Distance', type: 'slider', min: 1, max: 120, step: 1, unit: 'px', defaultValue: 18 },
      { key: 'width', label: 'Slice Width', type: 'slider', min: 1, max: 40, step: 1, unit: 'px', defaultValue: 3 },
      { key: 'spacing', label: 'Spacing', type: 'slider', min: 0, max: 30, step: 1, unit: 'px', defaultValue: 0 },
      { key: 'angle', label: 'Angle', type: 'slider', min: 0, max: 180, step: 1, unit: '°', defaultValue: 0 },
      { key: 'seed', label: 'Random Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 42 },
    ],
  },
  'pyro-film': {
    id: 'pyro-film',
    name: 'Film (Pyrochild)',
    pack: 'pyrochild',
    category: 'photo',
    description: 'Simulates classic analog film stock with grain, color cast discoloration, and soft exposure fade.',
    params: [
      { key: 'grain', label: 'Film Grain', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 32 },
      { key: 'discolor', label: 'Discoloration', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 28 },
      { key: 'contrast', label: 'Film Contrast', type: 'slider', min: -50, max: 60, step: 1, defaultValue: 14 },
      { key: 'warmth', label: 'Warm Tint', type: 'slider', min: -50, max: 50, step: 1, defaultValue: 16 },
      { key: 'seed', label: 'Grain Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 7 },
    ],
  },
  'pyro-splatter': {
    id: 'pyro-splatter',
    name: 'Splatter (Pyrochild)',
    pack: 'pyrochild',
    category: 'render',
    description: 'Renders organic randomized paint/ink splatters and droplets onto the layer.',
    params: [
      { key: 'count', label: 'Splatter Count', type: 'slider', min: 5, max: 120, step: 1, defaultValue: 30 },
      { key: 'size', label: 'Drop Size', type: 'slider', min: 4, max: 80, step: 1, unit: 'px', defaultValue: 24 },
      { key: 'spray', label: 'Satellite Spray', type: 'slider', min: 0, max: 20, step: 1, defaultValue: 8 },
      { key: 'color', label: 'Paint Color', type: 'color', defaultValue: '#ef4444' },
      { key: 'multicolor', label: 'Random Multi-Color', type: 'toggle', defaultValue: false },
      { key: 'seed', label: 'Random Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 19 },
    ],
  },
  'pyro-pixelate-plus': {
    id: 'pyro-pixelate-plus',
    name: 'Pixelate+ (Pyrochild)',
    pack: 'pyrochild',
    category: 'stylize',
    description: 'Upgraded rectangular pixelation with independent cell width, height, and sampling mode.',
    params: [
      { key: 'cellW', label: 'Cell Width', type: 'slider', min: 2, max: 120, step: 1, unit: 'px', defaultValue: 12 },
      { key: 'cellH', label: 'Cell Height', type: 'slider', min: 2, max: 120, step: 1, unit: 'px', defaultValue: 12 },
      {
        key: 'mode',
        label: 'Sampling',
        type: 'select',
        defaultValue: 'average',
        options: [
          { value: 'average', label: 'Average Color' },
          { value: 'center', label: 'Center Pixel' },
          { value: 'brightest', label: 'Brightest Pixel' },
          { value: 'darkest', label: 'Darkest Pixel' },
        ],
      },
    ],
  },
  'pyro-borders-shapes': {
    id: 'pyro-borders-shapes',
    name: "Borders 'N Shapes (Pyrochild)",
    pack: 'pyrochild',
    category: 'render',
    description: 'Renders customizable geometric borders and frames with dashed/dotted patterns and corner radius.',
    params: [
      {
        key: 'shape',
        label: 'Shape',
        type: 'select',
        defaultValue: 'rectangle',
        options: [
          { value: 'rectangle', label: 'Rectangle Border' },
          { value: 'rounded', label: 'Rounded Rectangle' },
          { value: 'ellipse', label: 'Ellipse' },
          { value: 'diamond', label: 'Diamond' },
          { value: 'polygon', label: 'Hexagon' },
        ],
      },
      { key: 'width', label: 'Border Width', type: 'slider', min: 1, max: 80, step: 1, unit: 'px', defaultValue: 10 },
      { key: 'inset', label: 'Margin Inset', type: 'slider', min: 0, max: 200, step: 1, unit: 'px', defaultValue: 12 },
      {
        key: 'pattern',
        label: 'Line Style',
        type: 'select',
        defaultValue: 'solid',
        options: [
          { value: 'solid', label: 'Solid' },
          { value: 'dashed', label: 'Dashed' },
          { value: 'dotted', label: 'Dotted' },
          { value: 'double', label: 'Double Frame' },
        ],
      },
      { key: 'color', label: 'Border Color', type: 'color', defaultValue: '#9cc2ff' },
    ],
  },
  'pyro-gradient-bars': {
    id: 'pyro-gradient-bars',
    name: 'Gradient Bars (Pyrochild)',
    pack: 'pyrochild',
    category: 'render',
    description: 'Generates colorful staggered vertical or angled gradient bars.',
    params: [
      { key: 'barWidth', label: 'Bar Width', type: 'slider', min: 4, max: 120, step: 1, unit: 'px', defaultValue: 22 },
      { key: 'spacing', label: 'Spacing', type: 'slider', min: 0, max: 40, step: 1, unit: 'px', defaultValue: 4 },
      { key: 'scale', label: 'Height Variation', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 75 },
      { key: 'color1', label: 'Start Color', type: 'color', defaultValue: '#3b82f6' },
      { key: 'color2', label: 'End Color', type: 'color', defaultValue: '#a855f7' },
      { key: 'seed', label: 'Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 12 },
    ],
  },
  'pyro-gradient-blocks': {
    id: 'pyro-gradient-blocks',
    name: 'Gradient Blocks (Pyrochild)',
    pack: 'pyrochild',
    category: 'render',
    description: 'Generates a tile grid of shaded gradient blocks for modern backgrounds and textures.',
    params: [
      { key: 'blockW', label: 'Block Width', type: 'slider', min: 8, max: 160, step: 2, unit: 'px', defaultValue: 42 },
      { key: 'blockH', label: 'Block Height', type: 'slider', min: 8, max: 160, step: 2, unit: 'px', defaultValue: 42 },
      { key: 'color1', label: 'Primary Color', type: 'color', defaultValue: '#0ea5e9' },
      { key: 'color2', label: 'Secondary Color', type: 'color', defaultValue: '#1e293b' },
      { key: 'seed', label: 'Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 33 },
    ],
  },
  'pyro-twist': {
    id: 'pyro-twist',
    name: 'Twist+ (Pyrochild)',
    pack: 'pyrochild',
    category: 'distort',
    description: 'Smooth whirlpool spiral distortion with adjustable radius, swirl direction, and center offset.',
    params: [
      { key: 'amount', label: 'Twist Amount', type: 'slider', min: -180, max: 180, step: 1, unit: '°', defaultValue: 65 },
      { key: 'size', label: 'Size', type: 'slider', min: 10, max: 150, step: 1, unit: '%', defaultValue: 80 },
      { key: 'centerX', label: 'Center X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'centerY', label: 'Center Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
    ],
  },
  'pyro-stitch': {
    id: 'pyro-stitch',
    name: 'Stitch (Pyrochild)',
    pack: 'pyrochild',
    category: 'distort',
    description: 'Interlaces alternating cross-woven pixel bands for fabric and stitched-edge effects.',
    params: [
      { key: 'distance', label: 'Stitch Distance', type: 'slider', min: 2, max: 60, step: 1, unit: 'px', defaultValue: 12 },
      { key: 'width', label: 'Band Width', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 4 },
      { key: 'angle1', label: 'Angle 1', type: 'slider', min: 0, max: 180, step: 1, unit: '°', defaultValue: 45 },
      { key: 'angle2', label: 'Angle 2', type: 'slider', min: 0, max: 180, step: 1, unit: '°', defaultValue: 135 },
    ],
  },
  'pyro-random-shape-fill': {
    id: 'pyro-random-shape-fill',
    name: 'Random Shape Fill (Pyrochild)',
    pack: 'pyrochild',
    category: 'render',
    description: 'Scatters randomized geometric shapes (circles, stars, squares, triangles) across the layer.',
    params: [
      {
        key: 'shape',
        label: 'Shape Type',
        type: 'select',
        defaultValue: 'star',
        options: [
          { value: 'circle', label: 'Circles' },
          { value: 'square', label: 'Squares' },
          { value: 'triangle', label: 'Triangles' },
          { value: 'star', label: '5-Point Stars' },
          { value: 'mixed', label: 'Mixed Shapes' },
        ],
      },
      { key: 'count', label: 'Shape Count', type: 'slider', min: 5, max: 180, step: 1, defaultValue: 48 },
      { key: 'minSize', label: 'Min Size', type: 'slider', min: 4, max: 80, step: 1, unit: 'px', defaultValue: 12 },
      { key: 'maxSize', label: 'Max Size', type: 'slider', min: 10, max: 160, step: 1, unit: 'px', defaultValue: 46 },
      { key: 'opacity', label: 'Shape Opacity', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 85 },
      { key: 'seed', label: 'Seed', type: 'slider', min: 1, max: 999, step: 1, defaultValue: 55 },
    ],
  },

  // ======================= BOLTBAIT PLUGIN PACK =======================
  'bb-bw-plus': {
    id: 'bb-bw-plus',
    name: 'Black and White+ (BoltBait)',
    pack: 'boltbait',
    category: 'adjustments',
    description: 'Advanced grayscale conversion with per-channel luminance weighting, contrast boost, and optional tint.',
    params: [
      { key: 'red', label: 'Red Weight', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 30 },
      { key: 'green', label: 'Green Weight', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 59 },
      { key: 'blue', label: 'Blue Weight', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 11 },
      { key: 'contrast', label: 'Contrast', type: 'slider', min: -50, max: 80, step: 1, defaultValue: 10 },
      { key: 'tintAmount', label: 'Tint Amount', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 0 },
      { key: 'tintColor', label: 'Tint Color', type: 'color', defaultValue: '#d9a760' },
    ],
  },
  'bb-combined-adj': {
    id: 'bb-combined-adj',
    name: 'Combined Adjustments (BoltBait)',
    pack: 'boltbait',
    category: 'adjustments',
    description: 'All-in-one quick adjustment panel: Brightness, Contrast, Saturation, Hue, and Warmth.',
    params: [
      { key: 'brightness', label: 'Brightness', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'contrast', label: 'Contrast', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'saturation', label: 'Saturation', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'hue', label: 'Hue Shift', type: 'slider', min: -180, max: 180, step: 1, unit: '°', defaultValue: 0 },
      { key: 'temperature', label: 'Temperature', type: 'slider', min: -60, max: 60, step: 1, defaultValue: 0 },
    ],
  },
  'bb-transparency': {
    id: 'bb-transparency',
    name: 'Transparency (BoltBait)',
    pack: 'boltbait',
    category: 'adjustments',
    description: 'Adjusts the transparency of non-transparent pixels without touching fully transparent areas.',
    params: [
      { key: 'opacity', label: 'Opacity Shift', type: 'slider', min: -100, max: 100, step: 1, unit: '%', defaultValue: -30 },
      { key: 'ignoreTransparent', label: 'Keep Fully Transparent Pixels', type: 'toggle', defaultValue: true },
    ],
  },
  'bb-dream': {
    id: 'bb-dream',
    name: 'Dream (BoltBait)',
    pack: 'boltbait',
    category: 'stylize',
    description: 'Adds a lush, soft-focus dreamy bloom glow popular in Paint.NET edits.',
    params: [
      { key: 'focus', label: 'Focus Softness', type: 'slider', min: 1, max: 24, step: 1, unit: 'px', defaultValue: 8 },
      { key: 'distance', label: 'Dream Strength', type: 'slider', min: 1, max: 100, step: 1, unit: '%', defaultValue: 55 },
      { key: 'warmth', label: 'Highlight Bloom', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 35 },
    ],
  },
  'bb-bevel-object': {
    id: 'bb-bevel-object',
    name: 'Bevel Object (BoltBait)',
    pack: 'boltbait',
    category: 'object',
    description: 'Sculpts a 3D lit bevel onto the edges of non-transparent objects on this layer.',
    params: [
      { key: 'depth', label: 'Bevel Depth', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 7 },
      { key: 'strength', label: 'Strength', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 75 },
      { key: 'angle', label: 'Light Angle', type: 'slider', min: 0, max: 360, step: 1, unit: '°', defaultValue: 135 },
      { key: 'highlight', label: 'Highlight Color', type: 'color', defaultValue: '#ffffff' },
      { key: 'shadow', label: 'Shadow Color', type: 'color', defaultValue: '#000000' },
    ],
  },
  'bb-feather-object': {
    id: 'bb-feather-object',
    name: 'Feather Object (BoltBait)',
    pack: 'boltbait',
    category: 'object',
    description: 'Smooths and softens rough cutout edges on transparent layers cleanly.',
    params: [
      { key: 'radius', label: 'Feather Radius', type: 'slider', min: 1, max: 20, step: 1, unit: 'px', defaultValue: 4 },
      { key: 'strength', label: 'Strength', type: 'slider', min: 1, max: 10, step: 1, defaultValue: 3 },
      { key: 'trueFeather', label: 'True Alpha Feather', type: 'toggle', defaultValue: true },
    ],
  },
  'bb-inner-shadow': {
    id: 'bb-inner-shadow',
    name: 'Inner Shadow (BoltBait)',
    pack: 'boltbait',
    category: 'object',
    description: 'Casts a soft directional shadow inside non-transparent object boundaries.',
    params: [
      { key: 'offsetX', label: 'Offset X', type: 'slider', min: -40, max: 40, step: 1, unit: 'px', defaultValue: 5 },
      { key: 'offsetY', label: 'Offset Y', type: 'slider', min: -40, max: 40, step: 1, unit: 'px', defaultValue: 5 },
      { key: 'blur', label: 'Shadow Blur', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 8 },
      { key: 'opacity', label: 'Opacity', type: 'slider', min: 5, max: 100, step: 1, unit: '%', defaultValue: 75 },
      { key: 'color', label: 'Shadow Color', type: 'color', defaultValue: '#000000' },
    ],
  },
  'bb-alpha-to-gray': {
    id: 'bb-alpha-to-gray',
    name: 'Switch Alpha to Gray (BoltBait)',
    pack: 'boltbait',
    category: 'object',
    description: 'Converts the layer alpha channel directly into a grayscale mask image.',
    params: [
      { key: 'invert', label: 'Invert Alpha Mask', type: 'toggle', defaultValue: false },
    ],
  },
  'bb-gray-to-alpha': {
    id: 'bb-gray-to-alpha',
    name: 'Switch Gray to Alpha (BoltBait)',
    pack: 'boltbait',
    category: 'object',
    description: 'Removes white or black backgrounds by converting pixel brightness into transparency.',
    params: [
      {
        key: 'mode',
        label: 'Make Transparent',
        type: 'select',
        defaultValue: 'white',
        options: [
          { value: 'white', label: 'White -> Transparent (Line Art)' },
          { value: 'black', label: 'Black -> Transparent (Light Effects)' },
        ],
      },
      { key: 'boost', label: 'Contrast Boost', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 10 },
    ],
  },
  'bb-vignette-plus': {
    id: 'bb-vignette-plus',
    name: 'Vignette+ (BoltBait)',
    pack: 'boltbait',
    category: 'photo',
    description: 'Color-tinted photo vignette with customizable center, radius, softness, and density.',
    params: [
      { key: 'radius', label: 'Radius', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 55 },
      { key: 'density', label: 'Density', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 72 },
      { key: 'softness', label: 'Softness', type: 'slider', min: 5, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'color', label: 'Vignette Color', type: 'color', defaultValue: '#000000' },
      { key: 'centerX', label: 'Center X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'centerY', label: 'Center Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
    ],
  },
  'bb-remove-dust': {
    id: 'bb-remove-dust',
    name: 'Remove Dust (BoltBait)',
    pack: 'boltbait',
    category: 'photo',
    description: 'Detects and heals isolated bright/dark dust specks while preserving sharp detail.',
    params: [
      { key: 'threshold', label: 'Sensitivity', type: 'slider', min: 5, max: 80, step: 1, defaultValue: 26 },
      { key: 'radius', label: 'Radius', type: 'slider', min: 1, max: 4, step: 1, unit: 'px', defaultValue: 2 },
    ],
  },
  'bb-meme-maker': {
    id: 'bb-meme-maker',
    name: 'Meme Maker (BoltBait)',
    pack: 'boltbait',
    category: 'photo',
    description: 'Adds classic bold Impact-style outlined top and bottom captions directly onto the image.',
    params: [
      { key: 'topText', label: 'Top Text', type: 'text', defaultValue: 'TOP TEXT' },
      { key: 'bottomText', label: 'Bottom Text', type: 'text', defaultValue: 'BOTTOM TEXT' },
      { key: 'sizePct', label: 'Text Size', type: 'slider', min: 4, max: 18, step: 1, unit: '%', defaultValue: 9 },
      { key: 'fillColor', label: 'Text Color', type: 'color', defaultValue: '#ffffff' },
      { key: 'outlineColor', label: 'Outline Color', type: 'color', defaultValue: '#000000' },
    ],
  },
  'bb-level-horizon': {
    id: 'bb-level-horizon',
    name: 'Level Horizon (BoltBait)',
    pack: 'boltbait',
    category: 'photo',
    description: 'Straightens a tilted photo horizon smoothly with optional automatic edge zoom.',
    params: [
      { key: 'angle', label: 'Tilt Angle', type: 'slider', min: -25, max: 25, step: 0.25, unit: '°', defaultValue: 2 },
      { key: 'autoZoom', label: 'Auto-Zoom (Hide Blank Corners)', type: 'toggle', defaultValue: true },
    ],
  },
  'bb-flames': {
    id: 'bb-flames',
    name: 'Flames (BoltBait)',
    pack: 'boltbait',
    category: 'render',
    description: 'Renders procedural rising fire and glowing flames across the layer.',
    params: [
      { key: 'height', label: 'Flame Height', type: 'slider', min: 15, max: 100, step: 1, unit: '%', defaultValue: 65 },
      { key: 'scale', label: 'Turbulence Scale', type: 'slider', min: 8, max: 90, step: 1, defaultValue: 34 },
      { key: 'roughness', label: 'Roughness', type: 'slider', min: 10, max: 100, step: 1, defaultValue: 62 },
      {
        key: 'palette',
        label: 'Flame Color',
        type: 'select',
        defaultValue: 'fire',
        options: [
          { value: 'fire', label: 'Classic Fire (Orange/Gold)' },
          { value: 'blue', label: 'Blue Plasma Flame' },
          { value: 'emerald', label: 'Emerald Wildfire' },
          { value: 'violet', label: 'Arcane Violet' },
        ],
      },
      { key: 'blendOver', label: 'Screen Blend Over Layer', type: 'toggle', defaultValue: true },
    ],
  },
  'bb-calendar': {
    id: 'bb-calendar',
    name: 'Calendar Creator (BoltBait)',
    pack: 'boltbait',
    category: 'render',
    description: 'Generates a clean, printable monthly calendar overlay onto the active layer.',
    params: [
      { key: 'year', label: 'Year', type: 'slider', min: 2020, max: 2035, step: 1, defaultValue: 2026 },
      { key: 'month', label: 'Month (1-12)', type: 'slider', min: 1, max: 12, step: 1, defaultValue: 12 },
      { key: 'accent', label: 'Header Accent', type: 'color', defaultValue: '#9cc2ff' },
      { key: 'darkTheme', label: 'Dark Card Style', type: 'toggle', defaultValue: true },
    ],
  },
  'bb-bevel-selection': {
    id: 'bb-bevel-selection',
    name: 'Bevel Selection (BoltBait)',
    pack: 'boltbait',
    category: 'selection',
    description: 'Applies a 3D lit bevel inside the active selection (or canvas frame if nothing is selected).',
    params: [
      { key: 'depth', label: 'Bevel Depth', type: 'slider', min: 2, max: 40, step: 1, unit: 'px', defaultValue: 10 },
      { key: 'strength', label: 'Strength', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 70 },
      { key: 'angle', label: 'Light Angle', type: 'slider', min: 0, max: 360, step: 1, unit: '°', defaultValue: 135 },
    ],
  },
  'bb-feather-selection': {
    id: 'bb-feather-selection',
    name: 'Feather Selection (BoltBait)',
    pack: 'boltbait',
    category: 'selection',
    description: 'Softly fades or blurs pixels near the edge of the active selection.',
    params: [
      { key: 'radius', label: 'Edge Radius', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 6 },
      { key: 'blurEdge', label: 'Blur Color Edge (Instead of Fade)', type: 'toggle', defaultValue: false },
    ],
  },
};

export function isPluginFilterId(id: string): id is PluginFilterId {
  return id in PLUGIN_FILTER_DEFINITIONS;
}

function makeRng(seedNum: number): () => number {
  let s = (Math.floor(seedNum) * 747796405 + 2891336453) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

function boxBlurChannel(buf: Float32Array, w: number, h: number, radius: number): Float32Array<ArrayBuffer> {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = 2 * r + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += buf[row + clamp(k, 0, w - 1)];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / win;
      acc += buf[row + clamp(x + r + 1, 0, w - 1)] - buf[row + clamp(x - r, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[clamp(k, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / win;
      acc += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x];
    }
  }
  return out;
}

function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  sx: number,
  sy: number,
  out: Uint8ClampedArray,
  dstOffset: number
): void {
  if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) {
    const cx = clamp(Math.round(sx), 0, w - 1);
    const cy = clamp(Math.round(sy), 0, h - 1);
    const p = (cy * w + cx) * 4;
    out[dstOffset] = src[p];
    out[dstOffset + 1] = src[p + 1];
    out[dstOffset + 2] = src[p + 2];
    out[dstOffset + 3] = src[p + 3];
    return;
  }
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const p00 = (y0 * w + x0) * 4;
  const p10 = p00 + 4;
  const p01 = p00 + w * 4;
  const p11 = p01 + 4;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  for (let c = 0; c < 4; c++) {
    out[dstOffset + c] = clamp(
      Math.round(src[p00 + c] * w00 + src[p10 + c] * w10 + src[p01 + c] * w01 + src[p11 + c] * w11),
      0,
      255
    );
  }
}

/**
 * Renders any Pyrochild or BoltBait plugin filter onto `out` canvas and returns it.
 */
export function applyPluginFilter(
  filterId: PluginFilterId,
  sourceCanvas: HTMLCanvasElement,
  src: Uint8ClampedArray,
  res: Uint8ClampedArray,
  w: number,
  h: number,
  params: Record<string, number | string | boolean>,
  selection: SelectionMask | null,
  gaussianBlurData: (data: Uint8ClampedArray, w: number, h: number, r: number) => Uint8ClampedArray
): HTMLCanvasElement | null {
  const total = w * h;

  // -------- Canvas-2D vector/render plugins (draw onto a fresh canvas & copy back into `res`) --------
  const renderCanvasOverlay = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(sourceCanvas, 0, 0);
    draw(ctx);
    const data = ctx.getImageData(0, 0, w, h).data;
    res.set(data);
  };

  // ==================== 1. PYROCHILD: OUTLINE OBJECT ====================
  if (filterId === 'pyro-outline') {
    const radius = Math.max(1, Math.round(Number(params.width ?? 6)));
    const softness = clamp(Number(params.softness ?? 25), 0, 100) / 100;
    const col = hexToRgb(String(params.color ?? '#000000'));
    const angleOnly = Boolean(params.angleOnly ?? false);
    const rad = (Number(params.angle ?? 135) * Math.PI) / 180;
    const adx = Math.cos(rad);
    const ady = Math.sin(rad);

    // Build max-dilated alpha field with fast circular kernel offsets
    const offsets: Array<[number, number, number]> = [];
    const step = radius > 16 ? 2 : 1;
    for (let dy = -radius; dy <= radius; dy += step) {
      for (let dx = -radius; dx <= radius; dx += step) {
        const d = Math.hypot(dx, dy);
        if (d > radius || d === 0) continue;
        if (angleOnly && dx * adx + dy * ady < 0) continue;
        const falloff = softness > 0 ? clamp(1 - Math.max(0, (d / radius - (1 - softness)) / Math.max(0.01, softness)), 0, 1) : 1;
        offsets.push([dx, dy, falloff]);
      }
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const srcA = src[idx + 3] / 255;
        if (srcA >= 0.99) continue;
        let maxCov = 0;
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const na = (src[(ny * w + nx) * 4 + 3] / 255) * offsets[k][2];
          if (na > maxCov) {
            maxCov = na;
            if (maxCov >= 0.99) break;
          }
        }
        if (maxCov > 0.004) {
          const outA = srcA + maxCov * (1 - srcA);
          const bgW = maxCov * (1 - srcA);
          res[idx] = clamp(Math.round((src[idx] * srcA + col.r * bgW) / outA), 0, 255);
          res[idx + 1] = clamp(Math.round((src[idx + 1] * srcA + col.g * bgW) / outA), 0, 255);
          res[idx + 2] = clamp(Math.round((src[idx + 2] * srcA + col.b * bgW) / outA), 0, 255);
          res[idx + 3] = clamp(Math.round(outA * 255), 0, 255);
        }
      }
    }
    return null;
  }

  // ==================== 2. PYROCHILD: JITTER ====================
  if (filterId === 'pyro-jitter') {
    const maxDist = Number(params.maxDist ?? 18);
    const sliceW = Math.max(1, Math.round(Number(params.width ?? 3)));
    const spacing = Math.max(0, Math.round(Number(params.spacing ?? 0)));
    const angle = (Number(params.angle ?? 0) * Math.PI) / 180;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rng = makeRng(Number(params.seed ?? 42));
    const stride = sliceW + spacing;
    const maxBands = Math.ceil((w + h) * 2 / stride) + 4;
    const bandShift = new Float32Array(maxBands);
    for (let i = 0; i < maxBands; i++) {
      bandShift[i] = (rng() * 2 - 1) * maxDist;
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const perp = Math.floor(-x * sinA + y * cosA + w + h);
        const mod = ((perp % stride) + stride) % stride;
        const p = (y * w + x) * 4;
        if (mod >= sliceW) continue;
        const bandIdx = clamp(Math.floor(perp / stride), 0, maxBands - 1);
        const shift = bandShift[bandIdx];
        const sx = clamp(Math.round(x + cosA * shift), 0, w - 1);
        const sy = clamp(Math.round(y + sinA * shift), 0, h - 1);
        const sp = (sy * w + sx) * 4;
        res[p] = src[sp];
        res[p + 1] = src[sp + 1];
        res[p + 2] = src[sp + 2];
        res[p + 3] = src[sp + 3];
      }
    }
    return null;
  }

  // ==================== 3. PYROCHILD: FILM ====================
  if (filterId === 'pyro-film') {
    const grain = clamp(Number(params.grain ?? 32), 0, 100);
    const discolor = clamp(Number(params.discolor ?? 28), 0, 100) / 100;
    const contrast = Number(params.contrast ?? 14);
    const warmth = Number(params.warmth ?? 16);
    const rng = makeRng(Number(params.seed ?? 7));
    const cf = (259 * (contrast * 2.55 + 255)) / (255 * (259 - contrast * 2.55));
    const cx = w / 2;
    const cy = h / 2;
    const maxD = Math.hypot(cx, cy) || 1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (src[i + 3] === 0) continue;
        const d = Math.hypot(x - cx, y - cy) / maxD;
        const vig = 1 - Math.max(0, d - 0.45) * 0.42 * discolor;
        const gNoise = (rng() + rng() - 1) * grain * 1.15;
        let r = cf * (src[i] - 128) + 128 + warmth * 0.65 + gNoise;
        let g = cf * (src[i + 1] - 128) + 128 + warmth * 0.15 + gNoise * 0.9;
        let b = cf * (src[i + 2] - 128) + 128 - warmth * 0.55 + gNoise * 0.85;
        // Subtle lifted film blacks & sepia fade
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = (r * (1 - discolor * 0.35) + (lum * 1.06 + 10) * (discolor * 0.35)) * vig;
        g = (g * (1 - discolor * 0.35) + (lum * 0.99 + 6) * (discolor * 0.35)) * vig;
        b = (b * (1 - discolor * 0.35) + (lum * 0.86 + 12) * (discolor * 0.35)) * vig;
        res[i] = clamp(Math.round(r), 0, 255);
        res[i + 1] = clamp(Math.round(g), 0, 255);
        res[i + 2] = clamp(Math.round(b), 0, 255);
      }
    }
    return null;
  }

  // ==================== 4. PYROCHILD: SPLATTER ====================
  if (filterId === 'pyro-splatter') {
    const count = Math.round(Number(params.count ?? 30));
    const maxSize = Number(params.size ?? 24);
    const spray = Math.round(Number(params.spray ?? 8));
    const baseCol = String(params.color ?? '#ef4444');
    const multicolor = Boolean(params.multicolor ?? false);
    const rng = makeRng(Number(params.seed ?? 19));

    renderCanvasOverlay((ctx) => {
      for (let i = 0; i < count; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const r = maxSize * (0.3 + rng() * 0.7);
        const col = multicolor
          ? `hsl(${Math.floor(rng() * 360)}, ${65 + Math.floor(rng() * 30)}%, ${45 + Math.floor(rng() * 20)}%)`
          : baseCol;
        ctx.fillStyle = col;
        // Organic central blob
        ctx.beginPath();
        const lobes = 10 + Math.floor(rng() * 8);
        for (let k = 0; k <= lobes; k++) {
          const ang = (k / lobes) * Math.PI * 2;
          const rad = r * (0.65 + rng() * 0.55);
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Satellite droplets
        for (let s = 0; s < spray; s++) {
          const ang = rng() * Math.PI * 2;
          const dist = r * (1.1 + rng() * 2.2);
          const dr = Math.max(1.2, r * (0.08 + rng() * 0.22));
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(ang) * dist,
            cy + Math.sin(ang) * dist,
            dr * (1 + rng() * 0.6),
            dr,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    });
    return null;
  }

  // ==================== 5. PYROCHILD: PIXELATE+ ====================
  if (filterId === 'pyro-pixelate-plus') {
    const cw = Math.max(2, Math.round(Number(params.cellW ?? 12)));
    const ch = Math.max(2, Math.round(Number(params.cellH ?? 12)));
    const mode = String(params.mode ?? 'average');

    for (let by = 0; by < h; by += ch) {
      const yEnd = Math.min(h, by + ch);
      for (let bx = 0; bx < w; bx += cw) {
        const xEnd = Math.min(w, bx + cw);
        let r = 0, g = 0, b = 0, a = 0;
        if (mode === 'center') {
          const p = (Math.floor((by + yEnd) / 2) * w + Math.floor((bx + xEnd) / 2)) * 4;
          r = src[p]; g = src[p + 1]; b = src[p + 2]; a = src[p + 3];
        } else if (mode === 'brightest' || mode === 'darkest') {
          let bestLum = mode === 'brightest' ? -1 : 9999;
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const p = (y * w + x) * 4;
              const lum = src[p] * 0.3 + src[p + 1] * 0.59 + src[p + 2] * 0.11;
              if ((mode === 'brightest' && lum > bestLum) || (mode === 'darkest' && lum < bestLum)) {
                bestLum = lum; r = src[p]; g = src[p + 1]; b = src[p + 2]; a = src[p + 3];
              }
            }
          }
        } else {
          let cnt = 0;
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const p = (y * w + x) * 4;
              r += src[p]; g += src[p + 1]; b += src[p + 2]; a += src[p + 3];
              cnt++;
            }
          }
          r = Math.round(r / cnt); g = Math.round(g / cnt); b = Math.round(b / cnt); a = Math.round(a / cnt);
        }
        for (let y = by; y < yEnd; y++) {
          for (let x = bx; x < xEnd; x++) {
            const p = (y * w + x) * 4;
            res[p] = r; res[p + 1] = g; res[p + 2] = b; res[p + 3] = a;
          }
        }
      }
    }
    return null;
  }

  // ==================== 6. PYROCHILD: BORDERS 'N SHAPES ====================
  if (filterId === 'pyro-borders-shapes') {
    const shape = String(params.shape ?? 'rectangle');
    const bw = Math.max(1, Number(params.width ?? 10));
    const inset = Number(params.inset ?? 12) + bw / 2;
    const pattern = String(params.pattern ?? 'solid');
    const color = String(params.color ?? '#9cc2ff');

    renderCanvasOverlay((ctx) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = bw;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (pattern === 'dashed') ctx.setLineDash([bw * 2.4, bw * 1.4]);
      else if (pattern === 'dotted') ctx.setLineDash([bw * 0.4, bw * 1.6]);

      const drawPath = (pad: number) => {
        const x = pad;
        const y = pad;
        const rw = Math.max(4, w - pad * 2);
        const rh = Math.max(4, h - pad * 2);
        ctx.beginPath();
        if (shape === 'rectangle') {
          ctx.rect(x, y, rw, rh);
        } else if (shape === 'rounded') {
          const rad = Math.min(rw, rh) * 0.14;
          ctx.roundRect(x, y, rw, rh, rad);
        } else if (shape === 'ellipse') {
          ctx.ellipse(w / 2, h / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
        } else if (shape === 'diamond') {
          ctx.moveTo(w / 2, y);
          ctx.lineTo(x + rw, h / 2);
          ctx.lineTo(w / 2, y + rh);
          ctx.lineTo(x, h / 2);
          ctx.closePath();
        } else {
          const cx = w / 2, cy = h / 2, rx = rw / 2, ry = rh / 2;
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 - Math.PI / 6;
            const px = cx + Math.cos(a) * rx;
            const py = cy + Math.sin(a) * ry;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
        ctx.stroke();
      };

      if (pattern === 'double') {
        ctx.lineWidth = Math.max(1, bw * 0.36);
        drawPath(inset);
        drawPath(inset + bw * 0.72);
      } else {
        drawPath(inset);
      }
      ctx.restore();
    });
    return null;
  }

  // ==================== 7. PYROCHILD: GRADIENT BARS ====================
  if (filterId === 'pyro-gradient-bars') {
    const barW = Math.max(2, Math.round(Number(params.barWidth ?? 22)));
    const spacing = Math.max(0, Math.round(Number(params.spacing ?? 4)));
    const scale = clamp(Number(params.scale ?? 75), 10, 100) / 100;
    const c1 = String(params.color1 ?? '#3b82f6');
    const c2 = String(params.color2 ?? '#a855f7');
    const rng = makeRng(Number(params.seed ?? 12));

    renderCanvasOverlay((ctx) => {
      const step = barW + spacing;
      for (let x = 0; x < w; x += step) {
        const bh = h * (0.25 + rng() * 0.75 * scale);
        const top = rng() * Math.max(1, h - bh);
        const grad = ctx.createLinearGradient(x, top, x, top + bh);
        grad.addColorStop(0, c1);
        grad.addColorStop(1, c2);
        ctx.fillStyle = grad;
        ctx.fillRect(x, top, barW, bh);
      }
    });
    return null;
  }

  // ==================== 8. PYROCHILD: GRADIENT BLOCKS ====================
  if (filterId === 'pyro-gradient-blocks') {
    const bw = Math.max(4, Math.round(Number(params.blockW ?? 42)));
    const bh = Math.max(4, Math.round(Number(params.blockH ?? 42)));
    const c1 = hexToRgb(String(params.color1 ?? '#0ea5e9'));
    const c2 = hexToRgb(String(params.color2 ?? '#1e293b'));
    const rng = makeRng(Number(params.seed ?? 33));

    renderCanvasOverlay((ctx) => {
      for (let y = 0; y < h; y += bh) {
        for (let x = 0; x < w; x += bw) {
          const t1 = rng();
          const t2 = rng();
          const colA = `rgb(${Math.round(c1.r + (c2.r - c1.r) * t1)},${Math.round(c1.g + (c2.g - c1.g) * t1)},${Math.round(c1.b + (c2.b - c1.b) * t1)})`;
          const colB = `rgb(${Math.round(c1.r + (c2.r - c1.r) * t2)},${Math.round(c1.g + (c2.g - c1.g) * t2)},${Math.round(c1.b + (c2.b - c1.b) * t2)})`;
          const horiz = rng() > 0.5;
          const grad = horiz
            ? ctx.createLinearGradient(x, y, x + bw, y)
            : ctx.createLinearGradient(x, y, x, y + bh);
          grad.addColorStop(0, colA);
          grad.addColorStop(1, colB);
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, bw, bh);
        }
      }
    });
    return null;
  }

  // ==================== 9. PYROCHILD: TWIST+ ====================
  if (filterId === 'pyro-twist') {
    const amount = (Number(params.amount ?? 65) * Math.PI) / 45;
    const radius = (Math.min(w, h) * 0.5 * Number(params.size ?? 80)) / 100;
    const cx = (w * Number(params.centerX ?? 50)) / 100;
    const cy = (h * Number(params.centerY ?? 50)) / 100;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d < radius && radius > 0) {
          const f = 1 - d / radius;
          const theta = amount * f * f;
          const c = Math.cos(theta);
          const s = Math.sin(theta);
          sampleBilinear(src, w, h, cx + dx * c - dy * s, cy + dx * s + dy * c, res, (y * w + x) * 4);
        }
      }
    }
    return null;
  }

  // ==================== 10. PYROCHILD: STITCH ====================
  if (filterId === 'pyro-stitch') {
    const dist = Number(params.distance ?? 12);
    const band = Math.max(1, Number(params.width ?? 4));
    const a1 = (Number(params.angle1 ?? 45) * Math.PI) / 180;
    const a2 = (Number(params.angle2 ?? 135) * Math.PI) / 180;
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const c2 = Math.cos(a2), s2 = Math.sin(a2);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const parity = ((Math.floor(x / band) + Math.floor(y / band)) & 1) === 0;
        const sx = x + (parity ? c1 : c2) * dist * (parity ? 1 : -1);
        const sy = y + (parity ? s1 : s2) * dist * (parity ? 1 : -1);
        sampleBilinear(src, w, h, clamp(sx, 0, w - 1), clamp(sy, 0, h - 1), res, (y * w + x) * 4);
      }
    }
    return null;
  }

  // ==================== 11. PYROCHILD: RANDOM SHAPE FILL ====================
  if (filterId === 'pyro-random-shape-fill') {
    const shapeType = String(params.shape ?? 'star');
    const count = Math.round(Number(params.count ?? 48));
    const minSz = Number(params.minSize ?? 12);
    const maxSz = Math.max(minSz + 2, Number(params.maxSize ?? 46));
    const alpha = clamp(Number(params.opacity ?? 85), 5, 100) / 100;
    const rng = makeRng(Number(params.seed ?? 55));

    renderCanvasOverlay((ctx) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const types = ['circle', 'square', 'triangle', 'star'];
      for (let i = 0; i < count; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const r = (minSz + rng() * (maxSz - minSz)) * 0.5;
        const rot = rng() * Math.PI * 2;
        const chosen = shapeType === 'mixed' ? types[Math.floor(rng() * types.length)] : shapeType;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = `hsl(${Math.floor(rng() * 360)}, ${62 + Math.floor(rng() * 30)}%, ${50 + Math.floor(rng() * 20)}%)`;
        ctx.beginPath();
        if (chosen === 'circle') {
          ctx.arc(0, 0, r, 0, Math.PI * 2);
        } else if (chosen === 'square') {
          ctx.rect(-r, -r, r * 2, r * 2);
        } else if (chosen === 'triangle') {
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
        } else {
          for (let k = 0; k < 10; k++) {
            const a = (k * Math.PI) / 5 - Math.PI / 2;
            const rr = k % 2 === 0 ? r : r * 0.45;
            if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.closePath();
        }
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    });
    return null;
  }

  // ==================== 12. BOLTBAIT: BLACK AND WHITE+ ====================
  if (filterId === 'bb-bw-plus') {
    const rw = Number(params.red ?? 30);
    const gw = Number(params.green ?? 59);
    const bw = Number(params.blue ?? 11);
    const sum = Math.max(1, rw + gw + bw);
    const c = Number(params.contrast ?? 10);
    const cf = (259 * (c * 2.55 + 255)) / (255 * (259 - c * 2.55));
    const tintAmt = clamp(Number(params.tintAmount ?? 0), 0, 100) / 100;
    const tint = hexToRgb(String(params.tintColor ?? '#d9a760'));

    for (let i = 0; i < res.length; i += 4) {
      let lum = (src[i] * rw + src[i + 1] * gw + src[i + 2] * bw) / sum;
      lum = clamp(cf * (lum - 128) + 128, 0, 255);
      if (tintAmt > 0) {
        const lNorm = lum / 255;
        res[i] = clamp(Math.round(lum * (1 - tintAmt) + (tint.r * lNorm * 1.15) * tintAmt), 0, 255);
        res[i + 1] = clamp(Math.round(lum * (1 - tintAmt) + (tint.g * lNorm * 1.15) * tintAmt), 0, 255);
        res[i + 2] = clamp(Math.round(lum * (1 - tintAmt) + (tint.b * lNorm * 1.15) * tintAmt), 0, 255);
      } else {
        const v = Math.round(lum);
        res[i] = v; res[i + 1] = v; res[i + 2] = v;
      }
    }
    return null;
  }

  // ==================== 13. BOLTBAIT: COMBINED ADJUSTMENTS ====================
  if (filterId === 'bb-combined-adj') {
    const bri = Number(params.brightness ?? 0) * 2.2;
    const ct = Number(params.contrast ?? 0);
    const cf = (259 * (ct * 2.55 + 255)) / (255 * (259 - ct * 2.55));
    const sat = Number(params.saturation ?? 0) / 100;
    const hueShift = Number(params.hue ?? 0) / 360;
    const temp = Number(params.temperature ?? 0);

    for (let i = 0; i < res.length; i += 4) {
      let r = clamp(cf * (src[i] + bri - 128) + 128 + temp * 0.9, 0, 255);
      let g = clamp(cf * (src[i + 1] + bri - 128) + 128, 0, 255);
      let b = clamp(cf * (src[i + 2] + bri - 128) + 128 - temp * 0.9, 0, 255);
      if (hueShift !== 0 || sat !== 0) {
        const [hh, ss, ll] = rgbToHsl(r, g, b);
        const [nr, ng, nb] = hslToRgb((hh + hueShift + 1) % 1, clamp(ss * (1 + sat), 0, 1), ll);
        r = nr; g = ng; b = nb;
      }
      res[i] = Math.round(r); res[i + 1] = Math.round(g); res[i + 2] = Math.round(b);
    }
    return null;
  }

  // ==================== 14. BOLTBAIT: TRANSPARENCY ====================
  if (filterId === 'bb-transparency') {
    const shift = clamp(Number(params.opacity ?? -30), -100, 100) / 100;
    const keepZero = Boolean(params.ignoreTransparent ?? true);
    for (let i = 0; i < res.length; i += 4) {
      const a = src[i + 3];
      if (keepZero && a === 0) continue;
      if (shift < 0) {
        res[i + 3] = clamp(Math.round(a * (1 + shift)), 0, 255);
      } else {
        res[i + 3] = clamp(Math.round(a + (255 - a) * shift), 0, 255);
      }
    }
    return null;
  }

  // ==================== 15. BOLTBAIT: DREAM ====================
  if (filterId === 'bb-dream') {
    const focus = Math.max(1, Number(params.focus ?? 8));
    const strength = clamp(Number(params.distance ?? 55), 0, 100) / 100;
    const bloom = clamp(Number(params.warmth ?? 35), 0, 100) / 100;
    const blurred = gaussianBlurData(src, w, h, focus);
    for (let i = 0; i < res.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const s = src[i + c] / 255;
        const b = blurred[i + c] / 255;
        // Screen + soft-light dreamy blend
        const screened = 1 - (1 - s) * (1 - b * (0.65 + bloom * 0.45));
        const mixed = s * (1 - strength) + screened * strength;
        res[i + c] = clamp(Math.round(mixed * 255), 0, 255);
      }
    }
    return null;
  }

  // ==================== 16. BOLTBAIT: BEVEL OBJECT ====================
  if (filterId === 'bb-bevel-object') {
    const depth = Math.max(1, Math.round(Number(params.depth ?? 7)));
    const strength = clamp(Number(params.strength ?? 75), 0, 100) / 100;
    const rad = (Number(params.angle ?? 135) * Math.PI) / 180;
    const lx = Math.cos(rad);
    const ly = -Math.sin(rad);
    const hi = hexToRgb(String(params.highlight ?? '#ffffff'));
    const sh = hexToRgb(String(params.shadow ?? '#000000'));

    const alphaBuf = new Float32Array(total);
    for (let i = 0; i < total; i++) alphaBuf[i] = src[i * 4 + 3] / 255;
    const smooth = boxBlurChannel(boxBlurChannel(alphaBuf, w, h, Math.max(1, Math.round(depth * 0.6))), w, h, Math.max(1, Math.round(depth * 0.4)));

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (alphaBuf[idx] < 0.05) continue;
        const gx = smooth[idx + 1] - smooth[idx - 1];
        const gy = smooth[idx + w] - smooth[idx - w];
        const dot = (gx * lx + gy * ly) * depth * 1.45;
        if (Math.abs(dot) < 0.01) continue;
        const amt = clamp(Math.abs(dot) * strength, 0, 0.92);
        const col = dot > 0 ? hi : sh;
        const p = idx * 4;
        res[p] = clamp(Math.round(src[p] * (1 - amt) + col.r * amt), 0, 255);
        res[p + 1] = clamp(Math.round(src[p + 1] * (1 - amt) + col.g * amt), 0, 255);
        res[p + 2] = clamp(Math.round(src[p + 2] * (1 - amt) + col.b * amt), 0, 255);
      }
    }
    return null;
  }

  // ==================== 17. BOLTBAIT: FEATHER OBJECT ====================
  if (filterId === 'bb-feather-object') {
    const radius = Math.max(1, Math.round(Number(params.radius ?? 4)));
    const strength = Math.max(1, Math.round(Number(params.strength ?? 3)));
    const trueFeather = Boolean(params.trueFeather ?? true);

    let alphaBuf = new Float32Array(total);
    for (let i = 0; i < total; i++) alphaBuf[i] = src[i * 4 + 3] / 255;
    for (let pass = 0; pass < Math.min(3, strength); pass++) {
      alphaBuf = boxBlurChannel(alphaBuf, w, h, Math.max(1, Math.round(radius * 0.5)));
    }
    for (let i = 0; i < total; i++) {
      const origA = src[i * 4 + 3] / 255;
      if (origA === 0) continue;
      // Only feather edge pixels inward (never expand halo outward)
      const nextA = trueFeather ? Math.min(origA, alphaBuf[i]) : alphaBuf[i] * origA;
      res[i * 4 + 3] = clamp(Math.round(nextA * 255), 0, 255);
    }
    return null;
  }

  // ==================== 18. BOLTBAIT: INNER SHADOW ====================
  if (filterId === 'bb-inner-shadow') {
    const ox = Math.round(Number(params.offsetX ?? 5));
    const oy = Math.round(Number(params.offsetY ?? 5));
    const blurR = Math.max(1, Math.round(Number(params.blur ?? 8)));
    const opacity = clamp(Number(params.opacity ?? 75), 0, 100) / 100;
    const col = hexToRgb(String(params.color ?? '#000000'));

    const invAlpha = new Float32Array(total);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x - ox;
        const sy = y - oy;
        const outside = sx < 0 || sy < 0 || sx >= w || sy >= h ? 1 : 1 - src[(sy * w + sx) * 4 + 3] / 255;
        invAlpha[y * w + x] = outside;
      }
    }
    const blurred = boxBlurChannel(boxBlurChannel(invAlpha, w, h, blurR), w, h, Math.max(1, Math.round(blurR * 0.6)));
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (src[p + 3] === 0) continue;
      const shAmt = clamp(blurred[i] * opacity, 0, 1);
      res[p] = clamp(Math.round(src[p] * (1 - shAmt) + col.r * shAmt), 0, 255);
      res[p + 1] = clamp(Math.round(src[p + 1] * (1 - shAmt) + col.g * shAmt), 0, 255);
      res[p + 2] = clamp(Math.round(src[p + 2] * (1 - shAmt) + col.b * shAmt), 0, 255);
    }
    return null;
  }

  // ==================== 19. BOLTBAIT: SWITCH ALPHA TO GRAY ====================
  if (filterId === 'bb-alpha-to-gray') {
    const inv = Boolean(params.invert ?? false);
    for (let i = 0; i < res.length; i += 4) {
      const v = inv ? 255 - src[i + 3] : src[i + 3];
      res[i] = v; res[i + 1] = v; res[i + 2] = v; res[i + 3] = 255;
    }
    return null;
  }

  // ==================== 20. BOLTBAIT: SWITCH GRAY TO ALPHA ====================
  if (filterId === 'bb-gray-to-alpha') {
    const mode = String(params.mode ?? 'white');
    const boost = clamp(Number(params.boost ?? 10), 0, 100) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      let a = mode === 'white' ? 1 - lum : lum;
      a = clamp((a - boost * 0.18) / Math.max(0.05, 1 - boost * 0.36), 0, 1);
      res[i + 3] = clamp(Math.round((src[i + 3] / 255) * a * 255), 0, 255);
    }
    return null;
  }

  // ==================== 21. BOLTBAIT: VIGNETTE+ ====================
  if (filterId === 'bb-vignette-plus') {
    const radius = clamp(Number(params.radius ?? 55), 5, 100) / 100;
    const density = clamp(Number(params.density ?? 72), 0, 100) / 100;
    const softness = clamp(Number(params.softness ?? 50), 5, 100) / 100;
    const col = hexToRgb(String(params.color ?? '#000000'));
    const cx = (w * Number(params.centerX ?? 50)) / 100;
    const cy = (h * Number(params.centerY ?? 50)) / 100;
    const maxD = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) || 1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, y - cy) / maxD;
        const t = clamp((d - radius * 0.7) / Math.max(0.05, softness * 0.8), 0, 1);
        const amt = t * t * density;
        const p = (y * w + x) * 4;
        res[p] = clamp(Math.round(src[p] * (1 - amt) + col.r * amt), 0, 255);
        res[p + 1] = clamp(Math.round(src[p + 1] * (1 - amt) + col.g * amt), 0, 255);
        res[p + 2] = clamp(Math.round(src[p + 2] * (1 - amt) + col.b * amt), 0, 255);
      }
    }
    return null;
  }

  // ==================== 22. BOLTBAIT: REMOVE DUST ====================
  if (filterId === 'bb-remove-dust') {
    const thresh = Number(params.threshold ?? 26);
    const r = Math.max(1, Math.min(4, Math.round(Number(params.radius ?? 2))));
    for (let y = r; y < h - r; y++) {
      for (let x = r; x < w - r; x++) {
        const p = (y * w + x) * 4;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx === 0 && dy === 0) continue;
            const np = ((y + dy) * w + (x + dx)) * 4;
            sr += src[np]; sg += src[np + 1]; sb += src[np + 2]; cnt++;
          }
        }
        const ar = sr / cnt, ag = sg / cnt, ab = sb / cnt;
        const diff = (Math.abs(src[p] - ar) + Math.abs(src[p + 1] - ag) + Math.abs(src[p + 2] - ab)) / 3;
        if (diff > thresh) {
          res[p] = Math.round(ar);
          res[p + 1] = Math.round(ag);
          res[p + 2] = Math.round(ab);
        }
      }
    }
    return null;
  }

  // ==================== 23. BOLTBAIT: MEME MAKER ====================
  if (filterId === 'bb-meme-maker') {
    const topText = String(params.topText ?? 'TOP TEXT').toUpperCase();
    const bottomText = String(params.bottomText ?? 'BOTTOM TEXT').toUpperCase();
    const sizePct = clamp(Number(params.sizePct ?? 9), 3, 22);
    const fill = String(params.fillColor ?? '#ffffff');
    const stroke = String(params.outlineColor ?? '#000000');

    renderCanvasOverlay((ctx) => {
      const fontSize = Math.max(16, Math.round((Math.min(w, h) * sizePct) / 100));
      ctx.save();
      ctx.font = `900 ${fontSize}px Impact, "Anton", "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
      ctx.strokeStyle = stroke;
      ctx.fillStyle = fill;

      const drawWrapped = (text: string, isTop: boolean) => {
        if (!text.trim()) return;
        const maxW = w * 0.92;
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let cur = '';
        for (const wd of words) {
          const test = cur ? `${cur} ${wd}` : wd;
          if (ctx.measureText(test).width > maxW && cur) {
            lines.push(cur);
            cur = wd;
          } else cur = test;
        }
        if (cur) lines.push(cur);

        const lh = fontSize * 1.12;
        if (isTop) {
          ctx.textBaseline = 'top';
          lines.forEach((ln, i) => {
            const y = Math.round(h * 0.035 + i * lh);
            ctx.strokeText(ln, w / 2, y);
            ctx.fillText(ln, w / 2, y);
          });
        } else {
          ctx.textBaseline = 'bottom';
          lines.forEach((ln, i) => {
            const y = Math.round(h * 0.965 - (lines.length - 1 - i) * lh);
            ctx.strokeText(ln, w / 2, y);
            ctx.fillText(ln, w / 2, y);
          });
        }
      };

      drawWrapped(topText, true);
      drawWrapped(bottomText, false);
      ctx.restore();
    });
    return null;
  }

  // ==================== 24. BOLTBAIT: LEVEL HORIZON ====================
  if (filterId === 'bb-level-horizon') {
    const deg = Number(params.angle ?? 2);
    const autoZoom = Boolean(params.autoZoom ?? true);
    const rad = (deg * Math.PI) / 180;
    const absSin = Math.abs(Math.sin(rad));
    const absCos = Math.abs(Math.cos(rad));
    const scale = autoZoom ? Math.max(absCos + (h / Math.max(1, w)) * absSin, absCos + (w / Math.max(1, h)) * absSin) : 1;

    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d', { willReadFrequently: true })!;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(rad);
    ctx.scale(scale, scale);
    ctx.drawImage(sourceCanvas, -w / 2, -h / 2);
    ctx.restore();
    res.set(ctx.getImageData(0, 0, w, h).data);
    return null;
  }

  // ==================== 25. BOLTBAIT: FLAMES ====================
  if (filterId === 'bb-flames') {
    const heightPct = clamp(Number(params.height ?? 65), 10, 100) / 100;
    const scale = Math.max(6, Number(params.scale ?? 34));
    const rough = clamp(Number(params.roughness ?? 62), 10, 100) / 100;
    const palette = String(params.palette ?? 'fire');
    const blendOver = Boolean(params.blendOver ?? true);

    for (let y = 0; y < h; y++) {
      const yNorm = 1 - y / Math.max(1, h - 1); // 0 at bottom, 1 at top
      for (let x = 0; x < w; x++) {
        const nx = (x / scale) * 1.4;
        const ny = (y / scale) * 0.7;
        const warp = fbm2D(nx, ny + 2.3, 3) * rough * 1.1;
        const n = fbm2D(nx + warp, ny * 1.3, 4);
        const heat = clamp((1 - yNorm / Math.max(0.15, heightPct)) + (n - 0.45) * (0.85 + rough * 0.65), 0, 1);

        let fr = 0, fg = 0, fb = 0;
        if (palette === 'blue') {
          fr = clamp(Math.round(Math.pow(heat, 3) * 240), 0, 255);
          fg = clamp(Math.round(Math.pow(heat, 1.5) * 235), 0, 255);
          fb = clamp(Math.round(Math.pow(heat, 0.7) * 255), 0, 255);
        } else if (palette === 'emerald') {
          fr = clamp(Math.round(Math.pow(heat, 2.5) * 210), 0, 255);
          fg = clamp(Math.round(Math.pow(heat, 0.75) * 255), 0, 255);
          fb = clamp(Math.round(Math.pow(heat, 1.8) * 165), 0, 255);
        } else if (palette === 'violet') {
          fr = clamp(Math.round(Math.pow(heat, 0.9) * 240), 0, 255);
          fg = clamp(Math.round(Math.pow(heat, 2.4) * 200), 0, 255);
          fb = clamp(Math.round(Math.pow(heat, 0.7) * 255), 0, 255);
        } else {
          fr = clamp(Math.round(Math.pow(heat, 0.65) * 255), 0, 255);
          fg = clamp(Math.round(Math.pow(heat, 1.65) * 245), 0, 255);
          fb = clamp(Math.round(Math.pow(heat, 3.6) * 230), 0, 255);
        }

        const p = (y * w + x) * 4;
        if (blendOver) {
          res[p] = clamp(Math.round(255 - ((255 - src[p]) * (255 - fr)) / 255), 0, 255);
          res[p + 1] = clamp(Math.round(255 - ((255 - src[p + 1]) * (255 - fg)) / 255), 0, 255);
          res[p + 2] = clamp(Math.round(255 - ((255 - src[p + 2]) * (255 - fb)) / 255), 0, 255);
          res[p + 3] = Math.max(src[p + 3], Math.round(heat * 255));
        } else {
          res[p] = fr; res[p + 1] = fg; res[p + 2] = fb; res[p + 3] = 255;
        }
      }
    }
    return null;
  }

  // ==================== 26. BOLTBAIT: CALENDAR CREATOR ====================
  if (filterId === 'bb-calendar') {
    const year = Math.round(Number(params.year ?? 2026));
    const monthIdx = clamp(Math.round(Number(params.month ?? 12)) - 1, 0, 11);
    const accent = String(params.accent ?? '#9cc2ff');
    const dark = Boolean(params.darkTheme ?? true);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    renderCanvasOverlay((ctx) => {
      const pad = Math.round(Math.min(w, h) * 0.06);
      const cw = w - pad * 2;
      const ch = h - pad * 2;
      const headerH = Math.round(ch * 0.18);
      const dowH = Math.round(ch * 0.1);
      const gridTop = pad + headerH + dowH;
      const cellW = cw / 7;
      const cellH = (ch - headerH - dowH) / 6;

      ctx.save();
      ctx.fillStyle = dark ? 'rgba(18, 22, 30, 0.94)' : 'rgba(252, 253, 255, 0.95)';
      ctx.beginPath();
      ctx.roundRect(pad, pad, cw, ch, Math.min(24, pad * 0.6));
      ctx.fill();

      // Header banner
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(pad, pad, cw, headerH, [Math.min(24, pad * 0.6), Math.min(24, pad * 0.6), 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#0c1017';
      ctx.font = `700 ${Math.max(16, Math.round(headerH * 0.48))}px "Space Grotesk", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${months[monthIdx]} ${year}`, pad + cw / 2, pad + headerH / 2);

      // Day headers
      ctx.fillStyle = dark ? '#a4abbb' : '#4b5563';
      ctx.font = `600 ${Math.max(11, Math.round(dowH * 0.45))}px "DM Sans", sans-serif`;
      days.forEach((d, i) => {
        ctx.fillText(d, pad + cellW * (i + 0.5), pad + headerH + dowH * 0.5);
      });

      // Days grid
      const firstDow = new Date(year, monthIdx, 1).getDay();
      const totalDays = new Date(year, monthIdx + 1, 0).getDate();
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 1;
      ctx.font = `600 ${Math.max(12, Math.round(Math.min(cellW, cellH) * 0.34))}px "DM Sans", sans-serif`;

      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 7; col++) {
          const x = pad + col * cellW;
          const y = gridTop + row * cellH;
          ctx.strokeRect(x, y, cellW, cellH);
          const dayNum = row * 7 + col - firstDow + 1;
          if (dayNum >= 1 && dayNum <= totalDays) {
            ctx.fillStyle = col === 0 || col === 6 ? accent : dark ? '#f0f2f7' : '#111827';
            ctx.fillText(String(dayNum), x + cellW * 0.5, y + cellH * 0.5);
          }
        }
      }
      ctx.restore();
    });
    return null;
  }

  // ==================== 27. BOLTBAIT: BEVEL SELECTION ====================
  if (filterId === 'bb-bevel-selection') {
    const depth = Math.max(2, Math.round(Number(params.depth ?? 10)));
    const strength = clamp(Number(params.strength ?? 70), 0, 100) / 100;
    const rad = (Number(params.angle ?? 135) * Math.PI) / 180;
    const lx = Math.cos(rad);
    const ly = -Math.sin(rad);

    const maskBuf = new Float32Array(total);
    if (selection) {
      for (let i = 0; i < total; i++) maskBuf[i] = selection.data[i] / 255;
    } else {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const inside = x >= 2 && y >= 2 && x < w - 2 && y < h - 2;
          maskBuf[y * w + x] = inside ? 1 : 0;
        }
      }
    }
    const smooth = boxBlurChannel(boxBlurChannel(maskBuf, w, h, Math.max(1, Math.round(depth * 0.6))), w, h, Math.max(1, Math.round(depth * 0.4)));
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (maskBuf[idx] < 0.05) continue;
        const gx = smooth[idx + 1] - smooth[idx - 1];
        const gy = smooth[idx + w] - smooth[idx - w];
        const dot = (gx * lx + gy * ly) * depth * 1.6;
        if (Math.abs(dot) < 0.01) continue;
        const amt = clamp(Math.abs(dot) * strength, 0, 0.85);
        const target = dot > 0 ? 255 : 0;
        const p = idx * 4;
        res[p] = clamp(Math.round(src[p] * (1 - amt) + target * amt), 0, 255);
        res[p + 1] = clamp(Math.round(src[p + 1] * (1 - amt) + target * amt), 0, 255);
        res[p + 2] = clamp(Math.round(src[p + 2] * (1 - amt) + target * amt), 0, 255);
      }
    }
    return null;
  }

  // ==================== 28. BOLTBAIT: FEATHER SELECTION ====================
  if (filterId === 'bb-feather-selection') {
    const radius = Math.max(1, Math.round(Number(params.radius ?? 6)));
    const blurEdge = Boolean(params.blurEdge ?? false);
    const maskBuf = new Float32Array(total);
    if (selection) {
      for (let i = 0; i < total; i++) maskBuf[i] = selection.data[i] / 255;
    } else {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const inside = x >= radius && y >= radius && x < w - radius && y < h - radius;
          maskBuf[y * w + x] = inside ? 1 : 0;
        }
      }
    }
    const feathered = boxBlurChannel(boxBlurChannel(maskBuf, w, h, radius), w, h, Math.max(1, Math.round(radius * 0.5)));
    if (blurEdge) {
      const blurred = gaussianBlurData(src, w, h, radius);
      for (let i = 0; i < total; i++) {
        const edge = 1 - Math.abs(feathered[i] * 2 - 1);
        if (edge < 0.02) continue;
        const p = i * 4;
        res[p] = Math.round(src[p] * (1 - edge) + blurred[p] * edge);
        res[p + 1] = Math.round(src[p + 1] * (1 - edge) + blurred[p + 1] * edge);
        res[p + 2] = Math.round(src[p + 2] * (1 - edge) + blurred[p + 2] * edge);
      }
    } else {
      for (let i = 0; i < total; i++) {
        if (maskBuf[i] > 0.02) {
          res[i * 4 + 3] = clamp(Math.round((src[i * 4 + 3] / 255) * feathered[i] * 255), 0, 255);
        }
      }
    }
    return null;
  }

  return null;
}
