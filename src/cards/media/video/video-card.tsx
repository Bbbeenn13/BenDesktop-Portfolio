import { motion } from "framer-motion";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { VideoCardContent } from "@/cards/registry";
import { MediaEffectShell } from "@/cards/media/media-effect-shell";
import { tw } from "@/lib/utils";

interface VideoCardProps {
  content: VideoCardContent;
  onScaleChange?: (scale: number) => void;
}

export const VideoCard = ({ content }: VideoCardProps) => {
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [scale, setScale] = useState(content?.scale ?? 1);
  const [isMuted, setIsMuted] = useState(content?.muted ?? true);
  const [showControls, setShowControls] = useState(false);
  const [capturedFrameSrc, setCapturedFrameSrc] = useState<string | undefined>(
    undefined
  );
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoSrc = typeof content?.src === "string" ? content.src : "";
  const videoName = typeof content?.name === "string" ? content.name : "Video";
  const posterSrc =
    typeof content?.poster === "string" ? content.poster : undefined;

  useEffect(() => {
    setScale(content?.scale ?? 1);
  }, [content?.scale]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset ready state when video source changes
  useEffect(() => {
    setIsReady(false);
    setHasError(false);
    setCapturedFrameSrc(undefined);
  }, [videoSrc]);

  // Sync muted state with video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
  };

  const captureStaticBlurFrame = useCallback(() => {
    if (posterSrc || capturedFrameSrc) {
      return;
    }

    const video = videoRef.current;
    if (!(video && video.videoWidth > 0 && video.videoHeight > 0)) {
      return;
    }

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) {
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      setCapturedFrameSrc(canvas.toDataURL("image/jpeg", 0.78));
    } catch (error) {
      console.warn("Failed to capture video frame for media effect:", error);
    }
  }, [capturedFrameSrc, posterSrc]);

  const blurSrc = posterSrc ?? capturedFrameSrc;

  return (
    <motion.div
      animate={{ opacity: 1, scale }}
      className="relative cursor-inherit overflow-hidden rounded-xl"
      initial={{ opacity: 0, scale: 0.96 }}
      ref={containerRef}
      style={{ transformOrigin: "center center" }}
      transition={{
        opacity: { duration: 0.2 },
        scale: {
          damping: 28,
          stiffness: 360,
          type: "spring",
        },
      }}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      {!(isReady || hasError) && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/60 border-t-white" />
        </div>
      )}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 text-foreground2 text-sm">
          Failed to load video
        </div>
      )}
      <MediaEffectShell
        blurSrc={blurSrc}
        effect={content.containerEffect}
        name={videoName}
      >
        <video
          ref={videoRef}
          autoPlay={content?.autoplay ?? true}
          className={tw(
            "h-full w-full select-none object-contain",
            isReady && !hasError ? "opacity-100" : "opacity-0"
          )}
          controls={false}
          loop={content?.loop ?? true}
          muted={isMuted}
          onDragStart={(event) => {
            event.preventDefault();
          }}
          onError={() => setHasError(true)}
          onLoadedData={() => {
            setIsReady(true);
            captureStaticBlurFrame();
          }}
          playsInline
          poster={posterSrc}
          preload="metadata"
          src={videoSrc}
        />
      </MediaEffectShell>
      {/* Mute toggle button */}
      {isReady && !hasError && (
        <motion.button
          aria-label={isMuted ? "Unmute video" : "Mute video"}
          className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
          initial={{ opacity: 0, scale: 0.8 }}
          type="button"
          animate={{
            opacity: showControls ? 1 : 0,
            scale: showControls ? 1 : 0.8,
          }}
          transition={{ duration: 0.15 }}
          onClick={toggleMute}
        >
          {isMuted ? (
            <SpeakerSlash className="h-4 w-4" weight="fill" />
          ) : (
            <SpeakerHigh className="h-4 w-4" weight="fill" />
          )}
        </motion.button>
      )}
    </motion.div>
  );
};
