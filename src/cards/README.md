# Card System Architecture

This directory (`src/cards/`) is the **single source of truth** for all card-related types, policies, and rendering logic.

## Structure

- **`registry.ts`** - Canonical registry of all card kinds with their interaction policies and type definitions
- **`types.ts`** - Re-exports from registry for convenient imports
- **`render-card.tsx`** - Generic card renderer that routes to appropriate card components based on registry
- **`work/`** - Work/project cards: project covers, project cards, fun project grid
- **`personal/`** - Personal identity/content cards: about, resume, email, socials, profile photo
- **`media/`** - Uploaded media cards: image and video
- **`device/`** - Device-shaped cards: macbook and computer avatar
- **`stack/`** - Stack-specific cards: sticky notes and swag cover
- **`content/`** - Editable content cards such as text notes
- **legacy kind folders** - Thin re-export wrappers kept for import compatibility

## Responsibility Boundaries

| Concern | Location | Notes |
|---------|----------|-------|
| Card type definitions | `src/cards/registry.ts` | Single source of truth for all card types |
| Interaction policies | `src/cards/registry.ts` | How cards respond to drag/activation |
| Card renderer | `src/cards/render-card.tsx` | Routes to card components based on kind |
| Card implementations | `src/cards/<business-area>/<kind>/` | Individual card component implementations grouped by canvas semantics |
| Legacy import compatibility | `src/cards/<kind>/` | Thin re-export wrappers only |

## Deprecated Code

The directory `src/components/cards/` contains legacy card content components that are no longer used. New card implementations should be added under the relevant business-area directory, not the legacy kind wrapper directories.
