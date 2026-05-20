import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { TextCard } from "@/cards/content/text/text-card";
import { MacbookCard } from "@/cards/device/macbook/macbook-card";
import { ImageCard } from "@/cards/media/image/image-card";
import { VideoCard } from "@/cards/media/video/video-card";
import { AboutCard } from "@/cards/personal/about/about-card";
import { EmailCard } from "@/cards/personal/email/email-card";
import { ProfilePicCard } from "@/cards/personal/profilepic/profilepic-card";
import type { CardInstance } from "@/cards/registry";
import { ResumeCard } from "@/cards/personal/resume/resume-card";
import { SocialsCard } from "@/cards/personal/socials/socials-card";
import { StickyNoteCard } from "@/cards/stack/stickynote/stickynote-card";
import { SwagCoverCard } from "@/cards/stack/swag-cover/swag-cover-card";
import { CoverCard } from "@/cards/work/cover/cover-card";
import { FunProjectCard } from "@/cards/work/fun-project/fun-project-card";
import { ProjectCard } from "@/cards/work/project/project-card";
import { PROJECT_STACK_CARD_SIZE, STACK_COVER_SIZE } from "@/canvas/stack-sizing";
import { tw } from "@/lib/utils";

interface RenderCardProps {
  card: CardInstance;
  className?: string;
  isExpanded?: boolean;
  isFocused?: boolean;
  onMeasure?: (height: number) => void;
  onMediaScaleChange?: (scale: number) => void;
  onTextChange?: (text: string) => void;
  priority?: boolean;
  instantResize?: boolean;
}

const CARD_SCALE_TRANSITION = "transform 140ms cubic-bezier(0.22, 1, 0.36, 1)";
const CARD_SIZE_TRANSITION =
  "width 140ms cubic-bezier(0.22, 1, 0.36, 1), height 140ms cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Generic card renderer that routes to the appropriate card component
 * based on the card kind from the registry.
 */
const RenderCardComponent = ({
  card,
  className,
  isExpanded = true,
  isFocused = false,
  onMeasure,
  onMediaScaleChange,
  onTextChange,
  priority,
  instantResize = false,
}: RenderCardProps) => {
  const innerRef = useRef<HTMLDivElement>(null);

  const renderMetrics = useMemo(() => {
    const fallbackSizeByKind: Partial<
      Record<CardInstance["kind"], { width?: number; height?: number }>
    > = {
      cover: STACK_COVER_SIZE,
      project: PROJECT_STACK_CARD_SIZE,
      resume: { width: 240, height: 440 },
      about: { width: 240, height: 430 },
      email: { width: 320 },
      socials: { width: 320 },
      stickynote: { width: 240, height: 240 },
      profilepic: { width: 220, height: 220 },
      macbook: { width: 420, height: 280 },
      funproject: { width: 240, height: 360 },
      swagcover: STACK_COVER_SIZE,
      text: { width: 280, height: 180 },
    };

    const fallback = fallbackSizeByKind[card.kind] ?? {};
    const baseWidth = card.baseSize?.width ?? card.size.width ?? fallback.width;
    const baseHeight =
      card.baseSize?.height ?? card.size.height ?? fallback.height;
    const currentWidth = card.size.width ?? baseWidth;
    const currentHeight = card.size.height ?? baseHeight;

    const scaleFromWidth =
      typeof baseWidth === "number" &&
      typeof currentWidth === "number" &&
      baseWidth > 0
        ? currentWidth / baseWidth
        : undefined;
    const scaleFromHeight =
      typeof baseHeight === "number" &&
      typeof currentHeight === "number" &&
      baseHeight > 0
        ? currentHeight / baseHeight
        : undefined;

    const scale = scaleFromWidth ?? scaleFromHeight ?? 1;

    return {
      baseWidth,
      baseHeight,
      currentWidth,
      currentHeight,
      scale,
    };
  }, [card]);

  useLayoutEffect(() => {
    if (!(innerRef.current && onMeasure)) {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.borderBoxSize) {
          const measuredHeight = entry.borderBoxSize[0].blockSize;
          const scaledHeight = Math.round(measuredHeight * renderMetrics.scale);
          if (scaledHeight !== card.size.height) {
            onMeasure(scaledHeight);
          }
        }
      }
    });

    observer.observe(innerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [card.size.height, onMeasure, renderMetrics.scale]);

  // Render the appropriate card component based on kind
  const renderContent = () => {
    switch (card.kind) {
      case "cover":
        return <CoverCard content={card.content} />;
      case "project":
        return (
          <ProjectCard
            content={card.content}
            isExpanded={isExpanded}
            priority={priority}
          />
        );
      case "resume":
        return <ResumeCard />;
      case "about":
        return <AboutCard content={card.content} />;
      case "email":
        return <EmailCard content={card.content} />;
      case "socials":
        return <SocialsCard content={card.content} />;
      case "stickynote":
        return <StickyNoteCard content={card.content} />;
      case "profilepic":
        return <ProfilePicCard content={card.content} />;
      case "macbook":
        return <MacbookCard content={card.content} isFocused={isFocused} />;
      case "funproject":
        return (
          <FunProjectCard
            content={card.content}
            isExpanded={isExpanded}
            isFocused={isFocused}
            onMeasure={onMeasure}
          />
        );
      case "swagcover":
        return <SwagCoverCard content={card.content} />;
      case "image":
        return (
          <ImageCard
            content={card.content}
            onScaleChange={onMediaScaleChange}
          />
        );
      case "video":
        return (
          <VideoCard
            content={card.content}
            onScaleChange={onMediaScaleChange}
          />
        );
      case "text":
        return <TextCard content={card.content} onTextChange={onTextChange} />;
      default: {
        // Exhaustiveness check - if we get here, we have a bug
        const _exhaustive: never = card;
        return _exhaustive;
      }
    }
  };

  return (
    <div
      className={tw("relative overflow-visible", className)}
      style={{
        width: renderMetrics.currentWidth ?? "auto",
        height: renderMetrics.currentHeight ?? "auto",
        transition: instantResize ? "none" : CARD_SIZE_TRANSITION,
        willChange: "width, height",
      }}
    >
      <div
        className="origin-top-left"
        ref={innerRef}
        style={{
          width: renderMetrics.baseWidth ?? "auto",
          height: renderMetrics.baseHeight ?? "auto",
          transform: `scale(${renderMetrics.scale})`,
          transformOrigin: "top left",
          transition: instantResize ? "none" : CARD_SCALE_TRANSITION,
          willChange: "transform",
        }}
      >
        {renderContent()}
      </div>
    </div>
  );
};

export const RenderCard = memo(RenderCardComponent);
