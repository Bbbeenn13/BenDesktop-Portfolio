import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { DEFAULT_CANVAS_VIEWPORT_SCALE } from "@/domain/canvas/default-viewport";
import type { MediaContainerEffect } from "@/cards/types";
import {
  debouncedSavePositions,
  immediateSavePositions,
} from "@/lib/auto-save-config";
import {
  clearCustomItemsFromIndexedDb,
  loadCustomItemsFromIndexedDb,
} from "@/canvas/persistence/custom-items-storage";
import {
  clearCanvasPersistence,
  loadCanvasPersistence,
  saveCanvasPersistence,
} from "@/canvas/persistence/persistence-store";
import {
  normalizeStackItemSize,
  PROJECT_STACK_CARD_SIZE,
  STACK_COVER_SIZE,
} from "@/canvas/stack-sizing";
import type {
  CanvasAction,
  CanvasItem,
  CanvasProjectStackItem,
  CanvasState,
  CanvasSingleItem,
  CanvasSwagStackItem,
  Position,
  Size,
  ViewportState,
} from "@/canvas/types/canvas";

const initialViewportState: ViewportState = {
  scale: DEFAULT_CANVAS_VIEWPORT_SCALE,
  positionX: 0,
  positionY: 0,
};

// ============================================================================
// LocalStorage Persistence - 本地存储持久化
// ============================================================================

const CANVAS_STORAGE_KEY = "canvas-positions-v1";
const CANVAS_CUSTOM_ITEMS_KEY = "canvas-custom-items-v1";
const LEGACY_CANVAS_CUSTOM_MEDIA_KEY = "canvas-custom-media-v1";
const LEGACY_CANVAS_IMAGES_KEY = "canvas-custom-images-v1";
const CANVAS_LAYOUT_VERSION_KEY = "canvas-layout-version-v1";
const CANVAS_LAYOUT_VERSION = "2026-05-09-local-assets-v1";
const CANVAS_PERSISTENCE_VERSION = "2026-05-04-unified-indexeddb-v1";
const MIN_VISIBLE_VIEWPORT_SCALE = 1;
const DEPRECATED_SHOWCASE_ITEM_IDS = new Set([
  "retail-design-item",
  "exposition-item",
  "prop-display-item",
  "rendering-item",
]);
const FIXED_SIZE_ITEM_IDS = new Set(["about-item", "resume-item"]);
const SUPPORTED_SINGLE_ITEM_CARD_KINDS = new Set([
  "resume",
  "about",
  "macbook",
  "image",
  "video",
  "text",
]);

const normalizeItemKind = (kind: string) => {
  return kind;
};

// biome-ignore lint/suspicious/noExplicitAny: runtime validation function for loaded data
const normalizeLoadedCanvasItem = (item: any): CanvasItem | null => {
  if (!(item && typeof item === "object")) {
    return null;
  }

  const normalizedKind = normalizeItemKind(item.kind);
  if (normalizedKind === "singleitem") {
    if (
      !(
        SUPPORTED_SINGLE_ITEM_CARD_KINDS.has(item.card?.kind) &&
        item.card?.size &&
        typeof item.card.size.width === "number"
      )
    ) {
      return null;
    }
    return {
      ...item,
      kind: "singleitem",
    } satisfies CanvasItem;
  }

  if (normalizedKind === "projectstack") {
    if (
      !(item.cover?.size && Array.isArray(item.stack)) ||
      item.stack.some(
        // biome-ignore lint/suspicious/noExplicitAny: runtime validation for loaded data
        (card: any) =>
          !(card && typeof card === "object" && "size" in card && card.size)
      )
    ) {
      return null;
    }
    return {
      ...item,
      kind: "projectstack",
    } satisfies CanvasItem;
  }

  if (normalizedKind === "swagstack") {
    return {
      ...item,
      kind: "swagstack",
    } satisfies CanvasItem;
  }

  return null;
};

const normalizeSavedItemKind = (kind: string): SavedItemSize["kind"] => {
  return kind as SavedItemSize["kind"];
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null;
};

const normalizeSavedItemContent = (
  value: unknown
): SavedItemContent | undefined => {
  if (!isRecord(value) || typeof value.kind !== "string") {
    return undefined;
  }

  if (value.kind === "singleitem") {
    const card = value.card;
    if (!isRecord(card) || typeof card.kind !== "string") {
      return undefined;
    }

    return {
      kind: "singleitem",
      card: {
        kind: card.kind as CanvasSingleItem["card"]["kind"],
        content: card.content as CanvasSingleItem["card"]["content"],
      },
    };
  }

  if (value.kind === "projectstack") {
    if (!Array.isArray(value.stack)) {
      return undefined;
    }

    return {
      kind: "projectstack",
      title: typeof value.title === "string" ? value.title : undefined,
      coverContent:
        (value.coverContent as CanvasProjectStackItem["cover"]["content"]) ??
        ({} as CanvasProjectStackItem["cover"]["content"]),
      stack: value.stack as CanvasProjectStackItem["stack"],
    };
  }

  if (value.kind === "swagstack") {
    if (!Array.isArray(value.swags)) {
      return undefined;
    }

    return {
      kind: "swagstack",
      title: typeof value.title === "string" ? value.title : undefined,
      coverContent:
        (value.coverContent as CanvasSwagStackItem["cover"]["content"]) ??
        ({} as CanvasSwagStackItem["cover"]["content"]),
      swags: value.swags as CanvasSwagStackItem["swags"],
    };
  }

  return undefined;
};

const getCustomItems = (
  items: Map<string, CanvasItem>,
  initialItemIds: Set<string>
) => {
  const customItems: CanvasItem[] = [];

  for (const [id, item] of items.entries()) {
    if (!initialItemIds.has(id)) {
      customItems.push(item);
    }
  }

  return customItems;
};

const normalizeCustomItems = (rawItems: unknown): CanvasItem[] => {
  if (!Array.isArray(rawItems)) {
    return [];
  }

  return rawItems
    .map((item) => normalizeLoadedCanvasItem(item))
    .filter((item): item is CanvasItem => item !== null);
};

