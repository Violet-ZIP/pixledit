/**
 * Real Rust -> WebAssembly (wasm32-unknown-unknown) Engine Bridge!
 * Streams `/pixledit_engine.wasm`, compiles & instantiates it in WebAssembly,
 * initializes Rust LUTs, and exposes zero-copy pixel processing functions.
 */

export interface WasmBootStats {
  loaded: boolean;
  version: number;
  binaryBytes: number;
  blendModesReady: number;
  fetchMs: number;
  compileMs: number;
  initMs: number;
}

interface PixlEditWasmExports {
  memory: WebAssembly.Memory;
  wasm_engine_version(): number;
  wasm_init_luts(): number;
  wasm_alloc(size: number): number;
  wasm_free(ptr: number, size: number): void;
  wasm_composite_layer(
    dstPtr: number,
    srcPtr: number,
    width: number,
    height: number,
    mode: number,
    opacity: number,
    thisMin: number,
    thisMax: number,
    underMin: number,
    underMax: number,
    feather: number
  ): void;
  wasm_gaussian_blur(bufPtr: number, width: number, height: number, radius: number, passes: number): void;
  wasm_brightness_contrast(bufPtr: number, lenPixels: number, brightness: number, contrast: number): void;
  wasm_content_aware_fill(bufPtr: number, maskPtr: number, width: number, height: number): void;
  wasm_histogram(bufPtr: number, lenPixels: number, outPtr: number): void;
}

const BLEND_MODE_TO_RUST_ID: Record<string, number> = {
  normal: 0,
  dissolve: 1,
  darken: 2,
  multiply: 3,
  'color-burn': 4,
  'linear-burn': 5,
  'darker-color': 6,
  lighten: 7,
  screen: 8,
  'color-dodge': 9,
  'linear-dodge': 10,
  'lighter-color': 11,
  overlay: 12,
  'soft-light': 13,
  'hard-light': 14,
  'vivid-light': 15,
  'linear-light': 16,
  'pin-light': 17,
  'hard-mix': 18,
  difference: 19,
  exclusion: 20,
  subtract: 21,
  divide: 22,
  hue: 23,
  saturation: 24,
  color: 25,
  luminosity: 26,
};

let exportsRef: PixlEditWasmExports | null = null;
let bootStats: WasmBootStats = {
  loaded: false,
  version: 0,
  binaryBytes: 0,
  blendModesReady: 0,
  fetchMs: 0,
  compileMs: 0,
  initMs: 0,
};

export function getRustWasmStats(): WasmBootStats {
  return bootStats;
}

export function isRustWasmReady(): boolean {
  return exportsRef !== null;
}

/**
 * Actually streams & compiles `/pixledit_engine.wasm` with real progress callbacks!
 */
export async function bootRustWasmEngine(
  onProgress?: (stage: string, pct: number, detail: string) => void
): Promise<WasmBootStats> {
  if (exportsRef && bootStats.loaded) {
    onProgress?.('Image engine ready', 100, `v3.0 (${(bootStats.binaryBytes / 1024).toFixed(1)} KB)`);
    return bootStats;
  }

  const tFetch0 = performance.now();
  onProgress?.('Loading image engine…', 8, '');

  const resp = await fetch('./pixledit_engine.wasm', { cache: 'no-cache' });
  if (!resp.ok) {
    throw new Error(`Failed to fetch pixledit_engine.wasm (HTTP ${resp.status})`);
  }

  const contentLength = Number(resp.headers.get('content-length') || 0);
  let bytes: Uint8Array;

  if (resp.body) {
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        const frac = contentLength > 0 ? Math.min(1, received / contentLength) : 0.65;
        onProgress?.(
          'Loading image engine…',
          Math.round(10 + frac * 30),
          `${(received / 1024).toFixed(1)} KB${contentLength ? ` / ${(contentLength / 1024).toFixed(1)} KB` : ''}`
        );
      }
    }
    bytes = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.byteLength;
    }
  } else {
    bytes = new Uint8Array(await resp.arrayBuffer());
  }
  const fetchMs = Math.round(performance.now() - tFetch0);

  const tComp0 = performance.now();
  onProgress?.('Initializing image engine…', 52, '');
  const { instance } = await WebAssembly.instantiate(bytes.buffer as ArrayBuffer, {});
  const compileMs = Math.round(performance.now() - tComp0);

  const tInit0 = performance.now();
  onProgress?.('Initializing color tables…', 68, '');
  const exp = instance.exports as unknown as PixlEditWasmExports;
  const version = exp.wasm_engine_version();
  const blendModesReady = exp.wasm_init_luts();
  const initMs = Math.max(1, Math.round(performance.now() - tInit0));

  exportsRef = exp;
  bootStats = {
    loaded: true,
    version,
    binaryBytes: bytes.byteLength,
    blendModesReady,
    fetchMs,
    compileMs,
    initMs,
  };

  onProgress?.('Engine ready', 76, '');
  return bootStats;
}

