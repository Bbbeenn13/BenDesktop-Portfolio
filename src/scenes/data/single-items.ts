// Single items already moved to domain/items/
// Keep this file for backward-compatible exports.
// biome-ignore lint/performance/noBarrelFile: intentional re-export for backward compatibility
export {
  // Personal
  resumeItem,
  aboutItem,
  personalItems,
  // Gadgets
  macbookItem,
  gadgetItems,
  // Collections
  swagItem,
  collectionItems,
  // All
  allItems,
} from "@/domain/items";

// Keep `singleItems` export for existing imports.
import { allItems } from "@/domain/items";

export const singleItems = [...allItems];
