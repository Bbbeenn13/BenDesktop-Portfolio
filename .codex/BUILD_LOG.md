# Build Log

## 2026-05-09 - Local Asset Export Checkpoint

Context: Browser uploads and layout edits had been living in Chrome IndexedDB, which made the portfolio state hard to version and review.

Change:
- Solidified the current browser canvas into source-backed layout data.
- Added a dev-only `Export Layout` flow through the control panel and Vite local API.
- Organized exported assets under `src/assets/static/`, with runtime exports targeting `src/assets/static/solidified-browser-layout/`.
- Added default local BGM tracks and fallback loading from source assets.
- Invalidated old canvas IndexedDB layout state so stale browser `data:` assets no longer override local assets.

Verification:
- `pnpm lint`
- `pnpm exec tsc -b --pretty false`
- `pnpm build`

Next:
- Restart `pnpm dev` before using the new export API.
- Refresh the app once to let the local-asset migration clear old persisted canvas state.

## 2026-05-14 - Canvas Module Structure Checkpoint

Context: The portfolio is now primarily edited and reasoned about as a canvas product, while many core files still lived under technical buckets such as `components`, `hooks`, `lib`, and `types`.

Change:
- Created `src/canvas/` as the main canvas business module with `components`, `state`, `persistence`, and `types`.
- Moved canvas core implementations into `src/canvas/*`.
- Left old paths as re-export compatibility wrappers to avoid a risky one-shot import rewrite.
- Kept browser storage keys and UI behavior unchanged; `localhost:5176` remains the fixed dev origin.

Verification:
- User visually confirmed the UI was restored correctly after migration.
- `pnpm test` passed: 22 files, 210 tests.
- `pnpm build` passed.
- `http://localhost:5176` returned 200.

Next:
- Treat this as the stable baseline before migrating `cards/`.
- If continuing, update tests/imports toward `src/canvas/*` first, then migrate one card family at a time.

## 2026-05-15 - Cards Stack Slice Checkpoint

Context: After the canvas module checkpoint, the next low-risk card cleanup was to start aligning card folders with canvas node semantics without touching render behavior.

Change:
- Moved `stickynote` and `swag-cover` implementations under `src/cards/stack/`.
- Kept old `src/cards/stickynote/*` and `src/cards/swag-cover/*` entry files as compatibility re-exports.
- Updated `RenderCard` imports to use the new stack paths.

Verification:
- Focused card tests passed: stickynote, swag-cover, registry.
- `pnpm test` passed: 22 files, 210 tests.
- `pnpm build` passed.

Next:
- Continue with another low-risk card slice only after a visual check, or commit this small card-structure checkpoint first.

## 2026-05-19 - Git Repository Baseline

Context: The project had been developed against browser-persisted state and local file copies; it needed a version-controlled baseline before further iteration.

Change:
- Initialized the git repository on `main` with the initial commit "BenDesktop Portfolio".
- Committed the source-backed layout data, canvas module structure, and card stack slice from the earlier checkpoints.

## 2026-05-20 - Stack Visual Tuning Series

Context: With the structure settled, the focus moved to how stacked cards (swag stacks / case-study stacks) look and respond on the canvas.

Change (17 commits, all on `main`):
- Fixed swag stack cover image updates.
- Reduced card hover tilt; disabled canvas parallax for expanded stacks.
- Removed rotation from expanded stacks and stack hover; later reintroduced a subtler global hover rotation.
- Unified stack display sizing; smoothed alt-wheel item scaling.
- Moved stack titles below covers, right-aligned them, and tightened title spacing.
- Final state: cover-only tilt split from a toned-down global stack hover perspective (`034f483`).

Verification:
- Visually confirmed after each step (the series includes one revert of an over-aggressive tilt).

## 2026-08-26 - Environment Migration & Layout Re-export

Context: The project directory moved from the old WSL location (`/mnt/d/Zhuobin Vide Coding/PROJECT/...`) to `D:\Dev-Workspace\Portfolio-BenDesktop` on Windows. The copied `node_modules` carried stale absolute paths (pnpm symlinks and bin shims pointed at the old location), so `pnpm dev` failed with `MODULE_NOT_FOUND`.

Change:
- Reinstalled dependencies from scratch (`rm -rf node_modules && pnpm install`); dev server runs at `http://localhost:5176`.
- Re-exported the browser layout via the dev-only Export Layout flow: new/updated case-study assets (github-stuff, japan-tourism-pic, rendering-output, space-design-stuff covers) and a swag asset folder, plus regenerated `solidified-browser-layout.ts` and `default-bgm-tracks.ts`.

Verification:
- Dev server smoke test: `/`, `/src/main.tsx`, `/src/App.tsx` all return 200.
- The re-export initially failed `pnpm build`: the Export Layout codegen in `vite.config.ts` still emitted pre-migration import paths (`@/types/canvas`, `@/lib/bgm-storage`) and JSON-quoted keys that widened `kind` to `string`, breaking the `CanvasItem` discriminated union.
- Fixed the generator (correct `@/canvas/*` paths + un-quoted object keys in `stringifyForTs`) and applied the same fixes to the two generated files.
- `pnpm test` passed: 22 files, 212 tests.
- `pnpm build` passed.
