/**
 * SnapLex Local Storage Layer
 * - IndexedDB (SnapLexDB) for illustrated scene pages & high-res photos
 * - localStorage for model settings & user preferences
 * - JSON backup export/import for cross-device sync (phone <-> PC)
 */

const DB_NAME = 'SnapLexDB';
const DB_VERSION = 1;
const STORE_PAGES = 'pages';
const SETTINGS_KEY = 'snaplex_settings_v1';

export const DEFAULT_SETTINGS = {
  provider: 'zhipu',
  apiKey: '',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  model: 'glm-4v-flash',
  accent: 'us',       // 'us' | 'uk'
  density: 8,         // 5 | 8 | 12
  showZh: true,
  showGuides: false,  // hide red pins & leader lines by default (clean Apple Photos look)
  tagTheme: 'auto',   // 'auto' | 'plain-light' | 'plain-dark' | 'glass'
  autoExport: false
};

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  return merged;
}

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PAGES)) {
        const store = db.createObjectStore(STORE_PAGES, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function getAllPages() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PAGES, 'readonly');
    const req = tx.objectStore(STORE_PAGES).getAll();
    req.onsuccess = () => {
      const pages = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(pages);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function savePage(page) {
  const db = await openDB();
  const record = {
    ...page,
    updatedAt: Date.now()
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PAGES, 'readwrite');
    tx.objectStore(STORE_PAGES).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePage(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PAGES, 'readwrite');
    tx.objectStore(STORE_PAGES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function bulkPutPages(pages) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PAGES, 'readwrite');
    const store = tx.objectStore(STORE_PAGES);
    for (const p of pages) {
      if (p && p.id && p.imageDataUrl) {
        store.put(p);
      }
    }
    tx.oncomplete = () => resolve(pages.length);
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportBackupJson() {
  const pages = await getAllPages();
  const payload = {
    app: 'SnapLex',
    version: 1,
    exportedAt: new Date().toISOString(),
    pages
  };
  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || !Array.isArray(parsed.pages)) {
    throw new Error('备份文件格式不正确，未找到图鉴页面数据');
  }
  const validPages = parsed.pages.filter((p) => p && p.id && p.imageDataUrl && Array.isArray(p.labels));
  if (validPages.length === 0) {
    throw new Error('备份文件中没有有效的图鉴页面');
  }
  await bulkPutPages(validPages);
  return validPages.length;
}
