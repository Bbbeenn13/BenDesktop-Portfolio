import type {
  CanvasItem,
  CanvasProjectStackItem,
  CanvasSwagStackItem,
  Size,
} from "@/canvas/types/canvas";

export const STACK_COVER_SIZE = {
  width: 280,
  height: 280,
} as const satisfies Required<Size>;

export const PROJECT_STACK_CARD_SIZE = {
  width: 350,
  height: 360,
} as const satisfies Required<Size>;

const withUnifiedCoverSize = <T extends CanvasProjectStackItem | CanvasSwagStackItem>(
  item: T
): T => ({
  ...item,
  cover: {
    ...item.cover,
    size: { ...STACK_COVER_SIZE },
    baseSize: item.cover.baseSize ? { ...STACK_COVER_SIZE } : item.cover.baseSize,
  },
});

export const normalizeStackItemSize = (item: CanvasItem): CanvasItem => {
  if (item.kind === "singleitem") {
    return item;
  }

  const itemWithCover = withUnifiedCoverSize(item);
  if (itemWithCover.kind === "swagstack") {
    return itemWithCover;
  }

  return {
    ...itemWithCover,
    stack: itemWithCover.stack.map((card) => ({
      ...card,
      size:
        card.kind === "project"
          ? { ...PROJECT_STACK_CARD_SIZE }
          : { ...card.size },
      baseSize:
        card.kind === "project"
          ? { ...PROJECT_STACK_CARD_SIZE }
          : card.baseSize,
    })),
  };
};
