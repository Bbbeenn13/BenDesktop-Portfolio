/**
 * 鑷姩淇濆瓨閰嶇疆鍒颁唬鐮佹枃浠?
 * 缁曡繃 localStorage锛岀洿鎺ユ洿鏂颁唬鐮佷腑鐨勪綅缃厤缃?
 */

import type { Position } from "@/canvas/types/canvas";

export interface PositionConfig {
  id: string;
  x: number;
  y: number;
}

// 闃叉姈瀹氭椂鍣?
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const SAVE_DELAY = 500; // 500ms 闃叉姈

/**
 * 灏嗕綅缃暟鎹繚瀛樺埌浠ｇ爜閰嶇疆
 * 浣跨敤 Vite 鐨?HMR API 鎴?fetch 鍒版湰鍦板紑鍙戞湇鍔″櫒
 */
export const savePositionsToCode = async (
  positions: PositionConfig[]
): Promise<{ success: boolean; message: string }> => {
  try {
    // 鐢熸垚 TypeScript 浠ｇ爜鏍煎紡鐨勪綅缃厤缃?
    const positionsCode = positions
      .map(
        (p) =>
          `  "${p.id}": {
    position: { x: ${Math.round(p.x)}, y: ${Math.round(p.y)} }
  }`
      )
      .join(",\n");

    const fullCode = `// Auto-generated positions from canvas\nexport const CANVAS_POSITIONS = {\n${positionsCode}\n};\n`;

    // 灏濊瘯閫氳繃 Vite 鐨勫鎴风 HMR 鍙戦€佺粰鏈嶅姟鍣?
    // 鎴栬€呬繚瀛樺埌 localStorage 鐒跺悗瑙﹀彂涓嬭浇锛堜綔涓哄閫夛級
    if (import.meta.hot) {
      import.meta.hot.send("canvas-positions-update", {
        positions: positions.map((p) => ({
          id: p.id,
          x: Math.round(p.x),
          y: Math.round(p.y),
        })),
        code: fullCode,
      });
    }

    // 鍚屾椂灏濊瘯閫氳繃 fetch 鍙戦€佸埌鏈湴 API锛堝鏋滃瓨鍦級
    try {
      const response = await fetch("/__api/save-positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ positions }),
      });

      if (response.ok) {
        return { success: true, message: "Positions saved to code" };
      }
    } catch {
      // API 涓嶅瓨鍦紝浣跨敤 localStorage 浣滀负闄嶇骇鏂规
    }

    // 闄嶇骇锛氫繚瀛樺埌 localStorage锛屽苟鏍囪涓?寰呭啓鍏ヤ唬鐮?
    localStorage.setItem(
      "canvas-positions-auto",
      JSON.stringify({
        timestamp: Date.now(),
        positions,
        code: fullCode,
      })
    );

    return {
      success: true,
      message: "Positions saved (auto-write to code pending)",
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Save failed",
    };
  }
};

/**
 * 闃叉姈淇濆瓨浣嶇疆
 */
export const debouncedSavePositions = (
  positions: Map<string, Position>
): void => {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }

  saveTimer = setTimeout(() => {
    const positionArray: PositionConfig[] = [];
    for (const [id, pos] of positions.entries()) {
      positionArray.push({ id, x: pos.x, y: pos.y });
    }

    if (positionArray.length > 0) {
      savePositionsToCode(positionArray).catch(console.error);
    }
  }, SAVE_DELAY);
};

/**
 * 绔嬪嵆淇濆瓨浣嶇疆锛堟棤闃叉姈锛?
 */
export const immediateSavePositions = async (
  positions: Map<string, Position>
): Promise<void> => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }

  const positionArray: PositionConfig[] = [];
  for (const [id, pos] of positions.entries()) {
    positionArray.push({ id, x: pos.x, y: pos.y });
  }

  if (positionArray.length > 0) {
    await savePositionsToCode(positionArray);
  }
};
