import { AdjustmentKind, SelectionMask } from '../types/editor';
import { clamp, hexToRgb } from './color';
import {
  PLUGIN_FILTER_DEFINITIONS,
  PluginFilterId,
  applyPluginFilter,
  isPluginFilterId,
} from './pluginEffects';
import { gaussianBlurRust, isRustWasmReady } from './rustWasm';

export type FilterId =
  // Adjustments (usable destructively OR as non-destructive Adjustment Layers!)
  | AdjustmentKind
  | 'hdr-toning'
  | 'replace-color'
  | 'equalize'
  // Blurs
  | 'gaussian-blur'
  | 'motion-blur'
  | 'radial-blur'
  | 'tilt-shift'
  | 'iris-blur'
  | 'surface-blur'
  // Sharpen
  | 'sharpen'
  | 'high-pass'
  // Distort
  | 'pinch'
  | 'spherize'
  | 'twirl'
  | 'ripple'
  | 'wave'
  | 'polar-coords'
  | 'shear'
  | 'zigzag'
  // Noise
  | 'noise'
  | 'median'
  | 'reduce-noise'
  // Stylize / Pixelate / Render
  | 'pixelate'
  | 'halftone'
  | 'crystallize'
  | 'clouds'
  | 'fibers'
  | 'lens-flare'
  | 'emboss'
  | 'wind'
  | 'oil-paint'
  | 'edge-detect'
  | 'chromatic'
  | 'vignette'
  | 'glow'
  | 'chroma-key'
  // Pyrochild & BoltBait Plugin Packs
  | PluginFilterId;

