
import { StudySet, SessionLog } from "../types";

const DB_NAME = "QuizWiseDB";
const STORE_NAME = "study_sets";
const SESSION_STORE = "sessions";
const DB_VERSION = 2;

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SESSION_STORE)) {
        const sessionStore = db.createObjectStore(SESSION_STORE, { keyPath: "id" });
        sessionStore.createIndex("setId", "setId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveSet = async (set: StudySet): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(set);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const saveSession = async (session: SessionLog): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SESSION_STORE, "readwrite");
    const store = transaction.objectStore(SESSION_STORE);
    const request = store.put(session);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getAllSessions = async (): Promise<SessionLog[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SESSION_STORE, "readonly");
    const store = transaction.objectStore(SESSION_STORE);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
};

export const getAllSets = async (): Promise<StudySet[]> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
};

export const getSetById = async (id: string): Promise<StudySet | null> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
};

export const deleteSet = async (id: string): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME, SESSION_STORE], "readwrite");
    
    transaction.objectStore(STORE_NAME).delete(id);
    
    const sessionStore = transaction.objectStore(SESSION_STORE);
    const index = sessionStore.index("setId");
    const request = index.getAllKeys(id);
    
    request.onsuccess = () => {
      request.result.forEach(key => sessionStore.delete(key));
    };

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
};

// Yedekleme İşlemleri
export const exportAllData = async (): Promise<string> => {
  const sets = await getAllSets();
  const sessions = await getAllSessions();
  return JSON.stringify({ sets, sessions, exportedAt: Date.now() }, null, 2);
};

export const importAllData = async (jsonString: string): Promise<void> => {
  try {
    const data = JSON.parse(jsonString);
    if (!data.sets || !Array.isArray(data.sets)) throw new Error("Geçersiz yedek dosyası.");

    const db = await initDB();
    const transaction = db.transaction([STORE_NAME, SESSION_STORE], "readwrite");
    
    const setStore = transaction.objectStore(STORE_NAME);
    data.sets.forEach((set: StudySet) => setStore.put(set));

    if (data.sessions && Array.isArray(data.sessions)) {
      const sessionStore = transaction.objectStore(SESSION_STORE);
      data.sessions.forEach((session: SessionLog) => sessionStore.put(session));
    }

    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (error) {
    console.error("İçe aktarma hatası:", error);
    throw error;
  }
};
