import { ArrowLeftIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RenderCard } from "@/cards/render-card";
import { useStackHoverPerspective } from "@/canvas/components/use-stack-hover-perspective";
import { fanConfigAtom } from "@/context/atoms";
import { useDraggable } from "@/hooks/use-draggable";
import { AnalyticsEvents, track } from "@/lib/analytics";
import type { CanvasStackItem, Position } from "@/canvas/types/canvas";

import { SPRING_PRESETS, TRANSITIONS } from "@/lib/animation";
import { EXPAND_MAX_PER_ROW, getOffsets } from "@/lib/card-layout";
import { tw } from "@/lib/utils";
import { LAYER_MODAL } from "@/components/ui/layering";

// Local definitions removed as they are now imported

// Entrance animation timing constants
const COVER_BASE_DELAY = 0.05; // seconds before first cover appears
const COVER_STAGGER = 0.05; // seconds between each group's cover
const PROJECT_DELAY_AFTER_COVER = 0.2; // seconds after cover before projects appear
const STACK_PROJECT_EXPAND_STAGGER = 0.029;
const STACK_PROJECT_EXPAND_START_DELAY = 0.08;
const STACK_PROJECT_EXPAND_TRANSITION = {
  type: "spring",
  stiffness: 210,
  damping: 32,
  mass: 1.25,
} as const;
const STACK_PROJECT_COLLAPSE_TRANSITION = {
  type: "spring",
  stiffness: 430,
  damping: 36,
  mass: 0.92,
} as const;

interface StackImagePreview {
  src: string;
  title: string;
}

interface StackImagePreviewModalProps {
  image: StackImagePreview | null;
  onClose: () => void;
}

