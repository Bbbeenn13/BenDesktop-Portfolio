"use no memo";

import { motion } from "framer-motion";
import { useCallback } from "react";
import { getInteractionPolicy } from "@/cards/registry";
import { RenderCard } from "@/cards/render-card";
import { useDraggable } from "@/hooks/use-draggable";
import { SPRING_PRESETS, TRANSITIONS } from "@/lib/animation";
import { tw } from "@/lib/utils";
import type { CanvasSingleItem, Position } from "@/canvas/types/canvas";

interface SingleCardItemProps {
  item: CanvasSingleItem;
  scale: number;
  isFocused: boolean;
  isSelected?: boolean;
  dragDisabled: boolean;
  repulsionOffset: Position;
  onBringToFront: () => void;
  onPositionUpdate: (position: Position) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onCardHeightMeasured?: (cardId: string, height: number) => void;
  onMediaScaleUpdate?: (scale: number) => void;
  onTextChange?: (text: string) => void;
  onActivate?: () => void;
  onSelect?: () => void;
  setRootRef?: (el: HTMLDivElement | null) => void;
  visualScale?: number | string;
  instantResize?: boolean;
}

export const SingleCardItem = ({
  item,
  scale,
  isFocused,
  isSelected,
  dragDisabled,
  repulsionOffset,
  onBringToFront,
  onPositionUpdate,
  onDragStart,
  onDragEnd,
  onCardHeightMeasured,
  onMediaScaleUpdate,
  onTextChange,
  onActivate,
  onSelect,
  setRootRef,
  visualScale = 1,
  instantResize = false,
}: SingleCardItemProps) => {
  const {
    isDragging,
    didDragRef,
    handleMouseDown,
    handlePointerUp,
    currentPosition,
  } = useDraggable({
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

  const handleCardMeasure = useCallback(
    (height: number) => {
      onCardHeightMeasured?.(item.card.id, height);
    },
    [onCardHeightMeasured, item.card.id]
  );

  const interactionPolicy = getInteractionPolicy(item.card.kind);
  const isActivatable = interactionPolicy.activate !== "none";
  const focusScale =
    interactionPolicy.activate === "toggle-focus"
      ? (interactionPolicy.focusScale ?? 1)
      : 1;
  const shouldRenderFocusHiRes =
    interactionPolicy.activate === "toggle-focus" && focusScale > 1;

  const baseWidth = item.card.size.width ?? 0;
  const baseHeight = item.card.size.height ?? 0;
  const hiResCard = shouldRenderFocusHiRes
    ? ({
        ...item.card,
        size: {
          ...item.card.size,
          width: baseWidth * focusScale,
          height: baseHeight * focusScale,
        },
      } satisfies typeof item.card)
    : item.card;

  // When scaling up via `transform: scale(...)`, browsers may decode images at the
  // element's untransformed layout size (which can look blurry when scaled up).
  // For focusable cards, render at the "focused" layout size and scale down when
  // unfocused so the image stays crisp at full focus scale.
  const focusRenderScale = (() => {
    if (!shouldRenderFocusHiRes) {
      return 1;
    }
    return isFocused ? 1 : 1 / focusScale;
  })();
  const focusOffsetX = shouldRenderFocusHiRes
    ? -((baseWidth * focusScale - baseWidth) / 2)
    : 0;
  const focusOffsetY = shouldRenderFocusHiRes
    ? -((baseHeight * focusScale - baseHeight) / 2)
    : 0;

  // 同时处理 pointerdown 事件，防止画布平移
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-no-drag], .no-drag")) {
        return;
      }

      // 只处理左键，让中键冒泡到画布用于平移
      if (e.button === 0 && !dragDisabled) {
        e.stopPropagation();
        handleMouseDown(e);
        // 点击时选中
        onSelect?.();
      }
    },
    [dragDisabled, handleMouseDown, onSelect]
  );

  const handleMouseDownSafe = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-no-drag], .no-drag")) {
        return;
      }

      handleMouseDown(e);
    },
    [handleMouseDown]
  );

  const handleTouchStartSafe = useCallback(
    (e: React.TouchEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-no-drag], .no-drag")) {
        return;
      }

      handleMouseDown(e);
    },
    [handleMouseDown]
  );

  return (
    <motion.div
      animate={{
        x: repulsionOffset.x,
        y: repulsionOffset.y,
      }}
      className={tw(
        // 移除 no-pan 类，改用 pointerdown stopPropagation
        "canvas-hover-target absolute top-0 left-0 will-change-transform",
        "select-none",
        !dragDisabled && "cursor-grab",
        isDragging && "cursor-grabbing",
        isSelected && "z-[20]"
      )}
      data-card-item-id={item.id}
      data-cursor="card"
      onMouseDown={handleMouseDownSafe}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onTouchStart={handleTouchStartSafe}
      ref={setRootRef}
      style={{ zIndex: isSelected ? Math.max(item.zIndex, 20) : item.zIndex }}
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
          height: item.card.size.height ?? "auto",
          transformOrigin: "center center",
          width: item.card.size.width ?? "auto",
        }}
        transition={
          isDragging || visualScale !== 1
            ? TRANSITIONS.none
            : SPRING_PRESETS.quick
        }
      >
        <motion.div
          animate={{
            opacity: 1,
            scale: (() => {
              if (shouldRenderFocusHiRes) {
                return focusRenderScale;
              }
              return isFocused ? focusScale : 1;
            })(),
            x: focusOffsetX,
            y: focusOffsetY,
          }}
          className="absolute top-0 left-0 will-change-transform"
          initial={{
            opacity: 0,
            scale: 0,
            x: focusOffsetX,
            y: focusOffsetY,
          }}
          key={item.card.id}
          // layoutId 与画布缩放存在冲突，会导致卡片跳动
          // 参考: https://github.com/motiondivision/motion/issues/3356
          // layoutId={
          //   item.card.kind === "resume" || item.card.kind === "about"
          //     ? `${item.card.kind}-card`
          //     : undefined
          // }
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest(".no-drag")) {
              return;
            }

            // Prevent "click after drag" from triggering click action
            if (!dragDisabled && didDragRef.current) {
              didDragRef.current = false;
              return;
            }

            if (isActivatable && onActivate) {
              onActivate();
            }
          }}
          style={{
            zIndex: 1,
            pointerEvents: "auto",
          }}
          transition={{ ...SPRING_PRESETS.smooth, delay: 0.12 }}
        >
          <RenderCard
            card={hiResCard}
            className="shadow-none hover:shadow-none"
            isFocused={isFocused}
            instantResize={instantResize}
            onMediaScaleChange={onMediaScaleUpdate}
            onMeasure={shouldRenderFocusHiRes ? undefined : handleCardMeasure}
            onTextChange={onTextChange}
          />
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
