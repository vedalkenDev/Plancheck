import type { DrawingExtract } from "./pdf/types";
import type { Snapshot } from "./revisions";

export type Entry = Snapshot & {
  id: string;
  previousId?: string;
  saved: number;
  done: Record<string, boolean>;
};
export type Drawing = { pdfBytes: ArrayBuffer; extract: DrawingExtract };

async function transaction<T>(email: string, mode: IDBTransactionMode, run: (entries: IDBObjectStore, files: IDBObjectStore) => () => T) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(`plancheck-v1-${email}`, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore("entries", { keyPath: "id" });
      open.result.createObjectStore("files");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(["entries", "files"], mode);
      tx.onabort = () => reject(tx.error);
      try {
        const read = run(tx.objectStore("entries"), tx.objectStore("files"));
        tx.oncomplete = () => resolve(read());
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export type HistoryItem = Pick<Entry, "id" | "previousId" | "saved" | "sheets"> & {
  label: string;
  failures: number;
};

export function listHistory(email: string) {
  return transaction(email, "readonly", entries => {
    const request = entries.getAll();
    return () => (request.result as Entry[]).map(({ id, previousId, saved, sheets, audit }): HistoryItem => ({
      id, previousId, saved, sheets, label: audit.label, failures: audit.failed.length,
    })).sort((a, b) => b.saved - a.saved);
  });
}

export function readDrawing(email: string, item: HistoryItem) {
  return transaction(email, "readonly", (entries, files) => {
    const request = files.get(item.id);
    const current = entries.get(item.id);
    const parent = item.previousId ? entries.get(item.previousId) : undefined;
    return () => ({
      drawing: request.result as Drawing | undefined,
      entry: current.result as Entry | undefined,
      previous: parent?.result as Entry | undefined,
    });
  });
}

export function saveDrawing(email: string, entry: Entry, drawing: Drawing) {
  return transaction(email, "readwrite", (entries, files) => {
    entries.add(entry);
    files.add(drawing, entry.id);
    return () => undefined;
  });
}

export function updateProgress(email: string, entry: Entry) {
  return transaction(email, "readwrite", entries => {
    const request = entries.getKey(entry.id);
    request.onsuccess = () => {
      if (request.result) entries.put(entry);
    };
    return () => Boolean(request.result);
  });
}

export function deleteDrawing(email: string, id: string) {
  return transaction(email, "readwrite", (entries, files) => {
    entries.delete(id);
    files.delete(id);
    return () => undefined;
  });
}
