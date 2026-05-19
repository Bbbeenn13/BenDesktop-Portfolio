import { useAtomValue } from "jotai";
import { memo, useEffect, useRef, useState } from "react";
import type { CoverCardContent } from "@/cards/registry";
import { coverCardConfigAtom } from "@/context/atoms";
import { tw } from "@/lib/utils";

interface CoverCardProps {
  content: CoverCardContent;
}

const CoverCardComponent = ({ content }: CoverCardProps) => {
  const config = useAtomValue(coverCardConfigAtom);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const imageSrc = typeof content?.image === "string" ? content.image : "";
  const company = typeof content?.company === "string" ? content.company : "";
  const isUploadedCover =
    imageSrc.startsWith("data:") || imageSrc.startsWith("blob:");

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset state when image source changes
  useEffect(() => {
    setImageError(false);

    const image = imageRef.current;
    if (image?.complete) {
      const didLoad = image.naturalWidth > 0;
      setImageLoaded(didLoad);
      setImageError(!didLoad);
      return;
    }

    setImageLoaded(false);
  }, [imageSrc]);

  return (
    <div className="relative flex h-full flex-col">
      <div
        className={tw(
          "relative h-full w-full",
          !isUploadedCover && "cover-card-frame"
        )}
        style={{
          borderRadius: isUploadedCover ? 0 : `${config.borderRadius}px`,
        }}
      >
        {!(imageLoaded || imageError) && (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-100">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-500" />
          </div>
        )}
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: image loading state handling */}
          <img
          key={imageSrc}
          alt={company}
          className="h-full w-full object-contain"
          decoding="async"
          height="100%"
          src={imageSrc}
          style={{
            // Keep uploaded cover fully visible without mask clipping.
            imageRendering: "-webkit-optimize-contrast",
            transform: "none",
            borderRadius: isUploadedCover ? 0 : `${config.borderRadius}px`,
            opacity: imageLoaded ? 1 : 0,
            transition: "opacity 200ms ease-out",
          }}
          width="100%"
          onError={() => setImageError(true)}
          onLoad={() => setImageLoaded(true)}
          ref={imageRef}
        />
      </div>
    </div>
  );
};

export const CoverCard = memo(CoverCardComponent);
