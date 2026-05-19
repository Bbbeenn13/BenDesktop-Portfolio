import rbcLogo from "@/assets/static/brand-covers/rbc-logo.webp";
import amplify from "@/assets/static/case-studies/rbc/amplify.webp";
import rbcProduct from "@/assets/static/case-studies/rbc/product.webp";
import pyspark from "@/assets/static/case-studies/rbc/pyspark.webp";
import redesign from "@/assets/static/case-studies/rbc/redesign.webp";
import type { CanvasProjectStackItem } from "@/canvas/types/canvas";

const POSITION = { x: 2040, y: 1603 };

export const rbcStack: CanvasProjectStackItem = {
  id: "rbc-stack",
  kind: "projectstack",
  position: POSITION,
  zIndex: 1,
  cover: {
    id: "rbc-cover",
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "RBC",
      title: "UX Engineer, AIOps",
      image: rbcLogo,
    },
  },
  stack: [
    {
      id: "rbc-product",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "New internal AIOps products",
        image: rbcProduct,
      },
    },
    {
      id: "rbc-redesign",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Redesigned UI for larger data volumes",
        image: redesign,
      },
    },
    {
      id: "rbc-pyspark",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Internal tool for managing PySpark jobs",
        image: pyspark,
      },
    },
    {
      id: "rbc-amplify",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Mentor and judge for 2 years of Amplify",
        image: amplify,
      },
    },
  ],
};
