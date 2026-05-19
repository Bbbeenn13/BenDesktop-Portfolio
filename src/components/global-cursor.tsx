"use client";

import { useEffect, useRef } from "react";
import { LAYER_GLOBAL_CURSOR } from "@/components/ui/layering";

type CursorVariant = "default" | "card" | "action";

interface CursorStyleConfig {
  ringScale: number;
  ringOpacity: number;
  ringBackground: string;
  ringBorder: string;
  ringGlow: string;
}

const CURSOR_STYLE_BY_VARIANT: Record<CursorVariant, CursorStyleConfig> = {
  default: {
    ringScale: 1,
    ringOpacity: 1,
    ringBackground: "rgba(255, 255, 255, 0.04)",
    ringBorder: "rgba(17, 17, 17, 0.48)",
    ringGlow: "0 0 0 rgba(0, 0, 0, 0)",
  },
  card: {
    ringScale: 1.7,
    ringOpacity: 1,
    ringBackground: "rgba(57, 255, 20, 0.2)",
    ringBorder: "rgba(57, 255, 20, 0.98)",
    ringGlow: "0 0 22px rgba(57, 255, 20, 0.62)",
  },
  action: {
    ringScale: 0.9,
    ringOpacity: 1,
    ringBackground: "rgba(17, 17, 17, 0.08)",
    ringBorder: "rgba(17, 17, 17, 0.8)",
    ringGlow: "0 0 0 rgba(0, 0, 0, 0)",
  },
};

const CARD_CURSOR_SELECTOR =
  '[data-cursor="card"], [data-card-item-id], [data-card-stack-id], [data-fun-stack-id], [data-swag-stack-id], [data-sticker="true"]';

const ACTION_CURSOR_SELECTOR =
  '[data-cursor="action"], a, button, [role="button"], input, textarea, select, label, summary, [data-no-drag]';
const MAGNETIC_RADIUS_PX = 180;
const MAGNETIC_PULL_MAX = 0.18;
const MAGNETIC_REFRESH_MS = 220;

const lerp = (from: number, to: number, factor: number) =>
  from + (to - from) * factor;

const resolveVariant = (target: EventTarget | null): CursorVariant => {
  if (!(target instanceof HTMLElement)) {
    return "default";
  }

  if (target.closest(ACTION_CURSOR_SELECTOR)) {
    return "action";
  }

  if (target.closest(CARD_CURSOR_SELECTOR)) {
    return "card";
  }

  return "default";
};

