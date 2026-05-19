import mintlifyLogo from "@/assets/static/brand-covers/mintlify-logo.webp";
import auth from "@/assets/static/case-studies/mintlify/auth.webp";
import chat from "@/assets/static/case-studies/mintlify/chat.webp";
import editor from "@/assets/static/case-studies/mintlify/editor.webp";
import fonts from "@/assets/static/case-studies/mintlify/fonts.webp";
import footer from "@/assets/static/case-studies/mintlify/footer.webp";
import gitlab from "@/assets/static/case-studies/mintlify/gitlab.webp";
import support from "@/assets/static/case-studies/mintlify/support.webp";
import type { CanvasProjectStackItem, Position } from "@/canvas/types/canvas";

const renderingTemplate = {
  cover: {
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "RENDERING DEMO",
      title: "Mintlify-style stack",
      image: mintlifyLogo,
    },
  },
  stack: [
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "New search & chat and Mintlify widget",
        image: chat,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Editor file tree",
        image: editor,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Refreshed auth and onboarding",
        image: auth,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Dashboard support form",
        image: support,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Custom fonts",
        image: fonts,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Advanced footer",
        image: footer,
      },
    },
    {
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Gitlab configuration",
        image: gitlab,
      },
    },
  ],
} as const;

interface CreateRenderingTemplateStackOptions {
  id: string;
  position: Position;
  zIndex: number;
}

export const createRenderingTemplateStack = ({
  id,
  position,
  zIndex,
}: CreateRenderingTemplateStackOptions): CanvasProjectStackItem => {
  return {
    id,
    kind: "projectstack",
    position,
    zIndex,
    cover: {
      id: `${id}-cover`,
      kind: "cover",
      size: {
        width: renderingTemplate.cover.size.width,
        height: renderingTemplate.cover.size.height,
      },
      content: {
        company: renderingTemplate.cover.content.company,
        title: renderingTemplate.cover.content.title,
        image: renderingTemplate.cover.content.image,
      },
    },
    stack: renderingTemplate.stack.map((card, index) => ({
      id: `${id}-project-${index + 1}`,
      kind: "project",
      size: {
        width: card.size.width,
        height: 360,
      },
      content: {
        title: card.content.title,
        image: card.content.image,
      },
    })),
  };
};

export const renderingItem: CanvasProjectStackItem =
  createRenderingTemplateStack({
    id: "rendering-item",
    position: { x: 1617, y: 432 },
    zIndex: 3,
  });
