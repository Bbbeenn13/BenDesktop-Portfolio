/**
 * Sticker system types for draggable PNG illustrations
 */

export interface StickerTransform {
  /** Scale factor (1 = 100%) */
  scale: number;
  /** Rotation in degrees */
  rotation: number;
  /** Opacity (0-1) */
  opacity: number;
}

export interface Sticker {
  /** Unique identifier */
  id: string;
  /** PNG image source URL */
  src: string;
  /** Sticker name/label */
  name: string;
  /** Position relative to parent container (MacBook) */
  position: {
    x: number;
    y: number;
  };
  /** Visual transform properties */
  transform: StickerTransform;
  /** Z-index for layering */
  zIndex: number;
  /** Size of the sticker */
  size: {
    width: number;
    height: number;
  };
  /** Whether sticker is currently selected */
  isSelected: boolean;
  /** Creation timestamp */
  createdAt: number;
}

/** Sticker with required defaults applied */
export type StickerWithDefaults = Required<
  Pick<Sticker, "transform" | "zIndex" | "size" | "isSelected">
> &
  Omit<Sticker, "transform" | "zIndex" | "size" | "isSelected">;

/** Default sticker transform values */
export const DEFAULT_STICKER_TRANSFORM: StickerTransform = {
  scale: 1,
  rotation: 0,
  opacity: 1,
};

/** Default sticker size */
export const DEFAULT_STICKER_SIZE = {
  width: 80,
  height: 80,
};

/** Sticker preset configurations */
export interface StickerPreset {
  id: string;
  name: string;
  src: string;
  defaultSize?: { width: number; height: number };
}

/** Sticker action types for reducer */
export type StickerAction =
  | { type: "ADD_STICKER"; payload: Sticker }
  | { type: "REMOVE_STICKER"; payload: { id: string } }
  | {
      type: "UPDATE_STICKER_POSITION";
      payload: { id: string; position: Sticker["position"] };
    }
  | {
      type: "UPDATE_STICKER_TRANSFORM";
      payload: { id: string; transform: Partial<StickerTransform> };
    }
  | { type: "UPDATE_STICKER_ZINDEX"; payload: { id: string; zIndex: number } }
  | { type: "SELECT_STICKER"; payload: { id: string | null } }
  | { type: "BRING_TO_FRONT"; payload: { id: string } }
  | { type: "RESET_STICKER"; payload: { id: string } }
  | { type: "CLEAR_ALL" };

/** Sticker drag state */
export interface StickerDragState {
  isDragging: boolean;
  draggedStickerId: string | null;
  dragStartPosition: { x: number; y: number } | null;
}
