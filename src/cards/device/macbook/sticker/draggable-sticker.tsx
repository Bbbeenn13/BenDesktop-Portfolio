"use no memo";

import { motion } from "framer-motion";
import { useAtom } from "jotai";
import { useCallback, useRef, useState } from "react";
import { selectedStickerIdAtom, stickersAtom } from "@/context/atoms";
import { useDraggable } from "@/hooks/use-draggable";
import { SPRING_PRESETS, TRANSITIONS } from "@/lib/animation";
import { tw } from "@/lib/utils";
import type { Sticker } from "@/types/sticker";

interface DraggableStickerProps {
  sticker: Sticker;
  containerScale?: number;
  containerRef?: React.RefObject<HTMLElement | null>;
  interactive?: boolean;
}

const STICKER_CLICK_THRESHOLD = 10;

export const DraggableSticker = ({
  sticker,
  containerScale = 1,
  interactive = true,
}: DraggableStickerProps) => {
  const [stickers, setStickers] = useAtom(stickersAtom);
  const [selectedId, setSelectedId] = useAtom(selectedStickerIdAtom);
  const [isHovering, setIsHovering] = useState(false);
  const didDragRef = useRef(false);

  const isSelected = selectedId === sticker.id;

  // Update sticker in the atom
  const updateSticker = useCallback(
    (updates: Partial<Sticker>) => {
      setStickers((prev) =>
        prev.map((s) => (s.id === sticker.id ? { ...s, ...updates } : s))
      );
    },
    [sticker.id, setStickers]
  );

  // Bring sticker to front
  const bringToFront = useCallback(() => {
    const maxZ = Math.max(...stickers.map((s) => s.zIndex), 0);
    if (sticker.zIndex <= maxZ) {
      updateSticker({ zIndex: maxZ + 1 });
    }
  }, [stickers, sticker.zIndex, updateSticker]);

  // Handle drag
  const {
    isDragging,
    didDragRef: dragRef,
    handleMouseDown,
    handlePointerUp,
    currentPosition,
  } = useDraggable({
    position: sticker.position,
    scale: containerScale,
    disabled: !interactive,
    onDragStart: () => {
      bringToFront();
      setSelectedId(sticker.id);
    },
    onDragEnd: (finalPosition) => {
      updateSticker({ position: finalPosition });
    },
    clickThreshold: STICKER_CLICK_THRESHOLD,
  });

  // Sync drag ref
  didDragRef.current = dragRef.current;

  // Handle click to select
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      // Always stop propagation to prevent card focus toggle
      e.stopPropagation();

      if (!interactive) {
        return;
      }

      // Prevent selection after drag
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }

      setSelectedId(isSelected ? null : sticker.id);
    },
    [interactive, isSelected, setSelectedId, sticker.id]
  );

  // Handle delete
  const handleDelete = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setStickers((prev) => prev.filter((s) => s.id !== sticker.id));
      if (selectedId === sticker.id) {
        setSelectedId(null);
      }
    },
    [sticker.id, selectedId, setStickers, setSelectedId]
  );

  // Handle pointerdown to prevent canvas card drag
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!interactive) {
        return;
      }

      // Only handle left mouse button
      if (e.button === 0) {
        e.stopPropagation();
        handleMouseDown(e as unknown as React.MouseEvent);
      }
    },
    [handleMouseDown, interactive]
  );

  return (
    <motion.div
      animate={{
        x: currentPosition.x,
        y: currentPosition.y,
        scale: sticker.transform.scale,
        rotate: sticker.transform.rotation,
        opacity: sticker.transform.opacity,
      }}
      className={tw(
        "absolute top-0 left-0 will-change-transform",
        !interactive && "pointer-events-none",
        !isDragging && "cursor-grab",
        isDragging && "cursor-grabbing"
      )}
      initial={false}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerCancel={handlePointerUp}
      onPointerUp={handlePointerUp}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      data-sticker="true"
      style={{
        zIndex: sticker.zIndex,
        width: sticker.size.width,
        height: sticker.size.height,
      }}
      transition={isDragging ? TRANSITIONS.none : SPRING_PRESETS.smooth}
    >
      {/* Sticker Image */}
      <div
        className={tw(
          "relative h-full w-full transition-all duration-200",
          isHovering && "brightness-110"
        )}
      >
        <img
          alt={sticker.name}
          className="pointer-events-none h-full w-full select-none object-contain"
          decoding="async"
          draggable={false}
          height={sticker.size.height}
          src={sticker.src}
          style={{
            filter: isDragging ? "brightness(1.1)" : undefined,
          }}
          width={sticker.size.width}
        />

        {/* Selection/Delete indicator */}
        {interactive && (isSelected || isHovering) && (
          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            className="absolute -top-2 -right-2 flex gap-1"
            initial={{ opacity: 0, scale: 0.8 }}
          >
            {/* Delete button */}
            <button
              className="no-drag flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition-transform hover:scale-110"
              onClick={handleDelete}
              onPointerDown={(e) => e.stopPropagation()}
              title="Remove sticker"
              type="button"
            >
              <svg
                aria-hidden="true"
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <title>Remove sticker</title>
                <path
                  d="M6 18L18 6M6 6l12 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                />
              </svg>
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
