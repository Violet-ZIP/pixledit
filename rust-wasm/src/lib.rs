//! PixlEdit Core Pixel Engine — Built in Rust (compiled to WebAssembly `wasm32-unknown-unknown`).
//! Written 100% with AI. Independent software — Not officially Adobe Photoshop.

use std::alloc::{alloc, dealloc, Layout};
use std::slice;

static mut SRGB_TO_LUM: [f32; 256] = [0.0; 256];
static mut ENGINE_READY: u32 = 0;

#[no_mangle]
pub extern "C" fn wasm_engine_version() -> u32 {
    300 // v3.0.0 Rust/WASM
}

#[no_mangle]
pub extern "C" fn wasm_init_luts() -> u32 {
    unsafe {
        for i in 0..256 {
            SRGB_TO_LUM[i] = (i as f32) / 255.0;
        }
        ENGINE_READY = 1;
        27 // 27 blend modes initialized
    }
}

#[no_mangle]
pub extern "C" fn wasm_alloc(size: usize) -> *mut u8 {
    if size == 0 {
        return std::ptr::null_mut();
    }
    let layout = match Layout::from_size_align(size, 4) {
        Ok(l) => l,
        Err(_) => return std::ptr::null_mut(),
    };
    unsafe { alloc(layout) }
}

#[no_mangle]
pub extern "C" fn wasm_free(ptr: *mut u8, size: usize) {
    if ptr.is_null() || size == 0 {
        return;
    }
    if let Ok(layout) = Layout::from_size_align(size, 4) {
        unsafe { dealloc(ptr, layout) }
    }
}

#[inline]
fn lum(r: f32, g: f32, b: f32) -> f32 {
    0.299 * r + 0.587 * g + 0.114 * b
}

#[inline]
fn clip_color(mut r: f32, mut g: f32, mut b: f32) -> (f32, f32, f32) {
    let l = lum(r, g, b);
    let n = r.min(g).min(b);
    let x = r.max(g).max(b);
    if n < 0.0 && (l - n) > 1e-6 {
        r = l + ((r - l) * l) / (l - n);
        g = l + ((g - l) * l) / (l - n);
        b = l + ((b - l) * l) / (l - n);
    }
    if x > 1.0 && (x - l) > 1e-6 {
        r = l + ((r - l) * (1.0 - l)) / (x - l);
        g = l + ((g - l) * (1.0 - l)) / (x - l);
        b = l + ((b - l) * (1.0 - l)) / (x - l);
    }
    (r.clamp(0.0, 1.0), g.clamp(0.0, 1.0), b.clamp(0.0, 1.0))
}

#[inline]
fn set_lum(r: f32, g: f32, b: f32, l: f32) -> (f32, f32, f32) {
    let d = l - lum(r, g, b);
    clip_color(r + d, g + d, b + d)
}

#[inline]
fn sat(r: f32, g: f32, b: f32) -> f32 {
    r.max(g).max(b) - r.min(g).min(b)
}

#[inline]
fn set_sat(r: f32, g: f32, b: f32, s: f32) -> (f32, f32, f32) {
    let mut c = [r, g, b];
    let mut idx = [0usize, 1, 2];
    if c[idx[0]] > c[idx[1]] { idx.swap(0, 1); }
    if c[idx[1]] > c[idx[2]] { idx.swap(1, 2); }
    if c[idx[0]] > c[idx[1]] { idx.swap(0, 1); }
    let span = c[idx[2]] - c[idx[0]];
    if span > 1e-6 {
        c[idx[1]] = ((c[idx[1]] - c[idx[0]]) * s) / span;
        c[idx[2]] = s;
    } else {
        c[idx[1]] = 0.0;
        c[idx[2]] = 0.0;
    }
    c[idx[0]] = 0.0;
    (c[0], c[1], c[2])
}