export interface FilterParamDef {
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

export interface FilterDefinition {
  id: FilterId;
  name: string;
  pack?: 'pyrochild' | 'boltbait';
  category: 'adjustments' | 'blur' | 'sharpen' | 'distort' | 'noise' | 'stylize' | 'render' | 'object' | 'photo' | 'selection';
  description: string;
  isAdjustmentLayerCapable?: boolean;
  params: FilterParamDef[];
}

export const LUT_OPTIONS = [
  { value: 'teal-orange', label: 'Cinematic Teal & Orange' },
  { value: 'warm-film', label: 'Warm Analog Film' },
  { value: 'cool-noir', label: 'Cool Midnight Matte' },
  { value: 'kodak-punch', label: 'Crisp Golden Hour' },
  { value: 'bleach-bypass', label: 'Bleach Bypass Contrast' },
  { value: 'cyber-neon', label: 'Neon Magenta / Cyan' },
  { value: 'vintage-70s', label: 'Faded Vintage 70s' },
  { value: 'bw-silver', label: 'Silver Gelatin B&W' },
];

export const FILTER_DEFINITIONS: Record<FilterId, FilterDefinition> = {
  'brightness-contrast': {
    id: 'brightness-contrast',
    name: 'Brightness / Contrast',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Adjust overall brightness and contrast cleanly.',
    params: [
      { key: 'brightness', label: 'Brightness', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'contrast', label: 'Contrast', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
    ],
  },
  levels: {
    id: 'levels',
    name: 'Levels',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Set shadow black point, midtone gamma, and highlight white point.',
    params: [
      { key: 'inBlack', label: 'Input Black', type: 'slider', min: 0, max: 245, step: 1, defaultValue: 0 },
      { key: 'gamma', label: 'Midtone Gamma', type: 'slider', min: 0.2, max: 3.0, step: 0.05, defaultValue: 1.0 },
      { key: 'inWhite', label: 'Input White', type: 'slider', min: 10, max: 255, step: 1, defaultValue: 255 },
      { key: 'outBlack', label: 'Output Black', type: 'slider', min: 0, max: 250, step: 1, defaultValue: 0 },
      { key: 'outWhite', label: 'Output White', type: 'slider', min: 5, max: 255, step: 1, defaultValue: 255 },
    ],
  },
  curves: {
    id: 'curves',
    name: 'Curves',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Shape tonal response smoothly across Blacks, Shadows, Midtones, Highlights, and Whites.',
    params: [
      { key: 'p0', label: 'Blacks (0%)', type: 'slider', min: 0, max: 120, step: 1, defaultValue: 0 },
      { key: 'p1', label: 'Shadows (25%)', type: 'slider', min: 0, max: 255, step: 1, defaultValue: 64 },
      { key: 'p2', label: 'Midtones (50%)', type: 'slider', min: 0, max: 255, step: 1, defaultValue: 128 },
      { key: 'p3', label: 'Highlights (75%)', type: 'slider', min: 0, max: 255, step: 1, defaultValue: 192 },
      { key: 'p4', label: 'Whites (100%)', type: 'slider', min: 135, max: 255, step: 1, defaultValue: 255 },
    ],
  },
  exposure: {
    id: 'exposure',
    name: 'Exposure',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Photographic exposure stops, black offset, and gamma correction.',
    params: [
      { key: 'exposure', label: 'Exposure', type: 'slider', min: -3, max: 3, step: 0.05, unit: ' EV', defaultValue: 0 },
      { key: 'offset', label: 'Offset', type: 'slider', min: -0.5, max: 0.5, step: 0.01, defaultValue: 0 },
      { key: 'gamma', label: 'Gamma', type: 'slider', min: 0.2, max: 3.0, step: 0.05, defaultValue: 1.0 },
    ],
  },
  vibrance: {
    id: 'vibrance',
    name: 'Vibrance',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Boost muted colors smartly without over-saturating skin tones.',
    params: [
      { key: 'vibrance', label: 'Vibrance', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 20 },
      { key: 'saturation', label: 'Saturation', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
    ],
  },
  'hue-saturation': {
    id: 'hue-saturation',
    name: 'Hue / Saturation',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Shift colors across the spectrum, boost saturation, or adjust lightness.',
    params: [
      { key: 'hue', label: 'Hue', type: 'slider', min: -180, max: 180, step: 1, unit: '°', defaultValue: 0 },
      { key: 'saturation', label: 'Saturation', type: 'slider', min: -100, max: 100, step: 1, unit: '%', defaultValue: 0 },
      { key: 'lightness', label: 'Lightness', type: 'slider', min: -100, max: 100, step: 1, unit: '%', defaultValue: 0 },
      { key: 'colorize', label: 'Colorize (Monotone Tint)', type: 'toggle', defaultValue: false },
    ],
  },
  'color-balance': {
    id: 'color-balance',
    name: 'Color Balance',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Correct color casts across Cyan/Red, Magenta/Green, and Yellow/Blue.',
    params: [
      { key: 'red', label: 'Cyan ↔ Red', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'green', label: 'Magenta ↔ Green', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'blue', label: 'Yellow ↔ Blue', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
    ],
  },
  'black-white': {
    id: 'black-white',
    name: 'Black & White Mixer',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Convert to rich monochrome with individual channel brightness sliders.',
    params: [
      { key: 'reds', label: 'Reds', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 40 },
      { key: 'yellows', label: 'Yellows', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 60 },
      { key: 'greens', label: 'Greens', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 40 },
      { key: 'cyans', label: 'Cyans', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 60 },
      { key: 'blues', label: 'Blues', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 20 },
      { key: 'magentas', label: 'Magentas', type: 'slider', min: -100, max: 200, step: 1, unit: '%', defaultValue: 80 },
    ],
  },
  'photo-filter': {
    id: 'photo-filter',
    name: 'Photo Filter',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Simulate classic camera lens warming, cooling, and colored glass filters.',
    params: [
      { key: 'color', label: 'Filter Color', type: 'color', defaultValue: '#ec8a00' },
      { key: 'density', label: 'Density', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 35 },
      { key: 'preserveLum', label: 'Preserve Luminosity', type: 'toggle', defaultValue: true },
    ],
  },
  'channel-mixer': {
    id: 'channel-mixer',
    name: 'Channel Mixer',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Mix Red, Green, and Blue weights for creative grading or infrared-style looks.',
    params: [
      { key: 'rGain', label: 'Red Channel', type: 'slider', min: 0, max: 200, step: 1, unit: '%', defaultValue: 100 },
      { key: 'gGain', label: 'Green Channel', type: 'slider', min: 0, max: 200, step: 1, unit: '%', defaultValue: 100 },
      { key: 'bGain', label: 'Blue Channel', type: 'slider', min: 0, max: 200, step: 1, unit: '%', defaultValue: 100 },
      { key: 'swapRB', label: 'Swap Red & Blue', type: 'toggle', defaultValue: false },
    ],
  },
  'color-lookup': {
    id: 'color-lookup',
    name: 'Color Lookup (3D LUTs)',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Apply cinematic film color grading lookup tables with intensity control.',
    params: [
      { key: 'lut', label: '3D LUT Preset', type: 'select', options: LUT_OPTIONS, defaultValue: 'teal-orange' },
      { key: 'intensity', label: 'Intensity', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 85 },
    ],
  },
  invert: {
    id: 'invert',
    name: 'Invert',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Invert all color channels like a film negative.',
    params: [
      { key: 'amount', label: 'Strength', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 100 },
    ],
  },
  posterize: {
    id: 'posterize',
    name: 'Posterize',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Reduce tonal levels per channel for bold graphic poster art.',
    params: [
      { key: 'levels', label: 'Levels', type: 'slider', min: 2, max: 24, step: 1, defaultValue: 5 },
    ],
  },
  threshold: {
    id: 'threshold',
    name: 'Threshold',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Convert pixels to pure black or white using a brightness cutoff.',
    params: [
      { key: 'cutoff', label: 'Threshold Level', type: 'slider', min: 1, max: 254, step: 1, defaultValue: 128 },
    ],
  },
  'gradient-map': {
    id: 'gradient-map',
    name: 'Gradient Map',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Map shadows, midtones, and highlights to a custom 3-stop color gradient.',
    params: [
      { key: 'shadowColor', label: 'Shadows', type: 'color', defaultValue: '#1e1b4b' },
      { key: 'midColor', label: 'Midtones', type: 'color', defaultValue: '#e11d48' },
      { key: 'highlightColor', label: 'Highlights', type: 'color', defaultValue: '#fef08a' },
      { key: 'amount', label: 'Blend', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 100 },
    ],
  },
  'selective-color': {
    id: 'selective-color',
    name: 'Selective Color',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Target warm reds/yellows or cool blues/greens independently.',
    params: [
      { key: 'warmShift', label: 'Warm Tones Shift', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'coolShift', label: 'Cool Tones Shift', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'greenShift', label: 'Greens Shift', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
    ],
  },
  'shadows-highlights': {
    id: 'shadows-highlights',
    name: 'Shadows / Highlights',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Recover dark shadow details and tame blown-out highlights separately.',
    params: [
      { key: 'shadows', label: 'Lift Shadows', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 30 },
      { key: 'highlights', label: 'Recover Highlights', type: 'slider', min: -100, max: 100, step: 1, defaultValue: -20 },
      { key: 'midContrast', label: 'Midtone Contrast', type: 'slider', min: -50, max: 50, step: 1, defaultValue: 5 },
    ],
  },
  'clarity-dehaze': {
    id: 'clarity-dehaze',
    name: 'Clarity & Dehaze',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Modern local-contrast punch (Clarity) and atmospheric haze removal (Dehaze).',
    params: [
      { key: 'clarity', label: 'Clarity', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 25 },
      { key: 'dehaze', label: 'Dehaze', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 15 },
    ],
  },
  grain: {
    id: 'grain',
    name: 'Film Grain',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Non-destructive organic photographic film grain.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 25 },
      { key: 'monochrome', label: 'Monochrome', type: 'toggle', defaultValue: true },
    ],
  },
  relight: {
    id: 'relight',
    name: 'Relight (Directional Light)',
    category: 'adjustments',
    isAdjustmentLayerCapable: true,
    description: 'Add a non-destructive directional spotlight or warm key light across the scene.',
    params: [
      { key: 'posX', label: 'Light X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 35 },
      { key: 'posY', label: 'Light Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 30 },
      { key: 'radius', label: 'Spread', type: 'slider', min: 15, max: 120, step: 1, unit: '%', defaultValue: 55 },
      { key: 'intensity', label: 'Brightness', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'ambient', label: 'Shadow Falloff', type: 'slider', min: 0, max: 85, step: 1, unit: '%', defaultValue: 30 },
      { key: 'color', label: 'Light Color', type: 'color', defaultValue: '#fff3d6' },
    ],
  },
  'hdr-toning': {
    id: 'hdr-toning',
    name: 'HDR Toning',
    category: 'adjustments',
    description: 'Local tone mapping for dramatic high-dynamic-range detail and micro-contrast.',
    params: [
      { key: 'detail', label: 'Detail Boost', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 45 },
      { key: 'exposure', label: 'Exposure', type: 'slider', min: -1.5, max: 1.5, step: 0.05, defaultValue: 0.1 },
      { key: 'saturation', label: 'Vibrance', type: 'slider', min: -50, max: 80, step: 1, defaultValue: 20 },
    ],
  },
  'replace-color': {
    id: 'replace-color',
    name: 'Replace Color',
    category: 'adjustments',
    description: 'Pick a target color and shift its hue, saturation, and lightness smoothly.',
    params: [
      { key: 'targetColor', label: 'Target Color', type: 'color', defaultValue: '#ef4444' },
      { key: 'fuzziness', label: 'Fuzziness', type: 'slider', min: 5, max: 160, step: 1, defaultValue: 45 },
      { key: 'hueShift', label: 'Hue Shift', type: 'slider', min: -180, max: 180, step: 1, unit: '°', defaultValue: 90 },
      { key: 'satShift', label: 'Saturation', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
      { key: 'lightShift', label: 'Lightness', type: 'slider', min: -100, max: 100, step: 1, defaultValue: 0 },
    ],
  },
  equalize: {
    id: 'equalize',
    name: 'Equalize Histogram',
    category: 'adjustments',
    description: 'Redistribute image brightness values evenly across the full tonal range.',
    params: [
      { key: 'strength', label: 'Strength', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 100 },
    ],
  },
  // ---------------- BLUR GALLERY ----------------
  'gaussian-blur': {
    id: 'gaussian-blur',
    name: 'Gaussian Blur',
    category: 'blur',
    description: 'Smooth bell-curve blur ideal for soft backgrounds and shadows.',
    params: [{ key: 'radius', label: 'Radius', type: 'slider', min: 0, max: 45, step: 1, unit: 'px', defaultValue: 6 }],
  },
  'motion-blur': {
    id: 'motion-blur',
    name: 'Motion Blur',
    category: 'blur',
    description: 'Directional linear speed blur at any angle.',
    params: [
      { key: 'angle', label: 'Angle', type: 'slider', min: 0, max: 360, step: 1, unit: '°', defaultValue: 0 },
      { key: 'distance', label: 'Distance', type: 'slider', min: 1, max: 60, step: 1, unit: 'px', defaultValue: 16 },
    ],
  },
  'radial-blur': {
    id: 'radial-blur',
    name: 'Radial / Spin Blur',
    category: 'blur',
    description: 'Rotational spin or zoom burst blur radiating from a focal point.',
    params: [
      { key: 'mode', label: 'Method', type: 'select', options: [{ value: 'spin', label: 'Spin Blur' }, { value: 'zoom', label: 'Zoom Burst' }], defaultValue: 'spin' },
      { key: 'amount', label: 'Amount', type: 'slider', min: 1, max: 40, step: 1, defaultValue: 12 },
      { key: 'centerX', label: 'Center X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'centerY', label: 'Center Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
    ],
  },
  'tilt-shift': {
    id: 'tilt-shift',
    name: 'Tilt-Shift Blur (Miniature)',
    category: 'blur',
    description: 'Keep a horizontal band tack-sharp while blurring top and bottom smoothly.',
    params: [
      { key: 'focusY', label: 'Focus Band Y', type: 'slider', min: 5, max: 95, step: 1, unit: '%', defaultValue: 50 },
      { key: 'bandWidth', label: 'Sharp Band', type: 'slider', min: 5, max: 60, step: 1, unit: '%', defaultValue: 22 },
      { key: 'radius', label: 'Blur Amount', type: 'slider', min: 2, max: 30, step: 1, unit: 'px', defaultValue: 10 },
    ],
  },
  'iris-blur': {
    id: 'iris-blur',
    name: 'Iris / Field Blur',
    category: 'blur',
    description: 'Circular lens depth-of-field blur keeping your central subject sharp.',
    params: [
      { key: 'centerX', label: 'Focus X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'centerY', label: 'Focus Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 50 },
      { key: 'innerR', label: 'Focus Radius', type: 'slider', min: 5, max: 70, step: 1, unit: '%', defaultValue: 28 },
      { key: 'radius', label: 'Blur Amount', type: 'slider', min: 2, max: 30, step: 1, unit: 'px', defaultValue: 10 },
    ],
  },
  'surface-blur': {
    id: 'surface-blur',
    name: 'Surface Blur (Edge-Preserving)',
    category: 'blur',
    description: 'Smooths skin and flat surfaces while keeping sharp edges intact.',
    params: [
      { key: 'radius', label: 'Radius', type: 'slider', min: 1, max: 10, step: 1, unit: 'px', defaultValue: 4 },
      { key: 'threshold', label: 'Edge Threshold', type: 'slider', min: 5, max: 100, step: 1, defaultValue: 28 },
    ],
  },
  // ---------------- SHARPEN ----------------
  sharpen: {
    id: 'sharpen',
    name: 'Unsharp Mask / Smart Sharpen',
    category: 'sharpen',
    description: 'Crisp up fine textures and edges with adjustable halo radius.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: 0, max: 300, step: 5, unit: '%', defaultValue: 110 },
      { key: 'radius', label: 'Radius', type: 'slider', min: 1, max: 12, step: 1, unit: 'px', defaultValue: 2 },
      { key: 'threshold', label: 'Threshold', type: 'slider', min: 0, max: 50, step: 1, defaultValue: 0 },
    ],
  },
  'high-pass': {
    id: 'high-pass',
    name: 'High Pass',
    category: 'sharpen',
    description: 'Isolates fine edges onto 50% gray — set layer to Overlay/Linear Light for pro sharpening or Frequency Separation!',
    params: [
      { key: 'radius', label: 'Radius', type: 'slider', min: 1, max: 25, step: 1, unit: 'px', defaultValue: 4 },
    ],
  },
  // ---------------- DISTORT ----------------
  pinch: {
    id: 'pinch',
    name: 'Pinch / Punch',
    category: 'distort',
    description: 'Pull pixels inward (pinch) or bulge outward (punch) from the center.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: -100, max: 100, step: 1, unit: '%', defaultValue: 45 },
    ],
  },
  spherize: {
    id: 'spherize',
    name: 'Spherize (Fisheye Lens)',
    category: 'distort',
    description: 'Wrap your image around a 3D sphere for fisheye lens distortion.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: -100, max: 100, step: 1, unit: '%', defaultValue: 65 },
    ],
  },
  twirl: {
    id: 'twirl',
    name: 'Twirl',
    category: 'distort',
    description: 'Swirl pixels into a spiral vortex around the center.',
    params: [
      { key: 'angle', label: 'Twirl Angle', type: 'slider', min: -360, max: 360, step: 5, unit: '°', defaultValue: 90 },
      { key: 'radius', label: 'Radius', type: 'slider', min: 10, max: 100, step: 1, unit: '%', defaultValue: 60 },
    ],
  },
  ripple: {
    id: 'ripple',
    name: 'Ripple',
    category: 'distort',
    description: 'Create undulating water-surface ripples across the layer.',
    params: [
      { key: 'amplitude', label: 'Amount', type: 'slider', min: 1, max: 40, step: 1, unit: 'px', defaultValue: 10 },
      { key: 'wavelength', label: 'Wavelength', type: 'slider', min: 10, max: 150, step: 2, unit: 'px', defaultValue: 48 },
    ],
  },
  wave: {
    id: 'wave',
    name: 'Wave',
    category: 'distort',
    description: 'Horizontal and vertical sinusoidal wave deformation.',
    params: [
      { key: 'ampX', label: 'Horizontal Amp', type: 'slider', min: 0, max: 50, step: 1, unit: 'px', defaultValue: 12 },
      { key: 'ampY', label: 'Vertical Amp', type: 'slider', min: 0, max: 50, step: 1, unit: 'px', defaultValue: 8 },
      { key: 'freq', label: 'Wave Count', type: 'slider', min: 1, max: 16, step: 1, defaultValue: 4 },
    ],
  },
  'polar-coords': {
    id: 'polar-coords',
    name: 'Polar Coordinates',
    category: 'distort',
    description: 'Convert between Rectangular and Polar coordinates (great for Tiny Planet photos!).',
    params: [
      {
        key: 'mode',
        label: 'Conversion',
        type: 'select',
        options: [
          { value: 'rect-to-polar', label: 'Rectangular to Polar (Tiny Planet)' },
          { value: 'polar-to-rect', label: 'Polar to Rectangular' },
        ],
        defaultValue: 'rect-to-polar',
      },
    ],
  },
  shear: {
    id: 'shear',
    name: 'Shear',
    category: 'distort',
    description: 'Skew rows horizontally along a smooth curve.',
    params: [
      { key: 'amount', label: 'Shear Curve', type: 'slider', min: -120, max: 120, step: 2, unit: 'px', defaultValue: 40 },
    ],
  },
  zigzag: {
    id: 'zigzag',
    name: 'ZigZag (Pond Ripples)',
    category: 'distort',
    description: 'Concentric pond ripple rings radiating from the center.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: 1, max: 40, step: 1, defaultValue: 14 },
      { key: 'ridges', label: 'Ridges', type: 'slider', min: 1, max: 20, step: 1, defaultValue: 6 },
    ],
  },
  // ---------------- NOISE ----------------
  noise: {
    id: 'noise',
    name: 'Add Noise',
    category: 'noise',
    description: 'Add controllable Gaussian/Uniform color or monochrome noise.',
    params: [
      { key: 'amount', label: 'Amount', type: 'slider', min: 1, max: 100, step: 1, unit: '%', defaultValue: 18 },
      { key: 'monochrome', label: 'Monochrome', type: 'toggle', defaultValue: true },
    ],
  },
  median: {
    id: 'median',
    name: 'Median / Dust & Scratches',
    category: 'noise',
    description: 'Remove dust specks, hot pixels, and scratches while keeping clean borders.',
    params: [
      { key: 'radius', label: 'Radius', type: 'slider', min: 1, max: 5, step: 1, unit: 'px', defaultValue: 2 },
    ],
  },
  'reduce-noise': {
    id: 'reduce-noise',
    name: 'Reduce Noise',
    category: 'noise',
    description: 'Edge-preserving denoising that smooths ISO grain without blurring crisp edges.',
    params: [
      { key: 'strength', label: 'Strength', type: 'slider', min: 1, max: 10, step: 1, defaultValue: 4 },
      { key: 'preserve', label: 'Preserve Details', type: 'slider', min: 10, max: 90, step: 5, unit: '%', defaultValue: 60 },
    ],
  },
  // ---------------- STYLIZE / PIXELATE / RENDER ----------------
  pixelate: {
    id: 'pixelate',
    name: 'Mosaic / Pixelate',
    category: 'stylize',
    description: 'Clump pixels into crisp square blocks.',
    params: [{ key: 'size', label: 'Cell Size', type: 'slider', min: 2, max: 64, step: 1, unit: 'px', defaultValue: 10 }],
  },
  halftone: {
    id: 'halftone',
    name: 'Color Halftone (Print Dots)',
    category: 'stylize',
    description: 'Classic comic book / magazine halftone dot screen pattern.',
    params: [
      { key: 'dotSize', label: 'Max Dot Size', type: 'slider', min: 4, max: 24, step: 1, unit: 'px', defaultValue: 8 },
      { key: 'colorMode', label: 'Full Color Dots', type: 'toggle', defaultValue: true },
    ],
  },
  crystallize: {
    id: 'crystallize',
    name: 'Crystallize (Stained Glass)',
    category: 'stylize',
    description: 'Group pixels into faceted Voronoi crystal polygons.',
    params: [
      { key: 'cellSize', label: 'Cell Size', type: 'slider', min: 6, max: 60, step: 2, unit: 'px', defaultValue: 18 },
    ],
  },
  clouds: {
    id: 'clouds',
    name: 'Render Clouds',
    category: 'render',
    description: 'Generate smooth procedural fractal value-noise clouds.',
    params: [
      { key: 'scale', label: 'Cloud Scale', type: 'slider', min: 10, max: 160, step: 5, defaultValue: 65 },
      { key: 'color1', label: 'Sky Color', type: 'color', defaultValue: '#1e3a8a' },
      { key: 'color2', label: 'Cloud Color', type: 'color', defaultValue: '#ffffff' },
    ],
  },
  fibers: {
    id: 'fibers',
    name: 'Render Fibers',
    category: 'render',
    description: 'Generate organic woven vertical fiber texture.',
    params: [
      { key: 'variance', label: 'Variance', type: 'slider', min: 2, max: 40, step: 1, defaultValue: 14 },
      { key: 'color1', label: 'Dark Fiber', type: 'color', defaultValue: '#27272a' },
      { key: 'color2', label: 'Light Fiber', type: 'color', defaultValue: '#e4e4e7' },
    ],
  },
  'lens-flare': {
    id: 'lens-flare',
    name: 'Render Lens Flare',
    category: 'render',
    description: 'Add optical sun-burst bloom and aperture ghost rings.',
    params: [
      { key: 'posX', label: 'Center X', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 30 },
      { key: 'posY', label: 'Center Y', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 28 },
      { key: 'brightness', label: 'Brightness', type: 'slider', min: 10, max: 150, step: 5, unit: '%', defaultValue: 100 },
    ],
  },
  emboss: {
    id: 'emboss',
    name: 'Emboss',
    category: 'stylize',
    description: 'Stamp the image into raised 3D metallic relief.',
    params: [{ key: 'strength', label: 'Depth', type: 'slider', min: 1, max: 10, step: 0.5, defaultValue: 3 }],
  },
  wind: {
    id: 'wind',
    name: 'Wind Streaks',
    category: 'stylize',
    description: 'Blow horizontal wind-swept pixel streaks across high-contrast edges.',
    params: [
      { key: 'length', label: 'Streak Length', type: 'slider', min: 3, max: 45, step: 1, unit: 'px', defaultValue: 14 },
      { key: 'direction', label: 'Direction', type: 'select', options: [{ value: 'right', label: 'From Left → Right' }, { value: 'left', label: 'From Right → Left' }], defaultValue: 'right' },
    ],
  },
  'oil-paint': {
    id: 'oil-paint',
    name: 'Oil Paint (Kuwahara)',
    category: 'stylize',
    description: 'Transform photos into smooth painterly brushstroke regions.',
    params: [{ key: 'radius', label: 'Brush Radius', type: 'slider', min: 1, max: 6, step: 1, defaultValue: 3 }],
  },
  'edge-detect': {
    id: 'edge-detect',
    name: 'Find Edges (Sobel)',
    category: 'stylize',
    description: 'Trace sharp outlines and structural contours.',
    params: [{ key: 'sensitivity', label: 'Sensitivity', type: 'slider', min: 0.3, max: 4, step: 0.1, defaultValue: 1.2 }],
  },
  chromatic: {
    id: 'chromatic',
    name: 'Chromatic Aberration',
    category: 'stylize',
    description: 'Shift Red and Blue optical channels for lens fringe or retro glitch.',
    params: [{ key: 'shift', label: 'RGB Shift', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 6 }],
  },
  vignette: {
    id: 'vignette',
    name: 'Lens Vignette',
    category: 'stylize',
    description: 'Smoothly darken or brighten frame corners.',
    params: [
      { key: 'strength', label: 'Darkness', type: 'slider', min: 0, max: 100, step: 1, unit: '%', defaultValue: 55 },
      { key: 'radius', label: 'Inner Radius', type: 'slider', min: 10, max: 95, step: 1, unit: '%', defaultValue: 55 },
    ],
  },
  glow: {
    id: 'glow',
    name: 'Diffuse Glow / Bloom',
    category: 'stylize',
    description: 'Add dreamy luminous bloom around bright highlights.',
    params: [
      { key: 'radius', label: 'Glow Radius', type: 'slider', min: 1, max: 30, step: 1, unit: 'px', defaultValue: 8 },
      { key: 'intensity', label: 'Intensity', type: 'slider', min: 5, max: 100, step: 1, unit: '%', defaultValue: 45 },
    ],
  },
  'chroma-key': {
    id: 'chroma-key',
    name: 'Chroma Key / Remove Solid Color',
    category: 'stylize',
    description: 'Remove any solid color (green screen, white backdrop) to smooth transparency.',
    params: [
      { key: 'color', label: 'Key Color', type: 'color', defaultValue: '#00ff00' },
      { key: 'tolerance', label: 'Tolerance', type: 'slider', min: 1, max: 180, step: 1, defaultValue: 38 },
      { key: 'softness', label: 'Edge Feather', type: 'slider', min: 0, max: 60, step: 1, defaultValue: 12 },
    ],
  },
  ...PLUGIN_FILTER_DEFINITIONS,
};

export function getDefaultFilterParams(id: FilterId): Record<string, number | string | boolean> {
  const def = FILTER_DEFINITIONS[id];
  const out: Record<string, number | string | boolean> = {};
  for (const p of def.params) out[p.key] = p.defaultValue;
  return out;
}

// ---------------- Shared Fast Math Helpers ----------------
function boxBlurRGBA(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  r: number
): void {
  if (r < 1) {
    dst.set(src);
    return;
  }
  const tmp = new Uint8ClampedArray(src.length);
  const diam = r * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let dx = -r; dx <= r; dx++) {
      const idx = (row + clamp(dx, 0, w - 1)) * 4;
      sr += src[idx]; sg += src[idx + 1]; sb += src[idx + 2]; sa += src[idx + 3];
    }
    for (let x = 0; x < w; x++) {
      const p = (row + x) * 4;
      tmp[p] = (sr / diam) | 0;
      tmp[p + 1] = (sg / diam) | 0;
      tmp[p + 2] = (sb / diam) | 0;
      tmp[p + 3] = (sa / diam) | 0;
      const outIdx = (row + clamp(x - r, 0, w - 1)) * 4;
      const inIdx = (row + clamp(x + r + 1, 0, w - 1)) * 4;
      sr += src[inIdx] - src[outIdx];
      sg += src[inIdx + 1] - src[outIdx + 1];
      sb += src[inIdx + 2] - src[outIdx + 2];
      sa += src[inIdx + 3] - src[outIdx + 3];
    }
  }

  for (let x = 0; x < w; x++) {
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let dy = -r; dy <= r; dy++) {
      const idx = (clamp(dy, 0, h - 1) * w + x) * 4;
      sr += tmp[idx]; sg += tmp[idx + 1]; sb += tmp[idx + 2]; sa += tmp[idx + 3];
    }
    for (let y = 0; y < h; y++) {
      const p = (y * w + x) * 4;
      dst[p] = (sr / diam) | 0;
      dst[p + 1] = (sg / diam) | 0;
      dst[p + 2] = (sb / diam) | 0;
      dst[p + 3] = (sa / diam) | 0;
      const outIdx = (clamp(y - r, 0, h - 1) * w + x) * 4;
      const inIdx = (clamp(y + r + 1, 0, h - 1) * w + x) * 4;
      sr += tmp[inIdx] - tmp[outIdx];
      sg += tmp[inIdx + 1] - tmp[outIdx + 1];
      sb += tmp[inIdx + 2] - tmp[outIdx + 2];
      sa += tmp[inIdx + 3] - tmp[outIdx + 3];
    }
  }
}

