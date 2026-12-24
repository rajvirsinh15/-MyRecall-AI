import { derive } from "./storage.js";
export let account = null;
export function headers() {
  return {
    "X-Recall": "1",
    ...(account ? { "X-Workspace": account.owner } : {}),
  };
}
export async function api(name, data) {
  const response = await fetch(
    "/api/" + name,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { ...headers(), "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const body = await response.json();
  if (!response.ok) {
    if (account && [401, 409].includes(response.status)) {
      alert("Session or workspace changed. Reloading the latest data.");
      location.reload();
    }
    const e = Error(body.error || body.detail || "Request failed");
    e.status = response.status;
    throw e;
  }
  return body;
}
export async function saveAccount(next, previous) {
  const byId = new Map(previous.map((m) => [m.id, m]));
  const newIds = new Set(next.map((m) => m.id));
  const upsert = next.filter((m) => m !== byId.get(m.id));
  const remove = previous.filter((m) => !newIds.has(m.id)).map((m) => m.id);
  const reply = await api("workspace", {
    revision: account.revision,
    upsert,
    remove,
  });
  account.revision = reply.revision;
}
export async function vectorScores(pool, data) {
  const parts = new Map();
  const segments = pool.map(({ m }, i) => {
    const part = parts.get(m.id) || 0;
    parts.set(m.id, part + 1);
    return { id: m.id, part, vector: data.vectors[i] };
  });
  return (
    await api("rank", {
      query: data.query,
      segments,
      revision: account.revision,
    })
  ).scores;
}
export async function signIn() {
  try {
    const { items, ...info } = await api("workspace");
    account = info;
    const profile = document.querySelector(".profile");
    profile.innerHTML =
      '<div><strong></strong><small>PostgreSQL</small></div><button id="logout">Sign out</button>';
    profile.querySelector("strong").textContent = info.username;
    document.querySelector("#logout").onclick = async () => {
      await api("logout", {});
      new BroadcastChannel("myrecall-auth").postMessage("signed-out");
      location.reload();
    };
    return items;
  } catch (e) {
    if (e.status !== 401) throw e;
  }
  location.replace("/login");
  return null;
}
export async function browserItems(pass) {
  const db = await new Promise((ok, fail) => {
    const request = indexedDB.open("myrecall", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("store");
    request.onerror = () => fail(Error("Cannot open browser storage."));
    request.onsuccess = () => ok(request.result);
  });
  const payload = await new Promise((ok, fail) => {
    const request = db.transaction("store").objectStore("store").get("items");
    request.onsuccess = () => ok(request.result || []);
    request.onerror = () => fail(Error("Cannot read browser data."));
  });
  db.close();
  if (Array.isArray(payload)) return payload;
  if (!pass) throw Error("Enter the browser storage passphrase first.");
  const key = await derive(pass, payload.salt);
  try {
    return JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: payload.iv },
          key,
          payload.data,
        ),
      ),
    );
  } catch {
    throw Error("Incorrect passphrase or unreadable data.");
  }
}