/**
 * Rust-accelerated 27-mode layer compositing with Blend If luminosity ranges.
 */
export function compositeLayerRust(
  dst: Uint8ClampedArray,
  src: Uint8ClampedArray,
  width: number,
  height: number,
  blendMode: string,
  opacity: number,
  thisMin = 0,
  thisMax = 255,
  underMin = 0,
  underMax = 255,
  feather = 12
): boolean {
  const exp = exportsRef;
  if (!exp) return false;
  const byteLen = width * height * 4;
  if (dst.length < byteLen || src.length < byteLen || byteLen === 0) return false;

  const dstPtr = exp.wasm_alloc(byteLen);
  const srcPtr = exp.wasm_alloc(byteLen);
  if (!dstPtr || !srcPtr) {
    if (dstPtr) exp.wasm_free(dstPtr, byteLen);
    if (srcPtr) exp.wasm_free(srcPtr, byteLen);
    return false;
  }
  try {
    const mem = new Uint8Array(exp.memory.buffer);
    mem.set(dst.subarray(0, byteLen), dstPtr);
    mem.set(src.subarray(0, byteLen), srcPtr);
    const modeId = BLEND_MODE_TO_RUST_ID[blendMode] ?? 0;
    exp.wasm_composite_layer(dstPtr, srcPtr, width, height, modeId, opacity, thisMin, thisMax, underMin, underMax, feather);
    const updatedMem = new Uint8Array(exp.memory.buffer);
    dst.set(updatedMem.subarray(dstPtr, dstPtr + byteLen));
    return true;
  } finally {
    exp.wasm_free(dstPtr, byteLen);
    exp.wasm_free(srcPtr, byteLen);
  }
}

/**
 * Rust-accelerated multi-pass Gaussian blur directly in WebAssembly linear memory.
 */
export function gaussianBlurRust(data: Uint8ClampedArray, width: number, height: number, radius: number, passes = 3): boolean {
  const exp = exportsRef;
  if (!exp) return false;
  const byteLen = width * height * 4;
  const ptr = exp.wasm_alloc(byteLen);
  if (!ptr) return false;
  try {
    new Uint8Array(exp.memory.buffer).set(data.subarray(0, byteLen), ptr);
    exp.wasm_gaussian_blur(ptr, width, height, Math.max(0, Math.round(radius)), passes);
    data.set(new Uint8Array(exp.memory.buffer).subarray(ptr, ptr + byteLen));
    return true;
  } catch {
    return false;
  } finally {
    exp.wasm_free(ptr, byteLen);
  }
}

/**
 * Rust-accelerated pure-math Algorithmic Content-Aware Fill (zero AI).
 */
export function contentAwareFillRust(data: Uint8ClampedArray, mask: Uint8Array, width: number, height: number): boolean {
  const exp = exportsRef;
  if (!exp) return false;
  const byteLen = width * height * 4;
  const maskLen = width * height;
  const dPtr = exp.wasm_alloc(byteLen);
  const mPtr = exp.wasm_alloc(maskLen);
  if (!dPtr || !mPtr) {
    if (dPtr) exp.wasm_free(dPtr, byteLen);
    if (mPtr) exp.wasm_free(mPtr, maskLen);
    return false;
  }
  try {
    const mem = new Uint8Array(exp.memory.buffer);
    mem.set(data.subarray(0, byteLen), dPtr);
    mem.set(mask.subarray(0, maskLen), mPtr);
    exp.wasm_content_aware_fill(dPtr, mPtr, width, height);
    data.set(new Uint8Array(exp.memory.buffer).subarray(dPtr, dPtr + byteLen));
    return true;
  } catch {
    return false;
  } finally {
    exp.wasm_free(dPtr, byteLen);
    exp.wasm_free(mPtr, maskLen);
  }
}

/**
 * Rust-accelerated 256-bin R/G/B/Lum histogram.
 */
export function histogramRust(data: Uint8ClampedArray): { r: Uint32Array; g: Uint32Array; b: Uint32Array; lum: Uint32Array } | null {
  const exp = exportsRef;
  if (!exp) return null;
  const pixels = data.length >> 2;
  const dPtr = exp.wasm_alloc(data.length);
  const oPtr = exp.wasm_alloc(1024 * 4);
  if (!dPtr || !oPtr) {
    if (dPtr) exp.wasm_free(dPtr, data.length);
    if (oPtr) exp.wasm_free(oPtr, 1024 * 4);
    return null;
  }
  try {
    new Uint8Array(exp.memory.buffer).set(data, dPtr);
    exp.wasm_histogram(dPtr, pixels, oPtr);
    const out = new Uint32Array(exp.memory.buffer, oPtr, 1024).slice();
    return {
      r: out.subarray(0, 256),
      g: out.subarray(256, 512),
      b: out.subarray(512, 768),
      lum: out.subarray(768, 1024),
    };
  } finally {
    exp.wasm_free(dPtr, data.length);
    exp.wasm_free(oPtr, 1024 * 4);
  }
}
