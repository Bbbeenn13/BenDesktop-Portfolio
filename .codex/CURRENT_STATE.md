# Current State

Branch: `codex/backup-20260514-150223`

Active goal: Keep the browser UI as a lightweight layout editor while reorganizing internals around the canvas business module.

Last verified state:
- The canvas core now lives under `src/canvas/components`, `src/canvas/state`, `src/canvas/persistence`, and `src/canvas/types`.
- Legacy paths under `src/components/canvas`, `src/hooks`, `src/lib`, and `src/types` remain as compatibility re-exports.
- `stickynote` and `swag-cover` card implementations now live under `src/cards/stack/` with old paths kept as compatibility re-exports.
- The user visually confirmed the migrated UI matches the expected layout and interactions.
- `pnpm test` passed: 22 files, 210 tests.
- `pnpm build` passed.
- Dev server is fixed at `http://localhost:5176`.

Useful commands:
- `pnpm dev`
- `pnpm test`
- `pnpm build`

Known risks:
- The working tree contains unrelated pre-existing deletions and untracked files; do not stage broadly without review.
- Compatibility wrappers are intentional for now; remove them only after imports and tests are migrated in small slices.
- Audio assets are large and still produce Vite chunk-size warnings during build.

Next step:
- Visually check stack note/swag cover behavior, then commit the cards stack slice or continue with another similarly small card family.
