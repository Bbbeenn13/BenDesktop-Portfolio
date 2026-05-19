const DB_NAME = "portfolio-persistence-db";
const DB_VERSION = 1;
const STORE_NAME = "kv";
const FALLBACK_PREFIX = "persistence-store::";

const CANVAS_STATE_KEY = "canvas-state-v2";
const PANEL_CONFIG_KEY = "panel-config-v2";

interface PersistedEntry<T> {
  key: string;
  value: T;
  updatedAt: number;
}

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
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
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

const getFallbackKey = (key: string) => `${FALLBACK_PREFIX}${key}`;

const readFallbackValue = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(getFallbackKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

const writeFallbackValue = <T>(key: string, value: T) => {
  try {
    localStorage.setItem(getFallbackKey(key), JSON.stringify(value));
  } catch (error) {
    console.error("Failed to write fallback persistence value:", error);
  }
};

const removeFallbackValue = (key: string) => {
  try {
    localStorage.removeItem(getFallbackKey(key));
  } catch (error) {
    console.error("Failed to clear fallback persistence value:", error);
  }
};

const readValue = async <T>(key: string): Promise<T | null> => {
  const db = await openDb();
  if (!db) {
    return readFallbackValue<T>(key);
  }

  const result = await new Promise<unknown>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  db.close();

  const record = result as PersistedEntry<T> | undefined;
  return record?.value ?? null;
};

const writeValue = async <T>(key: string, value: T): Promise<void> => {
  const db = await openDb();
  if (!db) {
    writeFallbackValue(key, value);
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put({
      key,
      value,
      updatedAt: Date.now(),
    } satisfies PersistedEntry<T>);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
};

const removeValue = async (key: string): Promise<void> => {
  const db = await openDb();
  if (!db) {
    removeFallbackValue(key);
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(key);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });

  db.close();
};

export const loadCanvasPersistence = <T>(): Promise<T | null> => {
  return readValue<T>(CANVAS_STATE_KEY);
};

export const saveCanvasPersistence = async <T>(value: T): Promise<void> => {
  await writeValue(CANVAS_STATE_KEY, value);
};

export const clearCanvasPersistence = async (): Promise<void> => {
  await removeValue(CANVAS_STATE_KEY);
};

export const loadPanelPersistence = <T>(): Promise<T | null> => {
  return readValue<T>(PANEL_CONFIG_KEY);
};

export const savePanelPersistence = async <T>(value: T): Promise<void> => {
  await writeValue(PANEL_CONFIG_KEY, value);
};

export const clearPanelPersistence = async (): Promise<void> => {
  await removeValue(PANEL_CONFIG_KEY);
};
