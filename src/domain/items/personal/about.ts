import { ABOUT_CARD_SIZE } from "@/cards/personal/about/about-data";
import type { CanvasSingleItem } from "@/canvas/types/canvas";

export const aboutItem: CanvasSingleItem = {
  id: "about-item",
  kind: "singleitem",
  position: { x: 121, y: 680 },
  zIndex: 1,
  card: {
    id: "about-card",
    kind: "about",
    size: ABOUT_CARD_SIZE,
    content: {},
  },
};
