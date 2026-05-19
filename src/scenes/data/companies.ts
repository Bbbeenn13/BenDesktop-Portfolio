// 公司数据已迁移到 domain/experiences/companies/
// 此文件保留用于向后兼容，请使用新路径：
// import { companyStacks } from "@/domain/experiences/companies";

// biome-ignore lint/performance/noBarrelFile: intentional re-export for backward compatibility
export {
  githubStack,
  wealthsimpleStack,
  mintlifyStack,
  rbcStack,
  mosaicStack,
  companyStacks,
} from "@/domain/experiences/companies";
