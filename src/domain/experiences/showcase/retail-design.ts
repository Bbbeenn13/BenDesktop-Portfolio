import showcaseCover from "@/assets/static/showcase/retail-display/showcase-cover.png";
import type { CanvasSingleItem } from "@/canvas/types/canvas";

export const retailDesignItem: CanvasSingleItem = {
  id: "retail-design-item",
  kind: "singleitem",
  position: { x: 1301, y: 432 },
  zIndex: 3,
  card: {
    id: "retail-design-card",
    kind: "cover",
    size: { width: 300, height: 300 },
    content: {
      company: "RETAIL DESIGN",
      title: "Retail Space Design",
      image: showcaseCover,
    },
  },
};
