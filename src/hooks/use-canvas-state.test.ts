import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  clearCustomItemsFromIndexedDb,
  saveCustomItemsToIndexedDb,
} from "@/canvas/persistence/custom-items-storage";
import {
  clearCanvasPersistence,
  loadCanvasPersistence,
  saveCanvasPersistence,
} from "@/canvas/persistence/persistence-store";
import {
  createMockSingle,
  createMockStack,
  createMockSwagStack,
} from "@/test-utils/test-helpers";
import type { CanvasItem } from "@/canvas/types/canvas";
import { canvasReducer, useCanvasState } from "@/canvas/state/use-canvas-state";

const resetPersistence = async () => {
  localStorage.clear();
  await clearCanvasPersistence();
  await clearCustomItemsFromIndexedDb();
};

describe("useCanvasState - Reducer Action Coverage", () => {
  const createMockState = (items: CanvasItem[] = []) => {
    const itemsMap = new Map<string, CanvasItem>();
    let maxZIndex = 0;
    for (const item of items) {
      itemsMap.set(item.id, item);
      maxZIndex = Math.max(maxZIndex, item.zIndex);
    }
    return {
      items: itemsMap,
      selectedItemId: null,
      expandedStackId: null,
      maxZIndex,
      viewportState: { scale: 1, positionX: 0, positionY: 0 },
      focusedItemId: null,
    };
  };

  describe("UPDATE_ITEM_POSITION", () => {
    it("updates position when changed", () => {
      const i1 = createMockStack("i1", 0, 0);
      const state = createMockState([i1]);
      const newState = canvasReducer(state, {
        type: "UPDATE_ITEM_POSITION",
        payload: { id: "i1", position: { x: 100, y: 100 } },
      });
      expect(newState.items.get("i1")?.position).toEqual({ x: 100, y: 100 });
    });

    it("returns same state reference when position unchanged", () => {
      const i1 = createMockStack("i1", 0, 0);
      const state = createMockState([i1]);
      const newState = canvasReducer(state, {
        type: "UPDATE_ITEM_POSITION",
        payload: { id: "i1", position: { x: 0, y: 0 } },
      });
      expect(newState).toBe(state);
    });

    it("returns same state when item not found", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "UPDATE_ITEM_POSITION",
        payload: { id: "missing", position: { x: 10, y: 10 } },
      });
      expect(newState).toBe(state);
    });
  });

  describe("BRING_ITEM_TO_FRONT", () => {
    it("increments zIndex and maxZIndex", () => {
      const i1 = createMockStack("i1", 0, 0, 1);
      const state = createMockState([i1]);
      const newState = canvasReducer(state, {
        type: "BRING_ITEM_TO_FRONT",
        payload: { id: "i1" },
      });
      expect(newState.items.get("i1")?.zIndex).toBe(2);
      expect(newState.maxZIndex).toBe(2);
    });

    it("returns same state when item not found", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "BRING_ITEM_TO_FRONT",
        payload: { id: "missing" },
      });
      expect(newState).toBe(state);
    });
  });

  describe("SELECT_ITEM", () => {
    it("updates selectedItemId", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SELECT_ITEM",
        payload: { id: "i1" },
      });
      expect(newState.selectedItemId).toBe("i1");
    });

    it("can set selectedItemId to null", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SELECT_ITEM",
        payload: { id: null },
      });
      expect(newState.selectedItemId).toBeNull();
    });
  });

  describe("SET_EXPANDED_STACK", () => {
    it("updates expandedStackId", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SET_EXPANDED_STACK",
        payload: { id: "s1" },
      });
      expect(newState.expandedStackId).toBe("s1");
    });

    it("can set expandedStackId to null", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SET_EXPANDED_STACK",
        payload: { id: null },
      });
      expect(newState.expandedStackId).toBeNull();
    });
  });

  describe("SET_FOCUSED_ITEM", () => {
    it("updates focusedItemId", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SET_FOCUSED_ITEM",
        payload: { id: "i1" },
      });
      expect(newState.focusedItemId).toBe("i1");
    });

    it("can set focusedItemId to null", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "SET_FOCUSED_ITEM",
        payload: { id: null },
      });
      expect(newState.focusedItemId).toBeNull();
    });
  });

  describe("UPDATE_VIEWPORT", () => {
    it("updates viewportState", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "UPDATE_VIEWPORT",
        payload: { scale: 2, positionX: 100, positionY: 200 },
      });
      expect(newState.viewportState).toEqual({
        scale: 2,
        positionX: 100,
        positionY: 200,
      });
    });

    it("returns same state reference when viewport values are unchanged", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "UPDATE_VIEWPORT",
        payload: { scale: 1, positionX: 0, positionY: 0 },
      });
      expect(newState).toBe(state);
    });
  });

  describe("LOAD_STATE", () => {
    it("merges payload into state", () => {
      const state = createMockState([]);
      const itemsMap = new Map();
      itemsMap.set("s1", createMockStack("s1", 0, 0, 5));
      const newState = canvasReducer(state, {
        type: "LOAD_STATE",
        payload: { items: itemsMap, maxZIndex: 5 },
      });
      expect(newState.items.get("s1")).toBeDefined();
      expect(newState.maxZIndex).toBe(5);
    });

    it("preserves existing state properties not in payload", () => {
      const state = createMockState([]);
      const stateWithSelection = { ...state, selectedItemId: "test" };
      const newState = canvasReducer(stateWithSelection, {
        type: "LOAD_STATE",
        payload: { items: new Map(), maxZIndex: 1 },
      });
      expect(newState.selectedItemId).toBe("test");
    });
  });

  describe("ADD_ITEM", () => {
    it("adds stack item with incremented zIndex", () => {
      const s1 = createMockStack("s1", 0, 0, 1);
      const state = createMockState([s1]);
      const s2 = createMockStack("s2", 100, 100, 0);
      const newState = canvasReducer(state, {
        type: "ADD_ITEM",
        payload: s2,
      });
      expect(newState.items.has("s2")).toBe(true);
      expect(newState.items.get("s2")?.zIndex).toBe(2);
      expect(newState.maxZIndex).toBe(2);
    });

    it("adds single item with incremented zIndex", () => {
      const s1 = createMockSingle("s1", 0, 0, 1);
      const state = createMockState([s1]);
      const s2 = createMockSingle("s2", 100, 100, 0);
      const newState = canvasReducer(state, {
        type: "ADD_ITEM",
        payload: s2,
      });
      expect(newState.items.has("s2")).toBe(true);
      expect(newState.items.get("s2")?.zIndex).toBe(2);
      expect(newState.maxZIndex).toBe(2);
    });
  });

  describe("DELETE_ITEM", () => {
    it("removes item from items", () => {
      const i1 = createMockStack("i1", 0, 0);
      const state = createMockState([i1]);
      const newState = canvasReducer(state, {
        type: "DELETE_ITEM",
        payload: { id: "i1" },
      });
      expect(newState.items.has("i1")).toBe(false);
    });

    it("clears selectedItemId when deleted item was selected", () => {
      const i1 = createMockStack("i1", 0, 0);
      const state = createMockState([i1]);
      const stateWithSelection = {
        ...state,
        selectedItemId: "i1" as string | null,
      };
      const newState = canvasReducer(stateWithSelection, {
        type: "DELETE_ITEM",
        payload: { id: "i1" },
      });
      expect(newState.selectedItemId).toBeNull();
    });

    it("preserves selectedItemId when different item deleted", () => {
      const i1 = createMockStack("i1", 0, 0);
      const i2 = createMockStack("i2", 100, 100);
      const state = createMockState([i1, i2]);
      const stateWithSelection = {
        ...state,
        selectedItemId: "i1" as string | null,
      };
      const newState = canvasReducer(stateWithSelection, {
        type: "DELETE_ITEM",
        payload: { id: "i2" },
      });
      expect(newState.selectedItemId).toBe("i1");
    });

    it("clears expandedStackId when deleted stack was expanded", () => {
      const s1 = createMockStack("s1", 0, 0);
      const state = createMockState([s1]);
      const stateWithExpansion = {
        ...state,
        expandedStackId: "s1" as string | null,
      };
      const newState = canvasReducer(stateWithExpansion, {
        type: "DELETE_ITEM",
        payload: { id: "s1" },
      });
      expect(newState.expandedStackId).toBeNull();
    });

    it("preserves expandedStackId when different stack deleted", () => {
      const s1 = createMockStack("s1", 0, 0);
      const s2 = createMockStack("s2", 100, 100);
      const state = createMockState([s1, s2]);
      const stateWithExpansion = {
        ...state,
        expandedStackId: "s1" as string | null,
      };
      const newState = canvasReducer(stateWithExpansion, {
        type: "DELETE_ITEM",
        payload: { id: "s2" },
      });
      expect(newState.expandedStackId).toBe("s1");
    });

    it("clears focusedItemId when deleted item was focused", () => {
      const i1 = createMockStack("i1", 0, 0);
      const state = createMockState([i1]);
      const stateWithFocus = {
        ...state,
        focusedItemId: "i1" as string | null,
      };
      const newState = canvasReducer(stateWithFocus, {
        type: "DELETE_ITEM",
        payload: { id: "i1" },
      });
      expect(newState.focusedItemId).toBeNull();
    });
  });

  describe("RESET_ITEMS", () => {
    it("restores initial item positions", () => {
      const s1 = createMockStack("s1", 100, 100, 1);
      const state = createMockState([s1]);
      const modifiedState = canvasReducer(state, {
        type: "UPDATE_ITEM_POSITION",
        payload: { id: "s1", position: { x: 999, y: 999 } },
      });
      const resetState = canvasReducer(modifiedState, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1] },
      });
      expect(resetState.items.get("s1")?.position).toEqual({ x: 100, y: 100 });
    });

    it("clears selectedItemId", () => {
      const s1 = createMockStack("s1", 0, 0);
      const state = createMockState([s1]);
      const modifiedState = { ...state, selectedItemId: "s1" as string | null };
      const resetState = canvasReducer(modifiedState, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1] },
      });
      expect(resetState.selectedItemId).toBeNull();
    });

    it("clears expandedStackId", () => {
      const s1 = createMockStack("s1", 0, 0);
      const state = createMockState([s1]);
      const modifiedState = {
        ...state,
        expandedStackId: "s1" as string | null,
      };
      const resetState = canvasReducer(modifiedState, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1] },
      });
      expect(resetState.expandedStackId).toBeNull();
    });

    it("clears focusedItemId", () => {
      const s1 = createMockStack("s1", 0, 0);
      const state = createMockState([s1]);
      const modifiedState = {
        ...state,
        focusedItemId: "s1" as string | null,
      };
      const resetState = canvasReducer(modifiedState, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1] },
      });
      expect(resetState.focusedItemId).toBeNull();
    });

    it("restores maxZIndex from initial items", () => {
      const s1 = createMockStack("s1", 0, 0, 5);
      const state = createMockState([s1]);
      const resetState = canvasReducer(state, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1] },
      });
      expect(resetState.maxZIndex).toBe(5);
    });

    it("handles multiple items", () => {
      const s1 = createMockStack("s1", 0, 0, 1);
      const s2 = createMockStack("s2", 100, 100, 2);
      const state = createMockState([s1, s2]);
      const resetState = canvasReducer(state, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1, s2] },
      });
      expect(resetState.items.size).toBe(2);
      expect(resetState.maxZIndex).toBe(2);
    });

    it("handles mixed single and stack items", () => {
      const s1 = createMockSingle("single1", 0, 0, 1);
      const s2 = createMockStack("stack1", 100, 100, 2);
      const state = createMockState([s1, s2]);
      const resetState = canvasReducer(state, {
        type: "RESET_ITEMS",
        payload: { initialItems: [s1, s2] },
      });
      expect(resetState.items.size).toBe(2);
      expect(resetState.maxZIndex).toBe(2);
    });
  });

  describe("UPDATE_CARD_HEIGHT", () => {
    it("updates cover card height in stack item", () => {
      const stack = createMockStack("s1", 0, 0);
      const state = createMockState([stack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "s1", cardId: "s1-cover", height: 300 },
      });
      if (stack.kind === "projectstack") {
        const s1 = newState.items.get("s1");
        if (s1?.kind === "projectstack") {
          expect(s1.cover?.size.height).toBe(300);
        }
      }
    });

    it("updates single item card height", () => {
      const single = createMockSingle("single1", 0, 0);
      const state = createMockState([single]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "single1", cardId: "single1-card", height: 300 },
      });
      if (single.kind === "singleitem") {
        const single1 = newState.items.get("single1");
        if (single1?.kind === "singleitem") {
          expect(single1.card?.size.height).toBe(300);
        }
      }
    });

    it("returns same state when cover height unchanged", () => {
      const stack = createMockStack("s1", 0, 0);
      const state = createMockState([stack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "s1", cardId: "s1-cover", height: 100 },
      });
      expect(newState).toBe(state);
    });

    it("returns same state when item not found", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "missing", cardId: "card", height: 300 },
      });
      expect(newState).toBe(state);
    });

    it("returns same state when card not found in item", () => {
      const stack = createMockStack("s1", 0, 0);
      const state = createMockState([stack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "s1", cardId: "nonexistent", height: 300 },
      });
      expect(newState).toBe(state);
    });

    it("updates stack card height in stack item", () => {
      const stackCard = {
        id: "stack-card-1",
        kind: "project" as const,
        size: { width: 100, height: 100 },
        content: { title: "Test", image: "" },
      };
      const stack = createMockStack("s1", 0, 0, 1, undefined, [stackCard]);
      const state = createMockState([stack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "s1", cardId: "stack-card-1", height: 300 },
      });

      const s1 = newState.items.get("s1");
      expect(s1?.kind).toBe("projectstack");
      if (s1?.kind === "projectstack") {
        expect(s1.stack[0]?.size.height).toBe(300);
      }
    });

    it("updates swagstack cover height", () => {
      const swagstack = createMockSwagStack("swag1", 0, 0);
      const state = createMockState([swagstack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "swag1", cardId: "swag1-cover", height: 300 },
      });

      const swag1 = newState.items.get("swag1");
      expect(swag1?.kind).toBe("swagstack");
      if (swag1?.kind === "swagstack") {
        expect(swag1.cover.size.height).toBe(300);
      }
    });

    it("returns same state when swagstack cover height unchanged", () => {
      const swagstack = createMockSwagStack("swag1", 0, 0);
      const state = createMockState([swagstack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "swag1", cardId: "swag1-cover", height: 100 },
      });
      expect(newState).toBe(state);
    });

    it("returns same state when stack card height unchanged", () => {
      const stackCard = {
        id: "stack-card-1",
        kind: "project" as const,
        size: { width: 100, height: 100 },
        content: { title: "Test", image: "" },
      };
      const stack = createMockStack("s1", 0, 0, 1, undefined, [stackCard]);
      const state = createMockState([stack]);
      const newState = canvasReducer(state, {
        type: "UPDATE_CARD_HEIGHT",
        payload: { itemId: "s1", cardId: "stack-card-1", height: 100 },
      });
      expect(newState).toBe(state);
    });
  });

  describe("default case", () => {
    it("returns same state for unknown action type", () => {
      const state = createMockState([]);
      const newState = canvasReducer(state, {
        type: "UNKNOWN" as any,
        payload: {},
      });
      expect(newState).toBe(state);
    });
  });
});