export function gaussianBlurData(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number
): Uint8ClampedArray<ArrayBuffer> {
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return new Uint8ClampedArray(src);
  if (isRustWasmReady()) {
    const out = new Uint8ClampedArray(src);
    if (gaussianBlurRust(out, w, h, Math.max(1, Math.round(r * 0.58)), 3)) {
      return out;
    }
  }
  const b1 = new Uint8ClampedArray(src.length);
  const b2 = new Uint8ClampedArray(src.length);
  const passR = Math.max(1, Math.round(r * 0.58));
  boxBlurRGBA(src, b1, w, h, passR);
  boxBlurRGBA(b1, b2, w, h, passR);
  boxBlurRGBA(b2, b1, w, h, Math.max(1, Math.round(passR * 0.8)));
  return b1;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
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
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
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

export function computeRGBHistogram(canvas: HTMLCanvasElement): {
  r: number[];
  g: number[];
  b: number[];
  lum: number[];
} {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const r = new Array<number>(256).fill(0);
  const g = new Array<number>(256).fill(0);
  const b = new Array<number>(256).fill(0);
  const lum = new Array<number>(256).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    r[px[i]]++;
    g[px[i + 1]]++;
    b[px[i + 2]]++;
    lum[(px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8]++;
  }
  return { r, g, b, lum };
}

export function computeLuminanceHistogram(canvas: HTMLCanvasElement): number[] {
  return computeRGBHistogram(canvas).lum;
}

function buildCurveLut(p0: number, p1: number, p2: number, p3: number, p4: number): Uint8Array {
  const pts = [p0, p1, p2, p3, p4];
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * 4;
    const seg = Math.min(3, Math.floor(t));
    const u = t - seg;
    // Catmull-Rom smooth spline interpolation across the 5 tonal knots
    const y0 = pts[Math.max(0, seg - 1)];
    const y1 = pts[seg];
    const y2 = pts[seg + 1];
    const y3 = pts[Math.min(4, seg + 2)];
    const u2 = u * u;
    const u3 = u2 * u;
    const val =
      0.5 *
      (2 * y1 +
        (-y0 + y2) * u +
        (2 * y0 - 5 * y1 + 4 * y2 - y3) * u2 +
        (-y0 + 3 * y1 - 3 * y2 + y3) * u3);
    lut[i] = clamp(Math.round(val), 0, 255);
  }
  return lut;
}

