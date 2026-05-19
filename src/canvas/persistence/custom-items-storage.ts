import type { CanvasItem } from "@/canvas/types/canvas";

const DB_NAME = "canvas-storage-db";
const DB_VERSION = 1;
const STORE_NAME = "custom-items";
const PRIMARY_KEY = "items";

const hasIndexedDb = () =>
  typeof window !== "undefined" && "indexedDB" in window;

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

export const saveCustomItemsToIndexedDb = async (
  customItems: CanvasItem[]
): Promise<void> => {
  const db = await openDb();
  if (!db) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    const request = store.put(customItems, PRIMARY_KEY);
    request.onerror = () => reject(request.error);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
};

export const loadCustomItemsFromIndexedDb = async (): Promise<CanvasItem[]> => {
  const db = await openDb();
  if (!db) {
    return [];
  }

  const result = await new Promise<unknown>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(PRIMARY_KEY);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db.close();

  return Array.isArray(result) ? (result as CanvasItem[]) : [];
};

export const clearCustomItemsFromIndexedDb = async (): Promise<void> => {
  const db = await openDb();
  if (!db) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(PRIMARY_KEY);

    request.onerror = () => reject(request.error);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
};
