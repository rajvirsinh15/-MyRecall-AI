// Dedicated browser worker. Embeddings never leave the device.
importScripts("/ml/ort.wasm.min.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "/ml/";
let vocab, session;
const cache = new Map();
async function init() {
  const tokenizer = await (await fetch("/ml/tokenizer.json")).json();
  vocab = new Map(Object.entries(tokenizer.model.vocab));
  session = await ort.InferenceSession.create("/ml/encoder.onnx", {
    executionProviders: ["wasm"],
  });
}
function encode(text) {
  const words =
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
  const ids = [101];
  for (const word of words) {
    let i = 0,
      parts = [];
    while (i < word.length) {
      let j = Math.min(word.length, i + 100),
        id;
      for (; j > i; j--) {
        id = vocab.get((i ? "##" : "") + word.slice(i, j));
        if (id !== undefined) break;
      }
      if (j === i) {
        parts = [100];
        break;
      }
      parts.push(id);
      i = j;
    }
    ids.push(...parts);
    if (ids.length >= 127) break;
  }
  return [...ids.slice(0, 127), 102];
}
async function embed(texts) {
  const rows = texts.map(encode);
  const n = Math.max(...rows.map((r) => r.length));
  const shape = [rows.length, n];
  function tensor(fn) {
    return new ort.Tensor(
      "int64",
      BigInt64Array.from(
        rows.flatMap((r) =>
          Array.from({ length: n }, (_, i) => BigInt(fn(r, i))),
        ),
      ),
      shape,
    );
  }
  const feed = {
    input_ids: tensor((r, i) => r[i] || 0),
    attention_mask: tensor((r, i) => +(i < r.length)),
    token_type_ids: tensor(() => 0),
  };
  const out = await session.run(
    Object.fromEntries(session.inputNames.map((k) => [k, feed[k]])),
  );
  const raw = out[session.outputNames[0]].data;
  rows.forEach((r, k) => {
    const v = new Float32Array(384);
    for (let i = 0; i < r.length; i++)
      for (let j = 0; j < 384; j++) v[j] += raw[(k * n + i) * 384 + j];
    const norm = Math.hypot(...v) || 1;
    cache.set(
      texts[k],
      v.map((x) => x / norm),
    );
  });
}
self.onmessage = async ({ data }) => {
  try {
    if (!session) await init();
    const { query, lines } = data;
    const keep = new Set([query, ...lines]);
    for (const key of cache.keys()) if (!keep.has(key)) cache.delete(key);
    const pending = [...keep].filter((t) => !cache.has(t));
    for (let i = 0; i < pending.length; i += 6)
      await embed(pending.slice(i, i + 6));
    const q = cache.get(query);
    postMessage({
      ...(data.database
        ? {
            query: Array.from(q),
            vectors: lines.map((t) => Array.from(cache.get(t))),
          }
        : {}),
      scores: lines.map((t) =>
        cache.get(t).reduce((sum, x, i) => sum + x * q[i], 0),
      ),
    });
  } catch (e) {
    console.warn("MiniLM failed", e.name);
    postMessage({ error: true });
  }
};
