import { useAtom } from "jotai";
import { memo, useEffect, useRef } from "react";
import { DraggableSticker } from "@/cards/device/macbook/sticker/draggable-sticker";
import { StickerControls } from "@/cards/device/macbook/sticker/sticker-controls";
import { selectedStickerIdAtom, stickersAtom } from "@/context/atoms";
import type { MacbookCardContent } from "@/cards/registry";
import macbookImage from "@/assets/macbook/macbook.webp";

interface MacbookCardProps {
  content: MacbookCardContent;
  isFocused?: boolean;
}

const MacbookCardComponent = ({
  content: _content,
  isFocused = false,
}: MacbookCardProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stickerLayerRef = useRef<HTMLDivElement>(null);
  const [stickers] = useAtom(stickersAtom);
  const [, setSelectedId] = useAtom(selectedStickerIdAtom);

  useEffect(() => {
    if (!isFocused) {
      setSelectedId(null);
    }
  }, [isFocused, setSelectedId]);

  // Handle container click to deselect
  const handleContainerClick = (e: React.MouseEvent) => {
    if (!isFocused) {
      // When not focused: allow event to bubble to activate the card
      return;
    }
    // When focused: only deselect if clicking directly on the container (not on image or stickers)
    if (e.target === e.currentTarget) {
      setSelectedId(null);
    }
  };

  // Prevent mousedown from triggering card drag
  const handleMouseDown = (e: React.MouseEvent) => {
    // Allow drag only on stickers, otherwise stop propagation
    const target = e.target as HTMLElement;
    if (!target.closest('[data-sticker="true"]')) {
      e.stopPropagation();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: interactive card component
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: complex interactive card
    // biome-ignore lint/a11y/useKeyWithClickEvents: handled by parent component
    <div
      className="relative h-full w-full"
      onClick={handleContainerClick}
      onMouseDown={handleMouseDown}
      ref={containerRef}
    >
      {/* MacBook base image */}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: image click needed for focus management */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: handled by parent */}
      <img
        alt="MacBook"
        className="h-full w-full select-none object-contain"
        height={908}
        onClick={(e) => {
          if (isFocused) {
            // When focused: prevent click on MacBook image from toggling card focus
            e.stopPropagation();
            setSelectedId(null);
          }
          // When not focused: allow event to bubble to activate the card
        }}
        src={macbookImage}
        width={1318}
      />

      {/* Sticker Container - positioned over the MacBook */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: sticker layer needs click handling */}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: sticker layer needs click handling */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: handled by parent */}
      <div
        className="absolute overflow-hidden"
        onClick={(e) => {
          if (isFocused) {
            // When focused: prevent click on sticker container from toggling card focus
            e.stopPropagation();
          }
          // When not focused: allow event to bubble (but stickers won't be visible/clickable)
        }}
        style={{
          // Card size: 345x300px, Image: 1318x908px
          // object-contain scales to fit width (345/1318 = 0.262)
          // Image display height: 908 * 0.262 ≈ 238px
          // Top/bottom margin: (300 - 238) / 2 ≈ 31px ≈ 10.3%
          left: "0%",
          top: "10.3%",
          width: "100%",
          height: "79.4%", // 238/300
          borderRadius: "20px",
        }}
        ref={stickerLayerRef}
      >
        {stickers.map((sticker) => (
          <DraggableSticker
            containerRef={containerRef}
            containerScale={1}
            interactive={isFocused}
            key={sticker.id}
            sticker={sticker}
          />
        ))}
      </div>

      {/* Sticker Controls - shown when focused */}
      {isFocused && (
        // biome-ignore lint/a11y/noStaticElementInteractions: control panel needs pointer event handling
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: control panel needs pointer event handling
        // biome-ignore lint/a11y/useKeyWithClickEvents: handled by StickerControls
        <div
          className="no-drag absolute top-0 -right-4 z-50 w-56 translate-x-full -translate-y-1/4"
          data-no-collapse="true"
          data-no-drag="true"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <StickerControls stickerLayerRef={stickerLayerRef} />
        </div>
      )}
    </div>
  );
};

export const MacbookCard = memo(MacbookCardComponent);
