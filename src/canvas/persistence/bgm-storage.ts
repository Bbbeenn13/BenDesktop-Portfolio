import { defaultBgmTracks } from "@/lib/default-bgm-tracks";

export interface BgmTrack {
  id: string;
  name: string;
  src: string;
  type: string;
  addedAt: number;
}

const DB_NAME = "portfolio-bgm-db";
const DB_VERSION = 1;
const STORE_NAME = "bgm-tracks";
const PRIMARY_KEY = "tracks";
const FILE_EXTENSION_REGEX = /\.[^.]+$/;
const isPersistedBrowserAsset = (track: BgmTrack) => track.src.startsWith("data:");

const hasIndexedDb = () =>
  typeof window !== "undefined" && "indexedDB" in window;

export const fileToBgmTrack = (file: File): Promise<BgmTrack> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Could not read audio file"));
        return;
      }

      resolve({
        addedAt: Date.now(),
        id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
        name: file.name.replace(FILE_EXTENSION_REGEX, ""),
        src: reader.result,
        type: file.type,
      });
    };

    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const openDb = (): Promise<IDBDatabase | null> => {
  if (!hasIndexedDb()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
};

export const loadBgmTracks = async (): Promise<BgmTrack[]> => {
  const db = await openDb();
  if (!db) {
    return defaultBgmTracks;
  }

  const result = await new Promise<unknown>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(PRIMARY_KEY);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db.close();

  const storedTracks = Array.isArray(result) ? (result as BgmTrack[]) : [];
  if (storedTracks.some(isPersistedBrowserAsset)) {
    await saveBgmTracks(defaultBgmTracks);
    return defaultBgmTracks;
  }

  return storedTracks.length > 0 ? storedTracks : defaultBgmTracks;
};

export const saveBgmTracks = async (tracks: BgmTrack[]): Promise<void> => {
  const db = await openDb();
  if (!db) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(tracks, PRIMARY_KEY);

    request.onerror = () => reject(request.error);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
};
