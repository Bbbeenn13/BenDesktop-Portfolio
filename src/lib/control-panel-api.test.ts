import { beforeEach, describe, expect, it } from "vitest";
import { clearPanelPersistence } from "@/canvas/persistence/persistence-store";
import {
  loadPanelConfig,
  persistPanelConfigSnapshotSync,
  savePanelConfig,
  type ProjectConfigPayload,
} from "@/canvas/persistence/control-panel-api";

const LEGACY_PANEL_CONFIG_STORAGE_KEY = "panel-config-v1";

const projectConfigA: ProjectConfigPayload = {
  borderWidth: 7,
  borderRadius: 12,
  expandedShadowIntensity: 45,
  collapsedShadowIntensity: 6,
};

const projectConfigB: ProjectConfigPayload = {
  borderWidth: 10,
  borderRadius: 4,
  expandedShadowIntensity: 30,
  collapsedShadowIntensity: 3,
};

describe("control-panel-api persistence", () => {
  beforeEach(async () => {
    localStorage.clear();
    await clearPanelPersistence();
  });

  it("saves and loads project style config", async () => {
    const saveResult = await savePanelConfig({
      projectConfig: projectConfigA,
    });

    expect(saveResult.success).toBe(true);

    const loaded = await loadPanelConfig();
    expect(loaded.projectConfig).toEqual(projectConfigA);
  });

  it("merges subsequent updates without dropping existing fields", async () => {
    await savePanelConfig({
      projectConfig: projectConfigA,
    });

    await savePanelConfig({
      positions: {
        "github-stack": { x: 120, y: 80 },
      },
    });

    const loaded = await loadPanelConfig();
    expect(loaded.projectConfig).toEqual(projectConfigA);
    expect(loaded.positions?.["github-stack"]).toEqual({ x: 120, y: 80 });
  });

  it("migrates legacy localStorage config on first load", async () => {
    localStorage.setItem(
      LEGACY_PANEL_CONFIG_STORAGE_KEY,
      JSON.stringify({
        projectConfig: projectConfigB,
      })
    );

    const loaded = await loadPanelConfig();

    expect(loaded.projectConfig).toEqual(projectConfigB);
    expect(localStorage.getItem(LEGACY_PANEL_CONFIG_STORAGE_KEY)).not.toBeNull();

    const loadedAgain = await loadPanelConfig();
    expect(loadedAgain.projectConfig).toEqual(projectConfigB);
  });

  it("uses newer legacy snapshot when local snapshot is fresher than indexed data", async () => {
    await savePanelConfig({
      projectConfig: projectConfigA,
    });

    persistPanelConfigSnapshotSync({
      projectConfig: projectConfigB,
    });

    const loaded = await loadPanelConfig();
    expect(loaded.projectConfig).toEqual(projectConfigB);
  });
});
