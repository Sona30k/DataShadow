import { validEncryptedRecord, type EncryptedWorkspace } from "./encryption";
export const WORKSPACE_DB = "datashadow-encrypted-workspace-v1";
async function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(WORKSPACE_DB, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("encrypted");
    request.onerror = () => reject(Error("Local storage unavailable."));
    request.onblocked = () =>
      reject(Error("Close other workspace tabs and retry."));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}
async function transaction(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
) {
  const db = await open();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction("encrypted", mode);
      const request = action(tx.objectStore("encrypted"));
      let result: unknown;
      request.onsuccess = () => {
        result = request.result;
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(Error("Local storage operation failed."));
      tx.onabort = () => reject(Error("Local storage operation cancelled."));
    });
  } finally {
    db.close();
  }
}
export const encryptedWorkspaceStore = {
  async read() {
    const value = await transaction("readonly", (store) =>
      store.get("workspace"),
    );
    if (value === undefined) return null;
    if (!validEncryptedRecord(value))
      throw Error("Saved workspace format is unsupported.");
    return value;
  },
  async save(record: EncryptedWorkspace) {
    if (!validEncryptedRecord(record))
      throw Error("Only encrypted workspace records may be saved.");
    await transaction("readwrite", (store) => store.put(record, "workspace"));
  },
  async delete() {
    await transaction("readwrite", (store) => store.delete("workspace"));
  },
};
