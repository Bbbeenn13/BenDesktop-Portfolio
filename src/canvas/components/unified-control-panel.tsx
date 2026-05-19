"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useAtom } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gear, X } from "@phosphor-icons/react";
import type {
  ImageCardInstance,
  MediaContainerEffect,
  VideoCardInstance,
} from "@/cards/types";
import {
  getDefaultMediaContainerEffect,
  normalizeMediaContainerEffect,
} from "@/cards/media/media-effect-shell";
import { coverCardConfigAtom, projectCardConfigAtom } from "@/context/atoms";
import { createRenderingTemplateStack } from "@/domain/experiences/showcase/rendering";
import {
  loadPanelConfig,
  persistPanelConfigSnapshotSync,
  savePanelConfig,
} from "@/canvas/persistence/control-panel-api";
import { loadBgmTracks } from "@/canvas/persistence/bgm-storage";
import { tw } from "@/lib/utils";
import type {
  CanvasExpandableStackItem,
  CanvasItem,
  Position,
  ViewportState,
} from "@/canvas/types/canvas";
import { SYSTEM_PANEL_Z_INDEX } from "@/components/ui/panel-base";

const EXTENSION_REGEX = /\.[^/.]+$/;

interface UnifiedControlPanelProps {
  onAddItem: (item: CanvasItem) => void;
  onDeleteItem?: (id: string) => void;
  onAddStackProjectItem?: (
    itemId: string,
    card: {
      id: string;
      kind: "project";
      size: { width?: number; height?: number };
      content: {
        title: string;
        image: string;
        description?: string;
        link?: { label?: string; url: string };
      };
    }
  ) => void;
  onDeleteStackProjectItem?: (itemId: string, cardId: string) => void;
  onUpdateStackCoverContent?: (
    itemId: string,
    content: { image?: string; company?: string; title?: string }
  ) => void;
  onUpdateStackTitle?: (itemId: string, title: string) => void;
  onUpdateStackProjectContent?: (
    itemId: string,
    cardId: string,
    content: { image?: string; title?: string; description?: string }
  ) => void;
  onUpdateMediaContainerEffect?: (
    itemId: string,
    effect: MediaContainerEffect
  ) => void;
  expandedStackItem?: CanvasExpandableStackItem | null;
  selectedItemId: string | null;
  selectedItem?: CanvasItem | null;
  currentItems: CanvasItem[];
  maxZIndex: number;
  viewportCenter?: Position;
  viewportState: ViewportState;
  viewportScale: number;
}

const ACCEPTED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/webp",
  "image/jpeg",
]);

const ACCEPTED_VIDEO_MIME_TYPES = new Set(["video/mp4"]);
const UPLOAD_IMAGE_MAX_EDGE_PX = 2200;
const UPLOAD_IMAGE_QUALITY = 0.86;
const UPLOAD_IMAGE_OPTIMIZE_MIN_BYTES = 650_000;

const idToName: Record<string, string> = {
  "github-stack": "GitHub",
  "wealthsimple-stack": "Wealthsimple",
  "mintlify-stack": "Mintlify",
  "rbc-stack": "RBC",
  "mosaic-stack": "Mosaic",
  "resume-item": "Resume",
  "about-item": "About",
  "swag-stack": "Swag",
  "macbook-item": "MacBook",
  "exposition-item": "Exposition",
  "prop-display-item": "Prop Display",
  "rendering-item": "Rendering",
  "rendering-stack": "Rendering",
  "retail-design-item": "Retail Design",
};

const createUploadId = (prefix: "image" | "video" | "text") =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createCardId = () =>
  `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const createStackId = () =>
  `stack-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const isAcceptedImageFile = (file: File) =>
  ACCEPTED_IMAGE_MIME_TYPES.has(file.type);

const isAcceptedMp4File = (file: File) =>
  ACCEPTED_VIDEO_MIME_TYPES.has(file.type) ||
  file.name.toLowerCase().endsWith(".mp4");

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

interface PreparedImageUpload {
  src: string;
  width: number;
  height: number;
  optimized: boolean;
}

const readBlobAsDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result;
      if (typeof src === "string" && src.length) {
        resolve(src);
        return;
      }
      reject(new Error("Failed to read image"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
    reader.readAsDataURL(blob);
  });

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to load image"));
    image.src = src;
  });

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