const filterDeprecatedShowcaseItems = (items: CanvasItem[]) => {
  return items.filter((item) => !DEPRECATED_SHOWCASE_ITEM_IDS.has(item.id));
};

interface SavedItemSize {
  kind: CanvasItem["kind"];
  card?: { current: Size; base?: Size };
  cover?: { current: Size; base?: Size };
  stack?: Array<{ id: string; current: Size; base?: Size }>;
}

interface SavedSingleItemContent {
  kind: CanvasSingleItem["kind"];
  card: Pick<CanvasSingleItem["card"], "kind" | "content">;
}

interface SavedProjectStackContent {
  kind: CanvasProjectStackItem["kind"];
  title?: string;
  coverContent: CanvasProjectStackItem["cover"]["content"];
  stack: CanvasProjectStackItem["stack"];
}

interface SavedSwagStackContent {
  kind: CanvasSwagStackItem["kind"];
  title?: string;
  coverContent: CanvasSwagStackItem["cover"]["content"];
  swags: CanvasSwagStackItem["swags"];
}

type SavedItemContent =
  | SavedSingleItemContent
  | SavedProjectStackContent
  | SavedSwagStackContent;

interface SavedItemLayout {
  position: Position;
  zIndex: number;
  size?: SavedItemSize;
  content?: SavedItemContent;
}

interface SavedCanvasState {
  items: Record<string, SavedItemLayout>;
  deletedItemIds: string[];
  viewportState: ViewportState;
  maxZIndex: number;
  customItems: CanvasItem[];
  layoutVersion: string;
  persistenceVersion: string;
  timestamp: number;
}

const clampSize = (value: number) => Math.min(2200, Math.max(80, value));
const roundScaledSize = (value: number) => Math.round(value * 100) / 100;

const scaleSize = (
  size: Size,
  scaleFactor: number,
  defaults: { width?: number; height?: number } = {}
): Size => {
  const baseWidth = size.width ?? defaults.width;
  const baseHeight = size.height ?? defaults.height;
  const nextWidth =
    typeof baseWidth === "number"
      ? clampSize(roundScaledSize(baseWidth * scaleFactor))
      : undefined;
  const nextHeight =
    typeof baseHeight === "number"
      ? clampSize(roundScaledSize(baseHeight * scaleFactor))
      : undefined;

  return {
    ...size,
    width: nextWidth,
    height: nextHeight,
  };
};

