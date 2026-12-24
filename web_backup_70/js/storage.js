export async function derive(pass, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
let revision = 0;
export function setRevision(value) {
  revision = value || 0;
}
export async function save(db, next, secret, salt) {
  let payload = next;
  if (secret) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      secret,
      new TextEncoder().encode(JSON.stringify(next)),
    );
    payload = { iv, data, salt };
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction("store", "readwrite");
    const store = tx.objectStore("store");
    const read = store.get("revision");
    let stale = false;
    read.onsuccess = () => {
      if ((read.result || 0) !== revision) {
        stale = true;
        tx.abort();
        return;
      }
      store.put(payload, "items");
      store.put(revision + 1, "revision");
    };
    tx.oncomplete = () => {
      revision++;
      resolve();
    };
    tx.onabort = () => {
      reject(
        stale
          ? Error("Workspace changed in another tab. Please reload.")
          : tx.error,
      );
    };
  });
}
