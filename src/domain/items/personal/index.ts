// Personal items - 个人信息组件
// biome-ignore lint/performance/noBarrelFile: intentional barrel file for clean API
export { resumeItem } from "./resume";
export { aboutItem } from "./about";

import { resumeItem } from "./resume";
import { aboutItem } from "./about";

export const personalItems = [resumeItem, aboutItem];