const getItemCollapsedBounds = (
  item: CanvasItem
): { width: number; height: number } => {
  if (item.kind === "singleitem") {
    return {
      width: item.card.size.width ?? 260,
      height: item.card.size.height ?? 360,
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

const extractSavedItemSize = (item: CanvasItem): SavedItemSize => {
  if (FIXED_SIZE_ITEM_IDS.has(item.id)) {
    return { kind: item.kind };
  }

  if (item.kind === "singleitem") {
    if (!item.card?.size) {
      return { kind: item.kind };
    }
    return {
      kind: item.kind,
      card: {
        current: {
          width: item.card.size.width,
          height: item.card.size.height,
        },
        base: item.card.baseSize
          ? {
              width: item.card.baseSize.width,
              height: item.card.baseSize.height,
            }
          : undefined,
      },
    };
  }

  if (item.kind === "projectstack") {
    if (!(item.cover?.size && Array.isArray(item.stack))) {
      return { kind: item.kind };
    }
    return {
      kind: item.kind,
      cover: {
        current: {
          width: item.cover.size.width,
          height: item.cover.size.height,
        },
        base: item.cover.baseSize
          ? {
              width: item.cover.baseSize.width,
              height: item.cover.baseSize.height,
            }
          : undefined,
      },
      stack: item.stack
        .filter((card) => card?.size)
        .map((card) => ({
          id: card.id,
          current: {
            width: card.size.width,
            height: card.size.height,
          },
          base: card.baseSize
            ? {
                width: card.baseSize.width,
                height: card.baseSize.height,
              }
            : undefined,
        })),
    };
  }

  return {
    kind: item.kind,
    ...(item.cover?.size
      ? {
          cover: {
            current: {
              width: item.cover.size.width,
              height: item.cover.size.height,
            },
            base: item.cover.baseSize
              ? {
                  width: item.cover.baseSize.width,
                  height: item.cover.baseSize.height,
                }
              : undefined,
          },
        }
      : {}),
  };
};

const extractSavedItemContent = (item: CanvasItem): SavedItemContent => {
  if (item.kind === "singleitem") {
    return {
      kind: item.kind,
      card: {
        kind: item.card.kind,
        content: item.card.content,
      },
    };
  }

  if (item.kind === "projectstack") {
    return {
      kind: item.kind,
      title: item.title,
      coverContent: item.cover.content,
      stack: item.stack,
    };
  }

  return {
    kind: item.kind,
    title: item.title,
    coverContent: item.cover.content,
    swags: item.swags,
  };
};

const mergeDefinedObject = <T extends object>(
  base: T,
  override: unknown
): T => {
  if (!isRecord(override)) {
    return base;
  }

  const merged: Record<string, unknown> = {
    ...(base as unknown as Record<string, unknown>),
  };
  for (const [key, value] of Object.entries(override)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }

  return merged as unknown as T;
};

const mergeSavedProjectStackCards = (
  baseStack: CanvasProjectStackItem["stack"],
  savedStack: CanvasProjectStackItem["stack"]
): CanvasProjectStackItem["stack"] => {
  const baseById = new Map(baseStack.map((card) => [card.id, card] as const));

  return savedStack.map((savedCard) => {
    const baseCard = baseById.get(savedCard.id);
    if (!(baseCard && baseCard.kind === savedCard.kind)) {
      return {
        ...savedCard,
        size: savedCard.size ? { ...savedCard.size } : savedCard.size,
        baseSize: savedCard.baseSize ? { ...savedCard.baseSize } : savedCard.baseSize,
      };
    }

    return {
      ...baseCard,
      ...savedCard,
      content: mergeDefinedObject(baseCard.content, savedCard.content),
      size: savedCard.size ? { ...baseCard.size, ...savedCard.size } : baseCard.size,
      baseSize: savedCard.baseSize
        ? { ...baseCard.baseSize, ...savedCard.baseSize }
        : baseCard.baseSize,
    } as typeof savedCard;
  });
};

const applySavedItemContent = (
  item: CanvasItem,
  saved?: SavedItemContent
): CanvasItem => {
  if (!saved || saved.kind !== item.kind) {
    return item;
  }

  if (item.kind === "singleitem") {
    if (saved.kind !== "singleitem" || saved.card.kind !== item.card.kind) {
      return item;
    }

    return {
      ...item,
      card: {
        ...item.card,
        content: mergeDefinedObject(item.card.content, saved.card.content),
      } as CanvasSingleItem["card"],
    };
  }

  if (item.kind === "projectstack") {
    if (saved.kind !== "projectstack") {
      return item;
    }

    return {
      ...item,
      title: saved.title,
      cover: {
        ...item.cover,
        content: mergeDefinedObject(item.cover.content, saved.coverContent),
      },
      stack: mergeSavedProjectStackCards(item.stack, saved.stack),
    };
  }

  if (saved.kind !== "swagstack") {
    return item;
  }

  return {
    ...item,
    title: saved.title,
    cover: {
      ...item.cover,
      content: mergeDefinedObject(item.cover.content, saved.coverContent),
    },
    swags: [...saved.swags],
  };
};

const applySavedItemSize = (
  item: CanvasItem,
  saved?: SavedItemSize
): CanvasItem => {
  if (FIXED_SIZE_ITEM_IDS.has(item.id)) {
    return item;
  }

  if (!(saved && normalizeSavedItemKind(saved.kind) === item.kind)) {
    return item;
  }

  if (item.kind === "singleitem") {
    if (!saved.card) {
      return item;
    }
    return {
      ...item,
      card: {
        ...item.card,
        size: {
          ...item.card.size,
          ...saved.card.current,
        },
        baseSize: saved.card.base
          ? {
              ...saved.card.base,
            }
          : item.card.baseSize,
      },
    };
  }

  if (item.kind === "projectstack") {
    const stackSizeMap = new Map(
      (saved.stack ?? []).map(
        (stackEntry) => [stackEntry.id, stackEntry] as const
      )
    );

    return {
      ...item,
      cover: saved.cover
        ? {
            ...item.cover,
            size: {
              ...item.cover.size,
              ...saved.cover.current,
            },
            baseSize: saved.cover.base
              ? {
                  ...saved.cover.base,
                }
              : item.cover.baseSize,
          }
        : item.cover,
      stack: item.stack.map((card) => {
        const savedStackEntry = stackSizeMap.get(card.id);
        if (!savedStackEntry) {
          return card;
        }
        return {
          ...card,
          size: {
            ...card.size,
            ...savedStackEntry.current,
          },
          baseSize: savedStackEntry.base
            ? {
                ...savedStackEntry.base,
              }
            : card.baseSize,
        };
      }),
    };
  }

  if (!saved.cover) {
    return item;
  }
  return {
    ...item,
    cover: {
      ...item.cover,
      size: {
        ...item.cover.size,
        ...saved.cover.current,
      },
      baseSize: saved.cover.base
        ? {
            ...saved.cover.base,
          }
        : item.cover.baseSize,
    },
  };
};

/**
 * 将画布状态保存到 localStorage
 * 保存位置信息和 z-index，以及用户添加的自定义图片
 */
const saveLegacyCanvasState = (
  items: Map<string, CanvasItem>,
  viewportState: ViewportState,
  maxZIndex: number,
  initialItemIds: Set<string>
) => {
  try {
    // 只保存必要的数据：位置、z-index
    const itemsToSave: Record<string, SavedItemLayout> = {};
    // 保存用户添加的自定义图片（id 以 "image-" 开头）
    const customItems = getCustomItems(items, initialItemIds);

    for (const [id, item] of items.entries()) {
      itemsToSave[id] = {
        position: item.position,
        zIndex: item.zIndex,
        size: extractSavedItemSize(item),
        content: extractSavedItemContent(item),
      };
      // positions only
    }
    const deletedItemIds = Array.from(initialItemIds).filter(
      (id) => !items.has(id)
    );

    const saveData = {
      items: itemsToSave,
      deletedItemIds,
      viewportState,
      maxZIndex,
      timestamp: Date.now(),
    };

    localStorage.setItem(CANVAS_STORAGE_KEY, JSON.stringify(saveData));

    // Persist custom items separately so they survive refresh/restart
    if (customItems.length > 0) {
      localStorage.setItem(
        CANVAS_CUSTOM_ITEMS_KEY,
        JSON.stringify(customItems)
      );
    } else {
      localStorage.removeItem(CANVAS_CUSTOM_ITEMS_KEY);
      localStorage.removeItem(LEGACY_CANVAS_CUSTOM_MEDIA_KEY);
      localStorage.removeItem(LEGACY_CANVAS_IMAGES_KEY);
    }
  } catch (error) {
    console.error("Failed to save canvas state:", error);
  }
};

/**
 * 从 localStorage 加载画布位置数据
 */
const loadLegacyCanvasState = (): {
  items: Record<string, SavedItemLayout>;
  deletedItemIds: string[];
  viewportState: ViewportState;
  maxZIndex: number;
  customItems: CanvasItem[];
  timestamp: number;
} | null => {
  try {
    // Load custom user-added items
    let customItems: CanvasItem[] = [];
    try {
      const savedItems =
        localStorage.getItem(CANVAS_CUSTOM_ITEMS_KEY) ||
        localStorage.getItem(LEGACY_CANVAS_CUSTOM_MEDIA_KEY) ||
        localStorage.getItem(LEGACY_CANVAS_IMAGES_KEY);
      if (savedItems) {
        const parsedItems = JSON.parse(savedItems);
        customItems = Array.isArray(parsedItems)
          ? parsedItems
              .map((item) => normalizeLoadedCanvasItem(item))
              .filter((item): item is CanvasItem => item !== null)
          : [];
        customItems = filterDeprecatedShowcaseItems(customItems);
      }
    } catch (e) {
      console.error("Failed to load custom items:", e);
    }

    const saved = localStorage.getItem(CANVAS_STORAGE_KEY);
    if (!saved) {
      return customItems.length > 0
        ? {
            items: {},
            deletedItemIds: [],
            viewportState: initialViewportState,
            maxZIndex: 0,
            customItems,
            timestamp: 0,
          }
        : null;
    }

    const parsed = JSON.parse(saved);

    const normalizedItems: Record<string, SavedItemLayout> = {};
    for (const [id, item] of Object.entries(parsed.items || {})) {
      if (!(item && typeof item === "object")) {
        continue;
      }

      const rawSize = (item as SavedItemLayout).size;
      const rawContent = (item as SavedItemLayout).content;
      const normalizedSize =
        rawSize && typeof rawSize === "object"
          ? {
              ...rawSize,
              kind: normalizeSavedItemKind(rawSize.kind),
            }
          : rawSize;
      const normalizedContent = normalizeSavedItemContent(rawContent);

      normalizedItems[id] = {
        ...(item as SavedItemLayout),
        size: normalizedSize,
        content: normalizedContent,
      };
    }

    return {
      items: normalizedItems,
      deletedItemIds: Array.isArray(parsed.deletedItemIds)
        ? parsed.deletedItemIds
        : [],
      viewportState: parsed.viewportState || initialViewportState,
      maxZIndex: parsed.maxZIndex || 0,
      customItems,
      timestamp: typeof parsed.timestamp === "number" ? parsed.timestamp : 0,
    };
  } catch (error) {
    console.error("Failed to load canvas state:", error);
    return null;
  }
};

const mergeCustomItems = (primary: CanvasItem[], secondary: CanvasItem[]) => {
  const merged = new Map<string, CanvasItem>();
  for (const item of secondary) {
    merged.set(item.id, item);
  }
  for (const item of primary) {
    merged.set(item.id, item);
  }
  return Array.from(merged.values());
};

const normalizeSavedCanvasState = (
  persisted: SavedCanvasState
): SavedCanvasState => ({
  items: persisted.items && typeof persisted.items === "object" ? persisted.items : {},
  deletedItemIds: Array.isArray(persisted.deletedItemIds)
    ? persisted.deletedItemIds
    : [],
  viewportState: normalizeViewportState(
    persisted.viewportState ?? initialViewportState
  ),
  maxZIndex: typeof persisted.maxZIndex === "number" ? persisted.maxZIndex : 0,
  customItems: filterDeprecatedShowcaseItems(
    normalizeCustomItems(persisted.customItems)
  ),
  layoutVersion: persisted.layoutVersion ?? CANVAS_LAYOUT_VERSION,
  persistenceVersion:
    persisted.persistenceVersion ?? CANVAS_PERSISTENCE_VERSION,
  timestamp: typeof persisted.timestamp === "number" ? persisted.timestamp : 0,
});

const saveCanvasState = async (
  items: Map<string, CanvasItem>,
  viewportState: ViewportState,
  maxZIndex: number,
  initialItemIds: Set<string>
) => {
  const itemsToSave: Record<string, SavedItemLayout> = {};
  const customItems = getCustomItems(items, initialItemIds);
  for (const [id, item] of items.entries()) {
    itemsToSave[id] = {
      position: item.position,
      zIndex: item.zIndex,
      size: extractSavedItemSize(item),
      content: extractSavedItemContent(item),
    };
  }

  const payload: SavedCanvasState = {
    items: itemsToSave,
    deletedItemIds: Array.from(initialItemIds).filter((id) => !items.has(id)),
    viewportState,
    maxZIndex,
    customItems,
    layoutVersion: CANVAS_LAYOUT_VERSION,
    persistenceVersion: CANVAS_PERSISTENCE_VERSION,
    timestamp: Date.now(),
  };

  try {
    await saveCanvasPersistence(payload);
    saveLegacyCanvasState(items, viewportState, maxZIndex, initialItemIds);
  } catch (error) {
    console.error("Failed to save indexedDB canvas state:", error);
    saveLegacyCanvasState(items, viewportState, maxZIndex, initialItemIds);
  }
};

const loadCanvasState = async (): Promise<SavedCanvasState | null> => {
  let persistedState: SavedCanvasState | null = null;
  try {
    const persisted = await loadCanvasPersistence<SavedCanvasState>();
    if (persisted) {
      persistedState = normalizeSavedCanvasState(persisted);
      if (persistedState.layoutVersion !== CANVAS_LAYOUT_VERSION) {
        await clearCanvasPersistence();
        persistedState = null;
      }
    }
  } catch (error) {
    console.error("Failed to read indexedDB canvas state:", error);
  }

  const legacyState = loadLegacyCanvasState();
  let customItems = legacyState?.customItems ?? [];

  // Legacy indexedDB custom-items is now migration-only data.
  // Reading it on every boot can resurrect cards that users already deleted.
  const shouldReadLegacyIndexedDb = !(persistedState || legacyState);
  if (shouldReadLegacyIndexedDb) {
    try {
      const legacyIndexedDbItems = await loadCustomItemsFromIndexedDb();
      if (legacyIndexedDbItems.length > 0) {
        customItems = mergeCustomItems(legacyIndexedDbItems, customItems);
      }
    } catch (error) {
      console.error("Failed to load legacy indexedDB custom items:", error);
    }
  }

  customItems = filterDeprecatedShowcaseItems(customItems);

  let legacySnapshot: SavedCanvasState | null = null;
  if (legacyState) {
    legacySnapshot = {
      items: legacyState.items,
      deletedItemIds: legacyState.deletedItemIds,
      viewportState: normalizeViewportState(legacyState.viewportState),
      maxZIndex: legacyState.maxZIndex,
      customItems,
      layoutVersion: CANVAS_LAYOUT_VERSION,
      persistenceVersion: CANVAS_PERSISTENCE_VERSION,
      timestamp: legacyState.timestamp,
    };
  } else if (customItems.length > 0) {
    legacySnapshot = {
      items: {},
      deletedItemIds: [],
      viewportState: initialViewportState,
      maxZIndex: customItems.reduce((max, item) => Math.max(max, item.zIndex), 0),
      customItems,
      layoutVersion: CANVAS_LAYOUT_VERSION,
      persistenceVersion: CANVAS_PERSISTENCE_VERSION,
      timestamp: Date.now(),
    };
  }

  if (persistedState && legacySnapshot) {
    try {
      await saveCanvasPersistence(legacySnapshot);
    } catch (error) {
      console.error("Failed to sync legacy canvas snapshot:", error);
    }
    return legacySnapshot;
  }

  if (persistedState) {
    return persistedState;
  }

  if (!legacySnapshot) {
    return null;
  }

  try {
    await saveCanvasPersistence(legacySnapshot);
  } catch (error) {
    console.error("Failed to migrate legacy canvas state:", error);
  }

  return legacySnapshot;
};

function normalizeViewportState(viewportState: ViewportState): ViewportState {
  return viewportState.scale < MIN_VISIBLE_VIEWPORT_SCALE
    ? initialViewportState
    : viewportState;
}

/**
 * 清除保存的画布状态
 */
export const clearSavedCanvasState = () => {
  clearCanvasPersistence().catch((error) => {
    console.error("Failed to clear indexedDB canvas state:", error);
  });

  try {
    localStorage.removeItem(CANVAS_STORAGE_KEY);
    localStorage.removeItem(CANVAS_CUSTOM_ITEMS_KEY);
    localStorage.removeItem(LEGACY_CANVAS_CUSTOM_MEDIA_KEY);
    localStorage.removeItem(LEGACY_CANVAS_IMAGES_KEY);
    localStorage.removeItem(CANVAS_LAYOUT_VERSION_KEY);
  } catch (error) {
    console.error("Failed to clear canvas state:", error);
  }

  clearCustomItemsFromIndexedDb().catch((error) => {
    console.error("Failed to clear indexedDB custom items:", error);
  });
};

export const canvasReducer = (
  state: CanvasState,
  action: CanvasAction
): CanvasState => {
  switch (action.type) {
    case "UPDATE_ITEM_POSITION": {
      const item = state.items.get(action.payload.id);
      if (!item) {
        return state;
      }

      if (
        item.position.x === action.payload.position.x &&
        item.position.y === action.payload.position.y
      ) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(action.payload.id, {
        ...item,
        position: action.payload.position,
      });
      return { ...state, items: newItems };
    }

    case "BRING_ITEM_TO_FRONT": {
      const item = state.items.get(action.payload.id);
      if (item) {
        const newZIndex = state.maxZIndex + 1;
        const newItems = new Map(state.items);
        newItems.set(action.payload.id, {
          ...item,
          zIndex: newZIndex,
        });
        return { ...state, items: newItems, maxZIndex: newZIndex };
      }
      return state;
    }

    case "SELECT_ITEM": {
      return { ...state, selectedItemId: action.payload.id };
    }

    case "SET_EXPANDED_STACK": {
      return { ...state, expandedStackId: action.payload.id };
    }

    case "UPDATE_VIEWPORT": {
      if (
        state.viewportState.scale === action.payload.scale &&
        state.viewportState.positionX === action.payload.positionX &&
        state.viewportState.positionY === action.payload.positionY
      ) {
        return state;
      }
      return { ...state, viewportState: action.payload };
    }

    case "LOAD_STATE": {
      return {
        ...state,
        ...action.payload,
      };
    }

    case "ADD_ITEM": {
      const newItems = new Map(state.items);
      const newZIndex = state.maxZIndex + 1;
      newItems.set(
        action.payload.id,
        normalizeStackItemSize({
          ...action.payload,
          zIndex: newZIndex,
        })
      );
      return { ...state, items: newItems, maxZIndex: newZIndex };
    }

    case "DELETE_ITEM": {
      const newItems = new Map(state.items);
      newItems.delete(action.payload.id);
      return {
        ...state,
        items: newItems,
        selectedItemId:
          state.selectedItemId === action.payload.id
            ? null
            : state.selectedItemId,
        expandedStackId:
          state.expandedStackId === action.payload.id
            ? null
            : state.expandedStackId,
        focusedItemId:
          state.focusedItemId === action.payload.id
            ? null
            : state.focusedItemId,
      };
    }

    case "RESET_ITEMS": {
      const initialItemsMap = new Map<string, CanvasItem>();
      let maxZIndex = 0;

      for (const item of action.payload.initialItems) {
        initialItemsMap.set(item.id, normalizeStackItemSize(item));
        maxZIndex = Math.max(maxZIndex, item.zIndex);
      }

      return {
        ...state,
        items: initialItemsMap,
        maxZIndex,
        selectedItemId: null,
        expandedStackId: null,
        focusedItemId: null,
      };
    }

    case "UPDATE_CARD_HEIGHT": {
      const { itemId, cardId, height } = action.payload;
      const item = state.items.get(itemId);
      if (!item) {
        return state;
      }

      const newItems = new Map(state.items);

      if (item.kind === "singleitem") {
        // Single item: update the card directly
        if (item.card.id === cardId && item.card.size.height !== height) {
          newItems.set(itemId, {
            ...item,
            card: {
              ...item.card,
              size: { ...item.card.size, height },
            },
          });
          return { ...state, items: newItems };
        }
        return state;
      }

      if (item.kind === "swagstack") {
        // Swag stack item: update the cover card
        if (item.cover.id === cardId && item.cover.size.height !== height) {
          newItems.set(itemId, {
            ...item,
            cover: {
              ...item.cover,
              size: { ...item.cover.size, height },
            },
          });
          return { ...state, items: newItems };
        }
        return state;
      }

      // Stack item (kind === "projectstack"): check cover and stack cards
      if (item.kind !== "projectstack") {
        return state;
      }

      if (item.cover.id === cardId) {
        if (item.cover.size.height === height) {
          return state; // No change needed
        }
        newItems.set(itemId, {
          ...item,
          cover: {
            ...item.cover,
            size: { ...item.cover.size, height },
          },
        });
        return { ...state, items: newItems };
      }

      const stackIndex = item.stack.findIndex((c) => c.id === cardId);
      if (stackIndex === -1) {
        return state;
      }

      const stackCard = item.stack[stackIndex];
      if (stackCard.size.height === height) {
        return state; // No change needed
      }

      const newStack = [...item.stack];
      newStack[stackIndex] = {
        ...stackCard,
        size: { ...stackCard.size, height },
      };

      newItems.set(itemId, {
        ...item,
        stack: newStack,
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_MEDIA_SCALE": {
      const { itemId, scale } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind === "singleitem")) {
        return state;
      }

      if (item.card.kind === "image") {
        const currentScale = item.card.content.scale ?? 1;
        if (currentScale === scale) {
          return state;
        }

        const newItems = new Map(state.items);
        newItems.set(itemId, {
          ...item,
          card: {
            ...item.card,
            content: {
              ...item.card.content,
              scale,
            },
          },
        });
        return { ...state, items: newItems };
      }

      if (item.card.kind === "video") {
        const currentScale = item.card.content.scale ?? 1;
        if (currentScale === scale) {
          return state;
        }

        const newItems = new Map(state.items);
        newItems.set(itemId, {
          ...item,
          card: {
            ...item.card,
            content: {
              ...item.card.content,
              scale,
            },
          },
        });
        return { ...state, items: newItems };
      }

      return state;
    }

    case "UPDATE_MEDIA_CONTAINER_EFFECT": {
      const { itemId, effect } = action.payload;
      const item = state.items.get(itemId);
      if (
        !(
          item &&
          item.kind === "singleitem" &&
          (item.card.kind === "image" || item.card.kind === "video")
        )
      ) {
        return state;
      }

      const currentEffect = item.card.content.containerEffect;
      if (
        currentEffect?.enabled === effect.enabled &&
        currentEffect?.preset === effect.preset &&
        currentEffect?.blurPx === effect.blurPx &&
        currentEffect?.centerClearPercent === effect.centerClearPercent
      ) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        card: {
          ...item.card,
          content: {
            ...item.card.content,
            containerEffect: effect,
          },
        },
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_TEXT_CARD_CONTENT": {
      const { itemId, text } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind === "singleitem" && item.card.kind === "text")) {
        return state;
      }

      if (item.card.content.text === text) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        card: {
          ...item.card,
          content: {
            ...item.card.content,
            text,
          },
        },
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_STACK_TITLE": {
      const { itemId, title } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind !== "singleitem")) {
        return state;
      }

      if ((item.title ?? "") === title) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        title,
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_ITEM_SCALE": {
      const { itemId, scaleFactor } = action.payload;
      const item = state.items.get(itemId);
      if (!item) {
        return state;
      }

      if (FIXED_SIZE_ITEM_IDS.has(itemId)) {
        return state;
      }

      if (Math.abs(scaleFactor - 1) < 0.0001) {
        return state;
      }

      const newItems = new Map(state.items);
      const previousBounds = getItemCollapsedBounds(item);

      if (item.kind === "singleitem") {
        const baseSize = item.card.baseSize ?? {
          width: item.card.size.width,
          height: item.card.size.height,
        };
        const nextCardSize = scaleSize(item.card.size, scaleFactor, {
          width: 260,
          height: 360,
        });
        const nextBounds = {
          width: nextCardSize.width ?? previousBounds.width,
          height: nextCardSize.height ?? previousBounds.height,
        };
        newItems.set(itemId, {
          ...item,
          position: {
            x: item.position.x - (nextBounds.width - previousBounds.width) / 2,
            y:
              item.position.y - (nextBounds.height - previousBounds.height) / 2,
          },
          card: {
            ...item.card,
            size: nextCardSize,
            baseSize,
          },
        });
        return { ...state, items: newItems };
      }

      if (item.kind === "projectstack") {
        const coverBaseSize = item.cover.baseSize ?? {
          width: item.cover.size.width,
          height: item.cover.size.height,
        };
        const nextCoverSize = scaleSize(item.cover.size, scaleFactor, {
          width: STACK_COVER_SIZE.width,
          height: STACK_COVER_SIZE.height,
        });
        const nextBounds = {
          width: nextCoverSize.width ?? previousBounds.width,
          height: nextCoverSize.height ?? previousBounds.height,
        };
        newItems.set(itemId, {
          ...item,
          position: {
            x: item.position.x - (nextBounds.width - previousBounds.width) / 2,
            y:
              item.position.y - (nextBounds.height - previousBounds.height) / 2,
          },
          cover: {
            ...item.cover,
            size: nextCoverSize,
            baseSize: coverBaseSize,
          },
          stack: item.stack.map((card) => ({
            ...card,
            baseSize: card.baseSize ?? {
              width: card.size.width,
              height: card.size.height,
            },
            size: scaleSize(card.size, scaleFactor, {
              width: PROJECT_STACK_CARD_SIZE.width,
              height: PROJECT_STACK_CARD_SIZE.height,
            }),
          })),
        });
        return { ...state, items: newItems };
      }

      const coverBaseSize = item.cover.baseSize ?? {
        width: item.cover.size.width,
        height: item.cover.size.height,
      };
      const nextCoverSize = scaleSize(item.cover.size, scaleFactor, {
        width: STACK_COVER_SIZE.width,
        height: STACK_COVER_SIZE.height,
      });
      const nextBounds = {
        width: nextCoverSize.width ?? previousBounds.width,
        height: nextCoverSize.height ?? previousBounds.height,
      };
      newItems.set(itemId, {
        ...item,
        position: {
          x: item.position.x - (nextBounds.width - previousBounds.width) / 2,
          y: item.position.y - (nextBounds.height - previousBounds.height) / 2,
        },
        cover: {
          ...item.cover,
          size: nextCoverSize,
          baseSize: coverBaseSize,
        },
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_STACK_PROJECT_CONTENT": {
      const { itemId, cardId, content } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind === "projectstack")) {
        return state;
      }

      const stackIndex = item.stack.findIndex((card) => card.id === cardId);
      if (stackIndex === -1) {
        return state;
      }

      const targetCard = item.stack[stackIndex];
      if (targetCard.kind !== "project") {
        return state;
      }

      const nextImage = content.image ?? targetCard.content.image;
      const nextTitle = content.title ?? targetCard.content.title;
      const nextDescription =
        content.description ?? targetCard.content.description;

      if (
        nextImage === targetCard.content.image &&
        nextTitle === targetCard.content.title &&
        nextDescription === targetCard.content.description
      ) {
        return state;
      }

      const nextStack = [...item.stack];
      nextStack[stackIndex] = {
        ...targetCard,
        content: {
          ...targetCard.content,
          image: nextImage,
          title: nextTitle,
          description: nextDescription,
        },
      };

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        stack: nextStack,
      });
      return { ...state, items: newItems };
    }

    case "ADD_STACK_PROJECT_ITEM": {
      const { itemId, card } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind === "projectstack")) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        stack: [...item.stack, card],
      });
      return { ...state, items: newItems };
    }

    case "DELETE_STACK_PROJECT_ITEM": {
      const { itemId, cardId } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind === "projectstack")) {
        return state;
      }

      const nextStack = item.stack.filter((card) => card.id !== cardId);
      if (nextStack.length === item.stack.length) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        stack: nextStack,
      });
      return { ...state, items: newItems };
    }

    case "UPDATE_STACK_COVER_CONTENT": {
      const { itemId, content } = action.payload;
      const item = state.items.get(itemId);
      if (!(item && item.kind !== "singleitem")) {
        return state;
      }

      if (item.kind === "projectstack") {
        const nextImage = content.image ?? item.cover.content.image;
        const nextCompany = content.company ?? item.cover.content.company;
        const nextTitle = content.title ?? item.cover.content.title;

        if (
          nextImage === item.cover.content.image &&
          nextCompany === item.cover.content.company &&
          nextTitle === item.cover.content.title
        ) {
          return state;
        }

        const newItems = new Map(state.items);
        newItems.set(itemId, {
          ...item,
          cover: {
            ...item.cover,
            content: {
              ...item.cover.content,
              image: nextImage,
              company: nextCompany,
              title: nextTitle,
            },
          },
        });
        return { ...state, items: newItems };
      }

      const nextImage = content.image ?? item.cover.content.image;
      if (nextImage === item.cover.content.image) {
        return state;
      }

      const newItems = new Map(state.items);
      newItems.set(itemId, {
        ...item,
        cover: {
          ...item.cover,
          content: {
            ...item.cover.content,
            image: nextImage,
          },
        },
      });
      return { ...state, items: newItems };
    }

    case "SET_FOCUSED_ITEM": {
      return { ...state, focusedItemId: action.payload.id };
    }

    default:
      return state;
  }
};

