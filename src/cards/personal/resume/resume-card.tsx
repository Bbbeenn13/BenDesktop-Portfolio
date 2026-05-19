import { RESUME_SHEET_SIZE } from "@/cards/personal/resume/resume-data";
import { ResumePreview } from "@/cards/personal/resume/resume-preview";

const PREVIEW_WIDTH = 240;
const PADDING_X = 64;
const PREVIEW_SCALE = (PREVIEW_WIDTH - PADDING_X / 2) / RESUME_SHEET_SIZE.width;

export const ResumeCard = () => {
  return (
    <div className="h-full w-full overflow-hidden rounded-3xl bg-white">
      <p className="mx-2 mt-2 mb-1 w-fit rounded-full bg-background2 px-5 py-2 font-medium text-foreground1/50 text-sm">
        Resume
      </p>
      <div
        className="origin-top-left"
        style={{
          transform: `scale(${PREVIEW_SCALE})`,
          paddingLeft: PADDING_X,
          paddingRight: PADDING_X,
        }}
      >
        <ResumePreview interactive={false} />
      </div>
    </div>
  );
};
