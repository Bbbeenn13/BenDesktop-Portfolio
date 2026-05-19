import showcaseCover from "@/assets/static/showcase/retail-display/showcase-cover.png";
import type { CanvasSingleItem } from "@/canvas/types/canvas";

export const expositionItem: CanvasSingleItem = {
  id: "exposition-item",
  kind: "singleitem",
  position: { x: 1618, y: 174 },
  zIndex: 3,
  card: {
    id: "exposition-card",
    kind: "cover",
    size: { width: 300, height: 300 },
    content: {
      company: "EXPOSITION",
      title: "Exhibition Design",
      image: showcaseCover,
    },
  },
};
