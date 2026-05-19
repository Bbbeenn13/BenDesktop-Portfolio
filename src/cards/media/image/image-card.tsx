import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { ImageCardContent } from "@/cards/registry";
import { MediaEffectShell } from "@/cards/media/media-effect-shell";
import { tw } from "@/lib/utils";

interface ImageCardProps {
  content: ImageCardContent;
  onScaleChange?: (scale: number) => void;
}

const BLUR_PREVIEW_MAX_EDGE_PX = 360;

const createBlurPreviewSrc = (image: HTMLImageElement): string | null => {
  const scale = Math.min(
    1,
    BLUR_PREVIEW_MAX_EDGE_PX / image.naturalWidth,
    BLUR_PREVIEW_MAX_EDGE_PX / image.naturalHeight
  );
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    return null;
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/webp", 0.72);
};

export const ImageCard = ({ content }: ImageCardProps) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [blurPreviewSrc, setBlurPreviewSrc] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const imageSrc = typeof content?.src === "string" ? content.src : "";
  const imageName = typeof content?.name === "string" ? content.name : "Image";
  const shouldEagerLoad =
    imageSrc.startsWith("data:") || imageSrc.startsWith("blob:");

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset load state when src changes
  useEffect(() => {
    setHasError(false);
    setBlurPreviewSrc(null);

    const image = imageRef.current;
    if (image?.complete) {
      const didLoad = image.naturalWidth > 0;
      setIsLoaded(didLoad);
      setHasError(!didLoad);
      return;
    }

    setIsLoaded(false);
  }, [imageSrc]);

  useEffect(() => {
    if (!(isLoaded && content.containerEffect?.enabled)) {
      return;
    }

    try {
      const image = imageRef.current;
      const previewSrc = image ? createBlurPreviewSrc(image) : null;
      setBlurPreviewSrc(previewSrc);
    } catch {
      setBlurPreviewSrc(null);
    }
  }, [content.containerEffect?.enabled, isLoaded]);

  const handleImageLoad = () => {
    setIsLoaded(true);
  };

  return (
    <motion.div
      animate={{
        opacity: 1,
        scale: content.scale ?? 1,
      }}
      className={tw("relative cursor-inherit overflow-hidden rounded-lg")}
      initial={{ opacity: 0, scale: 0.9 }}
      ref={containerRef}
      style={{
        height: "100%",
        transformOrigin: "center center",
        width: "100%",
      }}
      transition={{
        opacity: {
          duration: 0.2,
        },
        scale: {
          duration: 0.15,
          ease: "easeOut",
        },
      }}
    >
      {!(isLoaded || hasError) && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-blue-500" />
        </div>
      )}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 text-foreground2 text-sm">
          Failed to load image
        </div>
      )}
      <MediaEffectShell
        blurSrc={blurPreviewSrc ?? undefined}
        effect={content.containerEffect}
        name={imageName}
      >
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: image is decorative but needs error handling */}
        <img
          alt={imageName}
          className={tw(
            "h-full w-full object-contain",
            isLoaded && !hasError ? "opacity-100" : "opacity-0"
          )}
          decoding="async"
          draggable={false}
          height="100%"
          key={imageSrc}
          loading={shouldEagerLoad ? "eager" : "lazy"}
          onError={() => setHasError(true)}
          onLoad={handleImageLoad}
          ref={imageRef}
          src={imageSrc}
          width="100%"
        />
      </MediaEffectShell>
    </motion.div>
  );
};
