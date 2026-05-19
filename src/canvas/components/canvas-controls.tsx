import {
  ArrowUUpLeftIcon,
  ClockCounterClockwiseIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { AnalyticsEvents, track } from "@/lib/analytics";
import { SYSTEM_PANEL_Z_INDEX } from "@/components/ui/panel-base";
import { CanvasControlButton } from "./canvas-control-button";
import { CanvasControlPanel } from "./canvas-control-panel";

interface CanvasControlsProps {
  onReset: () => void;
  isResetDisabled?: boolean;
  onResetPositions: () => void;
}

export const CanvasControls = ({
  onReset,
  isResetDisabled,
  onResetPositions,
}: CanvasControlsProps) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const handleLegacyAddItem = () => {
    // legacy add item placeholder
  };

  const handleReset = () => {
    track(AnalyticsEvents.CANVAS_VIEW_RESET, { zoom_level: 1 });
    track(AnalyticsEvents.CANVAS_POSITION_RESET);
    onReset();
    onResetPositions();
  };

  return (
    <div
      className="no-pan fixed right-3 bottom-3 flex flex-col items-end justify-end gap-2"
      style={{ zIndex: SYSTEM_PANEL_Z_INDEX }}
    >
      {isPanelOpen && (
        <CanvasControlPanel
          maxZIndex={0}
          onAddItem={handleLegacyAddItem}
          selectedItemId={null}
        />
      )}
      <div
        className="flex flex-col rounded-full bg-background2 p-1 outline outline-border"
        data-no-collapse
      >
        <CanvasControlButton
          Icon={SlidersHorizontalIcon}
          label="Open playground"
          onClick={() => setIsPanelOpen(!isPanelOpen)}
        />
        <CanvasControlButton
          disabled={isResetDisabled}
          Icon={ArrowUUpLeftIcon}
          label="Reset canvas"
          onClick={handleReset}
        />
        <a
          href="https://v8.rickyzhang.me"
          rel="noopener noreferrer"
          target="_blank"
        >
          <CanvasControlButton
            Icon={ClockCounterClockwiseIcon}
            label="Time machine"
          />
        </a>
      </div>
    </div>
  );
};
