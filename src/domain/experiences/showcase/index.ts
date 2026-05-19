// Showcase 展示分类 - 4个工作经历项目分类
// biome-ignore lint/performance/noBarrelFile: intentional barrel file for clean API
export { retailDesignItem } from "./retail-design";
export { expositionItem } from "./exposition";
export { propDisplayItem } from "./prop-display";
export { renderingItem } from "./rendering";

import { retailDesignItem } from "./retail-design";
import { expositionItem } from "./exposition";
import { propDisplayItem } from "./prop-display";
import { renderingItem } from "./rendering";

// 统一导出所有展示分类
export const showcaseItems = [
  retailDesignItem,
  expositionItem,
  propDisplayItem,
  renderingItem,
];
