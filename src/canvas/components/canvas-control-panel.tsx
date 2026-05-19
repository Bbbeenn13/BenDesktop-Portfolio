"use client";

import { useCallback, useRef, useState, type ChangeEvent } from "react";
import { SYSTEM_PANEL_Z_INDEX } from "@/components/ui/panel-base";
import { tw } from "@/lib/utils";
import type { CanvasItem, Position } from "@/canvas/types/canvas";

interface CanvasControlPanelProps {
  onAddItem: (item: CanvasItem) => void;
  onDeleteItem?: (id: string) => void;
  selectedItemId: string | null;
  maxZIndex: number;
  viewportCenter?: Position;
}

const CUSTOM_UPLOAD_ID_PREFIXES = ["image-", "video-"] as const;
const ACCEPTED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/webp",
  "image/jpeg",
]);
const ACCEPTED_VIDEO_MIME_TYPES = new Set(["video/mp4"]);

const isCustomUploadId = (id: string) =>
  CUSTOM_UPLOAD_ID_PREFIXES.some((prefix) => id.startsWith(prefix));

const createUploadId = (prefix: "image" | "video") =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createCardId = () => `card-${Date.now()}`;

const isAcceptedImageFile = (file: File) =>
  ACCEPTED_IMAGE_MIME_TYPES.has(file.type);

const EXTENSION_REGEX = /\.[^/.]+$/;

const isAcceptedMp4File = (file: File) =>
  ACCEPTED_VIDEO_MIME_TYPES.has(file.type) ||
  file.name.toLowerCase().endsWith(".mp4");

export const CanvasControlPanel = ({
  onAddItem,
  onDeleteItem,
  selectedItemId,
  maxZIndex,
  viewportCenter,
}: CanvasControlPanelProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const getDefaultPosition = useCallback(
    (width: number, height: number) => {
      if (viewportCenter) {
        return {
          x: viewportCenter.x - width / 2,
          y: viewportCenter.y - height / 2,
        };
      }

      return {
        x: 100 + Math.random() * 200,
        y: 100 + Math.random() * 200,
      };
    },
    [viewportCenter]
  );

  const handleImageUpload = useCallback(
    (file: File, src: string) => {
      const image = new Image();

      image.onload = () => {
        const maxWidth = 420;
        const scale = Math.min(1, maxWidth / image.naturalWidth);
        const width = Math.round(image.naturalWidth * scale);
        const height = Math.round(image.naturalHeight * scale);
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
              src,
              name: file.name.replace(EXTENSION_REGEX, ""),
              scale: 1,
            },
          },
        });

        setIsExpanded(false);
      };

      image.onerror = () => {
        console.error("Failed to load uploaded image.");
      };

      image.src = src;
    },
    [getDefaultPosition, maxZIndex, onAddItem]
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
            },
          },
        });

        setIsExpanded(false);
      };

      video.onerror = () => {
        console.error("Failed to load uploaded video metadata.");
      };

      video.src = src;
    },
    [getDefaultPosition, maxZIndex, onAddItem]
  );

  const handleFileSelect = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        event.target.value = "";
        return;
      }

      const isImage = isAcceptedImageFile(file);
      const isMp4 = isAcceptedMp4File(file);
      if (!(isImage || isMp4)) {
        event.target.value = "";
        return;
      }

      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const src = readerEvent.target?.result;
        if (typeof src !== "string" || !src.length) {
          return;
        }

        if (isImage) {
          handleImageUpload(file, src);
          return;
        }

        handleVideoUpload(file, src);
      };
      reader.readAsDataURL(file);
      event.target.value = "";
    },
    [handleImageUpload, handleVideoUpload]
  );

  const handleDeleteClick = useCallback(() => {
    if (selectedItemId && onDeleteItem && isCustomUploadId(selectedItemId)) {
      onDeleteItem(selectedItemId);
    }
  }, [selectedItemId, onDeleteItem]);

  const canDelete = selectedItemId ? isCustomUploadId(selectedItemId) : false;

  return (
    <>
      <div
        className={tw(
          "fixed right-6 bottom-6 flex flex-col items-end gap-2",
          "transition-all duration-300"
        )}
        style={{ zIndex: SYSTEM_PANEL_Z_INDEX }}
      >
        <div
          className={tw(
            "flex flex-col items-end gap-2 overflow-hidden transition-all duration-300",
            isExpanded ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
          )}
        >
          <button
            className={tw(
              "flex items-center gap-2 rounded-full bg-blue-500 px-4 py-3 text-white shadow-lg transition-all hover:bg-blue-600 hover:shadow-xl",
              "focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2"
            )}
            onClick={() => fileInputRef.current?.click()}
            title="Upload media (PNG, JPG, WEBP, MP4)"
            type="button"
          >
            <svg
              aria-label="Upload media"
              className="h-5 w-5"
              fill="none"
              role="img"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                d="M12 4v16m8-8H4"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            <span className="font-medium text-sm">Upload media</span>
          </button>

          <button
            className={tw(
              "flex items-center gap-2 rounded-full px-4 py-3 text-white shadow-lg transition-all focus:outline-none focus:ring-2 focus:ring-offset-2",
              canDelete
                ? "bg-red-500 hover:bg-red-600 hover:shadow-xl focus:ring-red-400"
                : "cursor-not-allowed bg-gray-400"
            )}
            disabled={!canDelete}
            onClick={handleDeleteClick}
            title={
              canDelete
                ? "Delete selected uploaded media"
                : "Select uploaded media to delete"
            }
            type="button"
          >
            <svg
              aria-label="Delete media"
              className="h-5 w-5"
              fill="none"
              role="img"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            <span className="font-medium text-sm">
              {canDelete ? "Delete media" : "Delete"}
            </span>
          </button>
        </div>

        <button
          className={tw(
            "flex items-center gap-2 rounded-full bg-gray-900 px-4 py-3 text-white shadow-lg transition-all hover:bg-gray-800 hover:shadow-xl",
            "focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
          )}
          onClick={() => setIsExpanded((prev) => !prev)}
          title={isExpanded ? "Collapse panel" : "Expand panel"}
          type="button"
        >
          <svg
            aria-label={isExpanded ? "Collapse panel" : "Expand panel"}
            className={tw(
              "h-5 w-5 transition-transform duration-300",
              isExpanded && "rotate-180"
            )}
            fill="none"
            role="img"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
          <span className="font-medium text-sm">
            {isExpanded ? "Collapse" : "Media"}
          </span>
        </button>
      </div>

      <input
        accept="image/png,image/webp,image/jpeg,video/mp4"
        className="hidden"
        onChange={handleFileSelect}
        ref={fileInputRef}
        type="file"
      />
    </>
  );
};
