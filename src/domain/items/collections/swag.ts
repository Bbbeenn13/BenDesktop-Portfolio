import { shuffledSwags } from "@/assets/swag/swag";
import swagCover from "@/assets/swag/swag-cover.webp";
import type { CanvasSwagStackItem } from "@/canvas/types/canvas";

export const swagItem: CanvasSwagStackItem = {
  id: "swag-stack",
  kind: "swagstack",
  position: { x: 1602, y: 747 },
  zIndex: 7,
  cover: {
    id: "swag-cover",
    kind: "swagcover",
    size: { width: 300, height: 300 },
    content: {
      image: swagCover,
      alt: "My Swag Collection",
    },
  },
  swags: shuffledSwags,
};
