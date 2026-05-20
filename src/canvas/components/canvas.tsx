"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useAtomValue } from "jotai";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type WheelEvent,
} from "react";
import { fanConfigAtom } from "@/context/atoms";
import { getInteractionPolicy } from "@/cards/registry";
import { AboutModal } from "@/cards/personal/about/about-modal";
import { ResumeModal } from "@/cards/personal/resume/resume-modal";
import { useCanvasState } from "@/canvas/state/use-canvas-state";
import { AnalyticsEvents, track } from "@/lib/analytics";
import { SPRING_PRESETS } from "@/lib/animation";
import {
  EXPAND_MAX_PER_ROW,
  getOffsets,
  getRotatedBoundingBox,
} from "@/lib/card-layout";
import type { FanConfig } from "@/lib/fan";
import { computeRepulsionOffsets } from "@/lib/repulsion";
import type { CanvasItem, Position } from "@/canvas/types/canvas";
import { STACK_COVER_SIZE } from "@/canvas/stack-sizing";
import {
  LAYER_CANVAS_ACTIVE,
  LAYER_CANVAS_BACKDROP,
} from "@/components/ui/layering";

import { CanvasItemRenderer } from "./canvas-item";
import { UnifiedControlPanel } from "./unified-control-panel";
import { useHoverParallax } from "./use-hover-parallax";

interface CanvasProps {
  initialItems: CanvasItem[];
}

const ZERO_OFFSET = { x: 0, y: 0 } as const;
const SWAG_GRID_COLUMNS = 10;
const SWAG_ITEM_SIZE = 280;
const SWAG_EXPANDED_ITEM_SCALE = 1.05;
const VIEWPORT_EDGE_PADDING = 56;
const CANVAS_AUTO_SCALE_MIN = 0.2;
const CANVAS_AUTO_SCALE_MAX = 1;
const WHEEL_SCALE_SENSITIVITY = 0.0014;
const WHEEL_SCALE_MIN = 0.97;
const WHEEL_SCALE_MAX = 1.03;
const WHEEL_VISUAL_SCALE_MIN = 0.2;
const WHEEL_VISUAL_SCALE_MAX = 5;
const WHEEL_VISUAL_COMMIT_DELAY_MS = 220;
const CANVAS_BACKDROP_OPACITY = 0.8;
const CANVAS_BACKDROP_SIZE = 100_000;
const STACK_PRESENTATION_SAFE_PADDING = 32;
const STACK_PRESENTATION_SCALE_MIN = 0.04;
const PROJECT_META_GAP_PX = 6;
const PROJECT_TITLE_PILL_HEIGHT = 48;
const PROJECT_DESCRIPTION_PILL_HEIGHT = 72;
const VIEWPORT_EQUALITY_EPSILON = 0.01;
const STACK_CENTERING_TRANSITION = {
  type: "spring",
  stiffness: 150,
  damping: 30,
  mass: 1.1,
} as const;
const CANVAS_PARALLAX_OFFSET_SCALE = 0.68;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const getWheelScaleFactor = (deltaY: number) => {
  // Use linear scaling for smoother experience
  const factor = 1 - deltaY * WHEEL_SCALE_SENSITIVITY;
  return clamp(factor, WHEEL_SCALE_MIN, WHEEL_SCALE_MAX);
};

const areViewportTransformsEqual = (
  a: CanvasViewportTransform,
  b: CanvasViewportTransform
) => {
  return (
    Math.abs(a.scale - b.scale) < VIEWPORT_EQUALITY_EPSILON &&
    Math.abs(a.offsetX - b.offsetX) < VIEWPORT_EQUALITY_EPSILON &&
    Math.abs(a.offsetY - b.offsetY) < VIEWPORT_EQUALITY_EPSILON
  );
};

