/**
 * Local Saved Media & Project Vault (IndexedDB).
 * Persists full layered PixlEdit projects + live preview thumbnails right in the browser!
 */

import { DocumentState } from '../types/editor';
import { flattenDocumentToCanvas } from './compositor';
import { deserializePxeString, serializeDocumentToPxeString } from './fileIO';

export interface SavedMediaItem {
  id: string;
  name: string;
  width: number;
  height: number;
  layerCount: number;
  updatedAt: number;
  byteSize: number;
  thumbnailDataUrl: string;
  pxeJson: string;
}

export type SavedMediaSummary = Omit<SavedMediaItem, 'pxeJson'>;

const DB_NAME = 'PixlEditLocalVaultV3';
const STORE_NAME = 'projects';
const DB_VERSION = 1;

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

function makeThumbnail(doc: DocumentState): string {
  const flat = flattenDocumentToCanvas(doc);
  const maxDim = 320;
  const scale = Math.min(1, maxDim / Math.max(flat.width, flat.height));
  const tw = Math.max(1, Math.round(flat.width * scale));
  const th = Math.max(1, Math.round(flat.height * scale));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(flat, 0, 0, tw, th);
  return c.toDataURL('image/png');
}

export async function listSavedMedia(): Promise<SavedMediaSummary[]> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedMediaItem[])
          .map(({ pxeJson: _omit, ...summary }) => summary)
          .sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveDocumentToVault(doc: DocumentState): Promise<SavedMediaSummary> {
  const pxeJson = serializeDocumentToPxeString(doc);
  const thumbnailDataUrl = makeThumbnail(doc);
  const record: SavedMediaItem = {
    id: doc.id,
    name: doc.name,
    width: doc.width,
    height: doc.height,
    layerCount: doc.layers.length,
    updatedAt: Date.now(),
    byteSize: new Blob([pxeJson]).size,
    thumbnailDataUrl,
    pxeJson,
  };
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const { pxeJson: _omit, ...summary } = record;
  return summary;
}

export async function loadDocumentFromVault(id: string): Promise<DocumentState | null> {
  const db = await openVaultDb();
  const item = await new Promise<SavedMediaItem | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result as SavedMediaItem | undefined);
    req.onerror = () => reject(req.error);
  });
  if (!item) return null;
  const doc = await deserializePxeString(item.pxeJson, item.name);
  doc.id = item.id;
  doc.dirty = false;
  return doc;
}

export async function deleteFromVault(id: string): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function duplicateInVault(id: string): Promise<SavedMediaSummary | null> {
  const db = await openVaultDb();
  const item = await new Promise<SavedMediaItem | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result as SavedMediaItem | undefined);
    req.onerror = () => reject(req.error);
  });
  if (!item) return null;
  const copy: SavedMediaItem = {
    ...item,
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${item.name.replace(/\.pxe$/i, '')} Copy.pxe`,
    updatedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(copy);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const { pxeJson: _omit, ...summary } = copy;
  return summary;
}
