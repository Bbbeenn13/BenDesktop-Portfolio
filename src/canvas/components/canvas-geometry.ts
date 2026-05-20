import type { CanvasItem, Position, ViewportState } from "@/canvas/types/canvas";
import { STACK_COVER_SIZE } from "@/canvas/stack-sizing";

const SCENE_PADDING_PX = 40;
const MIN_SCENE_AXIS_PX = 300;
const VIEWPORT_CLAMP_EPSILON = 0.01;
const INTRO_MIN_OFFSET_X = 520;
const INTRO_MIN_OFFSET_Y = 420;

export interface SceneBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ExpandedContentBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const FALLBACK_CARD_SIZE: Record<string, { width: number; height: number }> = {
  about: { width: 240, height: 430 },
  cover: STACK_COVER_SIZE,
  email: { width: 220, height: 80 },
  funproject: { width: 240, height: 240 },
  image: { width: 220, height: 220 },
  macbook: { width: 345, height: 300 },
  profilepic: { width: 220, height: 220 },
  project: { width: 350, height: 240 },
  resume: { width: 240, height: 440 },
  socials: { width: 220, height: 100 },
  stickynote: { width: 200, height: 200 },
  swagcover: STACK_COVER_SIZE,
  video: { width: 320, height: 180 },
};

const getCanvasItemSize = (item: CanvasItem) => {
  if (item.kind === "singleitem") {
    const fallback = FALLBACK_CARD_SIZE[item.card.kind] ?? {
      width: 240,
      height: 240,
    };
    return {
      width: item.card.size.width ?? fallback.width,
      height: item.card.size.height ?? fallback.height,
    };
  }

  if (item.kind === "projectstack") {
    return {
      width: item.cover.size.width ?? STACK_COVER_SIZE.width,
      height: item.cover.size.height ?? STACK_COVER_SIZE.height,
    };
  }

  return {
    width: item.cover.size.width ?? STACK_COVER_SIZE.width,
    height: item.cover.size.height ?? STACK_COVER_SIZE.height,
  };
};

export const clampToRange = (value: number, min: number, max: number) => {
  if (min > max) {
    return (min + max) / 2;
  }
  return Math.min(max, Math.max(min, value));
};

export const clampVelocityMagnitude = (
  velocity: { x: number; y: number },
  maxSpeed: number
) => {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (!(speed > maxSpeed)) {
    return velocity;
  }
  const ratio = maxSpeed / speed;
  return {
    x: velocity.x * ratio,
    y: velocity.y * ratio,
  };
};

export const normalizeAxisLength = (bounds: SceneBounds): SceneBounds => {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const finalWidth = Math.max(width, MIN_SCENE_AXIS_PX);
  const finalHeight = Math.max(height, MIN_SCENE_AXIS_PX);

  return {
    minX: centerX - finalWidth / 2,
    maxX: centerX + finalWidth / 2,
    minY: centerY - finalHeight / 2,
    maxY: centerY + finalHeight / 2,
  };
};

export const mergeSceneBounds = (
  baseBounds: SceneBounds,
  overlayBounds: ExpandedContentBounds | null
): SceneBounds => {
  if (!overlayBounds) {
    return baseBounds;
  }

  return {
    minX: Math.min(baseBounds.minX, overlayBounds.minX - SCENE_PADDING_PX),
    maxX: Math.max(baseBounds.maxX, overlayBounds.maxX + SCENE_PADDING_PX),
    minY: Math.min(baseBounds.minY, overlayBounds.minY - SCENE_PADDING_PX),
    maxY: Math.max(baseBounds.maxY, overlayBounds.maxY + SCENE_PADDING_PX),
  };
};

export const createBaseSceneBounds = (items: CanvasItem[]): SceneBounds => {
  if (items.length === 0) {
    return normalizeAxisLength({
      minX: -600,
      maxX: 600,
      minY: -400,
      maxY: 400,
    });
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const item of items) {
    const size = getCanvasItemSize(item);
    minX = Math.min(minX, item.position.x);
    minY = Math.min(minY, item.position.y);
    maxX = Math.max(maxX, item.position.x + size.width);
    maxY = Math.max(maxY, item.position.y + size.height);
  }

  return normalizeAxisLength({
    minX: minX - SCENE_PADDING_PX,
    maxX: maxX + SCENE_PADDING_PX,
    minY: minY - SCENE_PADDING_PX,
    maxY: maxY + SCENE_PADDING_PX,
  });
};

