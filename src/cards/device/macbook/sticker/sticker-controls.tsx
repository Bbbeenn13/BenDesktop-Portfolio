import { AnimatePresence, motion } from "framer-motion";
import { useAtom } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  selectedStickerIdAtom,
  stickerPresetsAtom,
  stickersAtom,
} from "@/context/atoms";
import { SPRING_PRESETS } from "@/lib/animation";
import { tw } from "@/lib/utils";
import {
  DEFAULT_STICKER_SIZE,
  DEFAULT_STICKER_TRANSFORM,
} from "@/types/sticker";

interface StickerControlsProps {
  className?: string;
  stickerLayerRef?: React.RefObject<HTMLDivElement | null>;
}

const FILE_EXTENSION_REGEX = /\.[^/.]+$/;
const UPLOAD_FEEDBACK_DURATION_MS = 1200;
const UPLOAD_EDGE_PADDING = 8;

type UploadFeedback = "idle" | "success" | "error";

export const StickerControls = ({
  className,
  stickerLayerRef,
}: StickerControlsProps) => {
  const [stickers, setStickers] = useAtom(stickersAtom);
  const [selectedId, setSelectedId] = useAtom(selectedStickerIdAtom);
  const [presets] = useAtom(stickerPresetsAtom);
  const [uploadFeedback, setUploadFeedback] = useState<UploadFeedback>("idle");
  const [isClearConfirming, setIsClearConfirming] = useState(false);
  const uploadFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const clearConfirmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const selectedSticker = stickers.find((s) => s.id === selectedId);

  // Generate unique ID
  const generateId = useCallback(
    () => `sticker-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    []
  );

  const setTemporaryUploadFeedback = useCallback((feedback: UploadFeedback) => {
    if (uploadFeedbackTimeoutRef.current) {
      clearTimeout(uploadFeedbackTimeoutRef.current);
    }
    setUploadFeedback(feedback);
    uploadFeedbackTimeoutRef.current = setTimeout(() => {
      setUploadFeedback("idle");
      uploadFeedbackTimeoutRef.current = null;
    }, UPLOAD_FEEDBACK_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (uploadFeedbackTimeoutRef.current) {
        clearTimeout(uploadFeedbackTimeoutRef.current);
      }
      if (clearConfirmTimeoutRef.current) {
        clearTimeout(clearConfirmTimeoutRef.current);
      }
    };
  }, []);

  const resetClearConfirmation = useCallback(() => {
    if (clearConfirmTimeoutRef.current) {
      clearTimeout(clearConfirmTimeoutRef.current);
      clearConfirmTimeoutRef.current = null;
    }
    setIsClearConfirming(false);
  }, []);

  const getCenteredStickerPosition = useCallback(
    (size: { width: number; height: number }) => {
      const layer = stickerLayerRef?.current;
      if (!layer) {
        return { x: 100, y: 100 };
      }

      const width = layer.clientWidth;
      const height = layer.clientHeight;
      const maxX = Math.max(
        UPLOAD_EDGE_PADDING,
        width - size.width - UPLOAD_EDGE_PADDING
      );
      const maxY = Math.max(
        UPLOAD_EDGE_PADDING,
        height - size.height - UPLOAD_EDGE_PADDING
      );
      const centeredX = (width - size.width) / 2;
      const centeredY = (height - size.height) / 2;

      return {
        x: Math.min(Math.max(centeredX, UPLOAD_EDGE_PADDING), maxX),
        y: Math.min(Math.max(centeredY, UPLOAD_EDGE_PADDING), maxY),
      };
    },
    [stickerLayerRef]
  );

  // Add sticker from preset
  const addStickerFromPreset = useCallback(
    (presetIndex: number) => {
      const preset = presets[presetIndex];
      if (!preset) {
        return;
      }

      setStickers((prev) => {
        const maxZ = prev.reduce((max, s) => Math.max(max, s.zIndex), 0);
        const size = preset.defaultSize ?? { ...DEFAULT_STICKER_SIZE };
        const newSticker = {
          id: generateId(),
          src: preset.src,
          name: preset.name,
          position: getCenteredStickerPosition(size),
          transform: { ...DEFAULT_STICKER_TRANSFORM },
          zIndex: maxZ + 1,
          size,
          isSelected: false,
          createdAt: Date.now(),
        };
        return [...prev, newSticker];
      });
    },
    [generateId, getCenteredStickerPosition, presets, setStickers]
  );

  // Update selected sticker transform
  const updateTransform = useCallback(
    (updates: Partial<typeof DEFAULT_STICKER_TRANSFORM>) => {
      if (!selectedSticker) {
        return;
      }

      setStickers((prev) =>
        prev.map((s) =>
          s.id === selectedSticker.id
            ? { ...s, transform: { ...s.transform, ...updates } }
            : s
        )
      );
    },
    [selectedSticker, setStickers]
  );

  // Add sticker from file upload
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file?.type.startsWith("image/")) {
        setTemporaryUploadFeedback("error");
        e.target.value = "";
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const src = event.target?.result as string;
        if (!src) {
          setTemporaryUploadFeedback("error");
          return;
        }

        const newId = generateId();
        const size = { ...DEFAULT_STICKER_SIZE };
        const centeredPosition = getCenteredStickerPosition(size);

        // Use default size for uploaded stickers
        setStickers((prev) => {
          const maxZ = prev.reduce((max, s) => Math.max(max, s.zIndex), 0);
          return [
            ...prev,
            {
              id: newId,
              src,
              name: file.name.replace(FILE_EXTENSION_REGEX, ""),
              position: centeredPosition,
              transform: { ...DEFAULT_STICKER_TRANSFORM },
              zIndex: maxZ + 1,
              size,
              isSelected: false,
              createdAt: Date.now(),
            },
          ];
        });

        setSelectedId(newId);
        setTemporaryUploadFeedback("success");
      };
      reader.onerror = () => {
        setTemporaryUploadFeedback("error");
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    },
    [
      generateId,
      getCenteredStickerPosition,
      setSelectedId,
      setStickers,
      setTemporaryUploadFeedback,
    ]
  );

  // Clear all stickers
  const clearAllStickers = useCallback(() => {
    if (!isClearConfirming) {
      setIsClearConfirming(true);
      if (clearConfirmTimeoutRef.current) {
        clearTimeout(clearConfirmTimeoutRef.current);
      }
      clearConfirmTimeoutRef.current = setTimeout(() => {
        setIsClearConfirming(false);
        clearConfirmTimeoutRef.current = null;
      }, 1800);
      return;
    }

    setStickers([]);
    setSelectedId(null);
    resetClearConfirmation();
  }, [isClearConfirming, resetClearConfirmation, setSelectedId, setStickers]);

  let uploadButtonLabel = "Upload PNG";
  if (uploadFeedback === "success") {
    uploadButtonLabel = "Uploaded";
  } else if (uploadFeedback === "error") {
    uploadButtonLabel = "Upload failed";
  }

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className={tw(
        "no-drag flex flex-col gap-4 rounded-xl bg-white p-4 shadow-lg",
        className
      )}
      initial={{ opacity: 0, y: 20 }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      transition={SPRING_PRESETS.smooth}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-900 text-sm">🎨 Stickers</h3>
        <span className="text-gray-500 text-xs">{stickers.length}</span>
      </div>

      {/* Add Sticker Section */}
      <div className="space-y-2">
        <p className="text-gray-500 text-xs">Add Stickers</p>

        {/* Presets */}
        {presets.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {presets.map((preset, index) => (
              <button
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 transition-colors hover:bg-gray-100"
                key={preset.id}
                onClick={() => addStickerFromPreset(index)}
                title={preset.name}
                type="button"
              >
                <img
                  alt={preset.name}
                  className="h-8 w-8 object-contain"
                  src={preset.src}
                  height={32}
                  width={32}
                />
              </button>
            ))}
          </div>
        )}

        {/* Upload Button */}
        <label
          className={tw(
            "flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-gray-300 border-dashed bg-gray-50 py-2 text-gray-600 text-xs transition-colors hover:bg-gray-100 hover:text-gray-900",
            uploadFeedback === "success" &&
              "border-emerald-300 bg-emerald-50 text-emerald-700",
            uploadFeedback === "error" &&
              "border-red-300 bg-red-50 text-red-700"
          )}
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Upload image</title>
            <path
              d="M12 4v16m8-8H4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
          {uploadButtonLabel}
          <input
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={handleFileUpload}
            type="file"
          />
        </label>
      </div>

      {/* Selected Sticker Controls */}
      <AnimatePresence>
        {selectedSticker && (
          <motion.div
            animate={{ opacity: 1, height: "auto" }}
            className="space-y-3 overflow-hidden border-gray-100 border-t pt-3"
            exit={{ opacity: 0, height: 0 }}
            initial={{ opacity: 0, height: 0 }}
          >
            <p className="text-gray-500 text-xs">
              Editing:{" "}
              <span className="font-medium text-gray-900">
                {selectedSticker.name}
              </span>
            </p>

            {/* Scale Control */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Scale</span>
                <span className="text-gray-900">
                  {Math.round(selectedSticker.transform.scale * 100)}%
                </span>
              </div>
              <input
                className="h-1 w-full cursor-pointer appearance-none rounded bg-gray-200 accent-blue-500"
                max={2}
                min={0.3}
                onChange={(e) =>
                  updateTransform({
                    scale: Number.parseFloat(e.target.value),
                  })
                }
                step={0.1}
                type="range"
                value={selectedSticker.transform.scale}
              />
            </div>

            {/* Rotation Control */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Rotation</span>
                <span className="text-gray-900">
                  {Math.round(selectedSticker.transform.rotation)}°
                </span>
              </div>
              <input
                className="h-1 w-full cursor-pointer appearance-none rounded bg-gray-200 accent-blue-500"
                max={180}
                min={-180}
                onChange={(e) =>
                  updateTransform({
                    rotation: Number.parseFloat(e.target.value),
                  })
                }
                step={5}
                type="range"
                value={selectedSticker.transform.rotation}
              />
            </div>

            {/* Opacity Control */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Opacity</span>
                <span className="text-gray-900">
                  {Math.round(selectedSticker.transform.opacity * 100)}%
                </span>
              </div>
              <input
                className="h-1 w-full cursor-pointer appearance-none rounded bg-gray-200 accent-blue-500"
                max={1}
                min={0.1}
                onChange={(e) =>
                  updateTransform({
                    opacity: Number.parseFloat(e.target.value),
                  })
                }
                step={0.1}
                type="range"
                value={selectedSticker.transform.opacity}
              />
            </div>

            {/* Quick Actions */}
            <div className="flex gap-2 pt-1">
              <button
                className="flex-1 rounded bg-gray-100 px-2 py-1 text-gray-700 text-xs transition-colors hover:bg-gray-200"
                onClick={() => updateTransform({ rotation: 0 })}
                type="button"
              >
                Reset Rotation
              </button>
              <button
                className="flex-1 rounded bg-gray-100 px-2 py-1 text-gray-700 text-xs transition-colors hover:bg-gray-200"
                onClick={() => updateTransform({ scale: 1 })}
                type="button"
              >
                Reset Scale
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clear All */}
      {stickers.length > 0 && (
        <button
          className="mt-2 w-full rounded-lg border border-red-200 bg-red-50 py-2 text-red-600 text-xs transition-colors hover:bg-red-100"
          onClick={clearAllStickers}
          type="button"
        >
          {isClearConfirming ? "Confirm Clear All" : "Clear All Stickers"}
        </button>
      )}
    </motion.div>
  );
};
