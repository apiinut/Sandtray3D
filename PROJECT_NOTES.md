# Virtual Sandtray 3D — Project Notes & Agent Handoff Guide

## 1. Overview & Deployment
Interactive 3D Virtual Sandtray Therapy web application built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS v3**, **Three.js**, **@react-three/fiber**, **@react-three/drei**, and **Cloudflare Pages Functions + R2 + Durable Objects**.

- **Repository:** `https://github.com/apiinut/Sandtray3D`
- **Production URL (Cloudflare Pages):** `https://sandtray3d.pages.dev` (auto-deploys from `main`)
- **Live Session Worker:** `live-worker/` (Cloudflare Workers Durable Object `SandtrayRoom` with WebSocket Hibernation + SQLite storage, bound as `SANDTRAY_ROOMS`)
- **Stack:** React 18.3, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, Three.js 0.169, `@react-three/fiber` 8.17, `@react-three/drei` 9.114, `lucide-react` 0.460.

> **Important Working Rules for Agents:**
> - Always respond to the user in **Thai** (ภาษาไทย) unless requested otherwise.
> - Default to **local edits only** — do **NOT** `git commit` or `git push` unless the user explicitly asks.
> - Always run `npm run build` (`tsc && vite build`) to verify changes before finishing.
> - **Asset Size, Uncategorized Inbox & Thumbnail Rule:**
>   - `public/assets/models/Uncategorized/` is a local staging/inbox folder for dropping new `.glb` files — it is ignored by `generate-catalog.mjs` and must **never** appear as a category on the web app.
>   - Whenever new `.glb` object(s) are dropped into `Uncategorized/` or added under `public/assets/models/`:
>     1. Check every new `.glb` file size — **if any file exceeds 5 MB**, optimize/compress it first (`npx.cmd -y @gltf-transform/cli optimize "<in.glb>" "<out.glb>" --compress draco --texture-compress webp --texture-size 512`).
>     2. Sort and move each file from `Uncategorized/` into the appropriate category folder among the 12 standard folders (`People`, `Animals`, `Plants & Trees`, `Buildings`, `Vehicles`, `Food & Drinks`, `Household & Tools`, `Weapons & Armor`, `Nature & Terrain`, `Fences & Outdoors`, `Fantasy & Space`, `Spiritual - Mystical`), avoiding duplicates.
>     3. Update `public/assets/catalog.json` (`npm.cmd run generate:catalog`) and **always generate `.webp` thumbnails** (`npm.cmd run generate:thumbnails`), then re-run `npm.cmd run generate:catalog` so every object has a valid thumbnail.

---

## 2. Research Alignment (Sandtray Therapy Thesis)
The miniature library and categorization follow the Chulalongkorn University (2025) thesis *"Symbols Selection & Narrative Themes in Sandtray Therapy Among Thais with/without Depression"* (Kevalin Saksiamkul) and Homeyer & Sweeney's (2022) **11 standard sandtray categories**:

`People`, `Animals`, `Vegetation`, `Buildings`, `Vehicles`, `Fences & Signs`, `Natural Items`, `Fantasy`, `Spiritual / Mystical`, `Landscaping`, `Household Items` (plus admin-created custom categories stored in Cloudflare R2).

### Appendix J — Key 17 Statistically Significant Symbols
Flagged with `isThesisKey: true` in `catalog.json`, surfaced in a dedicated **`Key 17`** tab in the sidebar, sorted first within their category, and marked with a star badge:

`small_standing_timbers`, `pine_tree`, `stump_with_mushrooms`, `small_pinecone`, `dried_bark`, `piece_of_moss`, `big_pinecone`, `walnut`, `pink_flowers`, `bird_nest`, `natural_crystal`, `skull`, `bed`, `old_camera`, `ladder`, `books`, `drink_glass`.