#[inline]
fn blend_ch(mode: u32, b: f32, s: f32) -> f32 {
    match mode {
        2 => b.min(s),                                                                                // Darken
        3 => b * s,                                                                                   // Multiply
        4 => if s <= 1e-6 { 0.0 } else { (1.0 - (1.0 - b) / s).clamp(0.0, 1.0) },                    // Color Burn
        5 => (b + s - 1.0).clamp(0.0, 1.0),                                                           // Linear Burn
        7 => b.max(s),                                                                                // Lighten
        8 => 1.0 - (1.0 - b) * (1.0 - s),                                                             // Screen
        9 => if s >= 1.0 - 1e-6 { 1.0 } else { (b / (1.0 - s)).clamp(0.0, 1.0) },                    // Color Dodge
        10 => (b + s).clamp(0.0, 1.0),                                                                // Linear Dodge (Add)
        12 => if b < 0.5 { 2.0 * b * s } else { 1.0 - 2.0 * (1.0 - b) * (1.0 - s) },                 // Overlay
        13 => {                                                                                       // Soft Light
            if s <= 0.5 {
                b - (1.0 - 2.0 * s) * b * (1.0 - b)
            } else {
                let d = if b <= 0.25 { ((16.0 * b - 12.0) * b + 4.0) * b } else { b.sqrt() };
                b + (2.0 * s - 1.0) * (d - b)
            }
        }
        14 => if s < 0.5 { 2.0 * b * s } else { 1.0 - 2.0 * (1.0 - b) * (1.0 - s) },                 // Hard Light
        15 => {                                                                                       // Vivid Light
            if s <= 0.5 {
                let s2 = 2.0 * s;
                if s2 <= 1e-6 { 0.0 } else { (1.0 - (1.0 - b) / s2).clamp(0.0, 1.0) }
            } else {
                let s2 = 2.0 * (s - 0.5);
                if s2 >= 1.0 - 1e-6 { 1.0 } else { (b / (1.0 - s2)).clamp(0.0, 1.0) }
            }
        }
        16 => (b + 2.0 * s - 1.0).clamp(0.0, 1.0),                                                    // Linear Light
        17 => if s < 0.5 { b.min(2.0 * s) } else { b.max(2.0 * (s - 0.5)) },                         // Pin Light
        18 => if b + s >= 1.0 { 1.0 } else { 0.0 },                                                   // Hard Mix
        19 => (b - s).abs(),                                                                          // Difference
        20 => b + s - 2.0 * b * s,                                                                    // Exclusion
        21 => (b - s).max(0.0),                                                                       // Subtract
        22 => if s <= 1e-6 { 1.0 } else { (b / s).min(1.0) },                                        // Divide
        _ => s,
    }
}

