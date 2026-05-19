import showcaseCover from "@/assets/static/showcase/retail-display/showcase-cover.png";
import type { CanvasSingleItem } from "@/canvas/types/canvas";

export const propDisplayItem: CanvasSingleItem = {
  id: "prop-display-item",
  kind: "singleitem",
  position: { x: 1301, y: 170 },
  zIndex: 3,
  card: {
    id: "prop-display-card",
    kind: "cover",
    size: { width: 300, height: 300 },
    content: {
      company: "PROP DISPLAY",
      title: "Prop & Display Design",
      image: showcaseCover,
    },
  },
};
