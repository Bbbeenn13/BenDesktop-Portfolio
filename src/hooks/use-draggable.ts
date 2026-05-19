import { useCallback, useEffect, useRef, useState } from "react";
import type { Position } from "@/canvas/types/canvas";

interface UseDraggableOptions {
  position: Position;
  scale: number;
  onDragStart?: () => void;
  onDragEnd?: (position: Position) => void;
  disabled?: boolean;
  clickThreshold?: number;
}

export const useDraggable = ({
  position,
  scale,
  onDragStart,
  onDragEnd,
  disabled = false,
  clickThreshold = 6,
}: UseDraggableOptions) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isPointerTracking, setIsPointerTracking] = useState(false);
  const [dragOffset, setDragOffset] = useState<Position>({ x: 0, y: 0 });
  const dragOffsetRef = useRef<Position>({ x: 0, y: 0 });
  const dragStartMousePos = useRef<{ x: number; y: number } | null>(null);
  const dragStartItemPos = useRef<{ x: number; y: number } | null>(null);
  const isPointerTrackingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const preventNativeDrag = useCallback((event: DragEvent) => {
    event.preventDefault();
  }, []);

  const finishDrag = useCallback(() => {
    const startItemPosition = dragStartItemPos.current;
    if (!(isPointerTrackingRef.current && startItemPosition)) {
      return;
    }

    const wasDragging = isDraggingRef.current;
    const finalOffset = dragOffsetRef.current;

    isPointerTrackingRef.current = false;
    isDraggingRef.current = false;
    setIsPointerTracking(false);
    setIsDragging(false);

    const finalPosition = {
      x: position.x + finalOffset.x,
      y: position.y + finalOffset.y,
    };

    dragOffsetRef.current = { x: 0, y: 0 };
    setDragOffset({ x: 0, y: 0 });
    dragStartMousePos.current = null;
    dragStartItemPos.current = null;

    if (wasDragging) {
      onDragEnd?.(finalPosition);
    }
  }, [onDragEnd, position.x, position.y]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent | React.TouchEvent | React.PointerEvent) => {
      if (disabled) {
        return;
      }

      if (isPointerTrackingRef.current) {
        return;
      }

      if ("button" in e && e.button !== 0) {
        return;
      }

      const target = e.target as HTMLElement;
      if (target.closest(".no-drag") || target.closest("[data-no-drag]")) {
        return;
      }

      if (typeof e.preventDefault === "function") {
        e.preventDefault();
      }
      if (typeof e.stopPropagation === "function") {
        e.stopPropagation();
      }

      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

      isPointerTrackingRef.current = true;
      isDraggingRef.current = false;
      setIsPointerTracking(true);
      setIsDragging(false);
      dragOffsetRef.current = { x: 0, y: 0 };
      setDragOffset({ x: 0, y: 0 });
      dragStartMousePos.current = { x: clientX, y: clientY };
      dragStartItemPos.current = { x: position.x, y: position.y };
      didDragRef.current = false;
    },
    [disabled, position.x, position.y]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent | TouchEvent | PointerEvent) => {
      if (
        !(
          isPointerTrackingRef.current &&
          dragStartMousePos.current &&
          dragStartItemPos.current
        )
      ) {
        return;
      }

      if ("touches" in e && e.touches.length === 0) {
        return;
      }

      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

      const rawDeltaX = clientX - dragStartMousePos.current.x;
      const rawDeltaY = clientY - dragStartMousePos.current.y;

      if (!didDragRef.current) {
        didDragRef.current = Math.hypot(rawDeltaX, rawDeltaY) >= clickThreshold;
        if (!didDragRef.current) {
          return;
        }

        isDraggingRef.current = true;
        setIsDragging(true);
        onDragStart?.();
      }

      // Calculate new position: start position + delta / scale
      const nextOffset = {
        x: rawDeltaX / scale,
        y: rawDeltaY / scale,
      };

      dragOffsetRef.current = nextOffset;
      setDragOffset(nextOffset);
    },
    [clickThreshold, onDragStart, scale]
  );

  const handlePointerUp = useCallback(
    (_e: React.PointerEvent) => {
      finishDrag();
    },
    [finishDrag]
  );

  useEffect(() => {
    if (!isPointerTracking) {
      return;
    }

    const supportsPointerEvents = typeof window.PointerEvent !== "undefined";
    if (supportsPointerEvents) {
      window.addEventListener("pointermove", handleMouseMove, {
        passive: true,
      });
      window.addEventListener("pointerup", finishDrag);
      window.addEventListener("pointercancel", finishDrag);
    } else {
      window.addEventListener("mousemove", handleMouseMove, { passive: true });
      window.addEventListener("mouseup", finishDrag);
      window.addEventListener("touchmove", handleMouseMove, { passive: true });
      window.addEventListener("touchend", finishDrag);
      window.addEventListener("touchcancel", finishDrag);
    }
    window.addEventListener("dragstart", preventNativeDrag, true);

    return () => {
      if (supportsPointerEvents) {
        window.removeEventListener("pointermove", handleMouseMove);
        window.removeEventListener("pointerup", finishDrag);
        window.removeEventListener("pointercancel", finishDrag);
      } else {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", finishDrag);
        window.removeEventListener("touchmove", handleMouseMove);
        window.removeEventListener("touchend", finishDrag);
        window.removeEventListener("touchcancel", finishDrag);
      }
      window.removeEventListener("dragstart", preventNativeDrag, true);
    };
  }, [isPointerTracking, handleMouseMove, finishDrag, preventNativeDrag]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";

    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isDragging]);

  return {
    isDragging,
    didDragRef,
    handleMouseDown,
    handlePointerUp,
    currentPosition: {
      x: position.x + dragOffset.x,
      y: position.y + dragOffset.y,
    },
  };
};
