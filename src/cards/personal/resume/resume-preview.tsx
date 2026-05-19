import { ResumeSheet } from "./resume-sheet";

interface ResumePreviewProps {
  className?: string;
  interactive?: boolean;
}

export const ResumePreview = ({
  className,
  interactive = true,
}: ResumePreviewProps) => {
  return <ResumeSheet className={className} interactive={interactive} />;
};