const StackImagePreviewModal = ({
  image,
  onClose,
}: StackImagePreviewModalProps) => {
  useEffect(() => {
    if (!image) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [image, onClose]);

  if (!(image && typeof document !== "undefined")) {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      <motion.div
        animate={{ opacity: 1 }}
        aria-label={`${image.title} full image preview`}
        aria-modal="true"
        className="fixed inset-0 bg-white/12 backdrop-blur-md"
        exit={{ opacity: 0, transition: { duration: 0.22 } }}
        initial={{ opacity: 0 }}
        onPointerDown={onClose}
        role="dialog"
        style={{ zIndex: LAYER_MODAL }}
        transition={{ duration: 0.22 }}
      >
        <div className="absolute inset-0 flex items-center justify-center p-6 md:p-10">
          <motion.div
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="relative max-h-[86vh] max-w-[88vw] overflow-visible"
            initial={{ opacity: 0, y: 22, scale: 0.92 }}
            onPointerDown={(event) => event.stopPropagation()}
            transition={{
              opacity: { duration: 0.18, ease: "easeOut" },
              scale: {
                type: "spring",
                stiffness: 260,
                damping: 24,
                mass: 0.9,
              },
              y: {
                type: "spring",
                stiffness: 260,
                damping: 24,
                mass: 0.9,
              },
            }}
          >
            <img
              alt={image.title}
              className="block max-h-[86vh] max-w-[88vw] object-contain"
              decoding="async"
              draggable={false}
              height={900}
              src={image.src}
              width={1200}
            />
          </motion.div>
        </div>
        <motion.button
          aria-label="Close image preview"
          animate={{ y: 0, scale: 1 }}
          className="no-drag fixed top-6 right-6 flex cursor-pointer items-center gap-2 rounded-full bg-white/80 px-4 py-3 text-foreground1 backdrop-blur transition hover:bg-black/5"
          exit={{ y: -12, scale: 0.92, transition: { duration: 0.18 } }}
          initial={{ y: -12, scale: 0.92 }}
          onClick={onClose}
          style={{ zIndex: LAYER_MODAL + 1 }}
          transition={{ ...SPRING_PRESETS.smooth, delay: 0.08 }}
          type="button"
        >
          <ArrowLeftIcon size={20} weight="bold" />
        </motion.button>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};

interface CardStackProps {
  stack: CanvasStackItem;
  stackIndex: number;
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
  visualScale?: number | string;
  instantResize?: boolean;
}

export const CardStack = ({
  stack,
  stackIndex,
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
  visualScale = 1,
  instantResize = false,
}: CardStackProps) => {
  const fanConfig = useAtomValue(fanConfigAtom);
  const movedItemsRef = useRef<Set<string>>(new Set());
  const dragTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const projectPointerDownRef = useRef<{
    cardId: string;
    clientX: number;
    clientY: number;
  } | null>(null);
  // Control when projects become visible (after cover animation completes)
  const [showProjects, setShowProjects] = useState(false);
  const [previewImage, setPreviewImage] = useState<StackImagePreview | null>(
    null
  );

  const isValidStack = stack.cover && Array.isArray(stack.stack);

  // Calculate entrance delays based on group index
  const coverEntranceDelay = isValidStack
    ? COVER_BASE_DELAY + stackIndex * COVER_STAGGER
    : 0;
  const projectsEntranceDelay = coverEntranceDelay + PROJECT_DELAY_AFTER_COVER;

  // Show projects after cover animation has time to complete
  useEffect(() => {
    if (!isValidStack) {
      return;
    }
    const timer = setTimeout(() => {
      setShowProjects(true);
    }, projectsEntranceDelay * 1000); // Convert to ms
    return () => clearTimeout(timer);
  }, [projectsEntranceDelay, isValidStack]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (dragTimeoutRef.current) {
        clearTimeout(dragTimeoutRef.current);
      }
    };
  }, []);

  const coverPointerDownRef = useRef<{
    clientX: number;
    clientY: number;
  } | null>(null);

  const coverWithSize = stack.cover;
  const stackTitle = stack.title?.trim();
  const coverImage = coverWithSize?.content.image ?? "";
  const isUploadedCover =
    coverImage.startsWith("data:") || coverImage.startsWith("blob:");

  const projectsWithSizes = isValidStack
    ? stack.stack.filter((card) => Boolean(card?.size))
    : [];

  const offsets = useMemo(
    () => getOffsets(coverWithSize, projectsWithSizes, isExpanded, fanConfig),
    [coverWithSize, projectsWithSizes, isExpanded, fanConfig]
  );

  const { isDragging, handleMouseDown, handlePointerUp, currentPosition } =
    useDraggable({
      position: stack.position,
      scale,
      disabled: dragDisabled,
      onDragStart: () => {
        onBringToFront();
        onDragStart?.();
      },
      onDragEnd: (finalPosition) => {
        onPositionUpdate(finalPosition);
        onDragEnd?.();

        // Track this item as moved
        movedItemsRef.current.add(stack.id);

        // Clear existing timeout
        if (dragTimeoutRef.current) {
          clearTimeout(dragTimeoutRef.current);
        }

        // Set new timeout to track rearrangement after user stops dragging
        dragTimeoutRef.current = setTimeout(() => {
          const count = movedItemsRef.current.size;
          if (count > 0) {
            track(AnalyticsEvents.CANVAS_REARRANGEMENT, { items_moved: count });
            movedItemsRef.current.clear();
          }
        }, 500);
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

  const handleCardMeasure = useCallback(
    (id: string, height: number) => {
      onCardHeightMeasured?.(id, height);
    },
    [onCardHeightMeasured]
  );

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

  const closePreviewImage = useCallback(() => {
    setPreviewImage(null);
  }, []);

  return (
    <>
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
        data-card-stack-id={stack.id}
        data-cursor="card"
        onMouseDown={handleMouseDown}
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerLeave={globalHoverPerspective.onPointerLeave}
        onPointerMove={globalHoverPerspective.onPointerMove}
        onPointerUp={handlePointerUp}
        onTouchStart={handleMouseDown}
        ref={setRootRef}
        style={{ zIndex: stack.zIndex }}
        transition={{
          opacity: TRANSITIONS.opacity,
          x: TRANSITIONS.repulsion,
          y: TRANSITIONS.repulsion,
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
            height: coverWithSize?.size.height ?? "auto",
            transformOrigin: "center center",
            width: coverWithSize?.size.width ?? "auto",
          }}
          transition={
            isDragging || visualScale !== 1
              ? TRANSITIONS.none
              : SPRING_PRESETS.quick
          }
        >
          <div
            className="absolute top-0 left-0 h-full w-full"
            style={globalHoverPerspective.style}
          >
            {coverWithSize && (
              <motion.div
                animate={{
                  opacity: 1,
                  scale: 1,
                  rotate: 0,
                  x: 0,
                  y: 0,
                }}
                className="absolute top-0 left-0 will-change-transform"
                initial={{
                  opacity: 0,
                  scale: 0,
                  rotate: -5,
                  x: 0,
                  y: 0,
                }}
                key={coverWithSize.id}
                onPointerDown={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest(".no-drag")) {
                    coverPointerDownRef.current = null;
                    return;
                  }

                  if (e.button !== 0) {
                    coverPointerDownRef.current = null;
                    return;
                  }

                  coverPointerDownRef.current = {
                    clientX: e.clientX,
                    clientY: e.clientY,
                  };
                }}
                onPointerLeave={coverHoverPerspective.onPointerLeave}
                onPointerMove={coverHoverPerspective.onPointerMove}
                onPointerUp={(e) => {
                  const start = coverPointerDownRef.current;
                  coverPointerDownRef.current = null;

                  if (!start) {
                    return;
                  }

                  const moved = Math.hypot(
                    e.clientX - start.clientX,
                    e.clientY - start.clientY
                  );

                  // Treat as a click only when the pointer didn't move (pan/drag should not toggle).
                  if (moved < 6) {
                    if (!isExpanded) {
                      track(AnalyticsEvents.STACK_EXPAND, {
                        stack_type: stack.id,
                        item_count: stack.stack.length,
                      });
                    }
                    onToggleExpanded();
                  }
                }}
                style={{
                  zIndex: (stack.cover ? 1 : 0) + projectsWithSizes.length,
                  pointerEvents: "auto",
                }}
                transition={{
                  ...SPRING_PRESETS.snappy,
                  delay: coverEntranceDelay,
                }}
              >
                <div
                  className="relative"
                  style={{
                    // 鍘绘帀鏂囦欢澶瑰舰鐘?mask锛屼娇鐢ㄧ畝鍗曠殑鍦嗚
                    borderRadius: isUploadedCover ? 0 : "40px",
                    overflow: isUploadedCover ? "visible" : "hidden",
                    ...coverHoverPerspective.style,
                  }}
                >
                  <RenderCard
                    card={coverWithSize}
                    className="shadow-none hover:shadow-none"
                    instantResize={instantResize}
                    onMeasure={(h) => handleCardMeasure(coverWithSize.id, h)}
                  />
                </div>
                {stackTitle && (
                  <div className="pointer-events-none absolute top-[calc(100%+3px)] right-0 w-max max-w-full px-2.5 py-1 text-right font-medium text-[11px] text-foreground1">
                    <span className="block truncate">{stackTitle}</span>
                  </div>
                )}
              </motion.div>
            )}
            {projectsWithSizes.map((card, index) => {
              const offset = offsets[index] ?? { x: 0, y: 0 };
              const colInRow = index % EXPAND_MAX_PER_ROW;
              const fanRotate = 0;
              const fanArcY =
                isExpanded && stack.cover
                  ? (colInRow + 1) ** 2 * fanConfig.arcStepPx
                  : 0;

              // Calculate scale factor to fit project card within cover width when collapsed
              const coverWidth =
                coverWithSize?.size.width ?? card.size.width ?? 240;
              const collapsedScale = Math.min(
                1,
                coverWidth / (card.size.width ?? 350)
              );

              // When collapsed: only first 2 cards visible, others stack behind 2nd card
              const COLLAPSED_VISIBLE_COUNT = 2;
              const isHiddenWhenCollapsed =
                !isExpanded && index >= COLLAPSED_VISIBLE_COUNT;

              // Specific collapsed positions for visible cards
              // Card 1: 16px from left & top, -5deg rotation
              // Card 2: 32px from left, 68px from top, no rotation

              // 馃敶 宸茬鐢ㄥ悗鏂规枃浠剁墖鏁堟灉锛氫娇鐢ㄩ浂鍋忕Щ锛堝師浠ｇ爜宸蹭繚鐣欙級
              // const collapsedPos = COLLAPSED_POSITIONS[Math.min(index, 1)];
              const collapsedPos = { x: 0, y: 0, rotate: 0 };

              // Jig effect when hovering cover
              // Card 1 (index 0): Move right 24px, up 4px, rotate +5deg
              // Card 2 (index 1): Move right 28px, down 8px, rotate -4deg
              const jigX = 0;
              const jigY = 0;
              const jigRotate = 0;

              // 馃敶 宸茬鐢ㄩ紶鏍囨偓鍋滄椂鐨勬枃浠剁墖绉诲姩鏁堟灉
              // if (isPeeking && index < 2) {
              //   if (index === 0) {
              //     jigX = 12;
              //     jigY = -8;
              //     jigRotate = 0;
              //   } else {
              //     jigX = 4;
              //     jigY = 8;
              //     jigRotate = 0;
              //   }
              // }

              // Calculate collapsed opacity - hidden cards get 0, visible cards get gradual reduction
              // 馃敶 宸茬鐢細灏嗗悗鏂瑰崱鐗囬€忔槑搴﹁涓?浠ュ畬鍏ㄩ殣钘?
              const collapsedOpacity = isHiddenWhenCollapsed ? 0 : 0; // 鍘熷€硷細1

              // Compute animation values to avoid nested ternaries
              const opacity = (() => {
                if (!showProjects) {
                  return 0;
                }
                return isExpanded ? 1 : collapsedOpacity;
              })();

              // Calculate collapsed scale based on index (for visible cards)
              const collapsedScaleIndex = isHiddenWhenCollapsed ? 1 : index;

              const scale = (() => {
                if (!showProjects) {
                  return collapsedScale * 0.5;
                }
                if (isExpanded) {
                  return 1;
                }
                return (
                  collapsedScale *
                  Math.max(0.94, 1 - (collapsedScaleIndex + 1) * 0.02)
                );
              })();

              const rotate = isExpanded
                ? fanRotate
                : collapsedPos.rotate + jigRotate;

              const x = (() => {
                if (!showProjects) {
                  return collapsedPos.x - 12;
                }
                return isExpanded ? offset.x : collapsedPos.x + jigX;
              })();

              const y = isExpanded ? offset.y + fanArcY : collapsedPos.y + jigY;

              const imageSrc =
                card.kind === "project" ? card.content.image.trim() : "";
              const title =
                card.kind === "project" ? card.content.title : "Stack item";

              return (
                <motion.div
                  animate={{
                    opacity,
                    scale,
                    rotate,
                    x,
                    y,
                  }}
                  className="absolute top-0 left-0 will-change-transform"
                  initial={false}
                  key={card.id}
                  onMouseDown={(event) => {
                    if (isExpanded && card.kind === "project" && imageSrc) {
                      event.stopPropagation();
                    }
                  }}
                  onPointerDown={(event) => {
                    if (
                      !(isExpanded && card.kind === "project" && imageSrc) ||
                      event.button !== 0
                    ) {
                      projectPointerDownRef.current = null;
                      return;
                    }

                    const target = event.target as HTMLElement;
                    if (target.closest("a, button, .no-drag")) {
                      projectPointerDownRef.current = null;
                      return;
                    }

                    event.stopPropagation();
                    projectPointerDownRef.current = {
                      cardId: card.id,
                      clientX: event.clientX,
                      clientY: event.clientY,
                    };
                  }}
                  onPointerUp={(event) => {
                    const start = projectPointerDownRef.current;
                    projectPointerDownRef.current = null;

                    if (
                      !(
                        start &&
                        start.cardId === card.id &&
                        imageSrc &&
                        isExpanded
                      )
                    ) {
                      return;
                    }

                    event.stopPropagation();
                    const moved = Math.hypot(
                      event.clientX - start.clientX,
                      event.clientY - start.clientY
                    );

                    if (moved < 6) {
                      setPreviewImage({
                        src: imageSrc,
                        title,
                      });
                    }
                  }}
                  style={{
                    zIndex: projectsWithSizes.length - index,
                    pointerEvents: isExpanded || !stack.cover ? "auto" : "none",
                    transformOrigin: "top left",
                  }}
                  transition={
                    isExpanded
                      ? {
                          ...STACK_PROJECT_EXPAND_TRANSITION,
                          delay:
                            STACK_PROJECT_EXPAND_START_DELAY +
                            index * STACK_PROJECT_EXPAND_STAGGER,
                        }
                      : STACK_PROJECT_COLLAPSE_TRANSITION
                  }
                >
                  <RenderCard
                    card={card}
                    instantResize={instantResize}
                    isExpanded={isExpanded}
                    onMeasure={(h) => handleCardMeasure(card.id, h)}
                    priority={index < 2}
                  />
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
      <StackImagePreviewModal
        image={previewImage}
        onClose={closePreviewImage}
      />
    </>
  );
};
