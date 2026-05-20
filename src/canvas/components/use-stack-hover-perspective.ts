import { useCallback, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

interface StackHoverPerspectiveOptions {
  enabled?: boolean;
  maxLiftPx?: number;
  maxRotateDeg?: number;
  perspectivePx?: number;
}

interface StackHoverPerspectiveState {
  lift: number;
  rotateX: number;
  rotateY: number;
}

const DEFAULT_OPTIONS: Required<StackHoverPerspectiveOptions> = {
  enabled: true,
  maxLiftPx: 0.7,
  maxRotateDeg: 0.08,
  perspectivePx: 1400,
};

const RESTING_STATE: StackHoverPerspectiveState = {
  lift: 0,
  rotateX: 0,
  rotateY: 0,
};

export const useStackHoverPerspective = (
  options?: StackHoverPerspectiveOptions
) => {
  const config = { ...DEFAULT_OPTIONS, ...options };
  const [state, setState] = useState<StackHoverPerspectiveState>(RESTING_STATE);

  const reset = useCallback(() => {
    setState(RESTING_STATE);
  }, []);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (
        !config.enabled ||
        event.pointerType !== "mouse" ||
        event.buttons !== 0 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        reset();
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const normalizedX =
        ((event.clientX - rect.left) / width - 0.5) * 2;
      const normalizedY =
        ((event.clientY - rect.top) / height - 0.5) * 2;

      setState({
        lift: config.maxLiftPx,
        rotateX: -normalizedY * config.maxRotateDeg,
        rotateY: normalizedX * config.maxRotateDeg,
      });
    },
    [config.enabled, config.maxLiftPx, config.maxRotateDeg, reset]
  );

  const style = useMemo<CSSProperties>(
    () => ({
      transform: `perspective(${config.perspectivePx}px) translate3d(0, 0, ${state.lift}px) rotateX(${state.rotateX}deg) rotateY(${state.rotateY}deg)`,
      transformOrigin: "center center",
      transformStyle: "preserve-3d",
      transition:
        "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), filter 180ms ease",
      willChange: "transform",
    }),
    [config.perspectivePx, state.lift, state.rotateX, state.rotateY]
  );

  return {
    onPointerLeave: reset,
    onPointerMove: handlePointerMove,
    style,
  };
};