export const GlobalCursor = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  const pointerPosRef = useRef({ x: 0, y: 0 });
  const ringPosRef = useRef({ x: 0, y: 0 });
  const ringScaleRef = useRef(1);
  const hoveredVariantRef = useRef<CursorVariant>("default");
  const magneticCardActiveRef = useRef(false);
  const magneticTargetsRef = useRef<HTMLElement[]>([]);
  const magneticTargetsUpdatedAtRef = useRef(0);
  const isPointerDownRef = useRef(false);
  const isMiddlePointerDownRef = useRef(false);
  const isVisibleRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) {
      return;
    }

    const style = document.createElement("style");
    style.id = "global-cursor-style";
    style.textContent = "html, body, * { cursor: none !important; }";
    document.head.appendChild(style);

    const refreshMagneticTargets = () => {
      const now = performance.now();
      if (now - magneticTargetsUpdatedAtRef.current < MAGNETIC_REFRESH_MS) {
        return;
      }
      magneticTargetsUpdatedAtRef.current = now;
      magneticTargetsRef.current = Array.from(
        document.querySelectorAll<HTMLElement>(CARD_CURSOR_SELECTOR)
      );
    };

    const getMagneticPull = (x: number, y: number) => {
      refreshMagneticTargets();
      let bestDistance = Number.POSITIVE_INFINITY;
      let bestCenter: { x: number; y: number } | null = null;

      for (const element of magneticTargetsRef.current) {
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          continue;
        }

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const distance = Math.hypot(centerX - x, centerY - y);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestCenter = { x: centerX, y: centerY };
        }
      }

      if (!(bestCenter && bestDistance < MAGNETIC_RADIUS_PX)) {
        return null;
      }

      const normalized = 1 - bestDistance / MAGNETIC_RADIUS_PX;
      const pull = normalized * MAGNETIC_PULL_MAX;
      return {
        x: x + (bestCenter.x - x) * pull,
        y: y + (bestCenter.y - y) * pull,
      };
    };

    const updateFrame = () => {
      const shouldMagnetize = !(
        isPointerDownRef.current || isMiddlePointerDownRef.current
      );
      const magneticPoint = shouldMagnetize
        ? getMagneticPull(pointerPosRef.current.x, pointerPosRef.current.y)
        : null;
      magneticCardActiveRef.current = !!magneticPoint;
      const targetX = magneticPoint?.x ?? pointerPosRef.current.x;
      const targetY = magneticPoint?.y ?? pointerPosRef.current.y;
      const moveLerp = magneticPoint ? 0.32 : 0.24;

      ringPosRef.current.x = lerp(ringPosRef.current.x, targetX, moveLerp);
      ringPosRef.current.y = lerp(ringPosRef.current.y, targetY, moveLerp);

      const hoveredVariant =
        hoveredVariantRef.current === "default" && magneticCardActiveRef.current
          ? "card"
          : hoveredVariantRef.current;

      const effectiveVariant: CursorVariant =
        isPointerDownRef.current || isMiddlePointerDownRef.current
          ? "action"
          : hoveredVariant;
      const styleConfig = CURSOR_STYLE_BY_VARIANT[effectiveVariant];
      let downScale: number;
      if (isMiddlePointerDownRef.current) {
        downScale = 1.35;
      } else if (isPointerDownRef.current) {
        downScale = 0.74;
      } else {
        downScale = 1;
      }
      const targetScale = styleConfig.ringScale * downScale;
      ringScaleRef.current = lerp(ringScaleRef.current, targetScale, 0.2);

      if (rootRef.current) {
        rootRef.current.style.opacity = isVisibleRef.current ? "1" : "0";
      }

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPosRef.current.x}px, ${ringPosRef.current.y}px, 0) translate(-50%, -50%) scale(${ringScaleRef.current})`;
        ringRef.current.style.opacity = `${styleConfig.ringOpacity}`;
        ringRef.current.style.background = styleConfig.ringBackground;
        ringRef.current.style.borderColor = styleConfig.ringBorder;
        ringRef.current.style.boxShadow = styleConfig.ringGlow;
      }

      rafRef.current = window.requestAnimationFrame(updateFrame);
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerPosRef.current = { x: event.clientX, y: event.clientY };
      isVisibleRef.current = true;
      if (!(isPointerDownRef.current || isMiddlePointerDownRef.current)) {
        hoveredVariantRef.current = resolveVariant(event.target);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button === 1) {
        isMiddlePointerDownRef.current = true;
      } else if (event.button === 0) {
        isPointerDownRef.current = true;
      }
      magneticCardActiveRef.current = false;
      hoveredVariantRef.current = resolveVariant(event.target);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (event.button === 1) {
        isMiddlePointerDownRef.current = false;
      } else if (event.button === 0) {
        isPointerDownRef.current = false;
      }
      hoveredVariantRef.current = resolveVariant(event.target);
    };

    const handlePointerCancel = () => {
      isPointerDownRef.current = false;
      isMiddlePointerDownRef.current = false;
    };

    const handlePointerLeaveWindow = () => {
      isVisibleRef.current = false;
      isPointerDownRef.current = false;
      isMiddlePointerDownRef.current = false;
      hoveredVariantRef.current = "default";
      magneticCardActiveRef.current = false;
    };

    const handlePointerEnterWindow = () => {
      isVisibleRef.current = true;
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
      capture: true,
    });
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("pointerup", handlePointerUp, true);
    window.addEventListener("pointercancel", handlePointerCancel, true);
    document.addEventListener("mouseleave", handlePointerLeaveWindow);
    document.addEventListener("mouseenter", handlePointerEnterWindow);
    window.addEventListener("blur", handlePointerLeaveWindow);
    window.addEventListener("focus", handlePointerEnterWindow);

    rafRef.current = window.requestAnimationFrame(updateFrame);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove, true);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("pointerup", handlePointerUp, true);
      window.removeEventListener("pointercancel", handlePointerCancel, true);
      document.removeEventListener("mouseleave", handlePointerLeaveWindow);
      document.removeEventListener("mouseenter", handlePointerEnterWindow);
      window.removeEventListener("blur", handlePointerLeaveWindow);
      window.removeEventListener("focus", handlePointerEnterWindow);

      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
      }

      style.remove();
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0"
      ref={rootRef}
      style={{ opacity: 0, zIndex: LAYER_GLOBAL_CURSOR }}
    >
      <div
        className="fixed h-7 w-7 rounded-full border-[1.5px]"
        ref={ringRef}
        style={{
          transform: "translate3d(-9999px, -9999px, 0)",
          willChange:
            "transform, opacity, background, border-color, box-shadow",
          transition:
            "opacity 0.2s ease, background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease",
        }}
      />
    </div>
  );
};
