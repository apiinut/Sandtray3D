# Virtual Sandtray 3D

An interactive 3D Virtual Sandtray built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Three.js**, and **React Three Fiber**.

## Features
- **Real-time Sand Sculpting**: Deformable `128×128` heightmap mesh with **Raise**, **Dig**, **Smooth**, **Reset Sand**, adjustable brush size/strength, wet-sand shading near water, and a reflective water plane (`y = -0.15`).
- **Modular 3D Miniature Catalog**: Data-driven `public/assets/catalog.json` with 10+ procedural fallback models and a `useGLTF` loader that auto-normalizes `.glb` pivots to bottom-center.
- **Object Manipulation**: Click-to-place or drag-to-place from a searchable, categorized sidebar; select, drag across terrain (auto-snapping Y), rotate, scale, adjust height offset, duplicate, and delete.
- **Camera Presets & Themes**: Smooth **Perspective**, **Top-Down**, and **Eye-Level** views, plus **Natural Sand**, **White Zen Sand**, **Dark Earth**, and **Snow** themes.
- **Persistence & Export**: Save/Load scenes as `.json` and download high-resolution `.png` snapshots.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Adding `.glb` Models
1. Place `.glb` files in `public/assets/models/`.
2. Run `npm run generate:catalog` to automatically update `public/assets/catalog.json`.

> **Note:** The included `public/assets/models/*.glb` library (~88 MB across 252 models, max 5.4 MB per file) is tracked in this repository for direct static hosting on Cloudflare Pages. If your library grows very large or includes files over 25 MB, host models on a CDN / Cloudflare R2 and point `modelUrl` to their public URLs.

## Production Build

```bash
npm run build
```

## Cloudflare Pages Deployment

Connect your GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages** and use these settings:

| Setting | Value |
|---|---|
| **Framework preset** | `Vite` (or `None`) |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Node.js version** | `20` or `22` (via `NODE_VERSION` env var if needed) |