### Model Design Notes & User Preferences
- **Total Catalog:** **600 items** (591 `.glb` models + 9 procedural starter models) organized into **12 clean categories** (`People`, `Animals`, `Plants & Trees`, `Buildings`, `Vehicles`, `Food & Drinks`, `Household & Tools`, `Weapons & Armor`, `Nature & Terrain`, `Fences & Outdoors`, `Fantasy & Space`, `Spiritual - Mystical`).
- **`Bird Nest.glb`**: Must remain an **empty woven twig nest** (no bird and no eggs inside), per explicit user preference.
- **`Seashell.glb`**: Parametric solid 3D scallop shell with 11 radiating flutes, scalloped wavy margin, hinge auricles, and tilted upright display angle.
- **Overlapping & Floating**: Objects rest directly on the underlying surface (sand / wooden rim / tabletop) and **can freely overlap/intersect** (no forced AABB roof stacking that causes rocks to float). Users can toggle **Float / Drop (`ลอย` / `ตกลงพื้น`)** on any selected object or adjust `heightOffset` (`-0.8` to `+6.0`).

---

## 3. Architecture & File Map

### Core App, i18n & Hooks
- `src/main.tsx` — Entry point wrapped in `<StrictMode>` and `<LanguageProvider>`.
- `src/App.tsx` — Top-level state (heightmap/waterMap refs, objects, selection, 40-step undo/redo history, `localStorage` autosave `sandtray3d:autosave:v1`, catalog + R2 overrides fetch, Save/Load JSON with full sanitization, PNG snapshot, Admin Mode session, Live Session host/viewer sync, confirmation modals).
- `src/i18n/LanguageContext.tsx` & `src/i18n/translations.ts` — Full **Thai (TH) / English (EN)** bilingual UI support.
- `src/hooks/useViewportMode.ts` — Responsive breakpoints (`isCompact`, `isLandscapeCompact`).
- `src/hooks/useLiveSession.ts` — Real-time WebSocket host/viewer hook (throttled terrain patches, objects, water, style, camera, cursor, reconnect backoff, race-safe `connectSeqRef`, delayed `request_full_state` fallback).
- `src/hooks/useVideoRecorder.ts` — Canvas `MediaRecorder` video capture (`webm`/`mp4`) with clean unmount teardown.
- `src/types/sandtray.ts` — Shared types (`CatalogItem`, `CatalogOverrides`, `PlacedObject` with `rotationX/Y/Z` & `isFloating`, `SavedSandtrayScene`, `TrayShapeId` including `standard`).
- `src/constants/sandtray.ts` — Tray dimensions, `SAND_SEGMENTS = 128`, height limits, `WATER_LEVEL = -0.15`, `PLACEMENT_MARGIN`.
- `src/data/catalog.ts` — `THESIS_CATEGORY_ORDER`, `DEFAULT_CATALOG`, `SAND_THEMES`, `TRAY_SHAPE_LIST`, `CAMERA_PRESETS`, `DEFAULT_TRAY_COLOR`.

### 3D Canvas (`src/components/canvas/`)
- `SandtrayScene.tsx` — R3F `<Canvas>`, procedural studio `<Environment resolution={256} frames={1}>` with `<Lightformer>` (zero external CDN HDR dependency), lighting, `<ContactShadows>`, camera presets, live 3D drag preview with scroll-wheel rotation, object drag raycasting, click-vs-drag `onPointerMissed` guard (`5px` threshold), remote viewer cursor/camera sync, and synchronous `gl.render(scene, camera)` snapshot bridge (no `preserveDrawingBuffer`).
- `SandMesh.tsx` — Deformable `128×128` sand mesh clipped to active `trayShape` SDF. Partial `DirtyRegion` vertex/color/analytical-normal updates, rAF-throttled pointermove sculpting, self-sync guard, `hoverRingRef`, and 5px drag threshold in Select mode.
- `WaterPlane.tsx` — Localized flood-filled water basins from `waterMapRef`.
- `WoodenTray.tsx` — Procedurally extruded wooden tray (`standard`, `rectangle`, `square`, `circle`, `hexagon`, `octagon`) with customizable outer/inner/floor colors.
- `PlacedObjectItem.tsx` — `React.memo` miniature wrapper with center-pivot 360° XYZ rotation (direct trackball drag when Free Rotate is active), floating contextual 3D menu (`Rotate ±45°`, `Free 3D Rotate`, `Posture` dropdown, **`Float / Drop` toggle**, `Fine Tune`, `Delete`).
- `GLTFModel.tsx` — `useGLTF` loader with `SkeletonUtils.clone`, `Suspense` + `ModelErrorBoundary`, bottom-center pivot normalization, `1.15 * sizeFactor` sizing, bounds registration, and shared 12-tri invisible hit-box (`NOOP_RAYCAST` on child meshes for fast raycasting).
- `ProceduralModels.tsx` — 12 fallback/starter procedural 3D meshes.

