import { motion } from "framer-motion";
import { useAtomValue } from "jotai";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { RenderCard } from "@/cards/render-card";
import { useStackHoverPerspective } from "@/canvas/components/use-stack-hover-perspective";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fanConfigAtom } from "@/context/atoms";
import { useDraggable } from "@/hooks/use-draggable";
import { SPRING_PRESETS, TRANSITIONS } from "@/lib/animation";
import { tw } from "@/lib/utils";
import type { CanvasSwagStackItem, Position } from "@/canvas/types/canvas";

const SWAG_ITEM_SIZE = 280;
const GRID_COLUMNS = 10;
const STAGGER_DELAY = 0.01;

// Collapsed positions for swag items - 鏇磋嚜鐒剁殑鏁ｈ惤鍫嗗彔鏁堟灉
const COLLAPSED_POSITIONS = [
  { x: 40, y: -5, rotate: 8 },
  { x: 60, y: 15, rotate: -5 },
  { x: 10, y: 10, rotate: -12 }, // 搴曞眰锛岀◢寰亸宸?  { x: 40, y: -5, rotate: 8 }, // 鍚戝乏涓婂亸绉?  { x: 60, y: 15, rotate: -5 }, // 涓棿鍋忓彸
  { x: 35, y: 30, rotate: 15 }, // 鍙充笅
  { x: 55, y: -20, rotate: -8 }, // 宸︿笂
  { x: 75, y: 5, rotate: 3 }, // 鍙充笂
];

const ORDERED_COLLAPSED_POSITIONS = [
  COLLAPSED_POSITIONS[2],
  COLLAPSED_POSITIONS[0],
  COLLAPSED_POSITIONS[1],
  COLLAPSED_POSITIONS[3],
  COLLAPSED_POSITIONS[4],
  COLLAPSED_POSITIONS[5],
] as const;

interface SwagGroupProps {
  item: CanvasSwagStackItem;
  scale: number;
  isExpanded: boolean;
  dragDisabled: boolean;
  repulsionOffset: Position;
  onBringToFront: () => void;
  onToggleExpanded: () => void;
  onPositionUpdate: (position: Position) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onCardHeightMeasured?: (cardId: string, height: number) => void;
  setRootRef?: (el: HTMLDivElement | null) => void;
  stackIndex: number;
  visualScale?: number | string;
  instantResize?: boolean;
}