const prepareImageUpload = async (file: File): Promise<PreparedImageUpload> => {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImageElement(objectUrl);
    const scale = Math.min(
      1,
      UPLOAD_IMAGE_MAX_EDGE_PX / image.naturalWidth,
      UPLOAD_IMAGE_MAX_EDGE_PX / image.naturalHeight
    );
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const shouldOptimize =
      scale < 1 || file.size >= UPLOAD_IMAGE_OPTIMIZE_MIN_BYTES;

    if (!shouldOptimize) {
      return {
        src: await readBlobAsDataUrl(file),
        width: image.naturalWidth,
        height: image.naturalHeight,
        optimized: false,
      };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) {
      return {
        src: await readBlobAsDataUrl(file),
        width: image.naturalWidth,
        height: image.naturalHeight,
        optimized: false,
      };
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);

    const optimizedBlob = await canvasToBlob(
      canvas,
      "image/webp",
      UPLOAD_IMAGE_QUALITY
    );

    if (!(optimizedBlob && optimizedBlob.size < file.size)) {
      return {
        src: await readBlobAsDataUrl(file),
        width: image.naturalWidth,
        height: image.naturalHeight,
        optimized: false,
      };
    }

    return {
      src: await readBlobAsDataUrl(optimizedBlob),
      width,
      height,
      optimized: true,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

type MediaCanvasItem = Extract<CanvasItem, { kind: "singleitem" }> & {
  card: ImageCardInstance | VideoCardInstance;
};

const isMediaCanvasItem = (item: CanvasItem | null): item is MediaCanvasItem =>
  item?.kind === "singleitem" &&
  (item.card.kind === "image" || item.card.kind === "video");

export const UnifiedControlPanel = ({
  onAddItem,
  onDeleteItem,
  onAddStackProjectItem,
  onDeleteStackProjectItem,
  onUpdateStackCoverContent,
  onUpdateStackTitle,
  onUpdateStackProjectContent,
  onUpdateMediaContainerEffect,
  expandedStackItem = null,
  selectedItemId,
  selectedItem = null,
  currentItems,
  maxZIndex,
  viewportCenter,
  viewportState,
  viewportScale,
}: UnifiedControlPanelProps) => {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const stackImageInputRef = useRef<HTMLInputElement>(null);
  const stackImageTargetCardRef = useRef<string | null>(null);
  const stackImageTargetTypeRef = useRef<"cover" | "project">("project");
  const autoSaveStylesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const hasMountedStylesAutoSaveRef = useRef(false);
  const [showPanel, setShowPanel] = useState(false);
  const [isApplyingStyles, setIsApplyingStyles] = useState(false);
  const [isExportingLayout, setIsExportingLayout] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<"success" | "error">("success");
  const [, setCoverConfigState] = useAtom(coverCardConfigAtom);
  const [projectConfigState, setProjectConfigState] = useAtom(
    projectCardConfigAtom
  );

  const [projectBorderWidth, setProjectBorderWidth] = useState(
    projectConfigState.borderWidth
  );
  const [projectBorderRadius, setProjectBorderRadius] = useState(
    projectConfigState.borderRadius
  );
  const [expandedShadowIntensity, setExpandedShadowIntensity] = useState(
    projectConfigState.expandedShadowIntensity
  );
  const [collapsedShadowIntensity, setCollapsedShadowIntensity] = useState(
    projectConfigState.collapsedShadowIntensity
  );

  const showStatus = useCallback(
    (type: "success" | "error", message: string) => {
      setStatusType(type);
      setStatusMessage(message);
      window.setTimeout(() => {
        setStatusMessage(null);
      }, 2600);
    },
    []
  );

  const updateCoverConfigPreview = useCallback(
    (next: {
      borderRadius: number;
      imageScale: number;
      shadowIntensity: number;
    }) => {
      setCoverConfigState(next);
    },
    [setCoverConfigState]
  );

  const updateProjectConfigPreview = useCallback(
    (next: {
      borderWidth: number;
      borderRadius: number;
      expandedShadowIntensity: number;
      collapsedShadowIntensity: number;
    }) => {
      setProjectConfigState(next);
    },
    [setProjectConfigState]
  );

  useEffect(() => {
    // Cover style controls are deprecated; keep config keys explicit at zero.
    updateCoverConfigPreview({
      borderRadius: 0,
      imageScale: 0,
      shadowIntensity: 0,
    });
  }, [updateCoverConfigPreview]);

  useEffect(() => {
    let isCancelled = false;

    loadPanelConfig()
      .then((config) => {
        if (isCancelled) {
          return;
        }

        if (config.projectConfig) {
          setProjectBorderWidth(config.projectConfig.borderWidth);
          setProjectBorderRadius(config.projectConfig.borderRadius);
          setExpandedShadowIntensity(
            config.projectConfig.expandedShadowIntensity
          );
          setCollapsedShadowIntensity(
            config.projectConfig.collapsedShadowIntensity
          );
          updateProjectConfigPreview(config.projectConfig);
        }

        if (config.coverConfig) {
          updateCoverConfigPreview(config.coverConfig);
        }
      })
      .catch((error) => {
        console.error("Failed to load panel config:", error);
      });

    return () => {
      isCancelled = true;
    };
  }, [updateCoverConfigPreview, updateProjectConfigPreview]);

  const canDeleteSelectedItem =
    selectedItemId !== null && selectedItem !== null && !!onDeleteItem;

  const exportLayoutToCode = useCallback(async () => {
    setIsExportingLayout(true);
    try {
      const bgmTracks = await loadBgmTracks();
      const response = await fetch("/api/export-browser-layout", {
        body: JSON.stringify({
          bgmTracks,
          items: currentItems,
          maxZIndex,
          viewportState,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = (await response.json()) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!(response.ok && result.success)) {
        throw new Error(result.error || result.message || "Export failed");
      }

      showStatus("success", result.message || "Layout exported to source");
    } catch (error) {
      showStatus(
        "error",
        error instanceof Error ? error.message : "Layout export failed"
      );
    } finally {
      setIsExportingLayout(false);
    }
  }, [currentItems, maxZIndex, showStatus, viewportState]);

  const getDefaultPosition = useCallback(
    (width: number, height: number) => {
      if (viewportCenter) {
        return {
          x: viewportCenter.x - width / 2,
          y: viewportCenter.y - height / 2,
        };
      }

      return {
        x: 120 + Math.random() * 160,
        y: 120 + Math.random() * 160,
      };
    },
    [viewportCenter]
  );

  const handleImageUpload = useCallback(
    (file: File, preparedImage: PreparedImageUpload) => {
      const maxWidth = 420;
      const scale = Math.min(1, maxWidth / preparedImage.width);
      const width = Math.round(preparedImage.width * scale);
      const height = Math.round(preparedImage.height * scale);
      const position = getDefaultPosition(width, height);

      onAddItem({
        id: createUploadId("image"),
        kind: "singleitem",
        position,
        zIndex: maxZIndex + 1,
        card: {
          id: createCardId(),
          kind: "image",
          size: { width, height },
          content: {
            src: preparedImage.src,
            name: file.name.replace(EXTENSION_REGEX, ""),
            scale: 1,
            containerEffect: getDefaultMediaContainerEffect(),
          },
        },
      });
      showStatus(
        "success",
        preparedImage.optimized
          ? "Image optimized and added to canvas"
          : "Image added to canvas"
      );
    },
    [getDefaultPosition, maxZIndex, onAddItem, showStatus]
  );

  const handleVideoUpload = useCallback(
    (file: File, src: string) => {
      const video = document.createElement("video");
      video.preload = "metadata";

      video.onloadedmetadata = () => {
        const naturalWidth = video.videoWidth || 640;
        const naturalHeight = video.videoHeight || 360;
        const maxWidth = 420;
        const scale = Math.min(1, maxWidth / naturalWidth);
        const width = Math.round(naturalWidth * scale);
        const height = Math.round(naturalHeight * scale);
        const position = getDefaultPosition(width, height);

        onAddItem({
          id: createUploadId("video"),
          kind: "singleitem",
          position,
          zIndex: maxZIndex + 1,
          card: {
            id: createCardId(),
            kind: "video",
            size: { width, height },
            content: {
              src,
              name: file.name.replace(EXTENSION_REGEX, ""),
              autoplay: true,
              muted: true,
              loop: true,
              controls: false,
              scale: 1,
              containerEffect: getDefaultMediaContainerEffect(),
            },
          },
        });

        showStatus("success", "Video added to canvas");
      };

      video.onerror = () => {
        showStatus("error", "Failed to read video");
      };

      video.src = src;
    },
    [getDefaultPosition, maxZIndex, onAddItem, showStatus]
  );

  const handleMediaPick = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        event.target.value = "";
        return;
      }

      const isImage = isAcceptedImageFile(file);
      const isMp4 = isAcceptedMp4File(file);
      if (!(isImage || isMp4)) {
        showStatus("error", "Only PNG/JPG/WEBP/MP4 are supported");
        event.target.value = "";
        return;
      }

      if (isImage) {
        prepareImageUpload(file)
          .then((preparedImage) => handleImageUpload(file, preparedImage))
          .catch(() => showStatus("error", "Failed to read image"));
        event.target.value = "";
        return;
      }

      readBlobAsDataUrl(file)
        .then((src) => handleVideoUpload(file, src))
        .catch(() => showStatus("error", "Failed to read file"));
      event.target.value = "";
    },
    [handleImageUpload, handleVideoUpload, showStatus]
  );

  const handleAddStackCard = useCallback(() => {
    const coverWidth = 240;
    const coverHeight = 340;
    const position = getDefaultPosition(coverWidth, coverHeight);
    const stackId = createStackId();

    onAddItem(
      createRenderingTemplateStack({
        id: stackId,
        position,
        zIndex: maxZIndex + 1,
      })
    );

    showStatus("success", "Stack card added from rendering template");
  }, [getDefaultPosition, maxZIndex, onAddItem, showStatus]);

  const handleAddTextCard = useCallback(() => {
    const width = 280;
    const height = 180;
    const position = getDefaultPosition(width, height);

    onAddItem({
      id: createUploadId("text"),
      kind: "singleitem",
      position,
      zIndex: maxZIndex + 1,
      card: {
        id: createCardId(),
        kind: "text",
        size: { width, height },
        content: {
          text: "Write a note...",
          fontSize: 16,
        },
      },
    });

    showStatus("success", "Text note added to canvas");
  }, [getDefaultPosition, maxZIndex, onAddItem, showStatus]);

  const handleDeleteSelectedItem = useCallback(() => {
    if (!(canDeleteSelectedItem && selectedItemId && onDeleteItem)) {
      return;
    }

    const itemName = idToName[selectedItemId] ?? selectedItemId;
    const itemType =
      selectedItem?.kind === "singleitem" ? "item" : "cover group";
    // biome-ignore lint/suspicious/noAlert: deletion confirmation is acceptable here
    const shouldDelete = window.confirm(
      `Delete "${itemName}" (${itemType})?\nThis action cannot be undone.`
    );

    if (!shouldDelete) {
      return;
    }

    onDeleteItem(selectedItemId);
    showStatus("success", `"${itemName}" deleted`);
  }, [
    canDeleteSelectedItem,
    onDeleteItem,
    selectedItem,
    selectedItemId,
    showStatus,
  ]);

  const handleOpenStackImagePicker = useCallback(
    (target: { type: "cover" } | { type: "project"; cardId: string }) => {
      stackImageTargetTypeRef.current = target.type;
      stackImageTargetCardRef.current =
        target.type === "project" ? target.cardId : null;
      stackImageInputRef.current?.click();
    },
    []
  );

  const handleStackImagePick = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        event.target.value = "";
        return;
      }

      if (!isAcceptedImageFile(file)) {
        showStatus("error", "Only PNG/JPG/WEBP are supported for stack image");
        event.target.value = "";
        return;
      }

      if (!expandedStackItem) {
        event.target.value = "";
        return;
      }

      const targetType = stackImageTargetTypeRef.current;
      if (targetType === "cover" && !onUpdateStackCoverContent) {
        event.target.value = "";
        return;
      }
      if (targetType === "project" && !onUpdateStackProjectContent) {
        event.target.value = "";
        return;
      }
      if (
        targetType === "project" &&
        expandedStackItem.kind !== "projectstack"
      ) {
        event.target.value = "";
        return;
      }
      const targetCardId = stackImageTargetCardRef.current;

      prepareImageUpload(file)
        .then((preparedImage) => {
          if (targetType === "cover") {
            onUpdateStackCoverContent?.(expandedStackItem.id, {
              image: preparedImage.src,
            });
            showStatus(
              "success",
              preparedImage.optimized
                ? "Cover image optimized and updated"
                : "Cover image updated"
            );
            return;
          }

          if (!targetCardId) {
            showStatus("error", "No target card selected");
            return;
          }

          onUpdateStackProjectContent?.(expandedStackItem.id, targetCardId, {
            image: preparedImage.src,
          });
          showStatus(
            "success",
            preparedImage.optimized
              ? "Stack image optimized and updated"
              : "Stack image updated"
          );
        })
        .catch(() => showStatus("error", "Failed to read image"));
      event.target.value = "";
      stackImageTargetCardRef.current = null;
      stackImageTargetTypeRef.current = "project";
    },
    [
      expandedStackItem,
      onUpdateStackCoverContent,
      onUpdateStackProjectContent,
      showStatus,
    ]
  );

  const applyStylesToCode = useCallback(async () => {
    setIsApplyingStyles(true);
    try {
      const result = await savePanelConfig({
        coverConfig: {
          borderRadius: 0,
          imageScale: 0,
          shadowIntensity: 0,
        },
        projectConfig: {
          borderWidth: projectBorderWidth,
          borderRadius: projectBorderRadius,
          expandedShadowIntensity,
          collapsedShadowIntensity,
        },
      });

      if (!result.success) {
        throw new Error(result.message || "Failed to save");
      }

      showStatus("success", result.message || "Styles applied to code");
      if (result.errors.length > 0) {
        console.warn("save styles returned warnings:", result.errors);
      }
    } catch (error) {
      console.error("Failed to apply style config:", error);
      showStatus("error", "Failed to apply styles");
    } finally {
      setIsApplyingStyles(false);
    }
  }, [
    collapsedShadowIntensity,
    expandedShadowIntensity,
    projectBorderRadius,
    projectBorderWidth,
    showStatus,
  ]);

  const resetStylesToDefault = useCallback(() => {
    const nextProject = {
      borderWidth: 11,
      borderRadius: 0,
      expandedShadowIntensity: 45,
      collapsedShadowIntensity: 8,
    };

    setProjectBorderWidth(nextProject.borderWidth);
    setProjectBorderRadius(nextProject.borderRadius);
    setExpandedShadowIntensity(nextProject.expandedShadowIntensity);
    setCollapsedShadowIntensity(nextProject.collapsedShadowIntensity);

    updateCoverConfigPreview({
      borderRadius: 0,
      imageScale: 0,
      shadowIntensity: 0,
    });
    updateProjectConfigPreview(nextProject);
  }, [updateCoverConfigPreview, updateProjectConfigPreview]);

  useEffect(() => {
    if (!hasMountedStylesAutoSaveRef.current) {
      hasMountedStylesAutoSaveRef.current = true;
      return;
    }

    if (autoSaveStylesTimerRef.current) {
      clearTimeout(autoSaveStylesTimerRef.current);
    }

    autoSaveStylesTimerRef.current = setTimeout(() => {
      savePanelConfig({
        coverConfig: {
          borderRadius: 0,
          imageScale: 0,
          shadowIntensity: 0,
        },
        projectConfig: {
          borderWidth: projectBorderWidth,
          borderRadius: projectBorderRadius,
          expandedShadowIntensity,
          collapsedShadowIntensity,
        },
        viewportScale,
      })
        .then((result) => {
          if (!result.success) {
            console.error("Auto-save style failed:", result.message);
            showStatus("error", "Auto-save style failed");
          }
        })
        .catch((error) => {
          console.error("Auto-save style failed:", error);
          showStatus("error", "Auto-save style failed");
        });
    }, 450);
  }, [
    collapsedShadowIntensity,
    expandedShadowIntensity,
    projectBorderRadius,
    projectBorderWidth,
    showStatus,
    viewportScale,
  ]);

  useEffect(() => {
    return () => {
      if (autoSaveStylesTimerRef.current) {
        clearTimeout(autoSaveStylesTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncSnapshot = () => {
      persistPanelConfigSnapshotSync({
        coverConfig: {
          borderRadius: 0,
          imageScale: 0,
          shadowIntensity: 0,
        },
        projectConfig: {
          borderWidth: projectBorderWidth,
          borderRadius: projectBorderRadius,
          expandedShadowIntensity,
          collapsedShadowIntensity,
        },
        viewportScale,
      });
    };

    window.addEventListener("beforeunload", syncSnapshot);
    window.addEventListener("pagehide", syncSnapshot);

    return () => {
      window.removeEventListener("beforeunload", syncSnapshot);
      window.removeEventListener("pagehide", syncSnapshot);
    };
  }, [
    collapsedShadowIntensity,
    expandedShadowIntensity,
    projectBorderRadius,
    projectBorderWidth,
    viewportScale,
  ]);

  const selectedMediaItem = isMediaCanvasItem(selectedItem)
    ? selectedItem
    : null;
  const selectedMediaEffect = normalizeMediaContainerEffect(
    selectedMediaItem?.card.content.containerEffect
  );
  const canEditSelectedMediaEffect = !!(
    selectedMediaItem &&
    selectedItemId &&
    onUpdateMediaContainerEffect
  );
  const updateSelectedMediaEffect = (effect: MediaContainerEffect) => {
    if (!(selectedItemId && onUpdateMediaContainerEffect)) {
      return;
    }
    onUpdateMediaContainerEffect(selectedItemId, effect);
  };
  const selectedMediaEffectButtonClass = (() => {
    if (!canEditSelectedMediaEffect) {
      return "cursor-not-allowed border border-neutral-200 bg-neutral-100 text-neutral-400";
    }
    if (selectedMediaEffect.enabled) {
      return "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100";
    }
    return "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100";
  })();
  const selectedMediaEffectLabel = (() => {
    if (!selectedMediaItem) {
      return "Select Image or Video";
    }
    if (selectedMediaEffect.enabled) {
      return "Container Effect On";
    }
    return "Container Effect Off";
  })();

  const renderMediaTab = () => (
    <div className="space-y-4">
      {/* Add Cards Section */}
      <div className="space-y-2">
        <div className="font-medium text-neutral-400 text-xs uppercase tracking-wide">
          Add New Card
        </div>
        <div className="grid grid-cols-4 gap-2">
          <button
            className="rounded-lg bg-neutral-900 px-3 py-2.5 text-center font-medium text-sm text-white transition-all hover:bg-neutral-800 hover:shadow-md active:scale-95"
            data-no-drag
            onClick={() => imageInputRef.current?.click()}
            type="button"
          >
            Image
          </button>
          <button
            className="rounded-lg bg-neutral-900 px-3 py-2.5 text-center font-medium text-sm text-white transition-all hover:bg-neutral-800 hover:shadow-md active:scale-95"
            data-no-drag
            onClick={() => videoInputRef.current?.click()}
            type="button"
          >
            MP4
          </button>
          <button
            className="rounded-lg bg-neutral-900 px-3 py-2.5 text-center font-medium text-sm text-white transition-all hover:bg-neutral-800 hover:shadow-md active:scale-95"
            data-no-drag
            onClick={handleAddStackCard}
            type="button"
          >
            Project
          </button>
          <button
            className="rounded-lg bg-neutral-900 px-3 py-2.5 text-center font-medium text-sm text-white transition-all hover:bg-neutral-800 hover:shadow-md active:scale-95"
            data-no-drag
            onClick={handleAddTextCard}
            type="button"
          >
            Text
          </button>
        </div>
      </div>

      {/* Delete Section */}
      <div className="space-y-2">
        <div className="font-medium text-neutral-400 text-xs uppercase tracking-wide">
          Selected Item
        </div>
        <button
          className={tw(
            "w-full rounded-lg px-3 py-2.5 text-center font-medium text-sm transition-all active:scale-95",
            canDeleteSelectedItem
              ? "border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
              : "cursor-not-allowed border border-neutral-200 bg-neutral-100 text-neutral-400"
          )}
          data-no-drag
          disabled={!canDeleteSelectedItem}
          onClick={handleDeleteSelectedItem}
          type="button"
        >
          {canDeleteSelectedItem ? "Delete Item" : "No Item Selected"}
        </button>
      </div>

      <div className="space-y-2 rounded-lg border border-black/10 bg-neutral-50 p-3">
        <div className="font-medium text-neutral-400 text-xs uppercase tracking-wide">
          Media Effect
        </div>
        <button
          className={tw(
            "w-full rounded-lg px-3 py-2.5 text-center font-medium text-sm transition-all active:scale-95",
            selectedMediaEffectButtonClass
          )}
          data-no-drag
          disabled={!canEditSelectedMediaEffect}
          onClick={() =>
            updateSelectedMediaEffect({
              ...selectedMediaEffect,
              enabled: !selectedMediaEffect.enabled,
            })
          }
          type="button"
        >
          {selectedMediaEffectLabel}
        </button>
        {selectedMediaItem && (
          <div className="space-y-3">
            <label className="block text-neutral-600 text-xs">
              Blur: {selectedMediaEffect.blurPx ?? 33}px
              <input
                className="mt-1 w-full"
                data-no-drag
                disabled={!canEditSelectedMediaEffect}
                max={54}
                min={8}
                onChange={(event) =>
                  updateSelectedMediaEffect({
                    ...selectedMediaEffect,
                    blurPx: clamp(Number(event.target.value), 8, 54),
                  })
                }
                step={1}
                type="range"
                value={selectedMediaEffect.blurPx ?? 33}
              />
            </label>
          </div>
        )}
      </div>

      {expandedStackItem ? (
        <div className="space-y-2 rounded-lg border border-black/10 bg-neutral-50 p-3">
          <div className="font-semibold text-neutral-700 text-xs">
            Expanded Stack Editor (
            {idToName[expandedStackItem.id] ?? expandedStackItem.id})
          </div>
          <div className="rounded-md border border-black/10 bg-white p-2">
            <div className="mb-1 font-medium text-[11px] text-neutral-700">
              Cover
            </div>
            <div className="mb-2 flex items-center gap-2">
              <button
                aria-label="Replace cover image"
                className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-black/10 bg-neutral-100 transition-colors hover:border-neutral-400"
                data-no-drag
                onClick={() => handleOpenStackImagePicker({ type: "cover" })}
                type="button"
              >
                {expandedStackItem.cover.content.image ? (
                  <img
                    alt="Current stack cover"
                    className="h-full w-full object-cover"
                    decoding="async"
                    draggable={false}
                    height={56}
                    src={expandedStackItem.cover.content.image}
                    width={80}
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-[10px] text-neutral-400">
                    No Image
                  </span>
                )}
              </button>
              <div className="min-w-0 text-[11px] text-neutral-500">
                <div className="truncate font-medium text-neutral-700">
                  {"company" in expandedStackItem.cover.content
                    ? expandedStackItem.cover.content.company
                    : expandedStackItem.title}
                </div>
                <div className="truncate">Cover image</div>
              </div>
            </div>
            <button
              className="rounded-md border border-black/10 px-2 py-1 text-neutral-700 text-xs transition-colors hover:bg-neutral-100"
              data-no-drag
              onClick={() => handleOpenStackImagePicker({ type: "cover" })}
              type="button"
            >
              Replace Cover Image
            </button>
            <label className="mt-2 block text-neutral-600 text-xs">
              Stack Title
              <input
                className="mt-1 w-full rounded-md border border-black/10 px-2 py-1.5 text-neutral-700 text-xs outline-none focus:border-blue-300"
                data-no-drag
                onChange={(event) =>
                  onUpdateStackTitle?.(expandedStackItem.id, event.target.value)
                }
                placeholder="Name this stack"
                value={expandedStackItem.title ?? ""}
              />
            </label>
            {expandedStackItem.kind === "projectstack" && (
              <button
                className="mt-2 rounded-md border border-emerald-200 px-2 py-1 text-emerald-700 text-xs transition-colors hover:bg-emerald-50"
                data-no-drag
                onClick={() => {
                  if (!onAddStackProjectItem) {
                    return;
                  }
                  const fallbackImage =
                    expandedStackItem.cover.content.image ||
                    expandedStackItem.stack.find(
                      (card) => card.kind === "project"
                    )?.content.image ||
                    "";
                  onAddStackProjectItem(expandedStackItem.id, {
                    id: createCardId(),
                    kind: "project",
                    size: { width: 350, height: 360 },
                    content: {
                      title: "New Item",
                      image: fallbackImage,
                      description: "",
                    },
                  });
                  showStatus("success", "Stack item added");
                }}
                type="button"
              >
                Add Item
              </button>
            )}
          </div>
          {expandedStackItem.kind === "projectstack" && (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {expandedStackItem.stack.map((card) => {
                if (card.kind !== "project") {
                  return null;
                }

                return (
                  <div
                    className="rounded-md border border-black/10 bg-white p-2"
                    key={card.id}
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <button
                        aria-label={`Replace image for ${card.content.title || "stack item"}`}
                        className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-black/10 bg-neutral-100 transition-colors hover:border-neutral-400"
                        data-no-drag
                        onClick={() =>
                          handleOpenStackImagePicker({
                            type: "project",
                            cardId: card.id,
                          })
                        }
                        type="button"
                      >
                        {card.content.image ? (
                          <img
                            alt={`${card.content.title || "Stack item"} preview`}
                            className="h-full w-full object-cover"
                            decoding="async"
                            draggable={false}
                            height={56}
                            src={card.content.image}
                            width={80}
                          />
                        ) : (
                          <span className="flex h-full items-center justify-center text-[10px] text-neutral-400">
                            No Image
                          </span>
                        )}
                      </button>
                      <div className="min-w-0 text-[11px] text-neutral-500">
                        <div className="truncate font-medium text-neutral-700">
                          {card.content.title || "Untitled item"}
                        </div>
                        <div className="truncate">{card.id}</div>
                      </div>
                    </div>
                    <div className="mb-1 font-medium text-[11px] text-neutral-700">
                      Item Text
                    </div>
                    <input
                      className="w-full rounded-md border border-black/10 px-2 py-1.5 text-neutral-700 text-xs outline-none focus:border-blue-300"
                      data-no-drag
                      onChange={(event) => {
                        onUpdateStackProjectContent?.(
                          expandedStackItem.id,
                          card.id,
                          {
                            title: event.target.value,
                          }
                        );
                      }}
                      placeholder="Item title"
                      value={card.content.title}
                    />
                    <textarea
                      className="mt-2 min-h-16 w-full resize-y rounded-md border border-black/10 px-2 py-1.5 text-neutral-700 text-xs outline-none focus:border-blue-300"
                      data-no-drag
                      onChange={(event) => {
                        onUpdateStackProjectContent?.(
                          expandedStackItem.id,
                          card.id,
                          {
                            description: event.target.value,
                          }
                        );
                      }}
                      placeholder="Item description"
                      value={card.content.description ?? ""}
                    />
                    <button
                      className="mt-2 rounded-md border border-black/10 px-2 py-1 text-neutral-700 text-xs transition-colors hover:bg-neutral-100"
                      data-no-drag
                      onClick={() =>
                        handleOpenStackImagePicker({
                          type: "project",
                          cardId: card.id,
                        })
                      }
                      type="button"
                    >
                      Replace Item Image
                    </button>
                    <button
                      className="mt-2 rounded-md border border-rose-200 px-2 py-1 text-rose-700 text-xs transition-colors hover:bg-rose-50"
                      data-no-drag
                      onClick={() => {
                        // biome-ignore lint/suspicious/noAlert: deletion confirmation is acceptable here
                        const shouldDelete = window.confirm(
                          `Delete this stack item "${card.content.title}"?\nThis action cannot be undone.`
                        );
                        if (!shouldDelete) {
                          return;
                        }
                        onDeleteStackProjectItem?.(
                          expandedStackItem.id,
                          card.id
                        );
                        showStatus("success", "Stack item deleted");
                      }}
                      type="button"
                    >
                      Delete Item
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <div className="rounded-lg bg-neutral-50 p-3">
        <div className="mb-3 font-semibold text-neutral-700 text-xs">
          Project Card Style
        </div>
        <div className="space-y-3">
          <label className="block text-neutral-600 text-xs">
            Border Width: {projectBorderWidth}px
            <input
              className="mt-1 w-full"
              data-no-drag
              max={20}
              min={0}
              onChange={(event) => {
                const value = clamp(Number(event.target.value), 0, 20);
                setProjectBorderWidth(value);
                updateProjectConfigPreview({
                  borderWidth: value,
                  borderRadius: projectBorderRadius,
                  expandedShadowIntensity,
                  collapsedShadowIntensity,
                });
              }}
              step={1}
              type="range"
              value={projectBorderWidth}
            />
          </label>

          <label className="block text-neutral-600 text-xs">
            Radius: {projectBorderRadius}px
            <input
              className="mt-1 w-full"
              data-no-drag
              max={64}
              min={0}
              onChange={(event) => {
                const value = clamp(Number(event.target.value), 0, 64);
                setProjectBorderRadius(value);
                updateProjectConfigPreview({
                  borderWidth: projectBorderWidth,
                  borderRadius: value,
                  expandedShadowIntensity,
                  collapsedShadowIntensity,
                });
              }}
              step={1}
              type="range"
              value={projectBorderRadius}
            />
          </label>

          <label className="block text-neutral-600 text-xs">
            Expanded Shadow: {expandedShadowIntensity}
            <input
              className="mt-1 w-full"
              data-no-drag
              max={100}
              min={0}
              onChange={(event) => {
                const value = clamp(Number(event.target.value), 0, 100);
                setExpandedShadowIntensity(value);
                updateProjectConfigPreview({
                  borderWidth: projectBorderWidth,
                  borderRadius: projectBorderRadius,
                  expandedShadowIntensity: value,
                  collapsedShadowIntensity,
                });
              }}
              step={1}
              type="range"
              value={expandedShadowIntensity}
            />
          </label>

          <label className="block text-neutral-600 text-xs">
            Collapsed Shadow: {collapsedShadowIntensity}
            <input
              className="mt-1 w-full"
              data-no-drag
              max={20}
              min={0}
              onChange={(event) => {
                const value = clamp(Number(event.target.value), 0, 20);
                setCollapsedShadowIntensity(value);
                updateProjectConfigPreview({
                  borderWidth: projectBorderWidth,
                  borderRadius: projectBorderRadius,
                  expandedShadowIntensity,
                  collapsedShadowIntensity: value,
                });
              }}
              step={1}
              type="range"
              value={collapsedShadowIntensity}
            />
          </label>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            className="rounded-xl border border-black/10 px-3 py-2 font-medium text-neutral-700 text-xs transition-colors hover:bg-neutral-50"
            data-no-drag
            onClick={resetStylesToDefault}
            type="button"
          >
            Reset Item Style
          </button>
          <button
            className={tw(
              "rounded-xl px-3 py-2 font-semibold text-white text-xs transition-colors",
              isApplyingStyles
                ? "cursor-wait bg-emerald-400"
                : "bg-emerald-500 hover:bg-emerald-600"
            )}
            data-no-drag
            onClick={() => {
              applyStylesToCode();
            }}
            type="button"
          >
            {isApplyingStyles ? "Applying..." : "Apply Item Style"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <motion.button
        animate={{ rotate: showPanel ? 90 : 0 }}
        className="fixed right-8 bottom-8 flex h-12 w-12 items-center justify-center rounded-xl border border-black/10 bg-white shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        data-no-collapse
        data-no-drag
        onClick={() => setShowPanel((prev) => !prev)}
        onPointerDown={(event) => event.stopPropagation()}
        title={showPanel ? "Close control panel" : "Open control panel"}
        style={{ zIndex: SYSTEM_PANEL_Z_INDEX }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {showPanel ? <X size={20} /> : <Gear size={20} />}
      </motion.button>

      <AnimatePresence>
        {showPanel && (
          <motion.div
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="fixed right-8 bottom-24 w-[420px] overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_18px_54px_rgba(0,0,0,0.18)]"
            data-no-collapse
            data-no-drag
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            onPointerDown={(event) => event.stopPropagation()}
            style={{ zIndex: SYSTEM_PANEL_Z_INDEX }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
          >
            <div className="border-black/5 border-b px-5 py-4">
              <div className="font-semibold text-[15px] text-neutral-900 tracking-tight">
                Unified Control Panel
              </div>
              <div className="mt-1 text-neutral-500 text-xs">
                Media and style controls in one place.
              </div>
            </div>

            <div className="max-h-[58vh] overflow-y-auto px-5 py-4">
              {renderMediaTab()}
            </div>

            <div className="border-black/5 border-t px-5 py-3">
              <button
                className={tw(
                  "w-full rounded-xl px-3 py-2 font-semibold text-white text-xs transition-colors",
                  isExportingLayout
                    ? "cursor-wait bg-neutral-400"
                    : "bg-neutral-900 hover:bg-neutral-800"
                )}
                data-no-drag
                onClick={exportLayoutToCode}
                type="button"
              >
                {isExportingLayout ? "Exporting Layout..." : "Export Layout"}
              </button>
            </div>

            <AnimatePresence>
              {statusMessage ? (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className={tw(
                    "border-t px-5 py-2 text-xs",
                    statusType === "success"
                      ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                      : "border-rose-100 bg-rose-50 text-rose-700"
                  )}
                  exit={{ opacity: 0, y: 4 }}
                  initial={{ opacity: 0, y: 4 }}
                >
                  {statusMessage}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <input
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={handleMediaPick}
        ref={imageInputRef}
        type="file"
      />
      <input
        accept="video/mp4"
        className="hidden"
        onChange={handleMediaPick}
        ref={videoInputRef}
        type="file"
      />
      <input
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={handleStackImagePick}
        ref={stackImageInputRef}
        type="file"
      />
    </>
  );
};