export function applyInstantAdjustment(
  sourceCanvas: HTMLCanvasElement,
  kind: 'grayscale' | 'sepia' | 'invert' | 'auto-level' | 'auto-contrast' | 'equalize',
  selection: SelectionMask | null
): HTMLCanvasElement {
  if (kind === 'equalize') {
    return renderFilterPreview(sourceCanvas, 'equalize', { strength: 100 }, selection);
  }
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  const srcImg = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const dstImg = new ImageData(new Uint8ClampedArray(src), w, h);
  const dst = dstImg.data;
  const mask = selection ? selection.data : null;

  let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
  if (kind === 'auto-level' || kind === 'auto-contrast') {
    for (let i = 0; i < w * h; i++) {
      if (mask && mask[i] === 0) continue;
      const p = i * 4;
      if (src[p + 3] < 10) continue;
      if (src[p] < minR) minR = src[p];
      if (src[p] > maxR) maxR = src[p];
      if (src[p + 1] < minG) minG = src[p + 1];
      if (src[p + 1] > maxG) maxG = src[p + 1];
      if (src[p + 2] < minB) minB = src[p + 2];
      if (src[p + 2] > maxB) maxB = src[p + 2];
    }
    if (kind === 'auto-contrast') {
      const lo = Math.min(minR, minG, minB);
      const hi = Math.max(maxR, maxG, maxB);
      minR = minG = minB = lo;
      maxR = maxG = maxB = hi;
    }
    if (maxR <= minR) { minR = 0; maxR = 255; }
    if (maxG <= minG) { minG = 0; maxG = 255; }
    if (maxB <= minB) { minB = 0; maxB = 255; }
  }

  for (let i = 0; i < w * h; i++) {
    const m = mask ? mask[i] / 255 : 1;
    if (m === 0) continue;
    const p = i * 4;
    const r = src[p], g = src[p + 1], b = src[p + 2];
    let nr = r, ng = g, nb = b;

    if (kind === 'grayscale') {
      nr = ng = nb = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
    } else if (kind === 'sepia') {
      nr = clamp(Math.round(r * 0.393 + g * 0.769 + b * 0.189), 0, 255);
      ng = clamp(Math.round(r * 0.349 + g * 0.686 + b * 0.168), 0, 255);
      nb = clamp(Math.round(r * 0.272 + g * 0.534 + b * 0.131), 0, 255);
    } else if (kind === 'invert') {
      nr = 255 - r; ng = 255 - g; nb = 255 - b;
    } else if (kind === 'auto-level' || kind === 'auto-contrast') {
      nr = clamp(Math.round(((r - minR) / (maxR - minR)) * 255), 0, 255);
      ng = clamp(Math.round(((g - minG) / (maxG - minG)) * 255), 0, 255);
      nb = clamp(Math.round(((b - minB) / (maxB - minB)) * 255), 0, 255);
    }

    dst[p] = Math.round(r + (nr - r) * m);
    dst[p + 1] = Math.round(g + (ng - g) * m);
    dst[p + 2] = Math.round(b + (nb - b) * m);
  }
  ctx.putImageData(dstImg, 0, 0);
  return out;
}

// Bilinear pixel sampler for distortion filters
function sampleBilinear(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  out: Uint8ClampedArray,
  dstIdx: number
): void {
  const cx = clamp(x, 0, w - 1.001);
  const cy = clamp(y, 0, h - 1.001);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  const w00 = (1 - fx) * (1 - fy);
  const w10 = fx * (1 - fy);
  const w01 = (1 - fx) * fy;
  const w11 = fx * fy;
  out[dstIdx] = (src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11) | 0;
  out[dstIdx + 1] = (src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11) | 0;
  out[dstIdx + 2] = (src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11) | 0;
  out[dstIdx + 3] = (src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11) | 0;
}

/**
 * Full real-time filter & adjustment engine powering both destructive filters,
 * live Adjustment Layers, and non-destructive Smart Filters!
 */
