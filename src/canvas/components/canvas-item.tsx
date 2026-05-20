import { motion } from "framer-motion";
import { memo } from "react";
import { SingleCardItem } from "@/canvas/components/single-card-item";
import { CardStack } from "@/canvas/groups/card-group";
import { SwagGroup } from "@/canvas/groups/swag-group";
import type { CanvasItem, Position } from "@/canvas/types/canvas";

interface CanvasItemRendererProps {
  item: CanvasItem;
  itemIndex: number;
  scale: number;
  isExpanded: boolean;
  isFocused: boolean;
  isSelected?: boolean;
  dragDisabled: boolean;
  repulsionOffset: Position;
  onBringToFront: () => void;
  onToggleExpanded: () => void;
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

const CanvasItemRendererComponent = ({
  item,
  itemIndex,
  scale,
  isExpanded,
  isFocused,
  isSelected,
  dragDisabled,
  repulsionOffset,
  onBringToFront,
  onToggleExpanded,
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
}: CanvasItemRendererProps) => {
  if (item.kind === "singleitem") {
    return (
      <motion.div className="absolute top-0 left-0 will-change-transform">
        <SingleCardItem
          dragDisabled={dragDisabled}
          isFocused={isFocused}
          isSelected={isSelected}
          item={item}
          onActivate={onActivate}
          onBringToFront={onBringToFront}
          onCardHeightMeasured={onCardHeightMeasured}
          onMediaScaleUpdate={onMediaScaleUpdate}
          onTextChange={onTextChange}
          onDragEnd={onDragEnd}
          onDragStart={onDragStart}
          onPositionUpdate={onPositionUpdate}
          onSelect={onSelect}
          repulsionOffset={repulsionOffset}
          scale={scale}
          setRootRef={setRootRef}
          visualScale={visualScale}
          instantResize={instantResize}
        />
      </motion.div>
    );
  }

  if (item.kind === "swagstack") {
    return (
      <motion.div className="absolute top-0 left-0 will-change-transform">
        <SwagGroup
          dragDisabled={dragDisabled}
          isExpanded={isExpanded}
          item={item}
          onBringToFront={onBringToFront}
          onCardHeightMeasured={onCardHeightMeasured}
          onDragEnd={onDragEnd}
          onDragStart={onDragStart}
          onPositionUpdate={onPositionUpdate}
          onToggleExpanded={onToggleExpanded}
          repulsionOffset={repulsionOffset}
          scale={scale}
          setRootRef={setRootRef}
          stackIndex={itemIndex}
          visualScale={visualScale}
          instantResize={instantResize}
        />
      </motion.div>
    );
  }

  // item.kind === "projectstack"
  return (
    <motion.div className="absolute top-0 left-0 will-change-transform">
      <CardStack
        dragDisabled={dragDisabled}
        isExpanded={isExpanded}
        onBringToFront={onBringToFront}
        onCardHeightMeasured={onCardHeightMeasured}
        onDragEnd={onDragEnd}
        onDragStart={onDragStart}
        onPositionUpdate={onPositionUpdate}
        onToggleExpanded={onToggleExpanded}
        repulsionOffset={repulsionOffset}
        scale={scale}
        setRootRef={setRootRef}
        stack={item}
        stackIndex={itemIndex}
        visualScale={visualScale}
        instantResize={instantResize}
      />
    </motion.div>
  );
};

const areCanvasItemRendererPropsEqual = (
  prev: CanvasItemRendererProps,
  next: CanvasItemRendererProps
) => {
  return (
    prev.item === next.item &&
    prev.itemIndex === next.itemIndex &&
    prev.scale === next.scale &&
    prev.isExpanded === next.isExpanded &&
    prev.isFocused === next.isFocused &&
    prev.isSelected === next.isSelected &&
    prev.dragDisabled === next.dragDisabled &&
    prev.repulsionOffset.x === next.repulsionOffset.x &&
    prev.repulsionOffset.y === next.repulsionOffset.y &&
    prev.onBringToFront === next.onBringToFront &&
    prev.onToggleExpanded === next.onToggleExpanded &&
    prev.onPositionUpdate === next.onPositionUpdate &&
    prev.onDragStart === next.onDragStart &&
    prev.onDragEnd === next.onDragEnd &&
    prev.onCardHeightMeasured === next.onCardHeightMeasured &&
    prev.onMediaScaleUpdate === next.onMediaScaleUpdate &&
    prev.onTextChange === next.onTextChange &&
    prev.onActivate === next.onActivate &&
    prev.onSelect === next.onSelect &&
    prev.setRootRef === next.setRootRef &&
    prev.visualScale === next.visualScale &&
    prev.instantResize === next.instantResize
  );
};

export const CanvasItemRenderer = memo(
  CanvasItemRendererComponent,
  areCanvasItemRendererPropsEqual
);