export const useCanvasState = (initialItems: CanvasItem[] = []) => {
  const initialItemsRef = useRef(initialItems);
  const hasHydratedRef = useRef(false);
  initialItemsRef.current = initialItems;

  const [state, dispatch] = useReducer(canvasReducer, {
    items: new Map(),
    selectedItemId: null,
    expandedStackId: null,
    maxZIndex: initialItems.length,
    viewportState: initialViewportState,
    focusedItemId: null,
  });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const { items, viewportState, maxZIndex } = state;

  // 初始化：加载保存的位置数据和自定义图片
  useEffect(() => {
    let isCancelled = false;

    const hydrate = async () => {
      const savedState = await loadCanvasState();
      const hasLatestLayoutVersion =
        savedState?.layoutVersion === CANVAS_LAYOUT_VERSION;
      const customItems = savedState?.customItems ?? [];

      const itemsMap = new Map<string, CanvasItem>();
      let maxZIndex = 0;
      const deletedItemIds = new Set(savedState?.deletedItemIds ?? []);

      // 1. 加载初始 items
      for (const item of initialItems) {
        if (deletedItemIds.has(item.id)) {
          continue;
        }
        const shouldResetSavedPosition =
          item.id === "rendering-item" && !hasLatestLayoutVersion;
        // 如果有保存的位置数据，使用保存的位置
        const savedItem = savedState?.items[item.id];
        const itemWithSavedLayout = {
          ...item,
          position:
            !shouldResetSavedPosition && savedItem?.position
              ? savedItem.position
              : item.position,
          zIndex:
            !shouldResetSavedPosition && typeof savedItem?.zIndex === "number"
              ? savedItem.zIndex
              : item.zIndex,
        };
        const itemWithSavedContent = applySavedItemContent(
          itemWithSavedLayout,
          savedItem?.content
        );
        const hydratedItem = applySavedItemSize(
          itemWithSavedContent,
          savedItem?.size
        );
        itemsMap.set(item.id, normalizeStackItemSize(hydratedItem));
        maxZIndex = Math.max(
          maxZIndex,
          !shouldResetSavedPosition && typeof savedItem?.zIndex === "number"
            ? savedItem.zIndex
            : item.zIndex
        );
      }

      // 2. Load custom user-added items
      if (customItems.length > 0) {
        for (const item of customItems) {
          // Only add items that don't already exist in initial content
          if (!itemsMap.has(item.id)) {
            itemsMap.set(item.id, normalizeStackItemSize(item));
            maxZIndex = Math.max(maxZIndex, item.zIndex);
          }
        }
      }

      // Preserve runtime-added items to avoid clobbering user actions
      // while async hydration is still in progress.
      for (const [id, item] of stateRef.current.items.entries()) {
        if (!itemsMap.has(id)) {
          itemsMap.set(id, normalizeStackItemSize(item));
          maxZIndex = Math.max(maxZIndex, item.zIndex);
        }
      }

      if (isCancelled) {
        return;
      }

      dispatch({
        type: "LOAD_STATE",
        payload: {
          items: itemsMap,
          maxZIndex: Math.max(
            maxZIndex,
            savedState?.maxZIndex || 0,
            stateRef.current.maxZIndex
          ),
          viewportState: normalizeViewportState(
            savedState?.viewportState || initialViewportState
          ),
        },
      });

      hasHydratedRef.current = true;
    };

    hydrate().catch((error) => {
      console.error("Failed to hydrate canvas state:", error);
    });

    return () => {
      isCancelled = true;
    };
  }, [initialItems]);

  // 持久化：当位置或 z-index 变化时自动保存
  useEffect(() => {
    if (!hasHydratedRef.current) {
      return;
    }

    // 只保存位置数据，不影响性能
    const initialItemIds = new Set(
      initialItemsRef.current.map((item) => item.id)
    );
    saveCanvasState(items, viewportState, maxZIndex, initialItemIds).catch(
      (error) => {
        console.error("Failed to persist canvas state:", error);
      }
    );
  }, [items, maxZIndex, viewportState]);

  // Action creators
  const updateItemPosition = useCallback((id: string, position: Position) => {
    dispatch({ type: "UPDATE_ITEM_POSITION", payload: { id, position } });

    // 自动保存位置到代码（防抖 500ms）
    const currentItems = stateRef.current.items;
    const positions = new Map<string, Position>();
    for (const [itemId, item] of currentItems.entries()) {
      const pos = itemId === id ? position : item.position;
      positions.set(itemId, pos);
    }
    debouncedSavePositions(positions);
  }, []);

  const bringItemToFront = useCallback((id: string) => {
    dispatch({ type: "BRING_ITEM_TO_FRONT", payload: { id } });
  }, []);

  const selectItem = useCallback((id: string | null) => {
    dispatch({ type: "SELECT_ITEM", payload: { id } });
  }, []);

  const setExpandedStack = useCallback((id: string | null) => {
    dispatch({ type: "SET_EXPANDED_STACK", payload: { id } });
  }, []);

  const updateViewport = useCallback((viewport: ViewportState) => {
    dispatch({ type: "UPDATE_VIEWPORT", payload: viewport });
  }, []);

  const addItem = useCallback((item: CanvasItem) => {
    hasHydratedRef.current = true;
    dispatch({ type: "ADD_ITEM", payload: item });
  }, []);

  const deleteItem = useCallback((id: string) => {
    dispatch({ type: "DELETE_ITEM", payload: { id } });
  }, []);

  const resetItems = useCallback(() => {
    // 清除保存的位置数据
    clearSavedCanvasState();

    dispatch({
      type: "RESET_ITEMS",
      payload: { initialItems: initialItemsRef.current },
    });
  }, []);

  const updateCardHeight = useCallback(
    (itemId: string, cardId: string, height: number) => {
      dispatch({
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId, cardId, height },
      });
    },
    []
  );

  const updateMediaScale = useCallback((itemId: string, scale: number) => {
    dispatch({
      type: "UPDATE_MEDIA_SCALE",
      payload: { itemId, scale },
    });
  }, []);

  const updateMediaContainerEffect = useCallback(
    (itemId: string, effect: MediaContainerEffect) => {
      dispatch({
        type: "UPDATE_MEDIA_CONTAINER_EFFECT",
        payload: { itemId, effect },
      });
    },
    []
  );

  const updateItemScale = useCallback((itemId: string, scaleFactor: number) => {
    dispatch({
      type: "UPDATE_ITEM_SCALE",
      payload: { itemId, scaleFactor },
    });
  }, []);

  const updateTextCardContent = useCallback((itemId: string, text: string) => {
    dispatch({
      type: "UPDATE_TEXT_CARD_CONTENT",
      payload: { itemId, text },
    });
  }, []);

  const updateStackTitle = useCallback((itemId: string, title: string) => {
    dispatch({
      type: "UPDATE_STACK_TITLE",
      payload: { itemId, title },
    });
  }, []);

  const updateStackProjectContent = useCallback(
    (
      itemId: string,
      cardId: string,
      content: {
        image?: string;
        title?: string;
        description?: string;
      }
    ) => {
      dispatch({
        type: "UPDATE_STACK_PROJECT_CONTENT",
        payload: {
          itemId,
          cardId,
          content,
        },
      });
    },
    []
  );

  const updateStackCoverContent = useCallback(
    (
      itemId: string,
      content: {
        image?: string;
        company?: string;
        title?: string;
      }
    ) => {
      dispatch({
        type: "UPDATE_STACK_COVER_CONTENT",
        payload: {
          itemId,
          content,
        },
      });
    },
    []
  );

  const deleteStackProjectItem = useCallback(
    (itemId: string, cardId: string) => {
      dispatch({
        type: "DELETE_STACK_PROJECT_ITEM",
        payload: {
          itemId,
          cardId,
        },
      });
    },
    []
  );

  const addStackProjectItem = useCallback(
    (
      itemId: string,
      card: {
        id: string;
        kind: "project";
        size: { width?: number; height?: number };
        content: {
          title: string;
          image: string;
          description?: string;
          link?: { label?: string; url: string };
        };
      }
    ) => {
      dispatch({
        type: "ADD_STACK_PROJECT_ITEM",
        payload: {
          itemId,
          card,
        },
      });
    },
    []
  );

  const setFocusedItem = useCallback((id: string | null) => {
    dispatch({ type: "SET_FOCUSED_ITEM", payload: { id } });
  }, []);

  // 页面卸载前立即保存位置
  useEffect(() => {
    const handleBeforeUnload = () => {
      const positions = new Map<string, Position>();
      for (const [itemId, item] of stateRef.current.items.entries()) {
        positions.set(itemId, item.position);
      }
      immediateSavePositions(positions);

      const initialItemIds = new Set(
        initialItemsRef.current.map((item) => item.id)
      );
      saveLegacyCanvasState(
        stateRef.current.items,
        stateRef.current.viewportState,
        stateRef.current.maxZIndex,
        initialItemIds
      );
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handleBeforeUnload);
    };
  }, []);

  const actions = useMemo(
    () => ({
      updateItemPosition,
      bringItemToFront,
      selectItem,
      setExpandedStack,
      updateViewport,
      addItem,
      deleteItem,
      resetItems,
      updateCardHeight,
      updateMediaScale,
      updateMediaContainerEffect,
      updateTextCardContent,
      updateStackTitle,
      updateItemScale,
      updateStackProjectContent,
      updateStackCoverContent,
      addStackProjectItem,
      deleteStackProjectItem,
      setFocusedItem,
    }),
    [
      updateItemPosition,
      bringItemToFront,
      selectItem,
      setExpandedStack,
      updateViewport,
      addItem,
      deleteItem,
      resetItems,
      updateCardHeight,
      updateMediaScale,
      updateMediaContainerEffect,
      updateTextCardContent,
      updateStackTitle,
      updateItemScale,
      updateStackProjectContent,
      updateStackCoverContent,
      addStackProjectItem,
      deleteStackProjectItem,
      setFocusedItem,
    ]
  );

  return { state, actions };
};
