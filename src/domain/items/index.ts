// Items - 所有画布上的独立组件
// biome-ignore lint/performance/noBarrelFile: intentional barrel file for clean API
export { personalItems, resumeItem, aboutItem } from "./personal";
export { gadgetItems, macbookItem } from "./gadgets";
export { collectionItems, swagItem } from "./collections";

import { personalItems } from "./personal";
import { gadgetItems } from "./gadgets";
import { collectionItems } from "./collections";

// 统一导出所有 items
export const allItems = [...personalItems, ...gadgetItems, ...collectionItems];
