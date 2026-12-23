# Virtual Sandtray 3D — Project Notes

## Overview
Interactive 3D Virtual Sandtray web application built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS v3**, **Three.js**, **@react-three/fiber**, and **@react-three/drei**.

> **Important:** Always respond to the user in **Thai** (ภาษาไทย) unless requested otherwise.
> **Git Workflow Rule:** Default to **local edits only** — do NOT commit or push to GitHub unless the user explicitly asks to push.

---

## Completed Features

### Phase 1: Core Sandbox MVP
- **Wooden Sandtray** (`14 × 10` interior, warm wood rim, traditional blue sandtray floor, resting on a neutral studio tabletop with `<ContactShadows>`).
- **Deformable Sand Terrain**: `PlaneGeometry(14, 10, 128, 128)` backed by a `Float32Array` heightmap (`src/utils/heightmap.ts`).
- **Real-time Sculpting**: `Raise`, `Dig`, `Smooth`, `Reset Sand`, plus `Brush Size` and `Strength` sliders, and a 3D hover brush ring.
- **Reflective Water Plane**: Positioned at `y = -0.15` so digging reveals water.
- **Non-conflicting Pointer Controls**: Clear top-bar mode toggle (**Sculpt** vs **Move / Select**), with `OrbitControls` automatically disabled while sculpting or dragging an object.

### Phase 2: Modular Miniatures & `.glb` Support
- **Data-driven Catalog**: `public/assets/catalog.json` (`id`, `name`, `category`, `modelUrl`, `defaultScale`, `color`).
- **12 Procedural Starter Miniatures**: `Tree`, `Pine`, `Rock`, `House`, `Castle`, `Bridge`, `Fence`, `Person`, `Cat`, `Boat`, `Star`, `Heart` (`src/components/canvas/ProceduralModels.tsx`).
- **Automatic `.glb` Loader**: `src/components/canvas/GLTFModel.tsx` uses `useGLTF` with `Suspense` + `ErrorBoundary`, automatically normalizes pivot to bottom-center (`y = 0`), enables shadows, and falls back to procedural models when `modelUrl` is `null` or fails to load.
- **Collapsible Left Sidebar**: Category tabs (`All`, `Nature`, `Structures`, `Figures`, `Items`), real-time search, and both **Click-to-Place** and **Drag-to-Place** onto exact sand height.
- **Object Manipulation**: Click to select (ground highlight ring), drag across X/Z auto-snapping to sand height, plus floating bottom control bar (`Rotate Y`, `Scale`, `Height Offset Y`, `Duplicate`, `Delete`, keyboard `Delete`/`Esc`).

### Phase 3: Polish, Camera Presets & Persistence
- **Camera Presets**: Smoothly animated `Perspective`, `Top-Down`, and `Eye-Level` views (`src/components/ui/ScenePresetsBar.tsx` + `SandtrayScene.tsx`).
- **Sand Themes**: `Natural Sand`, `White Zen Sand`, `Dark Earth`, and `Snow`.
- **Fine Beach Sand Material**: Seamless multi-octave procedural albedo, Gaussian-smoothed Sobel `normalMap`, `roughnessMap` with subtle quartz glints, and vertex-color wet-sand darkening near water (`src/utils/sandTexture.ts`, `SandMesh.tsx`).
- **Save / Load / Snapshot**:
  - `Save`: Downloads `.json` containing heightmap, placed objects, and sand theme.
  - `Load`: Restores a saved `.json` scene.
  - `Take Snapshot`: Downloads a high-res `.png` screenshot of the canvas.

---

## Key Files
- `public/assets/catalog.json` — Miniature catalog schema
- `public/assets/models/` — Drop custom `.glb` files here
- `src/App.tsx` — Top-level state, catalog fetch, Save/Load/Snapshot handlers
- `src/utils/heightmap.ts` — `Float32Array` heightmap sculpting & bilinear height sampling
- `src/utils/sandTexture.ts` — Seamless procedural fine beach-sand textures
- `src/components/canvas/SandtrayScene.tsx` — R3F `<Canvas>`, lighting, camera presets, raycasting, snapshot bridge
- `src/components/canvas/SandMesh.tsx` — Deformable 128×128 sand mesh & wet-sand vertex shading
- `src/components/canvas/GLTFModel.tsx` — `.glb` loader with bottom-center pivot normalization
- `src/components/canvas/ProceduralModels.tsx` — 12 procedural miniature meshes
- `src/components/ui/TopBar.tsx` — Mode toggle & sculpt controls
- `src/components/ui/ObjectSidebar.tsx` — Collapsible searchable catalog sidebar
- `src/components/ui/ObjectControlsBar.tsx` — Floating selected-object controls
- `src/components/ui/ScenePresetsBar.tsx` — Camera presets, sand themes, Save/Load/Snapshot

---

## Running Locally
```powershell
npm install
npm run dev
```
Production build:
```powershell
npm run build
```

---

## Adding Custom `.glb` Models
1. Place your `.glb` file in `public/assets/models/` (e.g., `dragon.glb`).
2. Add an entry to `public/assets/catalog.json`:
```json
{
  "id": "dragon",
  "name": "Dragon",
  "category": "Figures",
  "modelUrl": "/assets/models/dragon.glb",
  "defaultScale": 1.0,
  "color": "#7c5cbf"
}
```

---

## Potential Next Ideas
- Undo / Redo stack for sand sculpting and object edits
- Animated water ripples / caustics
- Real wood-grain texture for the wooden tray walls
- Mobile / touch-screen sculpting & gesture polish
- Hosting / deployment (e.g., Cloudflare Pages / Vercel)
