import mintlifyLogo from "@/assets/static/brand-covers/mintlify-logo.webp";
import auth from "@/assets/static/case-studies/mintlify/auth.webp";
import chat from "@/assets/static/case-studies/mintlify/chat.webp";
import editor from "@/assets/static/case-studies/mintlify/editor.webp";
import fonts from "@/assets/static/case-studies/mintlify/fonts.webp";
import footer from "@/assets/static/case-studies/mintlify/footer.webp";
import gitlab from "@/assets/static/case-studies/mintlify/gitlab.webp";
import support from "@/assets/static/case-studies/mintlify/support.webp";
import type { CanvasProjectStackItem } from "@/canvas/types/canvas";

const POSITION = { x: 1767, y: 1582 };

export const mintlifyStack: CanvasProjectStackItem = {
  id: "mintlify-stack",
  kind: "projectstack",
  position: POSITION,
  zIndex: 3,
  cover: {
    id: "mintlify-cover",
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "Mintlify",
      title: "Design Engineer",
      image: mintlifyLogo,
    },
  },
  stack: [
    {
      id: "mintlify-chat",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "New search & chat and Mintlify widget",
        image: chat,
      },
    },
    {
      id: "mintlify-editor",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Editor file tree",
        image: editor,
      },
    },
    {
      id: "mintlify-auth",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Refreshed auth and onboarding",
        image: auth,
      },
    },
    {
      id: "mintlify-support",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Dashboard support form",
        image: support,
      },
    },
    {
      id: "mintlify-fonts",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Custom fonts",
        image: fonts,
      },
    },
    {
      id: "mintlify-footer",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Advanced footer",
        image: footer,
      },
    },
    {
      id: "mintlify-gitlab",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Gitlab configuration",
        image: gitlab,
      },
    },
  ],
};
