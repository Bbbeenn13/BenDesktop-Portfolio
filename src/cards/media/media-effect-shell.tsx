import type { ReactNode } from "react";
import type { MediaContainerEffect } from "@/cards/types";
import { tw } from "@/lib/utils";

interface MediaEffectShellProps {
  children: ReactNode;
  effect?: MediaContainerEffect;
  blurSrc?: string;
  name: string;
}

const DEFAULT_BLUR_PX = 33;
const DEFAULT_CENTER_CLEAR_PERCENT = 24;

export const getDefaultMediaContainerEffect = (): MediaContainerEffect => ({
  enabled: false,
  preset: "partial-blur",
  blurPx: DEFAULT_BLUR_PX,
  centerClearPercent: DEFAULT_CENTER_CLEAR_PERCENT,
});

export const normalizeMediaContainerEffect = (
  effect?: MediaContainerEffect
): MediaContainerEffect => {
  const defaultEffect = getDefaultMediaContainerEffect();
  return {
    enabled: effect?.enabled ?? defaultEffect.enabled,
    preset: effect?.preset ?? defaultEffect.preset,
    blurPx: effect?.blurPx ?? defaultEffect.blurPx,
    centerClearPercent:
      effect?.centerClearPercent ?? defaultEffect.centerClearPercent,
  };
};

export const MediaEffectShell = ({
  children,
  effect,
  blurSrc,
  name,
}: MediaEffectShellProps) => {
  const normalizedEffect = normalizeMediaContainerEffect(effect);

  if (!(normalizedEffect.enabled && blurSrc)) {
    return <>{children}</>;
  }

  const blurPx = normalizedEffect.blurPx ?? DEFAULT_BLUR_PX;
  const centerClearPercent =
    normalizedEffect.centerClearPercent ?? DEFAULT_CENTER_CLEAR_PERCENT;
  const softStartPercent = Math.min(68, centerClearPercent + 18);

  const maskImage = `radial-gradient(circle at center, transparent 0%, transparent ${centerClearPercent}%, rgba(0, 0, 0, 0.35) ${softStartPercent}%, black 78%)`;

  return (
    <div
      className="relative h-full w-full overflow-hidden border border-white/20 bg-black/5 shadow-[0_20px_54px_rgba(0,0,0,0.22)]"
      style={{ borderRadius: "inherit" }}
    >
      <div className="relative z-10 h-full w-full">{children}</div>
      <img
        alt=""
        aria-hidden="true"
        className={tw(
          "pointer-events-none absolute inset-0 h-full w-full object-contain",
          "z-20 select-none opacity-95"
        )}
        decoding="async"
        draggable={false}
        height={1}
        src={blurSrc}
        style={{
          filter: `blur(${blurPx}px)`,
          maskImage,
          transform: "scale(1.1)",
          WebkitMaskImage: maskImage,
        }}
        width={1}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 bg-black/8"
        style={{
          borderRadius: "inherit",
          maskImage,
          WebkitMaskImage: maskImage,
        }}
      />
      <span className="sr-only">{name}</span>
    </div>
  );
};
