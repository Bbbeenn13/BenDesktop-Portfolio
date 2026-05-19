import githubLogo from "@/assets/static/brand-covers/github-logo.webp";
import type { CanvasProjectStackItem } from "@/canvas/types/canvas";

const POSITION = { x: 1233, y: 1567 };

export const githubStack: CanvasProjectStackItem = {
  id: "github-stack",
  kind: "projectstack",
  position: POSITION,
  zIndex: 0,
  cover: {
    id: "github-cover",
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "GitHub",
      title: "Sr Software Engineer, Core UX",
      image: githubLogo,
    },
  },
  stack: [
    {
      id: "sticky-note-github-1",
      kind: "stickynote",
      size: { width: 200, height: 200 },
      content: {
        content: "Exploring AI × design system, just getting started ;-)",
        color: "green",
      },
    },
  ],
};
