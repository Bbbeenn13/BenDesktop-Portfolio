// Companies - 工作经历公司数据
// biome-ignore lint/performance/noBarrelFile: intentional barrel file for clean API
export { githubStack } from "./github";
export { wealthsimpleStack } from "./wealthsimple";
export { mintlifyStack } from "./mintlify";
export { rbcStack } from "./rbc";
export { mosaicStack } from "./mosaic";

import { githubStack } from "./github";
import { wealthsimpleStack } from "./wealthsimple";
import { mintlifyStack } from "./mintlify";
import { rbcStack } from "./rbc";
import { mosaicStack } from "./mosaic";

// 统一导出所有公司
export const companyStacks = [
  githubStack,
  wealthsimpleStack,
  mintlifyStack,
  rbcStack,
  mosaicStack,
];
