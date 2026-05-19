import { memo } from "react";
import type { SwagCoverCardContent } from "@/cards/registry";
import { tw } from "@/lib/utils";

interface SwagCoverCardProps {
  content: SwagCoverCardContent;
}

const SwagCoverCardComponent = ({ content }: SwagCoverCardProps) => {
  // 如果有图片，显示图片封面
  if (content?.image) {
    return (
      <div className="h-full w-full overflow-hidden rounded-lg">
        {/** biome-ignore lint/correctness/useImageSize: size controlled by parent */}
        <img
          src={content.image}
          alt={content.alt || "Swag Collection"}
          className="h-full w-full object-cover"
          style={{
            imageRendering: "-webkit-optimize-contrast",
          }}
        />
      </div>
    );
  }

  // 否则显示便签样式
  const colorMap: Record<NonNullable<SwagCoverCardContent["color"]>, string> = {
    pink: "bg-pink-200",
    blue: "bg-blue-200",
    green: "bg-green-200",
    orange: "bg-orange-200",
    yellow: "bg-yellow-200",
  };
  const colorClass = colorMap[content?.color ?? "yellow"];

  return (
    <div
      className={tw(
        "h-full w-full rounded-sm p-4 shadow-[0_5px_10px_rgba(15,23,42,0.12)]",
        colorClass
      )}
    >
      <p className="wrap-break-word whitespace-pre-wrap font-hand text-sm">
        {content?.content ?? ""}
      </p>
    </div>
  );
};

export const SwagCoverCard = memo(SwagCoverCardComponent);
