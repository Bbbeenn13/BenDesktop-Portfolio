import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { motion } from "framer-motion";
import { useAtomValue } from "jotai";
import {
  type CSSProperties,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ProjectCardContent } from "@/cards/registry";
import { projectCardConfigAtom } from "@/context/atoms";
import { SPRING_PRESETS } from "@/lib/animation";
import { tw } from "@/lib/utils";

interface ProjectCardProps {
  content: ProjectCardContent;
  isExpanded?: boolean;
  priority?: boolean;
}

const ProjectCardComponent = ({
  content,
  isExpanded = true,
  priority = false,
}: ProjectCardProps) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const title = typeof content?.title === "string" ? content.title : "Project";
  const description =
    typeof content?.description === "string" ? content.description : undefined;
  const link = content?.link;
  const imageSrc = useMemo(
    () => (typeof content?.image === "string" ? content.image.trim() : ""),
    [content?.image]
  );
  const shouldEagerLoad =
    priority || imageSrc.startsWith("data:") || imageSrc.startsWith("blob:");
  const config = useAtomValue(projectCardConfigAtom);
  const cardShadow = isExpanded
    ? `0 ${Math.max(8, config.expandedShadowIntensity / 5)}px ${Math.max(18, config.expandedShadowIntensity / 1.7)}px rgba(15,23,42,0.12), 0 2px 6px rgba(15,23,42,0.08)`
    : `0 ${Math.max(3, config.collapsedShadowIntensity / 7)}px ${Math.max(8, config.collapsedShadowIntensity / 1.7)}px rgba(15,23,42,0.09)`;
  const cardHoverShadow = isExpanded
    ? `0 ${Math.max(10, config.expandedShadowIntensity / 4.2)}px ${Math.max(24, config.expandedShadowIntensity / 1.45)}px rgba(15,23,42,0.15), 0 3px 8px rgba(15,23,42,0.08)`
    : cardShadow;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset load state when image source changes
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
    <div className="relative flex h-full min-h-0 flex-col gap-1.5">
      <div
        className="project-card-frame no-pan flex min-h-0 flex-1 overflow-hidden bg-white shadow-none"
        style={
          {
            "--project-card-hover-shadow": cardHoverShadow,
            "--project-card-shadow": cardShadow,
            borderRadius: `${config.borderRadius}px`,
            borderWidth: `${config.borderWidth}px`,
            borderStyle: "solid",
            borderColor: "white",
          } as CSSProperties
        }
      >
        {!imageSrc || imageError ? (
          <div className="flex min-h-0 flex-1 items-center justify-center p-12 text-foreground2">
            No Image
          </div>
        ) : (
          <div className="relative min-h-0 flex-1 bg-neutral-50">
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-neutral-50">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-500" />
              </div>
            )}
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: error handling */}
            <img
              key={`${title}-${imageSrc}`}
              alt={title}
              className={tw(
                "h-full w-full object-cover transition-opacity duration-300",
                imageLoaded ? "opacity-100" : "opacity-0"
              )}
              decoding="async"
              height="100%"
              loading={shouldEagerLoad ? "eager" : "lazy"}
              onError={() => setImageError(true)}
              onLoad={() => setImageLoaded(true)}
              ref={imageRef}
              src={imageSrc}
              style={{
                borderRadius: `${config.borderRadius - config.borderWidth / 2}px`,
              }}
              width="100%"
            />
          </div>
        )}
      </div>
      <motion.div
        animate={{
          opacity: isExpanded ? 1 : 0,
          y: isExpanded ? 0 : -8,
          scale: isExpanded ? 1 : 0.95,
        }}
        className="no-pan flex w-fit max-w-full items-center gap-4 overflow-hidden px-1 py-2 text-neutral-900"
        initial={false}
        transition={SPRING_PRESETS.snappy}
      >
        <span className="min-w-0 truncate font-medium [text-shadow:0_1px_2px_rgba(255,255,255,0.7)]">
          {title}
        </span>
        {link?.url && (
          <div className="flex shrink-0 items-center gap-1">
            <a
              className="no-drag flex items-center gap-1 text-accent"
              href={link.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              {link.icon ?? (
                <ArrowUpRightIcon
                  weight={link.label ? "regular" : "bold"}
                />
              )}
              {link.label && (
                <span className="text-sm">{link.label}</span>
              )}
            </a>
          </div>
        )}
      </motion.div>
      {description && (
        <motion.p
          animate={{
            opacity: isExpanded ? 1 : 0,
            y: isExpanded ? 0 : -8,
            scale: isExpanded ? 1 : 0.95,
          }}
          className="no-pan max-w-full px-1 py-1 text-neutral-700 text-sm"
          initial={false}
          style={{
            display: "-webkit-box",
            overflow: "hidden",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
          }}
          transition={{
            ...SPRING_PRESETS.snappy,
            delay: 0.02,
          }}
        >
          {description}
        </motion.p>
      )}
    </div>
  );
};

export const ProjectCard = memo(ProjectCardComponent);
