import mosaicLogo from "@/assets/static/brand-covers/mosaic-logo.webp";
import b2b from "@/assets/static/case-studies/mosaic/b2b.webp";
import ds from "@/assets/static/case-studies/mosaic/ds.webp";
import graphic from "@/assets/static/case-studies/mosaic/graphic.webp";
import icon from "@/assets/static/case-studies/mosaic/icon.webp";
import packaging from "@/assets/static/case-studies/mosaic/packaging.webp";
import printers from "@/assets/static/case-studies/mosaic/printers.webp";
import type { CanvasProjectStackItem } from "@/canvas/types/canvas";

const POSITION = { x: 2328, y: 1627 };

export const mosaicStack: CanvasProjectStackItem = {
  id: "mosaic-stack",
  kind: "projectstack",
  position: POSITION,
  zIndex: 4,
  cover: {
    id: "mosaic-cover",
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "Mosaic",
      title: "UI/UX Designer",
      image: mosaicLogo,
    },
  },
  stack: [
    {
      id: "mosaic-ds",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Web + multi-device IoT design system",
        image: ds,
      },
    },
    {
      id: "mosaic-printers",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "UI for 3 new 3D printers",
        image: printers,
      },
    },
    {
      id: "mosaic-b2b",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "B2B service offerings from scratch",
        image: b2b,
      },
    },
    {
      id: "mosaic-icon",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Refreshed icon system and pipeline",
        image: icon,
      },
    },
    {
      id: "mosaic-graphic",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "All sorts of print materials",
        image: graphic,
      },
    },
    {
      id: "mosaic-packaging",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Unified packaging design",
        image: packaging,
      },
    },
  ],
};
