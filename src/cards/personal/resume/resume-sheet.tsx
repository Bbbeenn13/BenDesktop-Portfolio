import {
  RESUME_SHEET_HEIGHT,
  RESUME_SHEET_SIZE,
} from "@/cards/personal/resume/resume-data";
import resumeSheetImage from "@/assets/static/public-imports/resume-ben/group-19.png";
import { tw } from "@/lib/utils";

interface ResumeSheetProps {
  className?: string;
  interactive?: boolean;
}

const FIGMA_FRAME_WIDTH = 2300;
const FIGMA_FRAME_HEIGHT = 4000;

export const ResumeSheet = ({
  className,
  interactive = true,
}: ResumeSheetProps) => {
  return (
    <article
      className={tw(
        "relative overflow-hidden bg-white",
        !interactive && "pointer-events-none select-none",
        className
      )}
      style={{
        width: RESUME_SHEET_SIZE.width,
        height: RESUME_SHEET_HEIGHT,
      }}
    >
      <img
        alt="Resume page from Figma"
        draggable={false}
        height={FIGMA_FRAME_HEIGHT}
        src={resumeSheetImage}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          objectFit: "contain",
          objectPosition: "center top",
        }}
        width={FIGMA_FRAME_WIDTH}
      />
    </article>
  );
};
