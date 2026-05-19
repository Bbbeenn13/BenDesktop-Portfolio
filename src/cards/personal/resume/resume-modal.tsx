"use no memo";

import { ArrowLeftIcon, DownloadSimple } from "@phosphor-icons/react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { type PointerEventHandler, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  RESUME_SHEET_HEIGHT,
  RESUME_SHEET_SIZE,
} from "@/cards/personal/resume/resume-data";
import { AnalyticsEvents, track } from "@/lib/analytics";
import { SPRING_PRESETS } from "@/lib/animation";
import { useWindowSize } from "@/hooks/use-window-size";
import { LAYER_MODAL } from "@/components/ui/layering";
import { ResumePreview } from "./resume-preview";

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  layoutId?: string;
}

const TILT_MAX_DEG = 3;
const MODAL_PADDING = 48;

export const ResumeModal = ({
  isOpen,
  onClose,
  // layoutId is disabled because it conflicts with canvas zoom transforms.
  // layoutId = "resume-card",
}: ResumeModalProps) => {
  const viewport = useWindowSize();
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springRotateX = useSpring(rotateX, SPRING_PRESETS.smooth);
  const springRotateY = useSpring(rotateY, SPRING_PRESETS.smooth);
  const fitScale = useMemo(() => {
    const availableWidth = Math.max(0, viewport.width - MODAL_PADDING * 2);
    const availableHeight = Math.max(0, viewport.height - MODAL_PADDING * 2);

    return Math.min(
      availableWidth / RESUME_SHEET_SIZE.width,
      availableHeight / RESUME_SHEET_HEIGHT,
      1
    );
  }, [viewport.height, viewport.width]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        track(AnalyticsEvents.MODAL_CLOSE, {
          modal_type: "resume",
          close_method: "keyboard",
        });
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen, onClose]);

  const handleBackdropPointerDown: PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    const container = event.currentTarget;
    const scrollbarWidth = container.offsetWidth - container.clientWidth;

    if (scrollbarWidth > 0) {
      const rect = container.getBoundingClientRect();
      const isScrollbarClick = event.clientX >= rect.right - scrollbarWidth;

      if (isScrollbarClick) {
        return;
      }
    }

    track(AnalyticsEvents.MODAL_CLOSE, {
      modal_type: "resume",
      close_method: "outside_click",
    });
    onClose();
  };

  const handleCardPointerMove: PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    if (event.pointerType !== "mouse") {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;

    rotateX.set(-relY * TILT_MAX_DEG * 2);
    rotateY.set(relX * TILT_MAX_DEG * 2);
  };

  const resetTilt = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <AnimatePresence initial={false}>
      {isOpen ? (
        <motion.div
          animate={{ opacity: 1 }}
          aria-modal="true"
          className="fixed inset-0 bg-white/12 backdrop-blur-md"
          style={{ zIndex: LAYER_MODAL }}
          exit={{ opacity: 0, transition: { duration: 0.28 } }}
          initial={{ opacity: 0 }}
          role="dialog"
          transition={{ duration: 0.28 }}
        >
          <div
            className="absolute inset-0 flex items-center justify-center overflow-auto p-6 md:p-10"
            onPointerDown={handleBackdropPointerDown}
          >
            <motion.div
              animate={{
                y: 0,
                scale: fitScale,
                boxShadow: "0 38px 90px -40px rgba(0, 0, 0, 0.5)",
              }}
              className="relative overflow-hidden rounded-[30px] border border-white/65 bg-white"
              initial={{
                y: 30,
                scale: fitScale * 0.96,
                boxShadow: "0 0 0 rgba(0,0,0,0)",
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerLeave={resetTilt}
              onPointerMove={handleCardPointerMove}
              style={{
                width: RESUME_SHEET_SIZE.width,
                height: RESUME_SHEET_HEIGHT,
                rotateX: springRotateX,
                rotateY: springRotateY,
                transformPerspective: 1400,
                transformStyle: "preserve-3d",
              }}
              transition={SPRING_PRESETS.smooth}
            >
              <ResumePreview interactive={true} />
            </motion.div>
          </div>

          <motion.div
            animate={{
              y: 0,
              scale: 1,
            }}
            className="fixed top-6 right-6 flex items-center gap-2 overflow-hidden"
            style={{ zIndex: LAYER_MODAL + 1 }}
            exit={{
              y: -12,
              scale: 0.92,
              transition: { duration: 0.22 },
            }}
            initial={{
              y: -12,
              scale: 0.92,
            }}
            transition={{
              ...SPRING_PRESETS.smooth,
              delay: 0.12,
            }}
          >
            {/* Download PDF Button */}
            <a
              aria-label="Download resume PDF"
              className="no-drag flex items-center gap-2 rounded-full bg-white/80 px-4 py-3 text-foreground1 backdrop-blur transition hover:bg-black/5"
              download="BenTan_Resume.pdf"
              href="/RickyZhang_Resume.pdf"
              onClick={() => {
                track(AnalyticsEvents.DOWNLOAD_RESUME, {
                  format: "pdf",
                });
              }}
            >
              <DownloadSimple size={20} weight="bold" />
            </a>
            {/* Close Button */}
            <button
              aria-label="Close resume preview"
              className="no-drag flex cursor-pointer items-center gap-2 rounded-full bg-white/80 px-4 py-3 text-foreground1 backdrop-blur transition hover:bg-black/5"
              onClick={() => {
                track(AnalyticsEvents.MODAL_CLOSE, {
                  modal_type: "resume",
                  close_method: "button",
                });
                onClose();
              }}
              type="button"
            >
              <ArrowLeftIcon size={20} weight="bold" />
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
};
