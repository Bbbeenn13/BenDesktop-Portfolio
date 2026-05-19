# Static Asset Library

This folder is a cleaned, theme-first copy of the current image assets.
Existing app imports still point to the older asset paths for now, so this
folder can be used as the safer source when migrating content.

## Structure

- `brand-covers/` - company and stack cover images.
- `case-studies/github/` - GitHub stack cover assets.
- `case-studies/wealthsimple/` - Wealthsimple project screenshots.
- `case-studies/mintlify/` - Mintlify project screenshots.
- `case-studies/rbc/` - RBC project screenshots.
- `case-studies/mosaic/` - Mosaic project screenshots.
- `case-studies/japan-tourism/` - place Japan tourism images here.
- `fun-projects/content/` - fun project detail images.
- `fun-projects/icons/` - fun project icon assets.
- `personal/profile/` - profile images.
- `personal/desktop/` - desktop/avatar/MacBook images.
- `personal/resume/` - small resume logo assets.
- `showcase/retail-display/` - showcase and display design assets.
- `swag/collection/` - swag collection images.
- `public-imports/` - copied public images that may later move into imports.
- `solidified-browser-layout/` - assets written by the in-app Export Layout
  developer button. New uploaded stack images are grouped by stack title under
  `case-studies/`, standalone cards under `single-items/`, and music under
  `audio/`.

## Naming Guide

Use lowercase kebab-case names for new work:

```txt
case-studies/japan-tourism/cover.webp
case-studies/japan-tourism/map-flow.webp
case-studies/japan-tourism/itinerary-card.webp
case-studies/japan-tourism/mobile-home.webp
```

Prefer `.webp` for portfolio images. Keep original high-resolution source files
outside the app repo if they are only needed for editing.
