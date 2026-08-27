# Current State

Branch: `main` (17 commits ahead of `origin/main`, last pushed state is the 2026-05-19 baseline)

Project location: `D:\Dev-Workspace\Portfolio-BenDesktop` (Windows; migrated 2026-08-26 from the old WSL path — after any future move, `rm -rf node_modules && pnpm install` because pnpm links embed absolute paths).

Active goal: Polish the desktop-portfolio canvas experience. Structural migration (canvas module + card stack slices) is done; recent work has been stack visual tuning, and the current working tree holds a fresh browser-layout re-export awaiting commit.

Last verified state:
- Canvas core lives under `src/canvas/{components,state,persistence,types}`; legacy paths under `src/components/canvas`, `src/hooks`, `src/lib`, `src/types` remain as compatibility re-exports. (Note: `src/types/canvas.ts` and `src/lib/bgm-storage.ts` wrapper files do not exist on disk — always import from `@/canvas/*`.)
- `stickynote` and `swag-cover` implementations live under `src/cards/stack/` with old paths kept as re-exports.
- Stack visual tuning series completed on `main` (2026-05-20): cover-only hover tilt split from a toned-down global stack hover perspective.
- Dev server: `http://localhost:5176` (smoke-tested 2026-08-26: `/`, `main.tsx`, `App.tsx` all 200 after clean reinstall).

Uncommitted working tree (2026-08-27):
- Regenerated `src/scenes/data/solidified-browser-layout.ts` and `src/lib/default-bgm-tracks.ts` from a fresh browser Export Layout run.
- Fixed the Export Layout codegen in `vite.config.ts`: it still emitted pre-migration import paths (`@/types/canvas`, `@/lib/bgm-storage`) and JSON-quoted keys that widened `kind` to `string`; now emits `@/canvas/*` paths and un-quoted keys.
- New assets under `src/assets/static/solidified-browser-layout/` (github-stuff, japan-tourism-pic, rendering-output & space-design-stuff covers, swag folder).
- Untracked tooling dirs `.codegraph/` and `.cursor/` — keep out of commits (add to `.gitignore`).

Verification (2026-08-27):
- `pnpm test` passed: 22 files, 212 tests.
- `pnpm build` passed.
- Dev server smoke test at `http://localhost:5176` passed.

Useful commands:
- `pnpm dev`
- `pnpm test`
- `pnpm build`

Known risks:
- Compatibility wrappers are intentional; remove them only after imports and tests are migrated in small slices.
- Audio assets are large and still produce Vite chunk-size warnings during build.
- `origin/main` is 17 commits behind; push after committing the layout re-export to avoid divergence.

Next step:
- Commit the re-exported layout data + Export Layout codegen fix and the refreshed `.codex/` logs, then push `main` (17+ commits pending on the remote).