### UI Components (`src/components/ui/`)
- `TopBar.tsx` — Mode toggle (`Sculpt` vs `Move / Select`), sculpt tools (`Raise`, `Dig`, `Smooth`, `Water`), brush `Size`/`Strength`, `Undo`/`Redo`, `Reset Sand`, `Clear Objects`, `Restart`, `Live` / `Join` buttons, mobile camera lock, TH/EN switch, Admin button.
- `ObjectSidebar.tsx` — Collapsible desktop sidebar / mobile drawer with search, ordered category tabs (`All`, `Key 17`, 11 thesis categories + custom categories), subcategory filter pills, lazy-loaded WebP thumbnails, star badges, Click/Drag-to-Place, and Admin item edit/delete/import controls.
- `ObjectControlsBar.tsx` — Floating bottom bar (`Scale` `0.4x–2.4x`, `Height` `-0.8..6.0`, **`Float / Drop` toggle**, `Reset Rotation 0°`, `Duplicate`, `Delete`, `Deselect`).
- `ScenePresetsBar.tsx` — Camera presets, sand themes, tray shape & custom colors, `Save`/`Load` JSON, `Snapshot`, `Record Video`.
- `SetupModal.tsx` — Initial tray shape/color/sand theme setup modal.
- `ConfirmActionModal.tsx` — Confirmation dialog for destructive actions (`Reset Sand`, `Clear Objects`, `Restart`).
- `LiveSessionModal.tsx` & `LiveSessionBanner.tsx` — Host/Join 6-digit room UI, copyable share link (`?join=XXXXXX`), viewer count, follow-host-camera toggle.
- `AdminAuthModal.tsx`, `ImportGlbModal.tsx`, `EditCatalogItemModal.tsx`, `ManageCategoriesModal.tsx` — Admin authentication, client-side GLB thumbnail preview + R2 upload, object rename/recategorize, and custom category management.
- `TrayShapeIcon.tsx` — SVG icons for tray shapes.

### Utilities (`src/utils/`)
- `heightmap.ts` — `Float32Array` heightmap (`GRID_SIZE = 129`), `applyBrush` (returns `DirtyRegion | null`), `sampleSandHeight`, `applyWallHeightCap`, `sampleVisualSandHeight`.
- `objectPhysics.ts` — Model bounds registry, rotated extents, `sampleSurfaceHeight` (sand / rim / tabletop), `computeWorldBoxes` (natural surface resting allowing free overlap), `resolveObjectPlacement` (play-area clamping), `findNonOverlappingPosition` (for quick-place/duplicate).
- `posture.ts` — Preset 3D postures (Standing, Lying, Face Down, Side, Upside Down) and posture detection.
- `water.ts` & `waterPatchHelper.ts` — Per-basin BFS flood-fill/drain and `syncWaterWithTerrain` (dry fast-exit).
- `trayShape.ts` — SDF and clamping for all 6 tray shapes.
- `sandTexture.ts` — Seamless procedural sand albedo, normal, and roughness maps.
- `liveCodec.ts` — Int16 base64 heightmap/patch codec (with strict integer bounds validation), sparse water encoding, room code/token generators, endpoint resolver.
- `glbThumbnail.ts` — Offscreen Three.js WebGLRenderer (with Draco support and full GPU/context disposal) for Admin GLB uploads.