export const adaptSceneBoundsToAspect = (
  bounds: SceneBounds,
  viewportWidth: number,
  viewportHeight: number
): SceneBounds => {
  const safeHeight = Math.max(1, viewportHeight);
  const targetAspect = viewportWidth / safeHeight;
  if (!(targetAspect > 0)) {
    return bounds;
  }

  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const currentAspect = width / Math.max(1, height);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  if (currentAspect < targetAspect) {
    const expandedWidth = height * targetAspect;
    return {
      minX: centerX - expandedWidth / 2,
      maxX: centerX + expandedWidth / 2,
      minY: bounds.minY,
      maxY: bounds.maxY,
    };
  }

  if (currentAspect > targetAspect) {
    const expandedHeight = width / targetAspect;
    return {
      minX: bounds.minX,
      maxX: bounds.maxX,
      minY: centerY - expandedHeight / 2,
      maxY: centerY + expandedHeight / 2,
    };
  }

  return bounds;
};

export const clampViewportToScene = (
  viewport: ViewportState,
  sceneBounds: SceneBounds,
  dimensions: { width: number; height: number }
): ViewportState => {
  const minPositionX = dimensions.width - sceneBounds.maxX * viewport.scale;
  const maxPositionX = -sceneBounds.minX * viewport.scale;
  const minPositionY = dimensions.height - sceneBounds.maxY * viewport.scale;
  const maxPositionY = -sceneBounds.minY * viewport.scale;

  return {
    scale: viewport.scale,
    positionX: clampToRange(viewport.positionX, minPositionX, maxPositionX),
    positionY: clampToRange(viewport.positionY, minPositionY, maxPositionY),
  };
};

export const clampItemPositionToScene = (
  item: CanvasItem,
  position: Position,
  sceneBounds: SceneBounds
): Position => {
  const size = getCanvasItemSize(item);
  const maxX = sceneBounds.maxX - size.width;
  const maxY = sceneBounds.maxY - size.height;
  return {
    x: clampToRange(position.x, sceneBounds.minX, maxX),
    y: clampToRange(position.y, sceneBounds.minY, maxY),
  };
};

export const areViewportsEqual = (a: ViewportState, b: ViewportState) => {
  return (
    Math.abs(a.scale - b.scale) <= VIEWPORT_CLAMP_EPSILON &&
    Math.abs(a.positionX - b.positionX) <= VIEWPORT_CLAMP_EPSILON &&
    Math.abs(a.positionY - b.positionY) <= VIEWPORT_CLAMP_EPSILON
  );
};

export const getIntroOffsets = (items: CanvasItem[], bounds: SceneBounds) => {
  const offsets = new Map<string, Position>();
  const sceneWidth = bounds.maxX - bounds.minX;
  const sceneHeight = bounds.maxY - bounds.minY;
  const offsetX = Math.max(INTRO_MIN_OFFSET_X, sceneWidth * 0.38);
  const offsetY = Math.max(INTRO_MIN_OFFSET_Y, sceneHeight * 0.38);

  for (const [index, item] of items.entries()) {
    const size = getCanvasItemSize(item);
    const centerX = item.position.x + size.width / 2;
    const centerY = item.position.y + size.height / 2;

    const distances: Array<{
      side: "left" | "right" | "top" | "bottom";
      value: number;
    }> = [
      { side: "left", value: centerX - bounds.minX },
      { side: "right", value: bounds.maxX - centerX },
      { side: "top", value: centerY - bounds.minY },
      { side: "bottom", value: bounds.maxY - centerY },
    ];
    distances.sort((a, b) => a.value - b.value);

    const jitter = ((index % 5) - 2) * 24;
    const side = distances[0]?.side;
    if (side === "left") {
      offsets.set(item.id, { x: -offsetX, y: jitter });
      continue;
    }
    if (side === "right") {
      offsets.set(item.id, { x: offsetX, y: jitter });
      continue;
    }
    if (side === "top") {
      offsets.set(item.id, { x: jitter, y: -offsetY });
      continue;
    }

    offsets.set(item.id, { x: jitter, y: offsetY });
  }

  return offsets;
};
