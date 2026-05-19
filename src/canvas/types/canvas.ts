// Import card types from the card system
import type {
  CoverCardInstance,
  ProjectCardInstance,
  StickyNoteCardInstance,
  SwagCoverCardInstance,
  ResumeCardInstance,
  AboutCardInstance,
  MacbookCardInstance,
  ImageCardInstance,
  MediaContainerEffect,
  TextCardInstance,
  VideoCardInstance,
} from "@/cards/types";

export type ProjectStackCardInstance =
  | ProjectCardInstance
  | StickyNoteCardInstance;

export type SingleItemCardInstance =
  | CoverCardInstance
  | ResumeCardInstance
  | AboutCardInstance
  | MacbookCardInstance
  | ImageCardInstance
  | VideoCardInstance
  | TextCardInstance;

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width?: number;
  height?: number;
}

export interface SwagItem {
  src: string;
  label: string;
  caption?: string;
}

export interface ViewportState {
  scale: number;
  positionX: number;
  positionY: number;
}

// Canvas item base properties
export interface CanvasItemBase {
  id: string;
  position: Position;
  zIndex: number;
}

// Single card item (standalone card like resume, contact, doc)
export interface CanvasSingleItem extends CanvasItemBase {
  kind: "singleitem";
  card: SingleItemCardInstance;
}

// Stack item (cover + 1+ project cards)
// Since stacks are projects-only, the cover must be a cover card
// and the stack must be an array of project cards
export interface CanvasProjectStackItem extends CanvasItemBase {
  kind: "projectstack";
  title?: string;
  cover: CoverCardInstance;
  stack: ProjectStackCardInstance[];
}

// Swag stack item (swag cover that expands to show swag items in grid)
export interface CanvasSwagStackItem extends CanvasItemBase {
  kind: "swagstack";
  title?: string;
  cover: SwagCoverCardInstance;
  swags: SwagItem[];
}

export type CanvasItem =
  | CanvasSingleItem
  | CanvasProjectStackItem
  | CanvasSwagStackItem;

export type CanvasStackItem = CanvasProjectStackItem;
export type CanvasExpandableStackItem =
  | CanvasProjectStackItem
  | CanvasSwagStackItem;

export interface CanvasState {
  items: Map<string, CanvasItem>;
  selectedItemId: string | null;
  expandedStackId: string | null;
  maxZIndex: number;
  viewportState: ViewportState;
  focusedItemId: string | null; // For Macbook zoom toggle
}

export type CanvasAction =
  | {
      type: "UPDATE_ITEM_POSITION";
      payload: { id: string; position: Position };
    }
  | { type: "BRING_ITEM_TO_FRONT"; payload: { id: string } }
  | { type: "SELECT_ITEM"; payload: { id: string | null } }
  | { type: "SET_EXPANDED_STACK"; payload: { id: string | null } }
  | { type: "UPDATE_VIEWPORT"; payload: ViewportState }
  | { type: "LOAD_STATE"; payload: Partial<CanvasState> }
  | { type: "ADD_ITEM"; payload: CanvasItem }
  | { type: "DELETE_ITEM"; payload: { id: string } }
  | { type: "RESET_ITEMS"; payload: { initialItems: CanvasItem[] } }
  | {
      type: "UPDATE_CARD_HEIGHT";
      payload: { itemId: string; cardId: string; height: number };
    }
  | {
      type: "UPDATE_MEDIA_SCALE";
      payload: { itemId: string; scale: number };
    }
  | {
      type: "UPDATE_MEDIA_CONTAINER_EFFECT";
      payload: { itemId: string; effect: MediaContainerEffect };
    }
  | {
      type: "UPDATE_TEXT_CARD_CONTENT";
      payload: { itemId: string; text: string };
    }
  | {
      type: "UPDATE_STACK_TITLE";
      payload: { itemId: string; title: string };
    }
  | {
      type: "UPDATE_ITEM_SCALE";
      payload: { itemId: string; scaleFactor: number };
    }
  | {
      type: "UPDATE_STACK_PROJECT_CONTENT";
      payload: {
        itemId: string;
        cardId: string;
        content: {
          image?: string;
          title?: string;
          description?: string;
        };
      };
    }
  | {
      type: "ADD_STACK_PROJECT_ITEM";
      payload: {
        itemId: string;
        card: ProjectCardInstance;
      };
    }
  | {
      type: "DELETE_STACK_PROJECT_ITEM";
      payload: {
        itemId: string;
        cardId: string;
      };
    }
  | {
      type: "UPDATE_STACK_COVER_CONTENT";
      payload: {
        itemId: string;
        content: {
          image?: string;
          company?: string;
          title?: string;
        };
      };
    }
  | { type: "SET_FOCUSED_ITEM"; payload: { id: string | null } };

// Card types are exported from @/cards/types
// Import directly from there to maintain clean dependency direction