### Backend (`functions/api/` & `live-worker/`)
- `functions/api/_shared.ts` — Shared Cloudflare Pages Functions helpers (`Env`, constant-time `verifyPassword`, R2 custom catalog & overrides read/write).
- `functions/api/catalog.ts` — Returns R2 custom items & overrides.
- `functions/api/assets/[[path]].ts` — Serves uploaded `models/*` and `thumbnails/*` from R2 with immutable caching.
- `functions/api/admin/auth.ts` — Verifies `ADMIN_PASSWORD`.
- `functions/api/admin/upload.ts` — Validates GLB magic header (`glTF`), size limits, allowlisted thumbnail MIME type (`image/webp` or `image/png`), writes to R2.
- `functions/api/admin/items/[id].ts` — Deletes custom item from R2, `custom-catalog.json`, and cleans up any stale entry in `catalog-overrides.json`.
- `functions/api/admin/overrides.ts` — Updates item name/category/subcategory and creates/renames/deletes custom categories in R2.
- `functions/api/live/ws.ts` & `functions/api/live/info.ts` — Proxies `/api/live/*` to `SANDTRAY_ROOMS` Durable Object.
- `live-worker/src/index.ts` — Standalone Cloudflare Worker exporting `SandtrayRoom` Durable Object (WebSocket Hibernation API, SQLite snapshot persistence, 12h TTL alarm cleanup, read-only viewers, 512 KB frame cap).
- `vite.config.ts` — Includes local dev middleware emulating `/api/admin/*`, `/api/catalog`, `/api/assets/*`, and an RFC-6455 local WebSocket Live Room hub, plus production `manualChunks` splitting (`vendor-three`, `vendor-r3f`, `vendor-react`, `vendor-icons`, `index`).

### Scripts (`scripts/`)
- `generate-thesis-models.mjs` — Generates the 41 thesis `.glb` files in `public/assets/models/`.
- `generate-catalog.mjs` — Scans `public/assets/models/` (including subfolders) and `public/assets/thumbnails/`, writes `public/assets/catalog.json`.
- `generate-thumbnails.mjs` — Headless Chrome/Edge `192×192` WebP thumbnail renderer (supports Linux `--no-sandbox --enable-unsafe-swiftshader`).

---

## 4. Common Commands & Asset Workflows

```bash
# Install & run locally (includes local Admin + Live WS dev middleware)
npm install
npm run dev

# Type-check & production build
npm run build
```

### Adding or Updating Models
> **Rule:** Check file sizes of any newly added `.glb` models first. If any file is **> 5 MB**, compress it with `@gltf-transform/cli` before updating the catalog, and **always** generate `.webp` thumbnails for every new object.

```bash
# Compress any .glb larger than 5 MB (Draco + 512px WebP textures)
npx.cmd -y @gltf-transform/cli optimize "input.glb" "output.glb" --compress draco --texture-compress webp --texture-size 512

# Regenerate 41 procedural thesis GLBs
npm run generate:thesis-models

# Regenerate catalog.json from public/assets/models/
npm run generate:catalog

# Render missing thumbnails (delete specific .webp files first to re-render only those)
npm run generate:thumbnails
```

---

## 5. Potential Next Enhancements
- Extract the ~500-line local dev middleware out of `vite.config.ts` into a dedicated `scripts/dev-api-plugin.ts` module and split `src/App.tsx` hooks for easier maintenance.
- Session journaling / therapist notes panel saved alongside scene JSON & PNG/video export.
- Subtle animated water ripples / caustics on filled basins.
- Wood-grain procedural texture on the wooden tray rim.
