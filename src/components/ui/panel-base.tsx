import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { LAYER_SYSTEM_PANEL } from "./layering";

export const SYSTEM_PANEL_Z_INDEX = LAYER_SYSTEM_PANEL;

/**
 * Apple 风格控制面板基础组件
 *
 * 设计规范：
 * - 背景：纯白 #ffffff 或浅灰 #f5f5f7
 * - 边框：1px solid rgba(0, 0, 0, 0.08)
 * - 阴影：0 4px 24px rgba(0, 0, 0, 0.08)
 * - 圆角：16px
 * - 字体：system-ui, -apple-system, SF Pro
 * - 文字颜色：主文本 #1d1d1f，次要文本 #6e6e73
 * - 分隔线：1px solid rgba(0, 0, 0, 0.06)
 * - 间距：内边距 20px，元素间距 16px
 */

interface PanelBaseProps {
  show: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  width?: number;
  maxWidth?: number;
}

export const PanelBase = ({
  show,
  onClose: _onClose,
  title,
  description,
  children,
  width = 320,
  maxWidth,
}: PanelBaseProps) => {
  const handlePanelInteraction = (
    event: React.MouseEvent | React.PointerEvent
  ) => {
    event.stopPropagation();
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 30,
          }}
          className="absolute"
          style={{
            width: maxWidth ? `${Math.min(width, maxWidth)}px` : `${width}px`,
            maxHeight: "80vh",
            overflow: "hidden",
            borderRadius: "16px",
            backgroundColor: "#ffffff",
            border: "1px solid rgba(0, 0, 0, 0.08)",
            boxShadow: "0 4px 24px rgba(0, 0, 0, 0.08)",
            zIndex: SYSTEM_PANEL_Z_INDEX,
            right: 0,
            bottom: "60px",
          }}
          onPointerDown={handlePanelInteraction}
          data-no-drag
        >
          {/* 标题栏 */}
          <div
            className="px-5 py-4"
            style={{
              borderBottom: "1px solid rgba(0, 0, 0, 0.06)",
            }}
          >
            <h3
              className="font-semibold"
              style={{
                fontSize: "15px",
                fontWeight: 600,
                color: "#1d1d1f",
                fontFamily: "system-ui, -apple-system, sans-serif",
                letterSpacing: "-0.01em",
              }}
            >
              {title}
            </h3>
            {description && (
              <p
                className="text-xs"
                style={{
                  color: "#6e6e73",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  marginTop: "2px",
                }}
              >
                {description}
              </p>
            )}
          </div>

          {/* 内容区域 */}
          <div
            className="custom-scrollbar overflow-y-auto"
            style={{
              padding: "20px",
              maxHeight: "calc(80vh - 140px)",
            }}
            onPointerDown={handlePanelInteraction}
            data-no-drag
          >
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * Apple 风格滑块行组件
 */
interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  unit?: string;
  displayValue?: (value: number) => string;
}

export const SliderRow = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit,
  displayValue,
}: SliderRowProps) => {
  const handleSliderInteraction = (
    event: React.MouseEvent | React.PointerEvent
  ) => {
    event.stopPropagation();
  };

  return (
    <div style={{ marginBottom: "20px" }}>
      <div
        className="mb-2 flex items-center justify-between"
        style={{ marginBottom: "8px" }}
      >
        <span
          className="text-sm"
          style={{
            color: "#1d1d1f",
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: "13px",
            fontWeight: 500,
          }}
        >
          {label}
        </span>
        <span
          className="text-xs"
          style={{
            color: "#6e6e73",
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: "13px",
            fontFeatureSettings: "'tnum' 1",
          }}
        >
          {displayValue ? displayValue(value) : `${value}${unit}`}
        </span>
      </div>
      <div onPointerDown={handleSliderInteraction} data-no-drag>
        <div
          className="relative w-full"
          style={{ height: "20px", display: "flex", alignItems: "center" }}
        >
          {/* 自定义滑块样式 */}
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number.parseFloat(e.target.value))}
            className="h-1 w-full cursor-pointer appearance-none"
            style={{
              WebkitAppearance: "none",
              appearance: "none",
              height: "4px",
              borderRadius: "2px",
              background: `linear-gradient(to right, #007aff 0%, #007aff ${((value - min) / (max - min)) * 100}%, rgba(0, 0, 0, 0.08) ${((value - min) / (max - min)) * 100}%, rgba(0, 0, 0, 0.08) 100%)`,
              outline: "none",
            }}
          />
          <style>{`
            input[type='range']::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 20px;
              height: 20px;
              border-radius: 50%;
              background: #ffffff;
              cursor: pointer;
              box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
              border: 0.5px solid rgba(0, 0, 0, 0.04);
              transition: transform 0.15s ease;
            }
            input[type='range']::-webkit-slider-thumb:hover {
              transform: scale(1.1);
            }
            input[type='range']::-webkit-slider-thumb:active {
              transform: scale(0.95);
            }
            input[type='range']::-moz-range-thumb {
              width: 20px;
              height: 20px;
              border-radius: 50%;
              background: #ffffff;
              cursor: pointer;
              box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
              border: 0.5px solid rgba(0, 0, 0, 0.04);
              transition: transform 0.15s ease;
            }
            input[type='range']::-moz-range-thumb:hover {
              transform: scale(1.1);
            }
            input[type='range']::-moz-range-thumb:active {
              transform: scale(0.95);
            }
          `}</style>
        </div>
      </div>
    </div>
  );
};

/**
 * Apple 风格分组标题
 */
export const PanelSection = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  return (
    <div style={{ marginBottom: "24px" }}>
      <h4
        className="mb-3 font-semibold text-xs"
        style={{
          color: "#6e6e73",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: "12px",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: "12px",
        }}
      >
        {title}
      </h4>
      {children}
    </div>
  );
};

/**
 * Apple 风格按钮组
 */
export const PanelButtonGroup = ({ children }: { children: ReactNode }) => {
  return (
    <div
      className="grid grid-cols-2 gap-2"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: "8px",
      }}
    >
      {children}
    </div>
  );
};

/**
 * Apple 风格次要按钮
 */
export const PanelButton = ({
  onClick,
  children,
  disabled,
  variant = "secondary",
}: {
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  variant?: "secondary" | "primary";
}) => {
  const baseStyle = {
    padding: "10px 16px",
    borderRadius: "8px",
    fontSize: "13px",
    fontWeight: 500,
    fontFamily: "system-ui, -apple-system, sans-serif",
    transition: "all 0.15s ease",
    cursor: disabled ? "not-allowed" : "pointer",
    border: "none",
    outline: "none",
  };

  const variants = {
    secondary: {
      ...baseStyle,
      backgroundColor: disabled ? "#f5f5f7" : "#f5f5f7",
      color: disabled ? "#6e6e73" : "#007aff",
    },
    primary: {
      ...baseStyle,
      backgroundColor: disabled ? "#f5f5f7" : "#007aff",
      color: disabled ? "#6e6e73" : "#ffffff",
    },
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={variants[variant]}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = "scale(1.02)";
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "scale(1)";
      }}
      onMouseDown={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = "scale(0.98)";
        }
      }}
      onMouseUp={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = "scale(1)";
        }
      }}
    >
      {children}
    </button>
  );
};

/**
 * 自定义滚动条样式
 */
export const panelScrollbarStyles = `
  .custom-scrollbar::-webkit-scrollbar {
    width: 8px;
  }
  .custom-scrollbar::-webkit-scrollbar-track {
    background: transparent;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.15);
    border-radius: 4px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: rgba(0, 0, 0, 0.25);
  }
`;
