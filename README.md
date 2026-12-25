# PixlEdit

A fast, 100% local, ad-free, account-free, open-source browser image editor — combining a **Paint.NET-style studio layout** with **Google Material Design 3 (Dark)** and a **Rust → WebAssembly** pixel engine.

**Live App:** https://violet-zip.github.io/pixledit/

---

## Highlights

- **Zero Ads, Zero Accounts, Zero Cloud Uploads** — everything runs locally in your browser; projects save locally via IndexedDB.
- **Rust → WebAssembly Core** — core pixel compositing, 27 blend modes, Gaussian blur, and algorithmic Content-Aware Fill compiled from Rust to `.wasm`.
- **Material Design 3 Dark + Paint.NET Studio Layout** — top-right studio window toggles, live document thumbnail strip, 2-column toolbox, interactive bottom zoom slider, 6 Material You accent themes, and draggable/reorderable floating or docked studio panels.
- **Learner-Friendly** — interactive step-by-step tutorial (`F1`), live status-bar tool tips, and quick command finder (`Ctrl+F`).
- **No AI Image-Gen Bloat** — classic, predictable raster & vector editing tools only.

## Key Features

- **Layers, Masks & Compositing** — Raster, Vector/Shape, Text, Adjustment, Fill, and Smart Object layers; Groups, Layer/Clipping/Quick Masks, 27 Blend Modes, Blend If, and non-destructive Layer Styles (`fx`).
- **Selections & Isolation** — Marquee, Lasso/Polygonal/Magnetic Lasso, Magic Wand, Quick Selection, Color Range, Focus Area, and Select & Mask.
- **Adjustments & Effects (+ Pyrochild & BoltBait Packs)** — Levels, Curves, Hue/Saturation, Vibrance, Color Balance, Black & White+, Combined Adjustments, Transparency, 3D LUTs, Clarity & Dehaze, Camera Raw, Liquify, plus ported **Pyrochild** (Outline Object, Jitter, Film, Splatter, Pixelate+, Borders 'N Shapes, Gradient Bars/Blocks, Twist+, Stitch, Random Shape Fill) and **BoltBait** (Dream, Bevel/Feather/Inner Shadow Object, Switch Alpha/Gray, Vignette+, Remove Dust, Meme Maker, Level Horizon, Flames, Calendar Creator, Bevel/Feather Selection) plugin packs.
- **Painting, Retouching & Typography** — Brush engine with dynamics & symmetry guides, Clone Stamp, Healing/Spot Healing/Patch, Dodge/Burn/Sponge, Pen & Shape tools, and true live WYSIWYG text with **custom local font uploads (`.ttf`, `.otf`, `.woff`, `.woff2` stored in browser)**, PC font scanning, Outline, Blur, Glossy, Shadow, and Warp.
- **Customizable UI Scaling & Mobile / Tablet View** — adjustable UI scale (`80%–135%`), compact Material Design 3 Dark layout, and dedicated M3 Mobile/Tablet view with bottom navigation bar, modal bottom sheets, and pinch-to-zoom.
- **File I/O & Animation** — Open/Export PNG, JPEG, WebP, layered `.psd`, `.pxe` projects, SVG, Save for Web, Batch Processor, and Frame Animation GIF export.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Rebuild the Rust WebAssembly engine (requires `rustup target add wasm32-unknown-unknown`):

```bash
npm run build:wasm
```

## Notes

- Currently in **Beta**.
- Written 100% with AI, built in Rust (WASM) + React + TypeScript + Vite.