/// Composites `src` onto `dst` across all 27 blend modes + Blend If luminosity ranges.
#[no_mangle]
pub extern "C" fn wasm_composite_layer(
    dst_ptr: *mut u8,
    src_ptr: *const u8,
    width: u32,
    height: u32,
    mode: u32,
    opacity: f32,
    this_min: u32,
    this_max: u32,
    under_min: u32,
    under_max: u32,
    feather: u32,
) {
    let count = (width as usize) * (height as usize);
    let dst = unsafe { slice::from_raw_parts_mut(dst_ptr, count * 4) };
    let src = unsafe { slice::from_raw_parts(src_ptr, count * 4) };
    let has_blend_if = this_min > 0 || this_max < 255 || under_min > 0 || under_max < 255;
    let f = (feather as f32).max(1.0);
    let w = width as usize;

    for idx in 0..count {
        let p = idx * 4;
        let mut sa = (src[p + 3] as f32 / 255.0) * opacity;
        if sa <= 1e-5 {
            continue;
        }
        if mode == 1 {
            // Dissolve
            let x = (idx % w) as u32;
            let y = (idx / w) as u32;
            let h = (x.wrapping_mul(374761393) ^ y.wrapping_mul(668265263)).wrapping_mul(1274126177);
            if sa <= ((h >> 24) as f32 / 255.0) {
                continue;
            }
            sa = 1.0;
        }
        let sr = src[p] as f32 / 255.0;
        let sg = src[p + 1] as f32 / 255.0;
        let sb = src[p + 2] as f32 / 255.0;

        let da = dst[p + 3] as f32 / 255.0;
        let dr = dst[p] as f32 / 255.0;
        let dg = dst[p + 1] as f32 / 255.0;
        let db = dst[p + 2] as f32 / 255.0;

        if has_blend_if {
            let sl = lum(sr, sg, sb) * 255.0;
            let dl = lum(dr, dg, db) * 255.0;
            let rf = |v: f32, lo: u32, hi: u32| -> f32 {
                let a = if lo == 0 { 1.0 } else { ((v - lo as f32) / f + 1.0).clamp(0.0, 1.0) };
                let b = if hi >= 255 { 1.0 } else { ((hi as f32 - v) / f + 1.0).clamp(0.0, 1.0) };
                a.min(b)
            };
            sa *= rf(sl, this_min, this_max).min(rf(dl, under_min, under_max));
            if sa <= 1e-5 {
                continue;
            }
        }

        let (cr, cg, cb) = if da <= 1e-5 || mode == 0 || mode == 1 {
            (sr, sg, sb)
        } else {
            let (mr, mg, mb) = match mode {
                6 => if lum(sr, sg, sb) < lum(dr, dg, db) { (sr, sg, sb) } else { (dr, dg, db) },
                11 => if lum(sr, sg, sb) > lum(dr, dg, db) { (sr, sg, sb) } else { (dr, dg, db) },
                23 => { let (r, g, b) = set_sat(sr, sg, sb, sat(dr, dg, db)); set_lum(r, g, b, lum(dr, dg, db)) }
                24 => { let (r, g, b) = set_sat(dr, dg, db, sat(sr, sg, sb)); set_lum(r, g, b, lum(dr, dg, db)) }
                25 => set_lum(sr, sg, sb, lum(dr, dg, db)),
                26 => set_lum(dr, dg, db, lum(sr, sg, sb)),
                _ => (blend_ch(mode, dr, sr), blend_ch(mode, dg, sg), blend_ch(mode, db, sb)),
            };
            ((1.0 - da) * sr + da * mr, (1.0 - da) * sg + da * mg, (1.0 - da) * sb + da * mb)
        };

        let out_a = sa + da * (1.0 - sa);
        if out_a <= 1e-6 {
            dst[p] = 0; dst[p + 1] = 0; dst[p + 2] = 0; dst[p + 3] = 0;
            continue;
        }
        let inv = 1.0 / out_a;
        dst[p] = (((sa * cr + da * (1.0 - sa) * dr) * inv) * 255.0).round().clamp(0.0, 255.0) as u8;
        dst[p + 1] = (((sa * cg + da * (1.0 - sa) * dg) * inv) * 255.0).round().clamp(0.0, 255.0) as u8;
        dst[p + 2] = (((sa * cb + da * (1.0 - sa) * db) * inv) * 255.0).round().clamp(0.0, 255.0) as u8;
        dst[p + 3] = (out_a * 255.0).round().clamp(0.0, 255.0) as u8;
    }
}

/// Fast separable multi-pass Gaussian/Box blur in Rust WASM.
#[no_mangle]
pub extern "C" fn wasm_gaussian_blur(buf_ptr: *mut u8, width: u32, height: u32, radius: u32, passes: u32) {
    let r = radius.min(64) as isize;
    if r == 0 || width == 0 || height == 0 {
        return;
    }
    let w = width as usize;
    let h = height as usize;
    let data = unsafe { slice::from_raw_parts_mut(buf_ptr, w * h * 4) };
    let mut tmp = vec![0u8; w * h * 4];
    let win = (2 * r + 1) as u32;

    for _ in 0..passes.max(1) {
        for y in 0..h {
            let row = y * w;
            let mut sum = [0u32; 4];
            for i in -r..=r {
                let cx = i.clamp(0, w as isize - 1) as usize;
                let pi = (row + cx) * 4;
                for c in 0..4 { sum[c] += data[pi + c] as u32; }
            }
            for x in 0..w {
                let pi = (row + x) * 4;
                for c in 0..4 { tmp[pi + c] = (sum[c] / win) as u8; }
                let li = (row + (x as isize - r).clamp(0, w as isize - 1) as usize) * 4;
                let ri = (row + (x as isize + r + 1).clamp(0, w as isize - 1) as usize) * 4;
                for c in 0..4 { sum[c] = sum[c] + data[ri + c] as u32 - data[li + c] as u32; }
            }
        }
        for x in 0..w {
            let mut sum = [0u32; 4];
            for i in -r..=r {
                let cy = i.clamp(0, h as isize - 1) as usize;
                let pi = (cy * w + x) * 4;
                for c in 0..4 { sum[c] += tmp[pi + c] as u32; }
            }
            for y in 0..h {
                let pi = (y * w + x) * 4;
                for c in 0..4 { data[pi + c] = (sum[c] / win) as u8; }
                let ti = ((y as isize - r).clamp(0, h as isize - 1) as usize * w + x) * 4;
                let bi = ((y as isize + r + 1).clamp(0, h as isize - 1) as usize * w + x) * 4;
                for c in 0..4 { sum[c] = sum[c] + tmp[bi + c] as u32 - tmp[ti + c] as u32; }
            }
        }
    }
}