// 计算所有组件的边界框
const getAllItemsBounds = (
  items: Map<string, CanvasItem>,
  fanConfig: FanConfig,
  includeExpandedContent = false
): { minX: number; minY: number; maxX: number; maxY: number } | null => {
  if (items.size === 0) {
    return null;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const item of items.values()) {
    // 获取 item 的基本位置和尺寸
    const pos = item.position;
    const itemMinX = pos.x;
    const itemMinY = pos.y;
    let itemMaxX = pos.x;
    let itemMaxY = pos.y;

    if (item.kind === "singleitem") {
      const width = item.card?.size?.width ?? 300;
      const height = item.card?.size?.height ?? 200;
      itemMaxX = pos.x + width;
      itemMaxY = pos.y + height;
    } else if (item.kind === "projectstack") {
      const coverWidth = item.cover?.size?.width ?? STACK_COVER_SIZE.width;
      const coverHeight = item.cover?.size?.height ?? STACK_COVER_SIZE.height;
      itemMaxX = pos.x + coverWidth;
      itemMaxY = pos.y + coverHeight;

      // 考虑展开时的项目
      if (includeExpandedContent && item.stack?.length > 0) {
        const offsets = getOffsets(item.cover, item.stack, true, fanConfig);
        for (let i = 0; i < item.stack.length; i++) {
          const offset = offsets[i];
          if (!offset) {
            continue;
          }
          const card = item.stack[i];
          const cardWidth = card?.size?.width ?? 350;
          const cardHeight = card?.size?.height ?? 360;
          itemMaxX = Math.max(itemMaxX, pos.x + offset.x + cardWidth);
          itemMaxY = Math.max(itemMaxY, pos.y + offset.y + cardHeight);
        }
      }
    } else if (item.kind === "swagstack") {
      const coverWidth = item.cover?.size?.width ?? STACK_COVER_SIZE.width;
      const coverHeight = item.cover?.size?.height ?? STACK_COVER_SIZE.height;
      itemMaxX = pos.x + coverWidth;
      itemMaxY = pos.y + coverHeight;

      // 考虑展开时的 swag items
      if (includeExpandedContent && item.swags?.length > 0) {
        const baseX = coverWidth + fanConfig.expandGapPx;
        for (let i = 0; i < item.swags.length; i++) {
          const row = Math.floor(i / SWAG_GRID_COLUMNS);
          const colInRow = i % SWAG_GRID_COLUMNS;
          const swagX =
            baseX + colInRow * (SWAG_ITEM_SIZE + fanConfig.expandGapPx);
          const swagY = row * (SWAG_ITEM_SIZE + fanConfig.expandRowGapPx);
          itemMaxX = Math.max(
            itemMaxX,
            pos.x + swagX + SWAG_ITEM_SIZE * SWAG_EXPANDED_ITEM_SCALE
          );
          itemMaxY = Math.max(
            itemMaxY,
            pos.y + swagY + SWAG_ITEM_SIZE * SWAG_EXPANDED_ITEM_SCALE
          );
        }
      }
    }

    minX = Math.min(minX, itemMinX);
    minY = Math.min(minY, itemMinY);
    maxX = Math.max(maxX, itemMaxX);
    maxY = Math.max(maxY, itemMaxY);
  }

  // 添加一些内边距
  const padding = 100;
  return {
    minX: minX - padding,
    minY: minY - padding,
    maxX: maxX + padding,
    maxY: maxY + padding,
  };
};

