import { useCallback, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

interface StackHoverPerspectiveOptions {
  enabled?: boolean;
  maxLiftPx?: number;
  perspectivePx?: number;
}

interface StackHoverPerspectiveState {
  lift: number;
}

const DEFAULT_OPTIONS: Required<StackHoverPerspectiveOptions> = {
  enabled: true,
  maxLiftPx: 1.2,
  perspectivePx: 900,
};

const RESTING_STATE: StackHoverPerspectiveState = {
  lift: 0,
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

      setState({
        lift: config.maxLiftPx,
      });
    },
    [config.enabled, config.maxLiftPx, reset]
  );

  const style = useMemo<CSSProperties>(
    () => ({
      transform: `perspective(${config.perspectivePx}px) translate3d(0, 0, ${state.lift}px)`,
      transformOrigin: "center center",
      transformStyle: "preserve-3d",
      transition:
        "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), filter 180ms ease",
      willChange: "transform",
    }),
    [config.perspectivePx, state.lift]
  );

  return {
    onPointerLeave: reset,
    onPointerMove: handlePointerMove,
    style,
  };
};