export function renderFilterPreview(
  sourceCanvas: HTMLCanvasElement,
  filterId: FilterId,
  params: Record<string, number | string | boolean>,
  selection: SelectionMask | null
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const outCtx = out.getContext('2d')!;

  // Special Canvas-rendered effects: Lens Flare, Halftone
  if (filterId === 'lens-flare') {
    outCtx.drawImage(sourceCanvas, 0, 0);
    const fx = (Number(params.posX ?? 30) / 100) * w;
    const fy = (Number(params.posY ?? 28) / 100) * h;
    const br = clamp(Number(params.brightness ?? 100), 10, 150) / 100;
    const maxR = Math.min(w, h) * 0.48 * br;

    outCtx.save();
    outCtx.globalCompositeOperation = 'screen';
    const g1 = outCtx.createRadialGradient(fx, fy, 0, fx, fy, maxR);
    g1.addColorStop(0, `rgba(255, 255, 245, ${Math.min(1, br)})`);
    g1.addColorStop(0.16, `rgba(255, 226, 168, ${0.75 * br})`);
    g1.addColorStop(0.45, `rgba(255, 160, 80, ${0.28 * br})`);
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    outCtx.fillStyle = g1;
    outCtx.fillRect(0, 0, w, h);

    // Optical aperture ghost rings along diagonal through canvas center
    const cx = w / 2;
    const cy = h / 2;
    const dx = cx - fx;
    const dy = cy - fy;
    const ghosts = [
      { t: 0.45, r: maxR * 0.14, col: 'rgba(100, 220, 255, 0.22)' },
      { t: 0.85, r: maxR * 0.24, col: 'rgba(255, 190, 120, 0.16)' },
      { t: 1.35, r: maxR * 0.18, col: 'rgba(160, 255, 180, 0.2)' },
      { t: 1.75, r: maxR * 0.34, col: 'rgba(255, 120, 180, 0.14)' },
    ];
    for (const gh of ghosts) {
      const gx = fx + dx * gh.t;
      const gy = fy + dy * gh.t;
      const gg = outCtx.createRadialGradient(gx, gy, gh.r * 0.3, gx, gy, gh.r);
      gg.addColorStop(0, 'rgba(255,255,255,0)');
      gg.addColorStop(0.75, gh.col);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      outCtx.fillStyle = gg;
      outCtx.beginPath();
      outCtx.arc(gx, gy, gh.r, 0, Math.PI * 2);
      outCtx.fill();
    }
    outCtx.restore();
    return out;
  }

  if (filterId === 'halftone') {
    const step = Math.max(4, Math.round(Number(params.dotSize ?? 8)));
    const fullColor = Boolean(params.colorMode ?? true);
    const srcPx = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, w, h);

    for (let y = Math.floor(step / 2); y < h; y += step) {
      for (let x = Math.floor(step / 2); x < w; x += step) {
        const p = (y * w + x) * 4;
        const r = srcPx[p], g = srcPx[p + 1], b = srcPx[p + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        const rad = (1 - lum) * (step * 0.58);
        if (rad < 0.4) continue;
        outCtx.fillStyle = fullColor ? `rgb(${r},${g},${b})` : '#111111';
        outCtx.beginPath();
        outCtx.arc(x, y, rad, 0, Math.PI * 2);
        outCtx.fill();
      }
    }
    return out;
  }

  const srcImg = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const res = new Uint8ClampedArray(src);
  const total = w * h;

  if (filterId === 'brightness-contrast') {
    const br = Number(params.brightness ?? 0) * 2.55;
    const ct = Number(params.contrast ?? 0);
    const factor = (259 * (ct * 2.55 + 255)) / (255 * (259 - ct * 2.55));
    for (let i = 0; i < res.length; i += 4) {
      res[i] = clamp(Math.round(factor * (src[i] - 128) + 128 + br), 0, 255);
      res[i + 1] = clamp(Math.round(factor * (src[i + 1] - 128) + 128 + br), 0, 255);
      res[i + 2] = clamp(Math.round(factor * (src[i + 2] - 128) + 128 + br), 0, 255);
    }
  } else if (filterId === 'levels') {
    const inB = Number(params.inBlack ?? 0);
    const inW = Math.max(inB + 1, Number(params.inWhite ?? 255));
    const outB = Number(params.outBlack ?? 0);
    const outW = Number(params.outWhite ?? 255);
    const invGamma = 1 / Math.max(0.1, Number(params.gamma ?? 1.0));
    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      const n = Math.pow(clamp((v - inB) / (inW - inB), 0, 1), invGamma);
      lut[v] = clamp(Math.round(outB + n * (outW - outB)), 0, 255);
    }
    for (let i = 0; i < res.length; i += 4) {
      res[i] = lut[src[i]];
      res[i + 1] = lut[src[i + 1]];
      res[i + 2] = lut[src[i + 2]];
    }
  } else if (filterId === 'curves') {
    const lut = buildCurveLut(
      Number(params.p0 ?? 0),
      Number(params.p1 ?? 64),
      Number(params.p2 ?? 128),
      Number(params.p3 ?? 192),
      Number(params.p4 ?? 255)
    );
    for (let i = 0; i < res.length; i += 4) {
      res[i] = lut[src[i]];
      res[i + 1] = lut[src[i + 1]];
      res[i + 2] = lut[src[i + 2]];
    }
  } else if (filterId === 'exposure') {
    const mult = Math.pow(2, Number(params.exposure ?? 0));
    const offset = Number(params.offset ?? 0) * 255;
    const invGamma = 1 / Math.max(0.1, Number(params.gamma ?? 1.0));
    for (let i = 0; i < res.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const v = clamp((src[i + c] * mult + offset) / 255, 0, 1);
        res[i + c] = clamp(Math.round(Math.pow(v, invGamma) * 255), 0, 255);
      }
    }
  } else if (filterId === 'vibrance') {
    const vib = Number(params.vibrance ?? 0) / 100;
    const sat = Number(params.saturation ?? 0) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const avg = (r + g + b) / 3;
      const mx = Math.max(r, g, b);
      const curSat = mx > 0 ? (mx - Math.min(r, g, b)) / mx : 0;
      const amt = sat + vib * (1 - curSat * 0.72);
      res[i] = clamp(Math.round(r + (r - avg) * amt), 0, 255);
      res[i + 1] = clamp(Math.round(g + (g - avg) * amt), 0, 255);
      res[i + 2] = clamp(Math.round(b + (b - avg) * amt), 0, 255);
    }
  } else if (filterId === 'hue-saturation') {
    const dh = Number(params.hue ?? 0) / 360;
    const ds = Number(params.saturation ?? 0) / 100;
    const dl = Number(params.lightness ?? 0) / 100;
    const colorize = Boolean(params.colorize ?? false);
    for (let i = 0; i < res.length; i += 4) {
      const [hh, ss, ll] = rgbToHsl(src[i], src[i + 1], src[i + 2]);
      const nh = colorize ? (dh + 1) % 1 : (hh + dh + 1) % 1;
      const ns = colorize ? clamp(0.45 + ds * 0.5, 0, 1) : clamp(ss + (ds >= 0 ? (1 - ss) * ds : ss * ds), 0, 1);
      const nl = clamp(ll + dl * 0.5, 0, 1);
      const [nr, ng, nb] = hslToRgb(nh, ns, nl);
      res[i] = nr; res[i + 1] = ng; res[i + 2] = nb;
    }
  } else if (filterId === 'color-balance') {
    const dr = Number(params.red ?? 0) * 1.25;
    const dg = Number(params.green ?? 0) * 1.25;
    const db = Number(params.blue ?? 0) * 1.25;
    for (let i = 0; i < res.length; i += 4) {
      res[i] = clamp(Math.round(src[i] + dr), 0, 255);
      res[i + 1] = clamp(Math.round(src[i + 1] + dg), 0, 255);
      res[i + 2] = clamp(Math.round(src[i + 2] + db), 0, 255);
    }
  } else if (filterId === 'black-white') {
    const wr = Number(params.reds ?? 40) / 100;
    const wy = Number(params.yellows ?? 60) / 100;
    const wg = Number(params.greens ?? 40) / 100;
    const wc = Number(params.cyans ?? 60) / 100;
    const wb = Number(params.blues ?? 20) / 100;
    const wm = Number(params.magentas ?? 80) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const base = Math.min(r, g, b);
      const mr = r - base, mg = g - base, mb = b - base;
      const y = Math.min(mr, mg), c = Math.min(mg, mb), m = Math.min(mr, mb);
      const pr = mr - y - m, pg = mg - y - c, pb = mb - c - m;
      const lum = clamp(Math.round(base + pr * wr + pg * wg + pb * wb + y * wy + c * wc + m * wm), 0, 255);
      res[i] = res[i + 1] = res[i + 2] = lum;
    }
  } else if (filterId === 'photo-filter') {
    const col = hexToRgb(String(params.color ?? '#ec8a00'));
    const d = clamp(Number(params.density ?? 35), 0, 100) / 100;
    const preserve = Boolean(params.preserveLum ?? true);
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const origLum = r * 0.299 + g * 0.587 + b * 0.114;
      let nr = r * (1 - d) + ((r * col.r) / 255) * d;
      let ng = g * (1 - d) + ((g * col.g) / 255) * d;
      let nb = b * (1 - d) + ((b * col.b) / 255) * d;
      if (preserve) {
        const newLum = nr * 0.299 + ng * 0.587 + nb * 0.114;
        if (newLum > 1) {
          const ratio = origLum / newLum;
          nr *= ratio; ng *= ratio; nb *= ratio;
        }
      }
      res[i] = clamp(Math.round(nr), 0, 255);
      res[i + 1] = clamp(Math.round(ng), 0, 255);
      res[i + 2] = clamp(Math.round(nb), 0, 255);
    }
  } else if (filterId === 'channel-mixer') {
    const rg = Number(params.rGain ?? 100) / 100;
    const gg = Number(params.gGain ?? 100) / 100;
    const bg = Number(params.bGain ?? 100) / 100;
    const swap = Boolean(params.swapRB ?? false);
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i] * rg;
      const g = src[i + 1] * gg;
      const b = src[i + 2] * bg;
      res[i] = clamp(Math.round(swap ? b : r), 0, 255);
      res[i + 1] = clamp(Math.round(g), 0, 255);
      res[i + 2] = clamp(Math.round(swap ? r : b), 0, 255);
    }
  } else if (filterId === 'color-lookup') {
    const lut = String(params.lut ?? 'teal-orange');
    const t = clamp(Number(params.intensity ?? 85), 0, 100) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      let nr = r, ng = g, nb = b;
      if (lut === 'teal-orange') {
        nr = clamp(r + (lum > 0.45 ? 28 : -22), 0, 255);
        ng = clamp(g + (lum > 0.45 ? 6 : 10), 0, 255);
        nb = clamp(b + (lum > 0.45 ? -26 : 30), 0, 255);
      } else if (lut === 'warm-film') {
        nr = clamp(r * 1.07 + 12, 0, 255);
        ng = clamp(g * 1.02 + 4, 0, 255);
        nb = clamp(b * 0.88 + 8, 0, 255);
      } else if (lut === 'cool-noir') {
        nr = clamp(r * 0.86 + 10, 0, 255);
        ng = clamp(g * 0.94 + 12, 0, 255);
        nb = clamp(b * 1.12 + 18, 0, 255);
      } else if (lut === 'kodak-punch') {
        nr = clamp((r - 128) * 1.18 + 136, 0, 255);
        ng = clamp((g - 128) * 1.12 + 131, 0, 255);
        nb = clamp((b - 128) * 1.05 + 118, 0, 255);
      } else if (lut === 'bleach-bypass') {
        const y = lum * 255;
        nr = clamp(((r * 0.45 + y * 0.55) - 128) * 1.38 + 128, 0, 255);
        ng = clamp(((g * 0.45 + y * 0.55) - 128) * 1.38 + 128, 0, 255);
        nb = clamp(((b * 0.45 + y * 0.55) - 128) * 1.38 + 128, 0, 255);
      } else if (lut === 'cyber-neon') {
        nr = clamp(r * 1.15 + (1 - lum) * 35, 0, 255);
        ng = clamp(g * 0.85 + lum * 28, 0, 255);
        nb = clamp(b * 1.2 + 32, 0, 255);
      } else if (lut === 'vintage-70s') {
        nr = clamp(r * 0.92 + 28, 0, 255);
        ng = clamp(g * 0.88 + 22, 0, 255);
        nb = clamp(b * 0.74 + 34, 0, 255);
      } else if (lut === 'bw-silver') {
        const y = clamp((lum * 255 - 128) * 1.28 + 128, 0, 255);
        nr = ng = nb = y;
      }
      res[i] = Math.round(r + (nr - r) * t);
      res[i + 1] = Math.round(g + (ng - g) * t);
      res[i + 2] = Math.round(b + (nb - b) * t);
    }
  } else if (filterId === 'invert') {
    const t = clamp(Number(params.amount ?? 100), 0, 100) / 100;
    for (let i = 0; i < res.length; i += 4) {
      res[i] = Math.round(src[i] + (255 - 2 * src[i]) * t);
      res[i + 1] = Math.round(src[i + 1] + (255 - 2 * src[i + 1]) * t);
      res[i + 2] = Math.round(src[i + 2] + (255 - 2 * src[i + 2]) * t);
    }
  } else if (filterId === 'posterize') {
    const lv = Math.max(2, Math.round(Number(params.levels ?? 5)));
    const step = 255 / (lv - 1);
    for (let i = 0; i < res.length; i += 4) {
      res[i] = Math.round(Math.round((src[i] / 255) * (lv - 1)) * step);
      res[i + 1] = Math.round(Math.round((src[i + 1] / 255) * (lv - 1)) * step);
      res[i + 2] = Math.round(Math.round((src[i + 2] / 255) * (lv - 1)) * step);
    }
  } else if (filterId === 'threshold') {
    const cutoff = Number(params.cutoff ?? 128);
    for (let i = 0; i < res.length; i += 4) {
      const v = src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114 >= cutoff ? 255 : 0;
      res[i] = res[i + 1] = res[i + 2] = v;
    }
  } else if (filterId === 'gradient-map') {
    const c0 = hexToRgb(String(params.shadowColor ?? '#1e1b4b'));
    const c1 = hexToRgb(String(params.midColor ?? '#e11d48'));
    const c2 = hexToRgb(String(params.highlightColor ?? '#fef08a'));
    const amt = clamp(Number(params.amount ?? 100), 0, 100) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      let mr = 0, mg = 0, mb = 0;
      if (lum < 0.5) {
        const u = lum * 2;
        mr = c0.r + (c1.r - c0.r) * u;
        mg = c0.g + (c1.g - c0.g) * u;
        mb = c0.b + (c1.b - c0.b) * u;
      } else {
        const u = (lum - 0.5) * 2;
        mr = c1.r + (c2.r - c1.r) * u;
        mg = c1.g + (c2.g - c1.g) * u;
        mb = c1.b + (c2.b - c1.b) * u;
      }
      res[i] = Math.round(src[i] + (mr - src[i]) * amt);
      res[i + 1] = Math.round(src[i + 1] + (mg - src[i + 1]) * amt);
      res[i + 2] = Math.round(src[i + 2] + (mb - src[i + 2]) * amt);
    }
  } else if (filterId === 'selective-color') {
    const ws = Number(params.warmShift ?? 0) * 0.8;
    const cs = Number(params.coolShift ?? 0) * 0.8;
    const gs = Number(params.greenShift ?? 0) * 0.8;
    for (let i = 0; i < res.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const warmW = clamp((r - b) / 255, 0, 1);
      const coolW = clamp((b - r) / 255, 0, 1);
      const greenW = clamp((g - Math.max(r, b)) / 255, 0, 1);
      res[i] = clamp(Math.round(r + ws * warmW), 0, 255);
      res[i + 1] = clamp(Math.round(g + gs * greenW + ws * 0.25 * warmW), 0, 255);
      res[i + 2] = clamp(Math.round(b + cs * coolW), 0, 255);
    }
  } else if (filterId === 'shadows-highlights') {
    const sh = Number(params.shadows ?? 30) / 100;
    const hi = Number(params.highlights ?? -20) / 100;
    const mc = Number(params.midContrast ?? 5) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      const shDelta = sh * 85 * Math.pow(1 - lum, 2);
      const hiDelta = hi * 85 * Math.pow(lum, 2);
      const cFactor = 1 + mc * 0.6;
      for (let c = 0; c < 3; c++) {
        const v = (src[i + c] + shDelta + hiDelta - 128) * cFactor + 128;
        res[i + c] = clamp(Math.round(v), 0, 255);
      }
    }
  } else if (filterId === 'clarity-dehaze') {
    const clarity = Number(params.clarity ?? 25) / 100;
    const dehaze = Number(params.dehaze ?? 15) / 100;
    const blurred = gaussianBlurData(src, w, h, 8);
    for (let i = 0; i < res.length; i += 4) {
      const lum = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      const midWeight = 1 - Math.abs(lum - 0.5) * 1.4;
      for (let c = 0; c < 3; c++) {
        let v = src[i + c] + (src[i + c] - blurred[i + c]) * clarity * 1.4 * Math.max(0.2, midWeight);
        // Dehaze deepens blacks & boosts contrast + subtle saturation
        v = (v - dehaze * 28) * (1 + dehaze * 0.26);
        res[i + c] = clamp(Math.round(v), 0, 255);
      }
    }
  } else if (filterId === 'grain' || filterId === 'noise') {
    const amount = Number(params.amount ?? 20) * 2.2;
    const mono = Boolean(params.monochrome ?? true);
    let seed = 133791;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295 - 0.5;
    };
    for (let i = 0; i < res.length; i += 4) {
      if (src[i + 3] === 0) continue;
      if (mono) {
        const n = rand() * amount;
        res[i] = clamp(Math.round(src[i] + n), 0, 255);
        res[i + 1] = clamp(Math.round(src[i + 1] + n), 0, 255);
        res[i + 2] = clamp(Math.round(src[i + 2] + n), 0, 255);
      } else {
        res[i] = clamp(Math.round(src[i] + rand() * amount), 0, 255);
        res[i + 1] = clamp(Math.round(src[i + 1] + rand() * amount), 0, 255);
        res[i + 2] = clamp(Math.round(src[i + 2] + rand() * amount), 0, 255);
      }
    }
  } else if (filterId === 'relight') {
    const lx = (Number(params.posX ?? 35) / 100) * w;
    const ly = (Number(params.posY ?? 30) / 100) * h;
    const rad = (Number(params.radius ?? 55) / 100) * Math.hypot(w, h) * 0.7;
    const intensity = Number(params.intensity ?? 50) / 100;
    const ambient = Number(params.ambient ?? 30) / 100;
    const col = hexToRgb(String(params.color ?? '#fff3d6'));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - lx, y - ly) / Math.max(1, rad);
        const light = Math.max(0, 1 - d * d);
        const shade = 1 - ambient * clamp(d, 0, 1);
        const p = (y * w + x) * 4;
        res[p] = clamp(Math.round(src[p] * shade + col.r * light * intensity * 0.65), 0, 255);
        res[p + 1] = clamp(Math.round(src[p + 1] * shade + col.g * light * intensity * 0.65), 0, 255);
        res[p + 2] = clamp(Math.round(src[p + 2] * shade + col.b * light * intensity * 0.65), 0, 255);
      }
    }
  } else if (filterId === 'hdr-toning') {
    const detail = Number(params.detail ?? 45) / 100;
    const expMult = Math.pow(2, Number(params.exposure ?? 0.1));
    const sat = Number(params.saturation ?? 20) / 100;
    const blur = gaussianBlurData(src, w, h, 10);
    for (let i = 0; i < res.length; i += 4) {
      let r = (src[i] + (src[i] - blur[i]) * detail * 1.8) * expMult;
      let g = (src[i + 1] + (src[i + 1] - blur[i + 1]) * detail * 1.8) * expMult;
      let b = (src[i + 2] + (src[i + 2] - blur[i + 2]) * detail * 1.8) * expMult;
      const avg = (r + g + b) / 3;
      r += (r - avg) * sat;
      g += (g - avg) * sat;
      b += (b - avg) * sat;
      res[i] = clamp(Math.round(r), 0, 255);
      res[i + 1] = clamp(Math.round(g), 0, 255);
      res[i + 2] = clamp(Math.round(b), 0, 255);
    }
  } else if (filterId === 'replace-color') {
    const tgt = hexToRgb(String(params.targetColor ?? '#ef4444'));
    const fuzz = Math.max(1, Number(params.fuzziness ?? 45));
    const dh = Number(params.hueShift ?? 90) / 360;
    const ds = Number(params.satShift ?? 0) / 100;
    const dl = Number(params.lightShift ?? 0) / 100;
    for (let i = 0; i < res.length; i += 4) {
      const dist = Math.hypot(src[i] - tgt.r, src[i + 1] - tgt.g, src[i + 2] - tgt.b) / 1.732;
      if (dist >= fuzz) continue;
      const weight = 1 - dist / fuzz;
      const [hh, ss, ll] = rgbToHsl(src[i], src[i + 1], src[i + 2]);
      const [nr, ng, nb] = hslToRgb(
        (hh + dh + 1) % 1,
        clamp(ss + ds * 0.6, 0, 1),
        clamp(ll + dl * 0.4, 0, 1)
      );
      res[i] = Math.round(src[i] + (nr - src[i]) * weight);
      res[i + 1] = Math.round(src[i + 1] + (ng - src[i + 1]) * weight);
      res[i + 2] = Math.round(src[i + 2] + (nb - src[i + 2]) * weight);
    }
  } else if (filterId === 'equalize') {
    const t = clamp(Number(params.strength ?? 100), 0, 100) / 100;
    const hist = new Int32Array(256);
    let count = 0;
    for (let i = 0; i < res.length; i += 4) {
      if (src[i + 3] < 10) continue;
      const lum = (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8;
      hist[lum]++;
      count++;
    }
    const cdf = new Uint8Array(256);
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      cdf[v] = count > 0 ? Math.round((acc / count) * 255) : v;
    }
    for (let i = 0; i < res.length; i += 4) {
      const lum = Math.max(1, (src[i] * 77 + src[i + 1] * 150 + src[i + 2] * 29) >> 8);
      const scale = cdf[lum] / lum;
      res[i] = clamp(Math.round(src[i] + (src[i] * scale - src[i]) * t), 0, 255);
      res[i + 1] = clamp(Math.round(src[i + 1] + (src[i + 1] * scale - src[i + 1]) * t), 0, 255);
      res[i + 2] = clamp(Math.round(src[i + 2] + (src[i + 2] * scale - src[i + 2]) * t), 0, 255);
    }
  } else if (filterId === 'gaussian-blur') {
    res.set(gaussianBlurData(src, w, h, Number(params.radius ?? 6)));
  } else if (filterId === 'motion-blur') {
    const angle = (Number(params.angle ?? 0) * Math.PI) / 180;
    const dist = Math.max(1, Math.round(Number(params.distance ?? 16)));
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const samples = Math.min(31, Math.max(3, dist));
    const half = (samples - 1) / 2;
    const step = dist / samples;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sr = 0, sg = 0, sb = 0, sa = 0;
        for (let s = 0; s < samples; s++) {
          const off = (s - half) * step;
          const sx = clamp(Math.round(x + dx * off), 0, w - 1);
          const sy = clamp(Math.round(y + dy * off), 0, h - 1);
          const idx = (sy * w + sx) * 4;
          sr += src[idx]; sg += src[idx + 1]; sb += src[idx + 2]; sa += src[idx + 3];
        }
        const p = (y * w + x) * 4;
        res[p] = (sr / samples) | 0;
        res[p + 1] = (sg / samples) | 0;
        res[p + 2] = (sb / samples) | 0;
        res[p + 3] = (sa / samples) | 0;
      }
    }
  } else if (filterId === 'radial-blur') {
    const mode = String(params.mode ?? 'spin');
    const amount = Number(params.amount ?? 12);
    const cx = (Number(params.centerX ?? 50) / 100) * w;
    const cy = (Number(params.centerY ?? 50) / 100) * h;
    const samples = 13;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        let sr = 0, sg = 0, sb = 0, sa = 0;
        for (let s = 0; s < samples; s++) {
          const f = (s / (samples - 1) - 0.5) * (amount / 100);
          let sx = x, sy = y;
          if (mode === 'spin') {
            const ang = f * 1.4;
            const c = Math.cos(ang), si = Math.sin(ang);
            sx = cx + dx * c - dy * si;
            sy = cy + dx * si + dy * c;
          } else {
            const scale = 1 - f * 0.9;
            sx = cx + dx * scale;
            sy = cy + dy * scale;
          }
          const ix = clamp(Math.round(sx), 0, w - 1);
          const iy = clamp(Math.round(sy), 0, h - 1);
          const idx = (iy * w + ix) * 4;
          sr += src[idx]; sg += src[idx + 1]; sb += src[idx + 2]; sa += src[idx + 3];
        }
        const p = (y * w + x) * 4;
        res[p] = (sr / samples) | 0;
        res[p + 1] = (sg / samples) | 0;
        res[p + 2] = (sb / samples) | 0;
        res[p + 3] = (sa / samples) | 0;
      }
    }
  } else if (filterId === 'tilt-shift') {
    const fy = (Number(params.focusY ?? 50) / 100) * h;
    const band = (Number(params.bandWidth ?? 22) / 100) * h * 0.5;
    const rad = Number(params.radius ?? 10);
    const blurred = gaussianBlurData(src, w, h, rad);
    for (let y = 0; y < h; y++) {
      const dist = Math.abs(y - fy);
      const t = clamp((dist - band) / Math.max(1, h * 0.25), 0, 1);
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        res[p] = Math.round(src[p] + (blurred[p] - src[p]) * t);
        res[p + 1] = Math.round(src[p + 1] + (blurred[p + 1] - src[p + 1]) * t);
        res[p + 2] = Math.round(src[p + 2] + (blurred[p + 2] - src[p + 2]) * t);
      }
    }
  } else if (filterId === 'iris-blur') {
    const cx = (Number(params.centerX ?? 50) / 100) * w;
    const cy = (Number(params.centerY ?? 50) / 100) * h;
    const innerR = (Number(params.innerR ?? 28) / 100) * Math.min(w, h) * 0.7;
    const rad = Number(params.radius ?? 10);
    const blurred = gaussianBlurData(src, w, h, rad);
    const feather = Math.max(20, Math.min(w, h) * 0.24);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const t = clamp((d - innerR) / feather, 0, 1);
        const p = (y * w + x) * 4;
        res[p] = Math.round(src[p] + (blurred[p] - src[p]) * t);
        res[p + 1] = Math.round(src[p + 1] + (blurred[p + 1] - src[p + 1]) * t);
        res[p + 2] = Math.round(src[p + 2] + (blurred[p + 2] - src[p + 2]) * t);
      }
    }
  } else if (filterId === 'surface-blur' || filterId === 'reduce-noise') {
    const r = filterId === 'surface-blur' ? Math.min(6, Math.round(Number(params.radius ?? 4))) : Math.min(5, Math.ceil(Number(params.strength ?? 4) / 2));
    const thr = filterId === 'surface-blur' ? Number(params.threshold ?? 28) : 100 - Number(params.preserve ?? 60);
    const thrSq = thr * thr * 3;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        const cr = src[p], cg = src[p + 1], cb = src[p + 2];
        let sr = cr, sg = cg, sb = cb, weight = 1;
        for (let dy = -r; dy <= r; dy += Math.max(1, Math.floor(r / 2))) {
          const ny = clamp(y + dy, 0, h - 1);
          for (let dx = -r; dx <= r; dx += Math.max(1, Math.floor(r / 2))) {
            const nx = clamp(x + dx, 0, w - 1);
            const idx = (ny * w + nx) * 4;
            const dr = src[idx] - cr, dg = src[idx + 1] - cg, db = src[idx + 2] - cb;
            const distSq = dr * dr + dg * dg + db * db;
            if (distSq < thrSq) {
              const wt = 1 - distSq / thrSq;
              sr += src[idx] * wt; sg += src[idx + 1] * wt; sb += src[idx + 2] * wt;
              weight += wt;
            }
          }
        }
        res[p] = (sr / weight) | 0;
        res[p + 1] = (sg / weight) | 0;
        res[p + 2] = (sb / weight) | 0;
      }
    }
  } else if (filterId === 'sharpen') {
    const amount = Number(params.amount ?? 110) / 100;
    const radius = Number(params.radius ?? 2);
    const thr = Number(params.threshold ?? 0);
    const blurred = gaussianBlurData(src, w, h, radius);
    for (let i = 0; i < res.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const diff = src[i + c] - blurred[i + c];
        if (Math.abs(diff) >= thr) {
          res[i + c] = clamp(Math.round(src[i + c] + diff * amount), 0, 255);
        }
      }
    }
  } else if (filterId === 'high-pass') {
    const radius = Number(params.radius ?? 4);
    const blurred = gaussianBlurData(src, w, h, radius);
    for (let i = 0; i < res.length; i += 4) {
      res[i] = clamp(Math.round(128 + (src[i] - blurred[i])), 0, 255);
      res[i + 1] = clamp(Math.round(128 + (src[i + 1] - blurred[i + 1])), 0, 255);
      res[i + 2] = clamp(Math.round(128 + (src[i + 2] - blurred[i + 2])), 0, 255);
    }
  } else if (filterId === 'pinch' || filterId === 'spherize') {
    const amt = Number(params.amount ?? 50) / 100;
    const cx = w / 2, cy = h / 2;
    const rx = w / 2, ry = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const r = Math.hypot(nx, ny);
        const p = (y * w + x) * 4;
        if (r >= 1 || r === 0) continue;
        let factor = 1;
        if (filterId === 'pinch') {
          factor = Math.pow(Math.sin((Math.PI * r) / 2), -amt);
        } else {
          const z = Math.sqrt(Math.max(0, 1 - r * r));
          const mapped = (1 - Math.atan2(r, z) / (Math.PI / 2)) * (-amt) + 1;
          factor = mapped;
        }
        sampleBilinear(src, w, h, cx + nx * factor * rx, cy + ny * factor * ry, res, p);
      }
    }
  } else if (filterId === 'twirl') {
    const maxAng = (Number(params.angle ?? 90) * Math.PI) / 180;
    const maxR = (Number(params.radius ?? 60) / 100) * Math.min(w, h) * 0.55;
    const cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx, dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d >= maxR) continue;
        const t = 1 - d / maxR;
        const ang = Math.atan2(dy, dx) + maxAng * t * t;
        sampleBilinear(src, w, h, cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'ripple') {
    const amp = Number(params.amplitude ?? 10);
    const wl = Math.max(4, Number(params.wavelength ?? 48));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x + Math.sin((y / wl) * Math.PI * 2) * amp;
        const sy = y + Math.cos((x / wl) * Math.PI * 2) * amp * 0.5;
        sampleBilinear(src, w, h, sx, sy, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'wave') {
    const ax = Number(params.ampX ?? 12);
    const ay = Number(params.ampY ?? 8);
    const freq = Number(params.freq ?? 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x + Math.sin((y / h) * Math.PI * 2 * freq) * ax;
        const sy = y + Math.sin((x / w) * Math.PI * 2 * freq) * ay;
        sampleBilinear(src, w, h, sx, sy, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'polar-coords') {
    const mode = String(params.mode ?? 'rect-to-polar');
    const cx = w / 2, cy = h / 2;
    const maxR = Math.min(w, h) / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sx = x, sy = y;
        if (mode === 'rect-to-polar') {
          const dx = x - cx, dy = y - cy;
          const r = Math.hypot(dx, dy) / maxR;
          const theta = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
          sx = theta * (w - 1);
          sy = clamp(r, 0, 1) * (h - 1);
        } else {
          const theta = (x / w) * Math.PI * 2 - Math.PI;
          const r = (y / h) * maxR;
          sx = cx + Math.cos(theta) * r;
          sy = cy + Math.sin(theta) * r;
        }
        sampleBilinear(src, w, h, sx, sy, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'shear') {
    const amt = Number(params.amount ?? 40);
    for (let y = 0; y < h; y++) {
      const shift = Math.sin((y / h) * Math.PI) * amt;
      for (let x = 0; x < w; x++) {
        sampleBilinear(src, w, h, x - shift, y, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'zigzag') {
    const amt = Number(params.amount ?? 14);
    const ridges = Number(params.ridges ?? 6);
    const cx = w / 2, cy = h / 2;
    const maxR = Math.hypot(cx, cy);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx, dy = y - cy;
        const d = Math.hypot(dx, dy);
        if (d < 1) continue;
        const disp = Math.sin((d / maxR) * Math.PI * 2 * ridges) * amt * (1 - d / maxR);
        sampleBilinear(src, w, h, x + (dx / d) * disp, y + (dy / d) * disp, res, (y * w + x) * 4);
      }
    }
  } else if (filterId === 'median') {
    const r = clamp(Math.round(Number(params.radius ?? 2)), 1, 4);
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        rs.length = 0; gs.length = 0; bs.length = 0;
        for (let dy = -r; dy <= r; dy++) {
          const ny = clamp(y + dy, 0, h - 1);
          for (let dx = -r; dx <= r; dx++) {
            const idx = (ny * w + clamp(x + dx, 0, w - 1)) * 4;
            rs.push(src[idx]); gs.push(src[idx + 1]); bs.push(src[idx + 2]);
          }
        }
        rs.sort((a, b) => a - b);
        gs.sort((a, b) => a - b);
        bs.sort((a, b) => a - b);
        const mid = rs.length >> 1;
        const p = (y * w + x) * 4;
        res[p] = rs[mid]; res[p + 1] = gs[mid]; res[p + 2] = bs[mid];
      }
    }
  } else if (filterId === 'pixelate') {
    const size = Math.max(2, Math.round(Number(params.size ?? 10)));
    for (let by = 0; by < h; by += size) {
      for (let bx = 0; bx < w; bx += size) {
        let sr = 0, sg = 0, sb = 0, sa = 0, count = 0;
        const maxY = Math.min(h, by + size), maxX = Math.min(w, bx + size);
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const idx = (y * w + x) * 4;
            sr += src[idx]; sg += src[idx + 1]; sb += src[idx + 2]; sa += src[idx + 3];
            count++;
          }
        }
        const ar = (sr / count) | 0, ag = (sg / count) | 0, ab = (sb / count) | 0, aa = (sa / count) | 0;
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const idx = (y * w + x) * 4;
            res[idx] = ar; res[idx + 1] = ag; res[idx + 2] = ab; res[idx + 3] = aa;
          }
        }
      }
    }
  } else if (filterId === 'crystallize') {
    const cell = Math.max(6, Math.round(Number(params.cellSize ?? 18)));
    const gxCount = Math.ceil(w / cell) + 2;
    const gyCount = Math.ceil(h / cell) + 2;
    const ptsX = new Float32Array(gxCount * gyCount);
    const ptsY = new Float32Array(gxCount * gyCount);
    let seed = 8821;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967295; };
    for (let gy = 0; gy < gyCount; gy++) {
      for (let gx = 0; gx < gxCount; gx++) {
        const i = gy * gxCount + gx;
        ptsX[i] = clamp((gx - 0.5 + rand() * 0.85) * cell, 0, w - 1);
        ptsY[i] = clamp((gy - 0.5 + rand() * 0.85) * cell, 0, h - 1);
      }
    }
    for (let y = 0; y < h; y++) {
      const cy = Math.floor(y / cell) + 1;
      for (let x = 0; x < w; x++) {
        const cx = Math.floor(x / cell) + 1;
        let bestD = 1e12, bestX = x, bestY = y;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = clamp(cx + dx, 0, gxCount - 1);
            const ny = clamp(cy + dy, 0, gyCount - 1);
            const idx = ny * gxCount + nx;
            const ddx = x - ptsX[idx], ddy = y - ptsY[idx];
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < bestD) { bestD = d2; bestX = ptsX[idx]; bestY = ptsY[idx]; }
          }
        }
        const sp = (Math.round(bestY) * w + Math.round(bestX)) * 4;
        const p = (y * w + x) * 4;
        res[p] = src[sp]; res[p + 1] = src[sp + 1]; res[p + 2] = src[sp + 2]; res[p + 3] = src[sp + 3];
      }
    }
  } else if (filterId === 'clouds') {
    const scale = Math.max(8, Number(params.scale ?? 65));
    const c1 = hexToRgb(String(params.color1 ?? '#1e3a8a'));
    const c2 = hexToRgb(String(params.color2 ?? '#ffffff'));
    const hash = (ix: number, iy: number) => {
      let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
      n = (n ^ (n >>> 13)) * 1274126177;
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x: number, y: number) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy), b = hash(ix + 1, iy);
      const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
      return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let f = 0, amp = 0.5, freq = 1 / scale;
        for (let o = 0; o < 4; o++) {
          f += vnoise(x * freq, y * freq) * amp;
          freq *= 2; amp *= 0.5;
        }
        const t = clamp((f - 0.15) * 1.4, 0, 1);
        const p = (y * w + x) * 4;
        res[p] = Math.round(c1.r + (c2.r - c1.r) * t);
        res[p + 1] = Math.round(c1.g + (c2.g - c1.g) * t);
        res[p + 2] = Math.round(c1.b + (c2.b - c1.b) * t);
        res[p + 3] = 255;
      }
    }
  } else if (filterId === 'fibers') {
    const variance = Number(params.variance ?? 14);
    const c1 = hexToRgb(String(params.color1 ?? '#27272a'));
    const c2 = hexToRgb(String(params.color2 ?? '#e4e4e7'));
    let seed = 31337;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967295; };
    const colBase = new Float32Array(w);
    for (let x = 0; x < w; x++) colBase[x] = rand();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wave = Math.sin(y * 0.06 + colBase[x] * variance) * 0.5 + 0.5;
        const t = clamp(colBase[x] * 0.65 + wave * 0.35, 0, 1);
        const p = (y * w + x) * 4;
        res[p] = Math.round(c1.r + (c2.r - c1.r) * t);
        res[p + 1] = Math.round(c1.g + (c2.g - c1.g) * t);
        res[p + 2] = Math.round(c1.b + (c2.b - c1.b) * t);
        res[p + 3] = 255;
      }
    }
  } else if (filterId === 'wind') {
    const len = Math.max(2, Math.round(Number(params.length ?? 14)));
    const dir = String(params.direction ?? 'right') === 'right' ? 1 : -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        let maxR = src[p], maxG = src[p + 1], maxB = src[p + 2];
        for (let k = 1; k <= len; k++) {
          const sx = clamp(x - dir * k, 0, w - 1);
          const idx = (y * w + sx) * 4;
          const fade = 1 - k / (len + 1);
          maxR = Math.max(maxR, src[idx] * fade);
          maxG = Math.max(maxG, src[idx + 1] * fade);
          maxB = Math.max(maxB, src[idx + 2] * fade);
        }
        res[p] = maxR | 0; res[p + 1] = maxG | 0; res[p + 2] = maxB | 0;
      }
    }
  } else if (filterId === 'oil-paint') {
    const r = clamp(Math.round(Number(params.radius ?? 3)), 1, 5);
    // Kuwahara 4-quadrant variance-minimizing painterly filter!
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let bestVar = 1e12, bestR = 0, bestG = 0, bestB = 0;
        const quads: [number, number, number, number][] = [
          [-r, 0, -r, 0], [0, r, -r, 0], [-r, 0, 0, r], [0, r, 0, r],
        ];
        for (const [x0, x1, y0, y1] of quads) {
          let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, cnt = 0;
          for (let dy = y0; dy <= y1; dy++) {
            const ny = clamp(y + dy, 0, h - 1);
            for (let dx = x0; dx <= x1; dx++) {
              const idx = (ny * w + clamp(x + dx, 0, w - 1)) * 4;
              const pr = src[idx], pg = src[idx + 1], pb = src[idx + 2];
              const lum = pr * 0.299 + pg * 0.587 + pb * 0.114;
              sr += pr; sg += pg; sb += pb; sl += lum; sl2 += lum * lum; cnt++;
            }
          }
          const meanL = sl / cnt;
          const variance = sl2 / cnt - meanL * meanL;
          if (variance < bestVar) {
            bestVar = variance;
            bestR = sr / cnt; bestG = sg / cnt; bestB = sb / cnt;
          }
        }
        const p = (y * w + x) * 4;
        res[p] = bestR | 0; res[p + 1] = bestG | 0; res[p + 2] = bestB | 0;
      }
    }
  } else if (filterId === 'emboss') {
    const depth = Number(params.strength ?? 3);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const tl = ((y - 1) * w + (x - 1)) * 4;
        const br = ((y + 1) * w + (x + 1)) * 4;
        const p = (y * w + x) * 4;
        res[p] = clamp(Math.round(128 + (src[br] - src[tl]) * depth), 0, 255);
        res[p + 1] = clamp(Math.round(128 + (src[br + 1] - src[tl + 1]) * depth), 0, 255);
        res[p + 2] = clamp(Math.round(128 + (src[br + 2] - src[tl + 2]) * depth), 0, 255);
      }
    }
  } else if (filterId === 'edge-detect') {
    const sens = Number(params.sensitivity ?? 1.2);
    const lum = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      lum[i] = src[p] * 0.299 + src[p + 1] * 0.587 + src[p + 2] * 0.114;
    }
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const gx = -lum[(y - 1) * w + (x - 1)] + lum[(y - 1) * w + (x + 1)] - 2 * lum[y * w + (x - 1)] + 2 * lum[y * w + (x + 1)] - lum[(y + 1) * w + (x - 1)] + lum[(y + 1) * w + (x + 1)];
        const gy = -lum[(y - 1) * w + (x - 1)] - 2 * lum[(y - 1) * w + x] - lum[(y - 1) * w + (x + 1)] + lum[(y + 1) * w + (x - 1)] + 2 * lum[(y + 1) * w + x] + lum[(y + 1) * w + (x + 1)];
        const mag = clamp(Math.round(Math.hypot(gx, gy) * sens * 0.5), 0, 255);
        const p = (y * w + x) * 4;
        res[p] = res[p + 1] = res[p + 2] = mag;
      }
    }
  } else if (filterId === 'chromatic') {
    const shift = Math.round(Number(params.shift ?? 6));
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const p = (row + x) * 4;
        res[p] = src[(row + clamp(x + shift, 0, w - 1)) * 4];
        res[p + 1] = src[p + 1];
        res[p + 2] = src[(row + clamp(x - shift, 0, w - 1)) * 4 + 2];
      }
    }
  } else if (filterId === 'vignette') {
    const strength = clamp(Number(params.strength ?? 55), 0, 100) / 100;
    const innerR = clamp(Number(params.radius ?? 55), 5, 98) / 100;
    const cx = w / 2, cy = h / 2, maxDist = Math.hypot(cx, cy);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, y - cy) / maxDist;
        if (d <= innerR) continue;
        const t = clamp((d - innerR) / (1 - innerR), 0, 1);
        const factor = 1 - t * t * strength;
        const p = (y * w + x) * 4;
        res[p] = Math.round(src[p] * factor);
        res[p + 1] = Math.round(src[p + 1] * factor);
        res[p + 2] = Math.round(src[p + 2] * factor);
      }
    }
  } else if (filterId === 'glow') {
    const radius = Number(params.radius ?? 8);
    const intensity = clamp(Number(params.intensity ?? 45), 0, 100) / 100;
    const blurred = gaussianBlurData(src, w, h, radius);
    for (let i = 0; i < res.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const s = src[i + c] / 255;
        const b = (blurred[i + c] / 255) * intensity;
        res[i + c] = clamp(Math.round((1 - (1 - s) * (1 - b)) * 255), 0, 255);
      }
    }
  } else if (filterId === 'chroma-key') {
    const key = hexToRgb(String(params.color ?? '#00ff00'));
    const tol = Number(params.tolerance ?? 38);
    const soft = Number(params.softness ?? 12);
    for (let i = 0; i < res.length; i += 4) {
      const dist = Math.hypot(src[i] - key.r, src[i + 1] - key.g, src[i + 2] - key.b) / 1.732;
      if (dist <= tol) res[i + 3] = 0;
      else if (soft > 0 && dist < tol + soft) res[i + 3] = Math.round(src[i + 3] * ((dist - tol) / soft));
    }
  } else if (isPluginFilterId(filterId)) {
    applyPluginFilter(filterId, sourceCanvas, src, res, w, h, params, selection, gaussianBlurData);
  }

  // Respect selection mask if active
  if (selection) {
    const mask = selection.data;
    for (let i = 0; i < total; i++) {
      const m = mask[i];
      if (m === 255) continue;
      const p = i * 4;
      if (m === 0) {
        res[p] = src[p]; res[p + 1] = src[p + 1]; res[p + 2] = src[p + 2]; res[p + 3] = src[p + 3];
      } else {
        const t = m / 255, it = 1 - t;
        res[p] = Math.round(src[p] * it + res[p] * t);
        res[p + 1] = Math.round(src[p + 1] * it + res[p + 1] * t);
        res[p + 2] = Math.round(src[p + 2] * it + res[p + 2] * t);
        res[p + 3] = Math.round(src[p + 3] * it + res[p + 3] * t);
      }
    }
  }

  outCtx.putImageData(new ImageData(res, w, h), 0, 0);
  return out;
}