// 计算自适应视口参数
const calculateAutoFitViewport = (
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  viewportWidth: number,
  viewportHeight: number
): { scale: number; offsetX: number; offsetY: number } => {
  const boundsWidth = bounds.maxX - bounds.minX;
  const boundsHeight = bounds.maxY - bounds.minY;

  if (boundsWidth <= 0 || boundsHeight <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const availableWidth = viewportWidth - VIEWPORT_EDGE_PADDING * 2;
  const availableHeight = viewportHeight - VIEWPORT_EDGE_PADDING * 2;

  const scaleX = availableWidth / boundsWidth;
  const scaleY = availableHeight / boundsHeight;
  const scale = Math.min(scaleX, scaleY, 1); // 最大缩放为 1 (100%)

  const fittedScale = clamp(
    scale,
    CANVAS_AUTO_SCALE_MIN,
    CANVAS_AUTO_SCALE_MAX
  );
  const boundsCenterX = (bounds.minX + bounds.maxX) / 2;
  const boundsCenterY = (bounds.minY + bounds.maxY) / 2;

  const offsetX = viewportWidth / 2 - boundsCenterX * fittedScale;
  const offsetY = viewportHeight / 2 - boundsCenterY * fittedScale;

  return { scale: fittedScale, offsetX, offsetY };
};

const calculateBoundsViewport = (
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  viewportWidth: number,
  viewportHeight: number,
  maxScale: number,
  minScale: number
): CanvasViewportTransform => {
  const boundsWidth = bounds.maxX - bounds.minX;
  const boundsHeight = bounds.maxY - bounds.minY;

  if (boundsWidth <= 0 || boundsHeight <= 0) {
    return { scale: maxScale, offsetX: 0, offsetY: 0 };
  }

  const availableWidth = viewportWidth - VIEWPORT_EDGE_PADDING * 2;
  const availableHeight = viewportHeight - VIEWPORT_EDGE_PADDING * 2;
  const fitScale = Math.min(
    availableWidth / boundsWidth,
    availableHeight / boundsHeight,
    maxScale
  );
  const scale = clamp(fitScale, minScale, maxScale);
  const boundsCenterX = (bounds.minX + bounds.maxX) / 2;
  const boundsCenterY = (bounds.minY + bounds.maxY) / 2;

  return {
    scale,
    offsetX: viewportWidth / 2 - boundsCenterX * scale,
    offsetY: viewportHeight / 2 - boundsCenterY * scale,
  };
};

const getStackPresentationBounds = (
  item: CanvasItem,
  fanConfig: FanConfig
): { minX: number; minY: number; maxX: number; maxY: number } => {
  if (item.kind === "singleitem") {
    const width = item.card?.size.width ?? 300;
    const height = item.card?.size.height ?? 200;
    return {
      minX: item.position.x,
      minY: item.position.y,
      maxX: item.position.x + width,
      maxY: item.position.y + height,
    };
  }

  const coverWidth = item.cover?.size.width ?? STACK_COVER_SIZE.width;
  const coverHeight = item.cover?.size.height ?? STACK_COVER_SIZE.height;
  let minX = 0;
  let minY = 0;
  let maxX = coverWidth;
  let maxY = coverHeight;

  if (item.kind === "projectstack") {
    const offsets = getOffsets(item.cover, item.stack, true, fanConfig);
    for (const [index, card] of item.stack.entries()) {
      const offset = offsets[index];
      if (!offset) {
        continue;
      }

      const colInRow = index % EXPAND_MAX_PER_ROW;
      const rotationDeg = 0;
      const fanArcY = (colInRow + 1) ** 2 * fanConfig.arcStepPx;
      const cardWidth = card.size.width ?? 350;
      const cardHeight = card.size.height ?? 360;
      const projectMetaHeight =
        card.kind === "project"
          ? PROJECT_META_GAP_PX +
            PROJECT_TITLE_PILL_HEIGHT +
            (card.content.description
              ? PROJECT_META_GAP_PX + PROJECT_DESCRIPTION_PILL_HEIGHT
              : 0)
          : 0;
      const visualHeight = cardHeight + projectMetaHeight;
      const rotated = getRotatedBoundingBox(
        cardWidth,
        visualHeight,
        rotationDeg
      );
      const extraWidth = Math.max(0, rotated.width - cardWidth);

      minX = Math.min(minX, offset.x - extraWidth / 2);
      minY = Math.min(minY, offset.y);
      maxX = Math.max(offset.x + cardWidth + extraWidth / 2, maxX);
      maxY = Math.max(maxY, offset.y + fanArcY + rotated.height);
    }
  }

  if (item.kind === "swagstack") {
    const baseX = coverWidth + fanConfig.expandGapPx;
    for (let index = 0; index < item.swags.length; index += 1) {
      const row = Math.floor(index / SWAG_GRID_COLUMNS);
      const colInRow = index % SWAG_GRID_COLUMNS;
      const x = baseX + colInRow * (SWAG_ITEM_SIZE + fanConfig.expandGapPx);
      const y =
        row * (SWAG_ITEM_SIZE + fanConfig.expandRowGapPx) +
        (colInRow + 1) ** 2 * fanConfig.arcStepPx;
      const itemSize = SWAG_ITEM_SIZE * SWAG_EXPANDED_ITEM_SCALE;
      const rotationDeg = 0;
      const rotated = getRotatedBoundingBox(itemSize, itemSize, rotationDeg);
      const extraWidth = Math.max(0, rotated.width - itemSize);

      minX = Math.min(minX, x - extraWidth / 2);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + itemSize + extraWidth / 2);
      maxY = Math.max(maxY, y + rotated.height);
    }
  }

  minX -= STACK_PRESENTATION_SAFE_PADDING;
  minY -= STACK_PRESENTATION_SAFE_PADDING;
  maxX += STACK_PRESENTATION_SAFE_PADDING;
  maxY += STACK_PRESENTATION_SAFE_PADDING;

  return {
    minX: item.position.x + minX,
    minY: item.position.y + minY,
    maxX: item.position.x + maxX,
    maxY: item.position.y + maxY,
  };
};

const getCanvasItemIdFromTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) {
    return null;
  }

  const hit = target.closest(
    "[data-card-item-id], [data-card-stack-id], [data-swag-stack-id]"
  ) as HTMLElement | null;
  if (!hit) {
    return null;
  }

  return (
    hit.getAttribute("data-card-item-id") ??
    hit.getAttribute("data-card-stack-id") ??
    hit.getAttribute("data-swag-stack-id")
  );
};

interface CanvasViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export const Canvas = ({ initialItems }: CanvasProps) => {
  const { state, actions } = useCanvasState(initialItems);
  const {
    bringItemToFront,
    setExpandedStack,
    setFocusedItem,
    updateCardHeight,
    updateMediaScale,
    updateMediaContainerEffect,
    updateTextCardContent,
    updateStackTitle,
    updateItemScale,
    updateItemPosition,
    addItem,
    deleteItem,
    selectItem,
  } = actions;
  const fanConfig = useAtomValue(fanConfigAtom);

