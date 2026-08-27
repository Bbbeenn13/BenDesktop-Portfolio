import fs from "node:fs";
import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type JsonObject = Record<string, unknown>;

const setCorsHeaders = (res: ServerResponse<IncomingMessage>) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
};

const sendJson = (
  res: ServerResponse<IncomingMessage>,
  statusCode: number,
  payload: JsonObject
) => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
};

const readRequestBody = async (req: IncomingMessage): Promise<string> =>
  new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });

const ensurePostOrOptions = (
  req: IncomingMessage,
  res: ServerResponse<IncomingMessage>
): boolean => {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return false;
  }

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end("Method not allowed");
    return false;
  }

  return true;
};

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null;

const roundToInt = (value: number) => Math.round(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const POSITION_FILE_MAP: Record<string, string> = {
  "github-stack": "src/domain/experiences/companies/github.ts",
  "wealthsimple-stack": "src/domain/experiences/companies/wealthsimple.ts",
  "mintlify-stack": "src/domain/experiences/companies/mintlify.ts",
  "rbc-stack": "src/domain/experiences/companies/rbc.ts",
  "mosaic-stack": "src/domain/experiences/companies/mosaic.ts",
  "resume-item": "src/domain/items/personal/resume.ts",
  "about-item": "src/domain/items/personal/about.ts",
  "macbook-item": "src/domain/items/gadgets/macbook.ts",
  "swag-stack": "src/domain/items/collections/swag.ts",
  "exposition-item": "src/domain/experiences/showcase/exposition.ts",
  "prop-display-item": "src/domain/experiences/showcase/prop-display.ts",
  "rendering-item": "src/domain/experiences/showcase/rendering.ts",
  "retail-design-item": "src/domain/experiences/showcase/retail-design.ts",
};

const POSITION_REGEX = /position:\s*\{\s*x:\s*(-?\d+),\s*y:\s*(-?\d+)\s*\}/;

interface SavePositionsResult {
  successCount: number;
  results: string[];
  errors: string[];
  savedViewportScale: number | null;
}

const saveViewportScaleToFile = (viewportScale: number) => {
  const viewportConfigPath = path.resolve(
    __dirname,
    "src/domain/canvas/default-viewport.ts"
  );
  fs.mkdirSync(path.dirname(viewportConfigPath), { recursive: true });

  const viewportConfigContent = `/**
 * Default canvas viewport settings.
 * This file can be updated by the in-app position panel API.
 */
export const DEFAULT_CANVAS_VIEWPORT_SCALE = ${viewportScale};
`;

  fs.writeFileSync(viewportConfigPath, viewportConfigContent, "utf-8");
};

const savePositionsToFiles = (
  positionsInput: JsonObject,
  viewportScale: number | null
): SavePositionsResult => {
  const results: string[] = [];
  const errors: string[] = [];
  let successCount = 0;
  let savedViewportScale: number | null = null;

  if (viewportScale !== null) {
    saveViewportScaleToFile(viewportScale);
    savedViewportScale = viewportScale;
    results.push(
      `viewport-scale -> src/domain/canvas/default-viewport.ts (${viewportScale})`
    );
  }

  for (const [id, value] of Object.entries(positionsInput)) {
    const filePath = POSITION_FILE_MAP[id];
    if (!filePath) {
      errors.push(`Unknown component id: ${id}`);
      continue;
    }

    if (!isJsonObject(value)) {
      errors.push(`Invalid position payload for id: ${id}`);
      continue;
    }

    const rawX = value.x;
    const rawY = value.y;
    if (!(isFiniteNumber(rawX) && isFiniteNumber(rawY))) {
      errors.push(`Position must include numeric x/y for id: ${id}`);
      continue;
    }

    const fullPath = path.resolve(__dirname, filePath);
    if (!fs.existsSync(fullPath)) {
      errors.push(`File does not exist: ${filePath}`);
      continue;
    }

    const content = fs.readFileSync(fullPath, "utf-8");
    const newContent = content.replace(
      POSITION_REGEX,
      `position: { x: ${roundToInt(rawX)}, y: ${roundToInt(rawY)} }`
    );

    if (content === newContent) {
      errors.push(`Position pattern not found in file for id: ${id}`);
      continue;
    }

    fs.writeFileSync(fullPath, newContent, "utf-8");
    successCount += 1;
    results.push(`${id} -> ${filePath}`);
  }

  return {
    successCount,
    results,
    errors,
    savedViewportScale,
  };
};

const handleSavePositions = async (
  req: IncomingMessage,
  res: ServerResponse<IncomingMessage>
) => {
  if (!ensurePostOrOptions(req, res)) {
    return;
  }

  try {
    const body = await readRequestBody(req);
    const data = JSON.parse(body) as JsonObject;

    const positionsInput = isJsonObject(data.positions) ? data.positions : {};
    const viewportScaleRaw = data.viewportScale;
    const viewportScale =
      typeof viewportScaleRaw === "number" && Number.isFinite(viewportScaleRaw)
        ? Math.round(viewportScaleRaw * 1000) / 1000
        : null;

    const { successCount, results, errors, savedViewportScale } =
      savePositionsToFiles(positionsInput, viewportScale);

    sendJson(res, 200, {
      success: successCount > 0 || savedViewportScale !== null,
      message: `Updated ${successCount} component position(s)`,
      results,
      errors,
      savedViewportScale,
    });
  } catch (error) {
    sendJson(res, 500, {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

const handleSavePanelConfig = async (
  req: IncomingMessage,
  res: ServerResponse<IncomingMessage>
) => {
  if (!ensurePostOrOptions(req, res)) {
    return;
  }

  try {
    const body = await readRequestBody(req);
    const data = JSON.parse(body) as JsonObject;

    const results: string[] = [];
    const errors: string[] = [];
    let operationCount = 0;
    let savedViewportScale: number | null = null;

    if (data.positions !== undefined || data.viewportScale !== undefined) {
      const positionsInput = isJsonObject(data.positions) ? data.positions : {};
      if (data.positions !== undefined && !isJsonObject(data.positions)) {
        errors.push("Invalid positions payload");
      }

      const viewportScaleRaw = data.viewportScale;
      const viewportScale =
        isFiniteNumber(viewportScaleRaw) && Number.isFinite(viewportScaleRaw)
          ? Math.round(viewportScaleRaw * 1000) / 1000
          : null;

      if (
        data.viewportScale !== undefined &&
        !(isFiniteNumber(viewportScaleRaw) && Number.isFinite(viewportScaleRaw))
      ) {
        errors.push("Invalid viewportScale payload");
      }

      const positionSaveResult = savePositionsToFiles(
        positionsInput,
        viewportScale
      );
      results.push(...positionSaveResult.results);
      errors.push(...positionSaveResult.errors);
      operationCount += positionSaveResult.successCount;
      if (positionSaveResult.savedViewportScale !== null) {
        savedViewportScale = positionSaveResult.savedViewportScale;
        operationCount += 1;
      }
    }

    sendJson(res, 200, {
      success: operationCount > 0,
      message:
        operationCount > 0
          ? `Applied ${operationCount} update(s)`
          : "No updates applied",
      results,
      errors,
      savedViewportScale,
    });
  } catch (error) {
    sendJson(res, 500, {
      success: false,
      message: error instanceof Error ? error.message : "Unknown error",
      results: [],
      errors: [],
      savedViewportScale: null,
    });
  }
};

interface ExportBrowserLayoutPayload {
  items: unknown[];
  viewportState?: unknown;
  maxZIndex?: unknown;
  bgmTracks?: unknown[];
}

interface AssetImport {
  name: string;
  filePath: string;
}

const DATA_URL_REGEX = /^data:([^;,]+)(?:;[^,]*)?,(.*)$/;
const SOURCE_ASSET_PREFIX = "/src/";
const SOLIDIFIED_ASSET_ROOT = path.resolve(
  __dirname,
  "src/assets/static/solidified-browser-layout"
);
const SOLIDIFIED_DATA_FILE = path.resolve(
  __dirname,
  "src/scenes/data/solidified-browser-layout.ts"
);
const DEFAULT_BGM_FILE = path.resolve(
  __dirname,
  "src/lib/default-bgm-tracks.ts"
);

const MIME_EXTENSION_MAP: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
};

const stringifyForTs = (value: unknown) =>
  JSON.stringify(value, null, 2)
    .replace(/"__ASSET_IMPORT_([A-Za-z0-9_]+)__"/g, "$1")
    // Un-quote keys so `kind: "projectstack"` keeps its literal type instead
    // of widening to string (CanvasItem's discriminated union requires it).
    .replace(/^(\s+)"([A-Za-z0-9_]+)":/g, '$1$2:');

const sanitizeSlug = (value: string, fallback: string) => {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || fallback;
};

const getExtensionFromMime = (mimeType: string, fallback: string) =>
  MIME_EXTENSION_MAP[mimeType.toLowerCase()] ?? fallback;

const parseDataUrl = (value: string) => {
  const match = DATA_URL_REGEX.exec(value);
  if (!match) {
    return null;
  }

  return {
    buffer: Buffer.from(match[2], "base64"),
    mimeType: match[1],
  };
};

const toImportPath = (fromFile: string, assetFile: string) => {
  const relativePath = path.relative(path.dirname(fromFile), assetFile);
  const normalized = relativePath.split(path.sep).join("/");
  return normalized.startsWith(".") ? normalized : `./${normalized}`;
};

const sourceUrlToFilePath = (value: string) => {
  const cleanValue = value.split("?")[0];
  if (!cleanValue.startsWith(SOURCE_ASSET_PREFIX)) {
    return null;
  }

  const relativePath = cleanValue.slice(1);
  const filePath = path.resolve(__dirname, relativePath);
  return fs.existsSync(filePath) ? filePath : null;
};

const createAssetRegistry = (targetFile: string) => {
  const imports = new Map<string, AssetImport>();

  const registerFile = (filePath: string) => {
    const normalizedPath = path.normalize(filePath);
    const existing = imports.get(normalizedPath);
    if (existing) {
      return existing.name;
    }

    const name = `asset${imports.size + 1}`;
    imports.set(normalizedPath, { filePath: normalizedPath, name });
    return name;
  };

  const getImportLines = () =>
    Array.from(imports.values())
      .map(
        (asset) =>
          `import ${asset.name} from "${toImportPath(targetFile, asset.filePath)}";`
      )
      .join("\n");

  return { getImportLines, registerFile };
};

const resolveAssetSrc = (
  src: unknown,
  context: {
    fallbackExt: string;
    folder: string;
    indexLabel: string;
    registerFile: (filePath: string) => string;
  }
) => {
  if (typeof src !== "string" || src.length === 0) {
    return src;
  }

  const sourceFilePath = sourceUrlToFilePath(src);
  if (sourceFilePath) {
    return `__ASSET_IMPORT_${context.registerFile(sourceFilePath)}__`;
  }

  const parsedDataUrl = parseDataUrl(src);
  if (!parsedDataUrl) {
    return src;
  }

  const extension = getExtensionFromMime(
    parsedDataUrl.mimeType,
    context.fallbackExt
  );
  const hash = crypto
    .createHash("sha1")
    .update(parsedDataUrl.buffer)
    .digest("hex")
    .slice(0, 10);
  const filename = `${context.indexLabel}-${hash}.${extension}`;
  const outputDir = path.join(SOLIDIFIED_ASSET_ROOT, context.folder);
  const outputPath = path.join(outputDir, filename);

  fs.mkdirSync(outputDir, { recursive: true });
  if (!fs.existsSync(outputPath)) {
    fs.writeFileSync(outputPath, parsedDataUrl.buffer);
  }

  return `__ASSET_IMPORT_${context.registerFile(outputPath)}__`;
};

const getStackSlug = (item: JsonObject) => {
  const title = typeof item.title === "string" ? item.title : "";
  const cover = isJsonObject(item.cover) ? item.cover : {};
  const content = isJsonObject(cover.content) ? cover.content : {};
  const company = typeof content.company === "string" ? content.company : "";
  const fallback = typeof item.id === "string" ? item.id : "stack";

  return sanitizeSlug(title || company || fallback, "stack");
};

const normalizeCanvasItemsForExport = (
  items: unknown[],
  registerFile: (filePath: string) => string
) =>
  items.map((item, itemIndex) => {
    if (!isJsonObject(item)) {
      return item;
    }

    const normalizedItem = structuredClone(item) as JsonObject;
    const itemId =
      typeof normalizedItem.id === "string" ? normalizedItem.id : "";

    if (normalizedItem.kind === "projectstack") {
      const slug = getStackSlug(normalizedItem);
      const cover = isJsonObject(normalizedItem.cover)
        ? (normalizedItem.cover as JsonObject)
        : null;
      const coverContent =
        cover && isJsonObject(cover.content)
          ? (cover.content as JsonObject)
          : null;
      if (coverContent) {
        coverContent.image = resolveAssetSrc(coverContent.image, {
          fallbackExt: "webp",
          folder: `case-studies/${slug}`,
          indexLabel: "cover",
          registerFile,
        });
      }

      if (Array.isArray(normalizedItem.stack)) {
        normalizedItem.stack = normalizedItem.stack.map((card, cardIndex) => {
          if (!isJsonObject(card)) {
            return card;
          }
          const normalizedCard = structuredClone(card) as JsonObject;
          const content = isJsonObject(normalizedCard.content)
            ? (normalizedCard.content as JsonObject)
            : null;
          if (content) {
            const cardSlug = sanitizeSlug(
              typeof content.title === "string" ? content.title : "",
              `item-${cardIndex + 1}`
            );
            content.image = resolveAssetSrc(content.image, {
              fallbackExt: "webp",
              folder: `case-studies/${slug}`,
              indexLabel: `${String(cardIndex + 1).padStart(2, "0")}-${cardSlug}`,
              registerFile,
            });
          }
          return normalizedCard;
        });
      }
    }

    if (normalizedItem.kind === "swagstack") {
      const slug = getStackSlug(normalizedItem);
      const cover = isJsonObject(normalizedItem.cover)
        ? (normalizedItem.cover as JsonObject)
        : null;
      const coverContent =
        cover && isJsonObject(cover.content)
          ? (cover.content as JsonObject)
          : null;
      if (coverContent) {
        coverContent.image = resolveAssetSrc(coverContent.image, {
          fallbackExt: "webp",
          folder: `swag/${slug}`,
          indexLabel: "cover",
          registerFile,
        });
      }

      if (Array.isArray(normalizedItem.swags)) {
        normalizedItem.swags = normalizedItem.swags.map((swag, swagIndex) => {
          if (!isJsonObject(swag)) {
            return swag;
          }
          const normalizedSwag = structuredClone(swag) as JsonObject;
          const swagSlug = sanitizeSlug(
            typeof normalizedSwag.label === "string"
              ? normalizedSwag.label
              : "",
            `swag-${swagIndex + 1}`
          );
          normalizedSwag.src = resolveAssetSrc(normalizedSwag.src, {
            fallbackExt: "webp",
            folder: `swag/${slug}`,
            indexLabel: `${String(swagIndex + 1).padStart(2, "0")}-${swagSlug}`,
            registerFile,
          });
          return normalizedSwag;
        });
      }
    }

    if (normalizedItem.kind === "singleitem") {
      const card = isJsonObject(normalizedItem.card)
        ? (normalizedItem.card as JsonObject)
        : null;
      const itemSlug = sanitizeSlug(itemId, `single-item-${itemIndex + 1}`);
      if (card && typeof card.src === "string") {
        card.src = resolveAssetSrc(card.src, {
          fallbackExt: card.kind === "video" ? "mp4" : "webp",
          folder: "single-items",
          indexLabel: itemSlug,
          registerFile,
        });
      }
    }

    return normalizedItem;
  });

const writeSolidifiedBrowserLayout = (
  items: unknown[],
  viewportState: unknown,
  maxZIndex: unknown
) => {
  const registry = createAssetRegistry(SOLIDIFIED_DATA_FILE);
  const normalizedItems = normalizeCanvasItemsForExport(
    items,
    registry.registerFile
  );
  const normalizedViewportState = isJsonObject(viewportState)
    ? viewportState
    : { positionX: 0, positionY: 0, scale: 1 };
  const normalizedMaxZIndex = isFiniteNumber(maxZIndex)
    ? maxZIndex
    : items.length;
  const importLines = registry.getImportLines();
  const content = `${importLines ? `${importLines}\n` : ""}import type { CanvasItem, ViewportState } from "@/canvas/types/canvas";

export const solidifiedBrowserItems = ${stringifyForTs(normalizedItems)} satisfies CanvasItem[];

export const solidifiedBrowserViewport = ${stringifyForTs(normalizedViewportState)} satisfies ViewportState;

export const solidifiedBrowserMaxZIndex = ${normalizedMaxZIndex};
`;

  fs.mkdirSync(path.dirname(SOLIDIFIED_DATA_FILE), { recursive: true });
  fs.writeFileSync(SOLIDIFIED_DATA_FILE, content, "utf-8");
};

const writeDefaultBgmTracks = (tracks: unknown[]) => {
  const registry = createAssetRegistry(DEFAULT_BGM_FILE);
  const normalizedTracks = tracks.map((track, trackIndex) => {
    if (!isJsonObject(track)) {
      return track;
    }

    const normalizedTrack = structuredClone(track) as JsonObject;
    const name =
      typeof normalizedTrack.name === "string" ? normalizedTrack.name : "";
    const slug = sanitizeSlug(name, `track-${trackIndex + 1}`);
    normalizedTrack.src = resolveAssetSrc(normalizedTrack.src, {
      fallbackExt: "mp3",
      folder: "audio",
      indexLabel: `${String(trackIndex + 1).padStart(2, "0")}-${slug}`,
      registerFile: registry.registerFile,
    });
    return normalizedTrack;
  });

  const importLines = registry.getImportLines();
  const content = `${importLines ? `${importLines}\n` : ""}import type { BgmTrack } from "@/canvas/persistence/bgm-storage";

export const defaultBgmTracks = ${stringifyForTs(normalizedTracks)} satisfies BgmTrack[];
`;

  fs.writeFileSync(DEFAULT_BGM_FILE, content, "utf-8");
};

const handleExportBrowserLayout = async (
  req: IncomingMessage,
  res: ServerResponse<IncomingMessage>
) => {
  if (!ensurePostOrOptions(req, res)) {
    return;
  }

  try {
    const body = await readRequestBody(req);
    const payload = JSON.parse(body) as ExportBrowserLayoutPayload;
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      sendJson(res, 400, {
        success: false,
        error: "No canvas items to export",
      });
      return;
    }

    writeSolidifiedBrowserLayout(
      items,
      payload.viewportState,
      payload.maxZIndex
    );

    if (Array.isArray(payload.bgmTracks)) {
      writeDefaultBgmTracks(payload.bgmTracks);
    }

    sendJson(res, 200, {
      success: true,
      message: `Exported ${items.length} canvas item(s) to source`,
      results: [
        "src/scenes/data/solidified-browser-layout.ts",
        "src/lib/default-bgm-tracks.ts",
        "src/assets/static/solidified-browser-layout/",
      ],
    });
  } catch (error) {
    sendJson(res, 500, {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

const runApiHandler = (
  handler: (
    req: IncomingMessage,
    res: ServerResponse<IncomingMessage>
  ) => Promise<void>,
  req: IncomingMessage,
  res: ServerResponse<IncomingMessage>
) => {
  handler(req, res).catch((error) => {
    if (res.writableEnded) {
      return;
    }

    sendJson(res, 500, {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  });
};

function apiPlugin(): Plugin {
  return {
    name: "api-handler",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const requestPath = req.url?.split("?")[0];

        if (requestPath === "/api/panel-config") {
          runApiHandler(handleSavePanelConfig, req, res);
          return;
        }

        if (requestPath === "/api/export-browser-layout") {
          runApiHandler(handleExportBrowserLayout, req, res);
          return;
        }

        if (requestPath === "/api/save-positions") {
          runApiHandler(handleSavePositions, req, res);
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: ["babel-plugin-react-compiler"],
      },
    }),
    tailwindcss(),
    apiPlugin(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5176,
    strictPort: true,
    open: "http://localhost:5176/",
  },
  build: {
    rollupOptions: {
      output: {
        advancedChunks: {
          groups: [
            {
              name: "framer-motion",
              test: /framer-motion/,
            },
            {
              name: "react-zoom-pan-pinch",
              test: /react-zoom-pan-pinch/,
            },
            {
              name: "vendor",
              test: /react|react-dom|jotai/,
            },
          ],
        },
      },
    },
  },
});