describe("useCanvasState - Actions Identity", () => {
  it("keeps actions object stable across unrelated state updates", () => {
    const initialItems = [createMockStack("s1", 0, 0)];
    const { result } = renderHook(() => useCanvasState(initialItems));
    const initialActions = result.current.actions;

    act(() => {
      result.current.actions.setExpandedStack("s1");
    });
    expect(result.current.actions).toBe(initialActions);

    act(() => {
      result.current.actions.setFocusedItem("s1");
    });
    expect(result.current.actions).toBe(initialActions);

    act(() => {
      result.current.actions.setExpandedStack(null);
      result.current.actions.setFocusedItem(null);
    });
    expect(result.current.actions).toBe(initialActions);
  });
});

describe("useCanvasState - Persistence", () => {
  it("persists swagstack cover edits across remount", async () => {
    await resetPersistence();

    const initialItems = [
      createMockSwagStack("swag-stack", 0, 0, 1, {
        id: "swag-stack-cover",
        kind: "swagcover",
        size: { width: 100, height: 100 },
        content: {
          content: "Original Swag",
          color: "yellow",
        },
      }),
    ];

    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const hydrated = result.current.state.items.get("swag-stack");
      expect(hydrated?.kind).toBe("swagstack");
    });

    act(() => {
      result.current.actions.updateStackCoverContent("swag-stack", {
        image: "data:image/png;base64,swag-cover",
      });
    });

    await waitFor(() => {
      const updated = result.current.state.items.get("swag-stack");
      expect(updated?.kind).toBe("swagstack");
      if (!(updated && updated.kind === "swagstack")) {
        throw new Error("Expected swag stack state before unmount");
      }
      expect(updated.cover.content.image).toBe("data:image/png;base64,swag-cover");
    });

    unmount();

    const { result: remounted } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const rehydrated = remounted.current.state.items.get("swag-stack");
      expect(rehydrated?.kind).toBe("swagstack");
      if (!(rehydrated && rehydrated.kind === "swagstack")) {
        throw new Error("Expected swag stack after rehydrate");
      }
      expect(rehydrated.cover.content.image).toBe(
        "data:image/png;base64,swag-cover"
      );
    });
  });

  it("persists built-in stack content edits and stack item mutations across remount", async () => {
    await resetPersistence();

    const initialItems = [
      createMockStack("builtin-stack", 0, 0, 1, undefined, [
        {
          id: "builtin-project-1",
          kind: "project",
          size: { width: 350, height: 360 },
          content: {
            title: "Original Title",
            description: "Original Description",
            image: "/original.png",
          },
        },
      ]),
    ];

    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const hydrated = result.current.state.items.get("builtin-stack");
      expect(hydrated?.kind).toBe("projectstack");
    });

    act(() => {
      result.current.actions.updateStackCoverContent("builtin-stack", {
        company: "Updated Company",
        title: "Updated Role",
        image: "data:image/png;base64,cover",
      });
      result.current.actions.updateStackProjectContent(
        "builtin-stack",
        "builtin-project-1",
        {
          title: "Updated Title",
          description: "Updated Description",
          image: "data:image/png;base64,project-1",
        }
      );
      result.current.actions.addStackProjectItem("builtin-stack", {
        id: "builtin-project-2",
        kind: "project",
        size: { width: 350, height: 360 },
        content: {
          title: "New Project",
          image: "data:image/png;base64,project-2",
          description: "New Description",
        },
      });
      result.current.actions.deleteStackProjectItem(
        "builtin-stack",
        "builtin-project-1"
      );
    });

    await waitFor(() => {
      const updated = result.current.state.items.get("builtin-stack");
      expect(updated?.kind).toBe("projectstack");
      if (!(updated && updated.kind === "projectstack")) {
        throw new Error("Expected updated stack state before unmount");
      }
      expect(updated.cover.content.company).toBe("Updated Company");
      expect(updated.stack).toHaveLength(1);
      expect(updated.stack[0]?.id).toBe("builtin-project-2");
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{
        items?: Record<string, { content?: { coverContent?: { company?: string } } }>;
      }>();
      expect(
        persisted?.items?.["builtin-stack"]?.content?.coverContent?.company
      ).toBe("Updated Company");
    });

    unmount();

    const { result: remounted } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const rehydrated = remounted.current.state.items.get("builtin-stack");
      expect(rehydrated?.kind).toBe("projectstack");
      if (!(rehydrated && rehydrated.kind === "projectstack")) {
        throw new Error("Expected project stack after rehydrate");
      }

      expect(rehydrated.cover.content.company).toBe("Updated Company");
      expect(rehydrated.cover.content.title).toBe("Updated Role");
      expect(rehydrated.stack).toHaveLength(1);
      expect(rehydrated.stack[0]?.id).toBe("builtin-project-2");
      expect(rehydrated.stack[0]?.kind).toBe("project");
      if (rehydrated.stack[0]?.kind === "project") {
        expect(rehydrated.stack[0].content.title).toBe("New Project");
      }
    });
  });

  it("preserves required default content when persisted stack content is partial", async () => {
    await resetPersistence();

    const initialItems = [
      createMockStack("partial-stack", 0, 0, 1, undefined, [
        {
          id: "partial-project-1",
          kind: "project",
          size: { width: 350, height: 360 },
          content: {
            title: "Original Title",
            description: "Original Description",
            image: "/original-project.png",
          },
        },
      ]),
    ];

    await saveCanvasPersistence({
      items: {
        "partial-stack": {
          position: { x: 12, y: 24 },
          zIndex: 7,
          content: {
            kind: "projectstack",
            coverContent: {
              company: "Persisted Company",
            },
            stack: [
              {
                id: "partial-project-1",
                kind: "project",
                size: { width: 350, height: 360 },
                content: {
                  title: "Persisted Title",
                },
              },
            ],
          },
        },
      },
      deletedItemIds: [],
      viewportState: { scale: 1, positionX: 0, positionY: 0 },
      maxZIndex: 7,
      customItems: [],
      layoutVersion: "2026-05-09-local-assets-v1",
      persistenceVersion: "2026-05-04-unified-indexeddb-v1",
      timestamp: Date.now(),
    });

    const { result } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const rehydrated = result.current.state.items.get("partial-stack");
      expect(rehydrated?.kind).toBe("projectstack");
      if (!(rehydrated && rehydrated.kind === "projectstack")) {
        throw new Error("Expected project stack after partial rehydrate");
      }

      expect(rehydrated.cover.content.company).toBe("Persisted Company");
      expect(rehydrated.cover.content.image).toBe("");
      expect(rehydrated.stack[0]?.kind).toBe("project");
      if (rehydrated.stack[0]?.kind === "project") {
        expect(rehydrated.stack[0].content.title).toBe("Persisted Title");
        expect(rehydrated.stack[0].content.image).toBe("/original-project.png");
      }
    });
  });

  it("persists built-in single item text and media scale edits across remount", async () => {
    await resetPersistence();

    const initialItems: CanvasItem[] = [
      {
        id: "builtin-text-item",
        kind: "singleitem",
        position: { x: 0, y: 0 },
        zIndex: 1,
        card: {
          id: "builtin-text-card",
          kind: "text",
          size: { width: 260, height: 180 },
          content: {
            text: "Original Note",
            fontSize: 16,
          },
        },
      },
      {
        id: "builtin-image-item",
        kind: "singleitem",
        position: { x: 240, y: 80 },
        zIndex: 2,
        card: {
          id: "builtin-image-card",
          kind: "image",
          size: { width: 320, height: 220 },
          content: {
            src: "/initial-image.png",
            name: "initial-image",
            scale: 1,
          },
        },
      },
    ];

    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("builtin-text-item")).toBe(true);
      expect(result.current.state.items.has("builtin-image-item")).toBe(true);
    });

    act(() => {
      result.current.actions.updateTextCardContent(
        "builtin-text-item",
        "Updated Note"
      );
      result.current.actions.updateMediaScale("builtin-image-item", 1.65);
    });

    await waitFor(() => {
      const updatedText = result.current.state.items.get("builtin-text-item");
      const updatedImage = result.current.state.items.get("builtin-image-item");
      expect(updatedText?.kind).toBe("singleitem");
      expect(updatedImage?.kind).toBe("singleitem");
      if (
        !(
          updatedText &&
          updatedText.kind === "singleitem" &&
          updatedImage &&
          updatedImage.kind === "singleitem"
        )
      ) {
        throw new Error("Expected updated single item state before unmount");
      }
      expect(updatedText.card.kind).toBe("text");
      expect(updatedImage.card.kind).toBe("image");
      if (updatedText.card.kind === "text") {
        expect(updatedText.card.content.text).toBe("Updated Note");
      }
      if (updatedImage.card.kind === "image") {
        expect(updatedImage.card.content.scale).toBe(1.65);
      }
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{
        items?: Record<
          string,
          { content?: { card?: { content?: { text?: string; scale?: number } } } }
        >;
      }>();
      expect(
        persisted?.items?.["builtin-text-item"]?.content?.card?.content?.text
      ).toBe("Updated Note");
      expect(
        persisted?.items?.["builtin-image-item"]?.content?.card?.content?.scale
      ).toBe(1.65);
    });

    unmount();

    const { result: remounted } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      const rehydratedText = remounted.current.state.items.get("builtin-text-item");
      expect(rehydratedText?.kind).toBe("singleitem");
      if (!(rehydratedText && rehydratedText.kind === "singleitem")) {
        throw new Error("Expected single text item after rehydrate");
      }
      expect(rehydratedText.card.kind).toBe("text");
      if (rehydratedText.card.kind === "text") {
        expect(rehydratedText.card.content.text).toBe("Updated Note");
      }

      const rehydratedImage =
        remounted.current.state.items.get("builtin-image-item");
      expect(rehydratedImage?.kind).toBe("singleitem");
      if (!(rehydratedImage && rehydratedImage.kind === "singleitem")) {
        throw new Error("Expected single image item after rehydrate");
      }
      expect(rehydratedImage.card.kind).toBe("image");
      if (rehydratedImage.card.kind === "image") {
        expect(rehydratedImage.card.content.scale).toBe(1.65);
      }
    });
  });

  it("persists built-in item deletion across remount", async () => {
    await resetPersistence();

    const initialItems = [createMockStack("s1", 0, 0), createMockStack("s2", 180, 60)];
    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("s1")).toBe(true);
      expect(result.current.state.items.has("s2")).toBe(true);
    });

    act(() => {
      result.current.actions.deleteItem("s2");
    });

    await waitFor(() => {
      expect(result.current.state.items.has("s2")).toBe(false);
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{
        deletedItemIds?: string[];
      }>();
      expect(persisted?.deletedItemIds).toContain("s2");
    });

    unmount();

    const { result: remounted } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(remounted.current.state.items.has("s1")).toBe(true);
      expect(remounted.current.state.items.has("s2")).toBe(false);
    });
  });

  it("persists uploaded video items across remount", async () => {
    await resetPersistence();

    const initialItems = [createMockStack("s1", 0, 0)];
    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("s1")).toBe(true);
    });

    act(() => {
      result.current.actions.addItem({
        id: "video-test-1",
        kind: "singleitem",
        position: { x: 120, y: 80 },
        zIndex: 0,
        card: {
          id: "video-card-1",
          kind: "video",
          size: { width: 320, height: 180 },
          content: {
            src: "data:video/mp4;base64,AAAA",
            name: "demo-video",
            controls: true,
            muted: true,
            loop: true,
            autoplay: false,
          },
        },
      });
    });

    await waitFor(() => {
      expect(result.current.state.items.has("video-test-1")).toBe(true);
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{ customItems?: Array<{ id: string }> }>();
      expect(
        persisted?.customItems?.some((item) => item.id === "video-test-1")
      ).toBe(true);
    });

    unmount();

    const { result: remounted } = renderHook(() =>
      useCanvasState(initialItems)
    );

    await waitFor(() => {
      expect(remounted.current.state.items.has("video-test-1")).toBe(true);
    });
  });

  it("persists non-media custom items across remount", async () => {
    await resetPersistence();

    const initialItems = [createMockStack("s1", 0, 0)];
    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("s1")).toBe(true);
    });

    act(() => {
      result.current.actions.addItem({
        id: "custom-note-1",
        kind: "singleitem",
        position: { x: 40, y: 50 },
        zIndex: 0,
        card: {
          id: "custom-note-card-1",
          kind: "resume",
          size: { width: 180, height: 140 },
          content: {
            header: {
              name: "Persistent",
              website: "https://test.com",
              email: "test@test.com",
              phone: "+1 234 567 8900",
            },
            education: {
              logo: "/test.png",
              degree: "Test Degree",
              institution: "Test Institution",
              years: "2020-2024",
              description: "Test description",
            },
            experiences: [],
            skills: [],
          },
        },
      });
    });

    await waitFor(() => {
      expect(result.current.state.items.has("custom-note-1")).toBe(true);
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{ customItems?: Array<{ id: string }> }>();
      expect(
        persisted?.customItems?.some((item) => item.id === "custom-note-1")
      ).toBe(true);
    });

    unmount();

    const { result: remounted } = renderHook(() =>
      useCanvasState(initialItems)
    );

    await waitFor(() => {
      expect(remounted.current.state.items.has("custom-note-1")).toBe(true);
    });
  });

  it("does not resurrect deleted custom card from legacy indexedDB store", async () => {
    await resetPersistence();

    const initialItems = [createMockStack("s1", 0, 0)];
    const { result, unmount } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("s1")).toBe(true);
    });

    act(() => {
      result.current.actions.addItem({
        id: "custom-note-zombie",
        kind: "singleitem",
        position: { x: 48, y: 56 },
        zIndex: 0,
        card: {
          id: "custom-note-zombie-card",
          kind: "text",
          size: { width: 220, height: 140 },
          content: {
            text: "legacy-zombie",
            fontSize: 16,
          },
        },
      });
    });

    await waitFor(() => {
      expect(result.current.state.items.has("custom-note-zombie")).toBe(true);
    });

    act(() => {
      result.current.actions.deleteItem("custom-note-zombie");
    });

    await waitFor(() => {
      expect(result.current.state.items.has("custom-note-zombie")).toBe(false);
    });

    // Simulate stale legacy indexedDB snapshot that still contains the deleted card.
    await saveCustomItemsToIndexedDb([
      {
        id: "custom-note-zombie",
        kind: "singleitem",
        position: { x: 48, y: 56 },
        zIndex: 9,
        card: {
          id: "custom-note-zombie-card",
          kind: "text",
          size: { width: 220, height: 140 },
          content: {
            text: "legacy-zombie",
            fontSize: 16,
          },
        },
      },
    ]);

    unmount();

    const { result: remounted } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(remounted.current.state.items.has("custom-note-zombie")).toBe(false);
    });
  });

  it("restores custom items even when base position key is missing", async () => {
    await resetPersistence();
    localStorage.setItem(
      "canvas-custom-items-v1",
      JSON.stringify([
        {
          id: "custom-note-only",
          kind: "singleitem",
          position: { x: 20, y: 30 },
          zIndex: 8,
          card: {
            id: "custom-note-only-card",
            kind: "resume",
            size: { width: 180, height: 140 },
            content: {
              header: {
                name: "Restored",
                website: "https://test.com",
                email: "test@test.com",
                phone: "+1 234 567 8900",
              },
              education: {
                logo: "/test.png",
                degree: "Test Degree",
                institution: "Test Institution",
                years: "2020-2024",
                description: "Test description",
              },
              experiences: [],
              skills: [],
            },
          },
        },
      ])
    );

    const initialItems = [createMockStack("s1", 0, 0)];
    const { result } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("custom-note-only")).toBe(true);
    });
  });

  it("prefers newer legacy snapshot over stale indexed snapshot", async () => {
    await resetPersistence();

    await saveCanvasPersistence({
      items: {},
      deletedItemIds: [],
      viewportState: { scale: 1, positionX: 0, positionY: 0 },
      maxZIndex: 2,
      customItems: [],
      layoutVersion: "stale-layout",
      persistenceVersion: "stale-persistence",
      timestamp: 1,
    });

    localStorage.setItem(
      "canvas-positions-v1",
      JSON.stringify({
        items: {},
        deletedItemIds: ["s2"],
        viewportState: { scale: 1, positionX: 0, positionY: 0 },
        maxZIndex: 2,
        timestamp: Date.now() + 1000,
      })
    );

    const initialItems = [createMockStack("s1", 0, 0), createMockStack("s2", 120, 80)];
    const { result } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(result.current.state.items.has("s1")).toBe(true);
      expect(result.current.state.items.has("s2")).toBe(false);
    });

    await waitFor(async () => {
      const persisted = await loadCanvasPersistence<{ deletedItemIds?: string[] }>();
      expect(persisted?.deletedItemIds).toContain("s2");
    });
  });

  it("does not merge stale legacy custom items into newer indexed snapshot", async () => {
    await resetPersistence();

    await saveCanvasPersistence({
      items: {},
      deletedItemIds: [],
      viewportState: { scale: 1, positionX: 0, positionY: 0 },
      maxZIndex: 2,
      customItems: [],
      layoutVersion: "latest-layout",
      persistenceVersion: "latest-persistence",
      timestamp: Date.now() + 2000,
    });

    localStorage.setItem(
      "canvas-custom-items-v1",
      JSON.stringify([
        {
          id: "legacy-card-should-not-return",
          kind: "singleitem",
          position: { x: 24, y: 32 },
          zIndex: 5,
          card: {
            id: "legacy-card-should-not-return-card",
            kind: "text",
            size: { width: 220, height: 140 },
            content: {
              text: "legacy card",
              fontSize: 16,
            },
          },
        },
      ])
    );

    localStorage.setItem(
      "canvas-positions-v1",
      JSON.stringify({
        items: {},
        deletedItemIds: [],
        viewportState: { scale: 1, positionX: 0, positionY: 0 },
        maxZIndex: 0,
        timestamp: 1,
      })
    );

    const initialItems = [createMockStack("s1", 0, 0)];
    const { result } = renderHook(() => useCanvasState(initialItems));

    await waitFor(() => {
      expect(
        result.current.state.items.has("legacy-card-should-not-return")
      ).toBe(false);
    });
  });
});
