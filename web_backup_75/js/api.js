import { headers } from "./workspace.js";
export function looksLikeKey(text) {
  return /\bgsk_[a-zA-Z0-9_-]{12,}/.test(text);
}
export async function request(path, data) {
  if (typeof data === "string" && looksLikeKey(data))
    throw Error("Possible API key detected. Remove it before sending.");
  const r = await fetch("/" + path, {
    method: "POST",
    headers: headers(),
    body: data,
  });
  const j = await r.json();
  if (j.error) throw Error(j.error);
  return j.text;
}