  const [viewportDimensions, setViewportDimensions] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [activeResumeItemId, setActiveResumeItemId] = useState<string | null>(
    null
  );
  const [activeAboutItemId, setActiveAboutItemId] = useState<string | null>(
    null
  );
  // 全局画布偏移，用于响应式居中
  const [canvasViewport, setCanvasViewport] = useState<CanvasViewportTransform>(
    {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    }
  );
  const [visualScaleByItemId, setVisualScaleByItemId] = useState(
    () => new Map<string, number>()
  );
  const [instantResizeItemIds, setInstantResizeItemIds] = useState(
    () => new Set<string>()
  );
  const setCanvasViewportIfChanged = useCallback(
    (next: CanvasViewportTransform) => {
      setCanvasViewport((prev) =>
        areViewportTransformsEqual(prev, next) ? prev : next
      );
    },
    []
  );
  const hasAutoFittedRef = useRef(false);

  const itemsRef = useRef(state.items);
  const expandedStackIdRef = useRef(state.expandedStackId);
  const focusedItemIdRef = useRef(state.focusedItemId);
  const canvasViewportRef = useRef(canvasViewport);
  const fanConfigRef = useRef(fanConfig);
  const viewportDimensionsRef = useRef(viewportDimensions);
  const preExpandedViewportRef = useRef<CanvasViewportTransform | null>(null);
  const centeredExpandedStackIdRef = useRef<string | null>(null);
  const wheelScaleFactorsRef = useRef(new Map<string, number>());
  const wheelCommitTimeoutsRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  const wheelVisualElementsRef = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    itemsRef.current = state.items;
    expandedStackIdRef.current = state.expandedStackId;
    focusedItemIdRef.current = state.focusedItemId;
    canvasViewportRef.current = canvasViewport;
    fanConfigRef.current = fanConfig;
    viewportDimensionsRef.current = viewportDimensions;
  }, [
    canvasViewport,
    fanConfig,
    state.items,
    state.expandedStackId,
    state.focusedItemId,
    viewportDimensions,
  ]);

  const getAutoFitViewport = useCallback(
    (dimensions = viewportDimensionsRef.current) => {
      const items = itemsRef.current;
      if (items.size === 0) {
        return null;
      }

      const bounds = getAllItemsBounds(items, fanConfigRef.current);
      if (!bounds) {
        return null;
      }

      return calculateAutoFitViewport(
        bounds,
        dimensions.width,
        dimensions.height
      );
    },
    []
  );

  // 自动计算并应用居中的偏移量
  const applyAutoFit = useCallback(() => {
    const fitResult = getAutoFitViewport();
    if (!fitResult) {
      return;
    }

    setCanvasViewportIfChanged({
      scale: fitResult.scale,
      offsetX: fitResult.offsetX,
      offsetY: fitResult.offsetY,
    });
  }, [getAutoFitViewport, setCanvasViewportIfChanged]);

  const getStackCenteredViewport = useCallback(
    (
      item: CanvasItem,
      dimensions = viewportDimensionsRef.current,
      viewport = canvasViewportRef.current
    ): CanvasViewportTransform => {
      const bounds = getStackPresentationBounds(item, fanConfigRef.current);

      return calculateBoundsViewport(
        bounds,
        dimensions.width,
        dimensions.height,
        viewport.scale,
        STACK_PRESENTATION_SCALE_MIN
      );
    },
    []
  );

  const applyResponsiveViewport = useCallback(
    (dimensions = viewportDimensionsRef.current) => {
      const expandedStackId = expandedStackIdRef.current;
      if (expandedStackId) {
        const item = itemsRef.current.get(expandedStackId);
        if (item && item.kind !== "singleitem") {
          preExpandedViewportRef.current = getAutoFitViewport(dimensions);
          setCanvasViewportIfChanged(
            getStackCenteredViewport(item, dimensions)
          );
          return;
        }
      }

      const fitResult = getAutoFitViewport(dimensions);
      if (!fitResult) {
        return;
      }

      setCanvasViewportIfChanged({
        scale: fitResult.scale,
        offsetX: fitResult.offsetX,
        offsetY: fitResult.offsetY,
      });
    },
    [getAutoFitViewport, getStackCenteredViewport, setCanvasViewportIfChanged]
  );

  // 初始加载时自动适配一次，窗口变化时重新计算
  useEffect(() => {
    const updateDimensions = () => {
      setViewportDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
      // 窗口大小变化时自动重新适配
      requestAnimationFrame(() => {
        applyResponsiveViewport({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      });
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, [applyResponsiveViewport]);

  // 初始加载完成后自动适配一次
  useEffect(() => {
    if (!hasAutoFittedRef.current && state.items.size > 0) {
      hasAutoFittedRef.current = true;
      applyAutoFit();
    }
  }, [state.items.size, applyAutoFit]);

  const setExpandedStackDeferred = useCallback(
    (id: string | null) => {
      if (!id && preExpandedViewportRef.current) {
        setCanvasViewportIfChanged(preExpandedViewportRef.current);
        preExpandedViewportRef.current = null;
      }
      setExpandedStack(id);
    },
    [setCanvasViewportIfChanged, setExpandedStack]
  );

  useEffect(() => {
    return () => {
      for (const timeout of wheelCommitTimeoutsRef.current.values()) {
        clearTimeout(timeout);
      }
      wheelCommitTimeoutsRef.current.clear();
      wheelVisualElementsRef.current.clear();
    };
  }, []);

  const centerStackInViewport = useCallback(
    (item: CanvasItem) => {
      if (item.kind === "singleitem") {
        return;
      }

      preExpandedViewportRef.current ??= canvasViewportRef.current;
      setCanvasViewportIfChanged(getStackCenteredViewport(item));
    },
    [getStackCenteredViewport, setCanvasViewportIfChanged]
  );

  useEffect(() => {
    const expandedStackId = state.expandedStackId;
    if (!expandedStackId) {
      centeredExpandedStackIdRef.current = null;
      return;
    }

    if (centeredExpandedStackIdRef.current === expandedStackId) {
      return;
    }

    const item = state.items.get(expandedStackId);
    if (!(item && item.kind !== "singleitem")) {
      return;
    }

    centeredExpandedStackIdRef.current = expandedStackId;
    centerStackInViewport(item);
  }, [centerStackInViewport, state.expandedStackId, state.items]);

  const viewportCenter = useMemo(
    () => ({
      x: viewportDimensions.width / 2,
      y: viewportDimensions.height / 2,
    }),
    [viewportDimensions.height, viewportDimensions.width]
  );

  const isResumeOpen = !!activeResumeItemId;
  const isAboutOpen = !!activeAboutItemId;
  const isInteractionLocked = isResumeOpen || isAboutOpen;
  const hasCanvasBackdrop =
    isInteractionLocked ||
    state.expandedStackId !== null ||
    state.focusedItemId !== null;
  const isCanvasParallaxEnabled = state.expandedStackId === null;
  const canvasParallaxOffset = useHoverParallax({
    activeSmoothing: 0.1,
    enabled: isCanvasParallaxEnabled,
    idleSmoothing: 0.16,
    maxOffsetPx: 34,
  });
  const canvasParallaxOrigin = useMemo(
    () => ({
      x:
        (viewportDimensions.width / 2 - canvasViewport.offsetX) /
        canvasViewport.scale,
      y:
        (viewportDimensions.height / 2 - canvasViewport.offsetY) /
        canvasViewport.scale,
    }),
    [
      canvasViewport.offsetX,
      canvasViewport.offsetY,
      canvasViewport.scale,
      viewportDimensions.height,
      viewportDimensions.width,
    ]
  );
  const canvasParallaxTransform = useMemo(
    () => ({
      offsetX: isCanvasParallaxEnabled
        ? (-canvasParallaxOffset.x * CANVAS_PARALLAX_OFFSET_SCALE) /
          canvasViewport.scale
        : 0,
      offsetY: isCanvasParallaxEnabled
        ? (-canvasParallaxOffset.y * CANVAS_PARALLAX_OFFSET_SCALE) /
          canvasViewport.scale
        : 0,
    }),
    [
      canvasParallaxOffset.x,
      canvasParallaxOffset.y,
      canvasViewport.scale,
      isCanvasParallaxEnabled,
    ]
  );

  const handleActivateItemById = useCallback(
    (id: string) => {
      const item = itemsRef.current.get(id);
      if (!(item && item.kind === "singleitem")) {
        return;
      }

      const policy = getInteractionPolicy(item.card.kind);
      if (policy.activate === "open-modal") {
        bringItemToFront(item.id);
        if (item.card.kind === "resume") {
          setActiveResumeItemId(item.id);
          track(AnalyticsEvents.RESUME_VIEW);
        } else if (item.card.kind === "about") {
          setActiveAboutItemId(item.id);
          track(AnalyticsEvents.ABOUT_VIEW);
        }
        return;
      }

      if (policy.activate !== "toggle-focus") {
        return;
      }

      if (focusedItemIdRef.current === item.id) {
        setFocusedItem(null);
        track(AnalyticsEvents.MACBOOK_ZOOM, { direction: "out" });
        return;
      }

      bringItemToFront(item.id);
      setFocusedItem(item.id);
      track(AnalyticsEvents.MACBOOK_ZOOM, { direction: "in" });
    },
    [bringItemToFront, setFocusedItem]
  );

  const handleToggleExpandedById = useCallback(
    (id: string) => {
      const item = itemsRef.current.get(id);
      if (!(item && item.kind !== "singleitem")) {
        return;
      }

      const isExpanded = expandedStackIdRef.current === item.id;
      if (isExpanded) {
        setExpandedStackDeferred(null);
        return;
      }

      bringItemToFront(item.id);
      preExpandedViewportRef.current ??= canvasViewportRef.current;
      setExpandedStackDeferred(item.id);

      if (item.kind === "projectstack") {
        track(AnalyticsEvents.STACK_EXPAND, {
          stack_type: item.id,
          item_count: item.stack.length,
        });
      }
    },
    [bringItemToFront, setExpandedStackDeferred]
  );

  const positionUpdateCallbacksRef = useRef(
    new Map<string, (position: Position) => void>()
  );
  const bringToFrontCallbacksRef = useRef(new Map<string, () => void>());
  const activateCallbacksRef = useRef(new Map<string, () => void>());
  const toggleExpandedCallbacksRef = useRef(new Map<string, () => void>());
  const cardHeightCallbacksRef = useRef(
    new Map<string, (cardId: string, height: number) => void>()
  );
  const mediaScaleCallbacksRef = useRef(
    new Map<string, (scale: number) => void>()
  );
  const textChangeCallbacksRef = useRef(
    new Map<string, (text: string) => void>()
  );

  const getPositionUpdateCallback = useCallback(
    (id: string) => {
      let callback = positionUpdateCallbacksRef.current.get(id);
      if (!callback) {
        callback = (position) => {
          updateItemPosition(id, position);
        };
        positionUpdateCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [updateItemPosition]
  );

  const getBringToFrontCallback = useCallback(
    (id: string) => {
      let callback = bringToFrontCallbacksRef.current.get(id);
      if (!callback) {
        callback = () => {
          bringItemToFront(id);
        };
        bringToFrontCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [bringItemToFront]
  );

  const getActivateCallback = useCallback(
    (id: string) => {
      let callback = activateCallbacksRef.current.get(id);
      if (!callback) {
        callback = () => {
          handleActivateItemById(id);
        };
        activateCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [handleActivateItemById]
  );

  const getToggleExpandedCallback = useCallback(
    (id: string) => {
      let callback = toggleExpandedCallbacksRef.current.get(id);
      if (!callback) {
        callback = () => {
          handleToggleExpandedById(id);
        };
        toggleExpandedCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [handleToggleExpandedById]
  );

  const getCardHeightCallback = useCallback(
    (id: string) => {
      let callback = cardHeightCallbacksRef.current.get(id);
      if (!callback) {
        callback = (cardId, height) => {
          updateCardHeight(id, cardId, height);
        };
        cardHeightCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [updateCardHeight]
  );

  const getMediaScaleCallback = useCallback(
    (id: string) => {
      let callback = mediaScaleCallbacksRef.current.get(id);
      if (!callback) {
        callback = (scale) => {
          updateMediaScale(id, scale);
        };
        mediaScaleCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [updateMediaScale]
  );

  const getTextChangeCallback = useCallback(
    (id: string) => {
      let callback = textChangeCallbacksRef.current.get(id);
      if (!callback) {
        callback = (text) => {
          updateTextCardContent(id, text);
        };
        textChangeCallbacksRef.current.set(id, callback);
      }
      return callback;
    },
    [updateTextCardContent]
  );

  const handleAddItem = useCallback(
    (item: CanvasItem) => {
      addItem(item);
    },
    [addItem]
  );

  const selectedItem = useMemo(() => {
    if (!state.selectedItemId) {
      return null;
    }
    return state.items.get(state.selectedItemId) ?? null;
  }, [state.items, state.selectedItemId]);

  const expandedStackItem = useMemo(() => {
    if (!state.expandedStackId) {
      return null;
    }
    const item = state.items.get(state.expandedStackId);
    return item && item.kind !== "singleitem" ? item : null;
  }, [state.expandedStackId, state.items]);

  const activeInteractionItem = useMemo(() => {
    const activeId =
      state.expandedStackId ??
      state.focusedItemId ??
      activeResumeItemId ??
      activeAboutItemId;
    if (!activeId) {
      return null;
    }
    return state.items.get(activeId) ?? null;
  }, [
    activeAboutItemId,
    activeResumeItemId,
    state.expandedStackId,
    state.focusedItemId,
    state.items,
  ]);

  const repulsionOffsets = useMemo(
    () => computeRepulsionOffsets(state.items, state.expandedStackId),
    [state.expandedStackId, state.items]
  );

  const commitWheelVisualScale = useCallback(
    (itemId: string) => {
      const finalScale = wheelScaleFactorsRef.current.get(itemId) ?? 1;
      wheelScaleFactorsRef.current.delete(itemId);
      wheelCommitTimeoutsRef.current.delete(itemId);
      wheelVisualElementsRef.current
        .get(itemId)
        ?.style.setProperty("--wheel-visual-scale", "1");

      setVisualScaleByItemId((prev) => {
        if (!prev.has(itemId)) {
          return prev;
        }
        const next = new Map(prev);
        next.delete(itemId);
        return next;
      });

      if (Math.abs(finalScale - 1) < 0.0005) {
        return;
      }

      setInstantResizeItemIds((prev) => {
        const next = new Set(prev);
        next.add(itemId);
        return next;
      });
      updateItemScale(itemId, finalScale);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setInstantResizeItemIds((prev) => {
            if (!prev.has(itemId)) {
              return prev;
            }
            const next = new Set(prev);
            next.delete(itemId);
            return next;
          });
        });
      });
    },
    [updateItemScale]
  );

  const handleWheelCapture = useCallback(
    (event: WheelEvent<HTMLDivElement>) => {
      if (!event.altKey) {
        return;
      }

      const itemId = getCanvasItemIdFromTarget(event.target);
      if (!itemId) {
        return;
      }

      const item = itemsRef.current.get(itemId);
      if (!item) {
        return;
      }

      event.preventDefault();
      const scaleFactor = getWheelScaleFactor(event.deltaY);
      if (Math.abs(scaleFactor - 1) < 0.0005) {
        return;
      }

      const currentVisualScale = wheelScaleFactorsRef.current.get(itemId) ?? 1;
      const nextVisualScale = clamp(
        currentVisualScale * scaleFactor,
        WHEEL_VISUAL_SCALE_MIN,
        WHEEL_VISUAL_SCALE_MAX
      );
      wheelScaleFactorsRef.current.set(itemId, nextVisualScale);
      const visualElement = wheelVisualElementsRef.current.get(itemId);
      if (visualElement) {
        visualElement.style.setProperty(
          "--wheel-visual-scale",
          String(nextVisualScale)
        );
      } else {
        setVisualScaleByItemId((prev) => {
          const next = new Map(prev);
          next.set(itemId, nextVisualScale);
          return next;
        });
      }

      const existingTimeout = wheelCommitTimeoutsRef.current.get(itemId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      const commitTimeout = setTimeout(() => {
        commitWheelVisualScale(itemId);
      }, WHEEL_VISUAL_COMMIT_DELAY_MS);
      wheelCommitTimeoutsRef.current.set(itemId, commitTimeout);
    },
    [commitWheelVisualScale]
  );

  const setWheelVisualElementRef = useCallback(
    (itemId: string, element: HTMLDivElement | null) => {
      if (element) {
        wheelVisualElementsRef.current.set(itemId, element);
        element.style.setProperty(
          "--wheel-visual-scale",
          String(wheelScaleFactorsRef.current.get(itemId) ?? 1)
        );
        return;
      }

      wheelVisualElementsRef.current.delete(itemId);
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== "Escape") {
        return;
      }

      if (isResumeOpen) {
        setActiveResumeItemId(null);
        return;
      }

      if (isAboutOpen) {
        setActiveAboutItemId(null);
        return;
      }

      if (state.expandedStackId) {
        setExpandedStackDeferred(null);
        track(AnalyticsEvents.KEYBOARD_ESCAPE, { context: "stack" });
        return;
      }

      if (state.focusedItemId) {
        setFocusedItem(null);
        track(AnalyticsEvents.KEYBOARD_ESCAPE, { context: "macbook" });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isAboutOpen,
    isResumeOpen,
    setExpandedStackDeferred,
    setFocusedItem,
    state.expandedStackId,
    state.focusedItemId,
  ]);

  const dragDisabled =
    isInteractionLocked ||
    state.expandedStackId !== null ||
    state.focusedItemId !== null;
  const activeCanvasItemId = activeInteractionItem?.id ?? null;
  const viewportTransition = state.expandedStackId
    ? {
        x: STACK_CENTERING_TRANSITION,
        y: STACK_CENTERING_TRANSITION,
        scale: SPRING_PRESETS.smooth,
      }
    : SPRING_PRESETS.smooth;

  const renderCanvasItem = (item: CanvasItem, itemIndex: number) => {
    const isExpanded = state.expandedStackId === item.id;
    const isFocused = state.focusedItemId === item.id;
    const isSelectedItem = state.selectedItemId === item.id;
    const isActiveInteractionItem = activeCanvasItemId === item.id;

    const itemZIndex = (() => {
      if (isActiveInteractionItem) {
        return LAYER_CANVAS_ACTIVE;
      }
      if (isSelectedItem) {
        return Math.max(item.zIndex, 20);
      }
      return item.zIndex;
    })();

    return (
      <motion.div
        key={item.id}
        className="absolute top-0 left-0 will-change-transform"
        style={{
          "--wheel-visual-scale": visualScaleByItemId.get(item.id) ?? 1,
          transformOrigin: "center center",
          zIndex: itemZIndex,
        } as CSSProperties}
        initial={false}
        ref={(element) => setWheelVisualElementRef(item.id, element)}
        onPointerDownCapture={(event) => {
          if (event.button === 0 || event.pointerType === "touch") {
            selectItem(item.id);
          }
        }}
      >
        <CanvasItemRenderer
          dragDisabled={dragDisabled}
          isExpanded={isExpanded}
          isFocused={isFocused}
          isSelected={state.selectedItemId === item.id}
          item={item}
          itemIndex={itemIndex}
          onActivate={getActivateCallback(item.id)}
          onBringToFront={getBringToFrontCallback(item.id)}
          onCardHeightMeasured={getCardHeightCallback(item.id)}
          onMediaScaleUpdate={getMediaScaleCallback(item.id)}
          onTextChange={getTextChangeCallback(item.id)}
          onPositionUpdate={getPositionUpdateCallback(item.id)}
          onSelect={() => selectItem(item.id)}
          onToggleExpanded={getToggleExpandedCallback(item.id)}
          repulsionOffset={repulsionOffsets.get(item.id) ?? ZERO_OFFSET}
          scale={canvasViewport.scale}
          visualScale="var(--wheel-visual-scale)"
          instantResize={instantResizeItemIds.has(item.id)}
        />
      </motion.div>
    );
  };

  return (
    <LayoutGroup>
      <div
        className="relative h-screen w-screen overflow-hidden bg-background1"
        style={{
          boxShadow:
            "inset 0 0 0 1px rgba(15, 23, 42, 0.08), inset 0 0 100px rgba(15, 23, 42, 0.06)",
        }}
        onWheelCapture={handleWheelCapture}
      >
        <div className="pointer-events-none absolute inset-0" />

        <div
          className="relative h-full w-full"
          style={{
            perspective: "1500px",
            perspectiveOrigin: "50% 50%",
          }}
        >
          <motion.div
            animate={{
              x: canvasViewport.offsetX,
              y: canvasViewport.offsetY,
              scale: canvasViewport.scale,
            }}
            className="absolute top-0 left-0 h-full w-full will-change-transform"
            initial={false}
            style={{
              transformOrigin: "top left",
            }}
            transition={viewportTransition}
          >
            <div
              className="absolute top-0 left-0 h-full w-full will-change-transform"
              style={{
                transform: `translate3d(${canvasParallaxTransform.offsetX}px, ${canvasParallaxTransform.offsetY}px, 0)`,
                transformOrigin: `${canvasParallaxOrigin.x}px ${canvasParallaxOrigin.y}px`,
              }}
            >
              {Array.from(state.items.values()).map((item, itemIndex) =>
                renderCanvasItem(item, itemIndex)
              )}

              <AnimatePresence>
                {hasCanvasBackdrop && (
                  <motion.button
                    aria-label="Close active canvas layer"
                    className="absolute cursor-pointer bg-background1"
                    style={{
                      height: CANVAS_BACKDROP_SIZE,
                      left: -CANVAS_BACKDROP_SIZE / 2,
                      top: -CANVAS_BACKDROP_SIZE / 2,
                      width: CANVAS_BACKDROP_SIZE,
                      zIndex: LAYER_CANVAS_BACKDROP,
                    }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: CANVAS_BACKDROP_OPACITY }}
                    exit={{ opacity: 0 }}
                    type="button"
                    onClick={() => {
                      if (state.expandedStackId) {
                        setExpandedStackDeferred(null);
                        return;
                      }
                      if (state.focusedItemId) {
                        setFocusedItem(null);
                      }
                      if (state.selectedItemId) {
                        selectItem(null);
                      }
                    }}
                  />
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>

      <ResumeModal
        isOpen={isResumeOpen}
        onClose={() => setActiveResumeItemId(null)}
      />
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setActiveAboutItemId(null)}
      />

      <UnifiedControlPanel
        currentItems={Array.from(state.items.values())}
        expandedStackItem={expandedStackItem}
        maxZIndex={state.maxZIndex}
        onAddItem={handleAddItem}
        onUpdateStackTitle={updateStackTitle}
        onUpdateStackCoverContent={actions.updateStackCoverContent}
        onUpdateMediaContainerEffect={updateMediaContainerEffect}
        onAddStackProjectItem={actions.addStackProjectItem}
        onDeleteStackProjectItem={actions.deleteStackProjectItem}
        onDeleteItem={deleteItem}
        onUpdateStackProjectContent={actions.updateStackProjectContent}
        selectedItem={selectedItem}
        selectedItemId={state.selectedItemId}
        viewportState={{
          positionX: canvasViewport.offsetX,
          positionY: canvasViewport.offsetY,
          scale: canvasViewport.scale,
        }}
        viewportScale={canvasViewport.scale}
        viewportCenter={viewportCenter}
      />
    </LayoutGroup>
  );
};
