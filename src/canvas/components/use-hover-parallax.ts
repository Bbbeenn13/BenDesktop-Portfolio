import { useEffect, useRef, useState } from "react";
import type { Position } from "@/canvas/types/canvas";

interface HoverParallaxOptions {
  maxOffsetPx?: number;
  activeSmoothing?: number;
  idleSmoothing?: number;
  epsilon?: number;
  enabled?: boolean;
}

const DEFAULT_OPTIONS: Required<HoverParallaxOptions> = {
  maxOffsetPx: 10,
  activeSmoothing: 0.12,
  idleSmoothing: 0.1,
  epsilon: 0.05,
  enabled: true,
};

export const useHoverParallax = (options?: HoverParallaxOptions): Position => {
  const config = { ...DEFAULT_OPTIONS, ...options };
  const [offset, setOffset] = useState<Position>({ x: 0, y: 0 });
  const targetRef = useRef<Position>({ x: 0, y: 0 });
  const currentRef = useRef<Position>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const stopLoop = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const resetParallax = () => {
      targetRef.current = { x: 0, y: 0 };
      currentRef.current = { x: 0, y: 0 };
      setOffset({ x: 0, y: 0 });
    };

    if (
      !config.enabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      resetParallax();
      return stopLoop;
    }

    const tick = () => {
      const current = currentRef.current;
      const target = targetRef.current;
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const distance = Math.hypot(dx, dy);
      const smoothing =
        Math.hypot(target.x, target.y) > 0.01
          ? config.activeSmoothing
          : config.idleSmoothing;

      if (distance <= config.epsilon) {
        if (
          Math.abs(current.x) > config.epsilon ||
          Math.abs(current.y) > config.epsilon
        ) {
          currentRef.current = { x: target.x, y: target.y };
          setOffset({ x: target.x, y: target.y });
        }
        stopLoop();
        return;
      }

      const next = {
        x: current.x + dx * smoothing,
        y: current.y + dy * smoothing,
      };
      currentRef.current = next;
      setOffset(next);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (rafRef.current !== null) {
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const easeParallaxHome = () => {
      targetRef.current = { x: 0, y: 0 };
      ensureLoop();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        return;
      }

      // Keep drag behavior strict 1:1 by pausing hover parallax while pressing buttons.
      if (event.buttons !== 0) {
        easeParallaxHome();
        return;
      }

      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      const normalizedX = (event.clientX / width - 0.5) * 2;
      const normalizedY = (event.clientY / height - 0.5) * 2;

      targetRef.current = {
        x: normalizedX * config.maxOffsetPx,
        y: normalizedY * config.maxOffsetPx,
      };
      ensureLoop();
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerleave", easeParallaxHome);
    window.addEventListener("blur", easeParallaxHome);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", easeParallaxHome);
      window.removeEventListener("blur", easeParallaxHome);
      stopLoop();
    };
  }, [
    config.activeSmoothing,
    config.epsilon,
    config.enabled,
    config.idleSmoothing,
    config.maxOffsetPx,
  ]);

  return offset;
};
