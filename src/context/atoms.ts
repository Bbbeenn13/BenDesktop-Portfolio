import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import type { Sticker, StickerPreset } from "@/types/sticker";
import { DEFAULT_FAN_CONFIG, type FanConfig } from "@/lib/fan";
import {
  DEFAULT_REPULSION_CONFIG,
  type RepulsionConfig,
} from "@/lib/repulsion";

export const repulsionConfigAtom = atom<RepulsionConfig>({
  ...DEFAULT_REPULSION_CONFIG,
});

export const fanConfigAtom = atom<FanConfig>({
  ...DEFAULT_FAN_CONFIG,
});

// 全局封面卡片配置
export interface CoverCardConfig {
  borderRadius: number;
  imageScale: number;
  shadowIntensity: number;
}

export const coverCardConfigAtom = atom<CoverCardConfig>({
  borderRadius: 0,
  imageScale: 0,
  shadowIntensity: 0,
});

// 全局项目卡片配置
export interface ProjectCardConfig {
  borderWidth: number;
  borderRadius: number;
  expandedShadowIntensity: number;
  collapsedShadowIntensity: number;
}

export const projectCardConfigAtom = atom<ProjectCardConfig>({
  borderWidth: 11,
  borderRadius: 0,
  expandedShadowIntensity: 45,
  collapsedShadowIntensity: 8,
});

// ============================================================================
// Sticker Atoms
// ============================================================================

const STICKERS_STORAGE_KEY = "macbook-stickers-v1";

/** All stickers on the MacBook */
export const stickersAtom = atomWithStorage<Sticker[]>(
  STICKERS_STORAGE_KEY,
  []
);

/** Currently selected sticker ID */
export const selectedStickerIdAtom = atom<string | null>(null);

/** Available sticker presets */
export const stickerPresetsAtom = atom<StickerPreset[]>([
  {
    id: "sticker-duck",
    name: "Duck",
    src: "https://api.iconify.design/fluent-emoji:duck.svg",
    defaultSize: { width: 60, height: 60 },
  },
  {
    id: "sticker-cat",
    name: "Cat",
    src: "https://api.iconify.design/fluent-emoji:cat-face.svg",
    defaultSize: { width: 60, height: 60 },
  },
  {
    id: "sticker-dog",
    name: "Dog",
    src: "https://api.iconify.design/fluent-emoji:dog-face.svg",
    defaultSize: { width: 60, height: 60 },
  },
  {
    id: "sticker-rocket",
    name: "Rocket",
    src: "https://api.iconify.design/fluent-emoji:rocket.svg",
    defaultSize: { width: 60, height: 60 },
  },
  {
    id: "sticker-fire",
    name: "Fire",
    src: "https://api.iconify.design/fluent-emoji:fire.svg",
    defaultSize: { width: 50, height: 50 },
  },
  {
    id: "sticker-star",
    name: "Star",
    src: "https://api.iconify.design/fluent-emoji:star.svg",
    defaultSize: { width: 50, height: 50 },
  },
]);

/** Maximum z-index among all stickers */
export const maxStickerZIndexAtom = atom((get) => {
  const stickers = get(stickersAtom);
  return stickers.reduce((max, s) => Math.max(max, s.zIndex), 0);
});
