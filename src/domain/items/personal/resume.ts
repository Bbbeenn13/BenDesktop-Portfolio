import {
  RESUME_CARD_SIZE,
  resumeData,
} from "@/cards/personal/resume/resume-data";
import type { CanvasSingleItem } from "@/canvas/types/canvas";

export const resumeItem: CanvasSingleItem = {
  id: "resume-item",
  kind: "singleitem",
  position: { x: 119, y: 164 },
  zIndex: 1,
  card: {
    id: "resume-card",
    kind: "resume",
    size: RESUME_CARD_SIZE,
    content: resumeData,
  },
};
