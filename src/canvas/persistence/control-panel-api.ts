import {
  loadPanelPersistence,
  savePanelPersistence,
} from "@/canvas/persistence/persistence-store";

export interface PositionPayload {
  x: number;
  y: number;
}

export interface CoverConfigPayload {
  borderRadius: number;
  imageScale: number;
  shadowIntensity: number;
}

export interface ProjectConfigPayload {
  borderWidth: number;
  borderRadius: number;
  expandedShadowIntensity: number;
  collapsedShadowIntensity: number;
}

export interface SavePanelConfigRequest {
  positions?: Record<string, PositionPayload>;
  viewportScale?: number;
  coverConfig?: CoverConfigPayload;
  projectConfig?: ProjectConfigPayload;
}

export interface SavePanelConfigResponse {
  success: boolean;
  message: string;
  results: string[];
  errors: string[];
  savedViewportScale: number | null;
}

const LEGACY_PANEL_CONFIG_STORAGE_KEY = "panel-config-v1";
const PANEL_PERSISTENCE_VERSION = "2026-05-04-panel-config-v2";

interface PanelConfigPersistenceData extends SavePanelConfigRequest {
  updatedAt: number;
  persistenceVersion: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const normalizePositions = (
  value: unknown
): Record<string, PositionPayload> | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const output: Record<string, PositionPayload> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isRecord(entry)) {
      continue;
    }
    if (isFiniteNumber(entry.x) && isFiniteNumber(entry.y)) {
      output[key] = { x: entry.x, y: entry.y };
    }
  }

  return Object.keys(output).length > 0 ? output : undefined;
};

const normalizeCoverConfig = (value: unknown): CoverConfigPayload | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  if (
    isFiniteNumber(value.borderRadius) &&
    isFiniteNumber(value.imageScale) &&
    isFiniteNumber(value.shadowIntensity)
  ) {
    return {
      borderRadius: value.borderRadius,
      imageScale: value.imageScale,
      shadowIntensity: value.shadowIntensity,
    };
  }
  return undefined;
};

const normalizeProjectConfig = (
  value: unknown
): ProjectConfigPayload | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  if (
    isFiniteNumber(value.borderWidth) &&
    isFiniteNumber(value.borderRadius) &&
    isFiniteNumber(value.expandedShadowIntensity) &&
    isFiniteNumber(value.collapsedShadowIntensity)
  ) {
    return {
      borderWidth: value.borderWidth,
      borderRadius: value.borderRadius,
      expandedShadowIntensity: value.expandedShadowIntensity,
      collapsedShadowIntensity: value.collapsedShadowIntensity,
    };
  }
  return undefined;
};

const normalizePanelConfigData = (
  value: unknown
): PanelConfigPersistenceData | null => {
  if (!isRecord(value)) {
    return null;
  }

  return {
    positions: normalizePositions(value.positions),
    viewportScale: isFiniteNumber(value.viewportScale)
      ? value.viewportScale
      : undefined,
    coverConfig: normalizeCoverConfig(value.coverConfig),
    projectConfig: normalizeProjectConfig(value.projectConfig),
    updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : 0,
    persistenceVersion:
      typeof value.persistenceVersion === "string"
        ? value.persistenceVersion
        : PANEL_PERSISTENCE_VERSION,
  };
};

const stripPanelMetadata = (
  value: PanelConfigPersistenceData
): Partial<SavePanelConfigRequest> => {
  return {
    positions: value.positions,
    viewportScale: value.viewportScale,
    coverConfig: value.coverConfig,
    projectConfig: value.projectConfig,
  };
};

const getNextUpdatedAt = (existing: PanelConfigPersistenceData | null) => {
  const now = Date.now();
  const prev = existing?.updatedAt ?? 0;
  return now > prev ? now : prev + 1;
};

const writeLegacyPanelConfig = (value: PanelConfigPersistenceData) => {
  try {
    localStorage.setItem(
      LEGACY_PANEL_CONFIG_STORAGE_KEY,
      JSON.stringify(value)
    );
  } catch (error) {
    console.error("Failed to write legacy panel config:", error);
  }
};

const readLegacyPanelConfig = (): PanelConfigPersistenceData | null => {
  try {
    const saved = localStorage.getItem(LEGACY_PANEL_CONFIG_STORAGE_KEY);
    if (!saved) {
      return null;
    }
    return normalizePanelConfigData(JSON.parse(saved));
  } catch {
    return null;
  }
};

export const persistPanelConfigSnapshotSync = (
  payload: SavePanelConfigRequest
) => {
  const existing = readLegacyPanelConfig();
  const mergedData: PanelConfigPersistenceData = {
    ...(existing ? stripPanelMetadata(existing) : {}),
    ...payload,
    updatedAt: getNextUpdatedAt(existing),
    persistenceVersion: PANEL_PERSISTENCE_VERSION,
  };

  writeLegacyPanelConfig(mergedData);
};

export const savePanelConfig = async (
  payload: SavePanelConfigRequest
): Promise<SavePanelConfigResponse> => {
  try {
    const existingData = await loadPanelConfigData();
    const mergedData: PanelConfigPersistenceData = {
      ...(existingData ? stripPanelMetadata(existingData) : {}),
      ...payload,
      updatedAt: getNextUpdatedAt(existingData),
      persistenceVersion: PANEL_PERSISTENCE_VERSION,
    };

    await savePanelPersistence(mergedData);
    writeLegacyPanelConfig(mergedData);

    const results: string[] = [];
    if (payload.positions) {
      results.push(
        `Updated ${Object.keys(payload.positions).length} position(s)`
      );
    }
    if (payload.viewportScale !== undefined) {
      results.push(`Updated viewport scale to ${payload.viewportScale}`);
    }
    if (payload.coverConfig) {
      results.push("Updated cover card config");
    }
    if (payload.projectConfig) {
      results.push("Updated project card config");
    }

    return {
      success: true,
      message: "Configuration saved successfully",
      results,
      errors: [],
      savedViewportScale: payload.viewportScale ?? null,
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Failed to save config",
      results: [],
      errors: [error instanceof Error ? error.message : "Unknown error"],
      savedViewportScale: null,
    };
  }
};

export const loadPanelConfig = async (): Promise<
  Partial<SavePanelConfigRequest>
> => {
  const data = await loadPanelConfigData();
  return data ? stripPanelMetadata(data) : {};
};

/** Load panel config from localStorage first, then fall back to indexedDB. */
async function loadPanelConfigData(): Promise<PanelConfigPersistenceData | null> {
  let indexedData: PanelConfigPersistenceData | null = null;
  try {
    const rawIndexedData = await loadPanelPersistence<unknown>();
    indexedData = normalizePanelConfigData(rawIndexedData);
  } catch (error) {
    console.error("Failed to read panel config from indexedDB:", error);
  }

  const legacyData = readLegacyPanelConfig();

  if (indexedData && legacyData) {
    try {
      await savePanelPersistence(legacyData);
    } catch (error) {
      console.error("Failed to sync legacy panel config to indexedDB:", error);
    }
    return legacyData;
  }

  if (indexedData) {
    writeLegacyPanelConfig(indexedData);
    return indexedData;
  }

  if (!legacyData) {
    return null;
  }

  try {
    await savePanelPersistence(legacyData);
  } catch (error) {
    console.error("Failed to migrate legacy panel config:", error);
  }

  return legacyData;
}