export const SwagGroup = ({
  item,
  scale,
  isExpanded,
  dragDisabled,
  repulsionOffset,
  onBringToFront,
  onToggleExpanded,
  onPositionUpdate,
  onDragStart,
  onDragEnd,
  onCardHeightMeasured,
  setRootRef,
  stackIndex,
  visualScale = 1,
  instantResize = false,
}: SwagGroupProps) => {
  const [hasMounted, setHasMounted] = useState(false);
  const cardPointerDownRef = useRef<{
    clientX: number;
    clientY: number;
  } | null>(null);

  // Track initial mount for animation delays
  useLayoutEffect(() => {
    setHasMounted(true);
  }, []);

  const cardWithSize = item.cover;
  const swags = Array.isArray(item.swags) ? item.swags : [];

  const handleCardMeasure = useCallback(
    (height: number) => {
      if (item.cover.size.height !== height) {
        onCardHeightMeasured?.(item.cover.id, height);
      }
    },
    [item.cover.id, item.cover.size.height, onCardHeightMeasured]
  );

  const fanConfig = useAtomValue(fanConfigAtom);
  const stackTitle = item.title?.trim();

  // 浣跨敤 cover card 鐨勫疄闄呭搴?
  const coverWidth = cardWithSize.size.width ?? 180;

  // swag items 涓庡皝闈㈤《閮ㄥ榻?
  const verticalOffset = 0;

  const getSwagOffset = useCallback(
    (index: number) => {
      const row = Math.floor(index / GRID_COLUMNS);
      const colInRow = index % GRID_COLUMNS;

      // Expanded position: grid layout with fan effect
      // X: 浠庡皝闈㈠彸渚у紑濮?
      const baseX = coverWidth + fanConfig.expandGapPx;
      const expandedX =
        baseX + colInRow * (SWAG_ITEM_SIZE + fanConfig.expandGapPx);
      // Y: 鐩稿浜庡皝闈㈠瀭鐩村眳涓?
      const expandedY =
        verticalOffset + row * (SWAG_ITEM_SIZE + fanConfig.expandRowGapPx);

      // Fan effect calculations (same as card-group)
      const fanRotate = 0;
      const fanArcY = (colInRow + 1) ** 2 * fanConfig.arcStepPx;

      // Collapsed position: stacked under cover
      const collapsedPos =
        ORDERED_COLLAPSED_POSITIONS[
          Math.min(index, ORDERED_COLLAPSED_POSITIONS.length - 1)
        ] ?? ORDERED_COLLAPSED_POSITIONS[0];

      return {
        expandedX,
        expandedY: expandedY + fanArcY,
        collapsedX: collapsedPos.x,
        collapsedY: collapsedPos.y,
        collapsedRotate: collapsedPos.rotate,
        fanRotate,
      };
    },
    [coverWidth, fanConfig]
  );

  const { isDragging, handleMouseDown, handlePointerUp, currentPosition } =
    useDraggable({
      position: item.position,
      scale,
      disabled: dragDisabled,
      onDragStart: () => {
        onBringToFront();
        onDragStart?.();
      },
      onDragEnd: (finalPosition) => {
        onPositionUpdate(finalPosition);
        onDragEnd?.();
      },
    });
  const globalHoverPerspective = useStackHoverPerspective({
    enabled: !isDragging,
    maxLiftPx: 0.9,
    maxRotateDeg: 0.12,
    perspectivePx: 1400,
  });
  const coverHoverPerspective = useStackHoverPerspective({
    enabled: !isDragging,
    maxLiftPx: 4,
    maxRotateDeg: 1.2,
    perspectivePx: 1100,
  });

  // 鍚屾椂澶勭悊 pointerdown 浜嬩欢锛岄槻姝㈢敾甯冨钩绉?
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      // 鍙鐞嗗乏閿紝璁╀腑閿啋娉″埌鐢诲竷鐢ㄤ簬骞崇Щ
      if (e.button === 0 && !dragDisabled) {
        e.stopPropagation();
        handleMouseDown(e);
      }
    },
    [dragDisabled, handleMouseDown]
  );

  return (
    <motion.div
      animate={{
        x: repulsionOffset.x,
        y: repulsionOffset.y,
      }}
      className={tw(
        "canvas-hover-target absolute top-0 left-0 will-change-transform",
        !isExpanded && "select-none",
        !dragDisabled && "cursor-grab",
        isDragging && "cursor-grabbing"
      )}
      data-swag-stack-id={item.id}
      data-cursor="card"
      onMouseDown={handleMouseDown}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerLeave={globalHoverPerspective.onPointerLeave}
      onPointerMove={globalHoverPerspective.onPointerMove}
      onPointerUp={handlePointerUp}
      onTouchStart={handleMouseDown}
      ref={setRootRef}
      style={{ zIndex: item.zIndex }}
      transition={{
        opacity: TRANSITIONS.opacity,
        x: TRANSITIONS.repulsion,
        y: TRANSITIONS.repulsion,
        scale: TRANSITIONS.repulsion,
      }}
    >
      <motion.div
        animate={{
          x: currentPosition.x,
          y: currentPosition.y,
          scale: visualScale,
        }}
        className="absolute top-0 left-0 will-change-transform"
        initial={false}
        style={{
          height: cardWithSize.size.height ?? "auto",
          transformOrigin: "center center",
          width: cardWithSize.size.width ?? "auto",
        }}
        transition={
          isDragging || visualScale !== 1
            ? TRANSITIONS.none
            : {
                ...SPRING_PRESETS.smooth,
                stiffness: 220,
                damping: 24,
              }
        }
      >
        <div
          className="absolute top-0 left-0 h-full w-full"
          style={globalHoverPerspective.style}
        >
          {/* Cover Card - 灏侀潰鍗＄墖 */}
          <motion.div
            animate={{
              opacity: 1,
              scale: 1,
              rotate: 0,
            }}
            className="absolute top-0 left-0"
            initial={{
              opacity: 0,
              scale: 0,
              rotate: -5,
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) {
                return;
              }
              cardPointerDownRef.current = {
                clientX: e.clientX,
                clientY: e.clientY,
              };
            }}
            onPointerLeave={coverHoverPerspective.onPointerLeave}
            onPointerMove={coverHoverPerspective.onPointerMove}
            onPointerUp={(e) => {
              const start = cardPointerDownRef.current;
              cardPointerDownRef.current = null;

              if (!start) {
                return;
              }

              const moved = Math.hypot(
                e.clientX - start.clientX,
                e.clientY - start.clientY
              );

              if (moved < 6) {
                onToggleExpanded();
              }
            }}
            style={{
              pointerEvents: "auto",
              zIndex: swags.length,
              cursor: "pointer",
            }}
            transition={{
              ...SPRING_PRESETS.smooth,
              stiffness: 240,
              damping: 24,
              delay: 0.3 + stackIndex * 0.05,
            }}
          >
            <div className="relative" style={coverHoverPerspective.style}>
              <RenderCard
                card={cardWithSize}
                instantResize={instantResize}
                isExpanded={isExpanded}
                onMeasure={handleCardMeasure}
              />
            </div>
            {stackTitle && (
              <div className="pointer-events-none absolute top-[calc(100%+3px)] right-0 w-max max-w-full px-2.5 py-1 text-right font-medium text-[11px] text-foreground1">
                <span className="block truncate">{stackTitle}</span>
              </div>
            )}
          </motion.div>

          {/* Swag items in grid - only render visible items when collapsed */}
          {swags.map((swag, index) => {
            // Only render first N items when collapsed, all items when expanded
            const COLLAPSED_VISIBLE_COUNT = 6;
            if (!isExpanded && index >= COLLAPSED_VISIBLE_COUNT) {
              return null;
            }

            const offset = getSwagOffset(index);
            const collapsedTransition = hasMounted
              ? SPRING_PRESETS.quick
              : {
                  ...SPRING_PRESETS.snappy,
                  delay: 0.4 + stackIndex * 0.05 + index * 0.02,
                };
            const src = typeof swag.src === "string" ? swag.src : "";
            const label =
              typeof swag.label === "string" ? swag.label : "Swag item";
            const caption =
              typeof swag.caption === "string" ? swag.caption : "";

            return (
              <motion.div
                animate={{
                  opacity: 1,
                  scale: isExpanded ? 1.05 : 0.6,
                  x: isExpanded ? offset.expandedX : offset.collapsedX,
                  y: isExpanded ? offset.expandedY : offset.collapsedY,
                  rotate: isExpanded
                    ? offset.fanRotate
                    : offset.collapsedRotate,
                }}
                className="absolute top-0 left-0 origin-top-left will-change-transform"
                initial={{
                  opacity: 0,
                  scale: 0.6,
                  x: offset.collapsedX,
                  y: offset.collapsedY,
                  rotate: offset.collapsedRotate,
                }}
                key={src || label}
                style={{
                  width: SWAG_ITEM_SIZE,
                  zIndex: swags.length - index - 1,
                  pointerEvents: isExpanded ? "auto" : "none",
                }}
                transition={
                  isExpanded
                    ? {
                        opacity: {
                          ...SPRING_PRESETS.smooth,
                          stiffness: 240,
                          damping: 24,
                          delay: index * STAGGER_DELAY * 1.5,
                        },
                        scale: {
                          ...SPRING_PRESETS.smooth,
                          stiffness: 240,
                          damping: 24,
                          delay: index * STAGGER_DELAY * 1.5,
                        },
                        x: {
                          ...SPRING_PRESETS.smooth,
                          stiffness: 240,
                          damping: 24,
                          delay: index * STAGGER_DELAY,
                        },
                        y: {
                          ...SPRING_PRESETS.smooth,
                          stiffness: 240,
                          damping: 24,
                          delay: index * STAGGER_DELAY,
                        },
                        rotate: {
                          ...SPRING_PRESETS.smooth,
                          stiffness: 240,
                          damping: 24,
                          delay: index * STAGGER_DELAY,
                        },
                      }
                    : collapsedTransition
                }
              >
                <Tooltip>
                  <TooltipTrigger className="cursor-help border-0 bg-transparent p-0">
                    <img
                      alt={label}
                      className="aspect-3/2 w-full object-contain"
                      decoding="async"
                      height={120}
                      loading="lazy"
                      src={src}
                      width={180}
                    />
                  </TooltipTrigger>
                  <TooltipContent className="items-center text-center">
                    <p>{label}</p>
                    {caption && (
                      <p className="text-foreground2">{caption}</p>
                    )}
                  </TooltipContent>
                </Tooltip>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};