/// Fast Brightness / Contrast pixel pass in Rust WASM.
#[no_mangle]
pub extern "C" fn wasm_brightness_contrast(buf_ptr: *mut u8, len_pixels: usize, brightness: f32, contrast: f32) {
    let data = unsafe { slice::from_raw_parts_mut(buf_ptr, len_pixels * 4) };
    let br = brightness * 2.55;
    let c_val = contrast.clamp(-100.0, 100.0) * 2.55;
    let cf = (259.0 * (c_val + 255.0)) / (255.0 * (259.0 - c_val)).max(1.0);
    for px in data.chunks_exact_mut(4) {
        if px[3] == 0 { continue; }
        px[0] = (cf * (px[0] as f32 + br - 128.0) + 128.0).clamp(0.0, 255.0) as u8;
        px[1] = (cf * (px[1] as f32 + br - 128.0) + 128.0).clamp(0.0, 255.0) as u8;
        px[2] = (cf * (px[2] as f32 + br - 128.0) + 128.0).clamp(0.0, 255.0) as u8;
    }
}

/// Pure mathematical (pre-AI) Algorithmic Content-Aware Fill in Rust WASM (28 harmonic relaxation passes).
#[no_mangle]
pub extern "C" fn wasm_content_aware_fill(buf_ptr: *mut u8, mask_ptr: *const u8, width: u32, height: u32) {
    let w = width as usize;
    let h = height as usize;
    let data = unsafe { slice::from_raw_parts_mut(buf_ptr, w * h * 4) };
    let mask = unsafe { slice::from_raw_parts(mask_ptr, w * h) };
    let mut work = data.to_vec();

    // Seed from scanline boundaries
    for y in 0..h {
        let mut last: Option<[u8; 4]> = None;
        for x in 0..w {
            let idx = y * w + x;
            let p = idx * 4;
            if mask[idx] == 0 {
                last = Some([work[p], work[p + 1], work[p + 2], work[p + 3]]);
            } else if let Some(c) = last {
                work[p..p + 4].copy_from_slice(&c);
            }
        }
    }

    let mut next = work.clone();
    for _ in 0..28 {
        for y in 1..h.saturating_sub(1) {
            for x in 1..w.saturating_sub(1) {
                let idx = y * w + x;
                if mask[idx] == 0 { continue; }
                let p = idx * 4;
                let pl = (idx - 1) * 4;
                let pr = (idx + 1) * 4;
                let pt = (idx - w) * 4;
                let pb = (idx + w) * 4;
                for c in 0..4 {
                    next[p + c] = ((work[pl + c] as u16 + work[pr + c] as u16 + work[pt + c] as u16 + work[pb + c] as u16) >> 2) as u8;
                }
            }
        }
        std::mem::swap(&mut work, &mut next);
    }

    for idx in 0..(w * h) {
        let s = mask[idx];
        if s > 0 {
            let t = s as f32 / 255.0;
            let inv = 1.0 - t;
            let p = idx * 4;
            for c in 0..4 {
                data[p + c] = (data[p + c] as f32 * inv + work[p + c] as f32 * t).round() as u8;
            }
        }
    }
}

/// Computes 256-bin R, G, B, and Luminance histogram (`out_ptr` must hold 1024 `u32`s).
#[no_mangle]
pub extern "C" fn wasm_histogram(buf_ptr: *const u8, len_pixels: usize, out_ptr: *mut u32) {
    let data = unsafe { slice::from_raw_parts(buf_ptr, len_pixels * 4) };
    let out = unsafe { slice::from_raw_parts_mut(out_ptr, 1024) };
    out.fill(0);
    for px in data.chunks_exact(4) {
        if px[3] == 0 { continue; }
        out[px[0] as usize] += 1;
        out[256 + px[1] as usize] += 1;
        out[512 + px[2] as usize] += 1;
        let l = ((0.299 * px[0] as f32 + 0.587 * px[1] as f32 + 0.114 * px[2] as f32).round() as usize).min(255);
        out[768 + l] += 1;
    }
}
