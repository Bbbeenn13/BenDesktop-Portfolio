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
