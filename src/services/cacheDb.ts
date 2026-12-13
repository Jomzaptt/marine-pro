import { RemoteEnrichment, TaxonNode } from '../types/taxonomy';

const DB_NAME = 'pelagia_naturalist_archive_v1';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('remoteChildren')) {
        db.createObjectStore('remoteChildren', { keyPath: 'parentId' });
      }
      if (!db.objectStoreNames.contains('enrichments')) {
        db.createObjectStore('enrichments', { keyPath: 'taxonId' });
      }
      if (!db.objectStoreNames.contains('aiNotes')) {
        db.createObjectStore('aiNotes', { keyPath: 'taxonId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedRemoteChildren(parentId: string): Promise<TaxonNode[] | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('remoteChildren', 'readonly');
      const req = tx.objectStore('remoteChildren').get(parentId);
      req.onsuccess = () => resolve(req.result?.children || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedRemoteChildren(parentId: string, children: TaxonNode[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('remoteChildren', 'readwrite');
      tx.objectStore('remoteChildren').put({ parentId, children, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function getAllCachedRemoteChildren(): Promise<TaxonNode[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('remoteChildren', 'readonly');
      const req = tx.objectStore('remoteChildren').getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as { children: TaxonNode[] }[];
        resolve(list.flatMap((entry) => entry.children || []));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function getCachedEnrichment(taxonId: string): Promise<RemoteEnrichment | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('enrichments', 'readonly');
      const req = tx.objectStore('enrichments').get(taxonId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedEnrichment(data: RemoteEnrichment): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('enrichments', 'readwrite');
      tx.objectStore('enrichments').put(data);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function getCachedAiNote(taxonId: string): Promise<string | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction('aiNotes', 'readonly');
      const req = tx.objectStore('aiNotes').get(taxonId);
      req.onsuccess = () => resolve(req.result?.content || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedAiNote(taxonId: string, content: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction('aiNotes', 'readwrite');
      tx.objectStore('aiNotes').put({ taxonId, content, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
