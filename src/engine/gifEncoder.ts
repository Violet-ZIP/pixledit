// ============================================================================
// Pure-JS Animated GIF89a Encoder (Zero External Dependencies!)
// Encodes multi-frame canvas animations into real, playable looping .gif files.
// ============================================================================

export interface GifFrameInput {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

// Fast 6×6×6 Web-Safe + 40 Grayscale 256-color palette (deterministic & crisp)
function buildPalette(): Uint8Array {
  const pal = new Uint8Array(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        pal[idx++] = Math.round(r * 51);
        pal[idx++] = Math.round(g * 51);
        pal[idx++] = Math.round(b * 51);
      }
    }
  }
  // Remaining 40 slots = fine grayscale ramp
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i / 39) * 255);
    pal[idx++] = v;
    pal[idx++] = v;
    pal[idx++] = v;
  }
  return pal;
}

function quantizeFrame(img: ImageData): Uint8Array {
  const px = img.data;
  const out = new Uint8Array(img.width * img.height);
  for (let i = 0; i < out.length; i++) {
    const p = i * 4;
    const a = px[p + 3];
    if (a < 16) {
      out[i] = 215; // white fallback
      continue;
    }
    const r = px[p], g = px[p + 1], b = px[p + 2];
    // If near gray, use fine grayscale ramp for smooth gradients
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (spread < 12) {
      const lum = (r + g + b) / 3;
      out[i] = 216 + Math.min(39, Math.round((lum / 255) * 39));
    } else {
      const ri = Math.round((r / 255) * 5);
      const gi = Math.round((g / 255) * 5);
      const bi = Math.round((b / 255) * 5);
      out[i] = ri * 36 + gi * 6 + bi;
    }
  }
  return out;
}

function lzwEncode(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const bytes: number[] = [];
  let bitBuf = 0;
  let bitCnt = 0;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let dict = new Map<number, number>();

  const emit = (code: number) => {
    bitBuf |= code << bitCnt;
    bitCnt += codeSize;
    while (bitCnt >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCnt -= 8;
    }
  };

  emit(clearCode);
  let prefix = indices[0] ?? 0;

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode);
        dict.clear();
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
      }
      prefix = k;
    }
  }
  emit(prefix);
  emit(eoiCode);
  if (bitCnt > 0) bytes.push(bitBuf & 0xff);

  // Pack into GIF sub-blocks (max 255 bytes each)
  const packed: number[] = [minCodeSize];
  for (let i = 0; i < bytes.length; i += 255) {
    const slice = bytes.slice(i, i + 255);
    packed.push(slice.length, ...slice);
  }
  packed.push(0); // block terminator
  return new Uint8Array(packed);
}

export function encodeAnimatedGif(frames: GifFrameInput[], loopCount = 0): Blob {
  if (frames.length === 0) throw new Error('No frames to encode');
  const width = frames[0].canvas.width;
  const height = frames[0].canvas.height;
  const pal = buildPalette();

  const chunks: Uint8Array[] = [];
  const pushBytes = (arr: number[]) => chunks.push(new Uint8Array(arr));

  // Header GIF89a
  pushBytes([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  // Logical Screen Descriptor (Global Color Table 256 colors)
  pushBytes([
    width & 0xff, (width >> 8) & 0xff,
    height & 0xff, (height >> 8) & 0xff,
    0xf7, // Global Color Table flag=1, color res=7, size=7 (256)
    0,    // bg index
    0,    // pixel aspect
  ]);
  chunks.push(pal);

  // NETSCAPE2.0 Looping Extension
  pushBytes([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01,
    loopCount & 0xff, (loopCount >> 8) & 0xff,
    0x00,
  ]);

  for (const frame of frames) {
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));
    // Graphic Control Extension
    pushBytes([
      0x21, 0xf9, 0x04,
      0x04, // dispose = do not dispose
      delayCs & 0xff, (delayCs >> 8) & 0xff,
      0x00,
      0x00,
    ]);
    // Image Descriptor
    pushBytes([
      0x2c,
      0, 0, 0, 0,
      width & 0xff, (width >> 8) & 0xff,
      height & 0xff, (height >> 8) & 0xff,
      0x00,
    ]);

    const img = frame.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height);
    const indices = quantizeFrame(img);
    chunks.push(lzwEncode(indices, 8));
  }

  // GIF Trailer
  pushBytes([0x3b]);

  return new Blob(chunks as BlobPart[], { type: 'image/gif' });
}