// ---------------- Full Camera Raw Filter Pipeline ----------------
export interface CameraRawParams {
  temperature: number; // -100..100
  tint: number; // -100..100
  exposure: number; // -3..3
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  clarity: number; // -100..100
  dehaze: number; // -100..100
  vibrance: number; // -100..100
  saturation: number; // -100..100
  shadowHue: number; // 0..360
  shadowSat: number; // 0..100
  highlightHue: number; // 0..360
  highlightSat: number; // 0..100
  vignette: number; // -100..100
  grain: number; // 0..100
  chromatic: number; // 0..15
}

export const DEFAULT_CAMERA_RAW: CameraRawParams = {
  temperature: 0,
  tint: 0,
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  clarity: 0,
  dehaze: 0,
  vibrance: 0,
  saturation: 0,
  shadowHue: 215,
  shadowSat: 0,
  highlightHue: 40,
  highlightSat: 0,
  vignette: 0,
  grain: 0,
  chromatic: 0,
};

export function renderCameraRaw(
  sourceCanvas: HTMLCanvasElement,
  p: CameraRawParams
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const srcImg = sourceCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const res = new Uint8ClampedArray(src);

  const blur = p.clarity !== 0 ? gaussianBlurData(src, w, h, 8) : null;
  const expMult = Math.pow(2, p.exposure);
  const ctFactor = (259 * (p.contrast * 2.55 + 255)) / (255 * (259 - p.contrast * 2.55));
  const [shR, shG, shB] = hslToRgb(p.shadowHue / 360, 0.7, 0.5);
  const [hiR, hiG, hiB] = hslToRgb(p.highlightHue / 360, 0.7, 0.5);
  const shAmt = p.shadowSat / 100;
  const hiAmt = p.highlightSat / 100;
  const cx = w / 2, cy = h / 2, maxD = Math.hypot(cx, cy);
  const caShift = Math.round(p.chromatic);

  let seed = 77331;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967295 - 0.5; };

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = (row + x) * 4;
      let r = caShift > 0 ? src[(row + clamp(x + caShift, 0, w - 1)) * 4] : src[i];
      let g = src[i + 1];
      let b = caShift > 0 ? src[(row + clamp(x - caShift, 0, w - 1)) * 4 + 2] : src[i + 2];

      // 1. White balance
      r += p.temperature * 0.85 + p.tint * 0.35;
      g -= p.tint * 0.7;
      b -= p.temperature * 0.85 - p.tint * 0.35;

      // 2. Exposure & Blacks/Whites
      r = r * expMult + p.blacks * 0.45;
      g = g * expMult + p.blacks * 0.45;
      b = b * expMult + p.blacks * 0.45;

      // 3. Clarity
      if (blur) {
        const cAmt = (p.clarity / 100) * 1.1;
        r += (src[i] - blur[i]) * cAmt;
        g += (src[i + 1] - blur[i + 1]) * cAmt;
        b += (src[i + 2] - blur[i + 2]) * cAmt;
      }

      // 4. Highlights & Shadows & Whites
      const lum = clamp((r * 0.299 + g * 0.587 + b * 0.114) / 255, 0, 1);
      const toneShift =
        (p.shadows / 100) * 75 * (1 - lum) * (1 - lum) +
        (p.highlights / 100) * 75 * lum * lum +
        (p.whites / 100) * 55 * Math.pow(lum, 3);
      r += toneShift; g += toneShift; b += toneShift;

      // 5. Contrast & Dehaze
      const dh = p.dehaze / 100;
      r = (ctFactor * (r - 128) + 128 - dh * 24) * (1 + dh * 0.22);
      g = (ctFactor * (g - 128) + 128 - dh * 24) * (1 + dh * 0.22);
      b = (ctFactor * (b - 128) + 128 - dh * 24) * (1 + dh * 0.22);

      // 6. Vibrance & Saturation
      const avg = (r + g + b) / 3;
      const mx = Math.max(r, g, b);
      const curSat = mx > 0 ? (mx - Math.min(r, g, b)) / mx : 0;
      const sAmt = p.saturation / 100 + (p.vibrance / 100) * (1 - curSat * 0.72);
      r += (r - avg) * sAmt;
      g += (g - avg) * sAmt;
      b += (b - avg) * sAmt;

      // 7. Split Toning / Color Grading (Shadows & Highlights)
      if (shAmt > 0) {
        const wSh = (1 - lum) * shAmt * 0.35;
        r += (shR - 128) * wSh; g += (shG - 128) * wSh; b += (shB - 128) * wSh;
      }
      if (hiAmt > 0) {
        const wHi = lum * hiAmt * 0.35;
        r += (hiR - 128) * wHi; g += (hiG - 128) * wHi; b += (hiB - 128) * wHi;
      }

      // 8. Vignette
      if (p.vignette !== 0) {
        const d = Math.hypot(x - cx, y - cy) / maxD;
        const vFactor = 1 + (p.vignette / 100) * Math.pow(clamp((d - 0.35) / 0.65, 0, 1), 2);
        r *= vFactor; g *= vFactor; b *= vFactor;
      }

      // 9. Grain
      if (p.grain > 0 && src[i + 3] > 0) {
        const n = rand() * p.grain * 1.4;
        r += n; g += n; b += n;
      }

      res[i] = clamp(Math.round(r), 0, 255);
      res[i + 1] = clamp(Math.round(g), 0, 255);
      res[i + 2] = clamp(Math.round(b), 0, 255);
    }
  }

  out.getContext('2d')!.putImageData(new ImageData(res, w, h), 0, 0);
  return out;
}
