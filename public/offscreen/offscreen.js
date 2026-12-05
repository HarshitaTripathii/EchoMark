// ─────────────────────────────────────────────────────────────
// THE AI ROOM — runs inside Chrome's offscreen document.
// (A hidden page the extension owns; the user never sees it.)
//
// Road 3 of the waterfall lives here: MEANING.
// The model (MiniLM) turns any text into a "meaning coordinate" —
// a list of 384 numbers. Texts about the same subject land close
// together, even when they share zero words. That is how an EC2
// post finds your AWS saves with no dictionary at all.
//
// NOTE: this file is PLAIN JAVASCRIPT on purpose — it ships as-is
// (no compiler step). No TypeScript labels allowed here!
//
// Everything is local: the library, the engines, the model file.
// Nothing ever goes to the internet.
// ─────────────────────────────────────────────────────────────

import { pipeline, env } from "./vendor/transformers.min.js";

// fully offline, forever: local files only
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = "/models/"; // our packaged model folder
env.backends.onnx.wasm.wasmPaths = "/offscreen/ort/"; // our packaged engines

let modelPromise = null;

async function getModel() {
  if (!modelPromise) {
    // "minilm" + localModelPath → chrome-extension://…/models/minilm
    // dtype "q8" → the small quantized model (fast, ~22 MB)
    modelPromise = pipeline("feature-extraction", "minilm", { dtype: "q8" });
  }
  return modelPromise;
}

// the background brain sends texts; we return meaning coordinates
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.kind !== "embed-offscreen") return false; // not ours — stay silent

  (async () => {
    try {
      const extractor = await getModel();
      const vectors = [];
      for (const text of message.texts) {
        // pooling "mean" + normalize → one clean 384-number coordinate
        const output = await extractor(text, { pooling: "mean", normalize: true });
        vectors.push(Array.from(output.data));
      }
      sendResponse({ reqId: message.reqId, vectors });
    } catch (err) {
      modelPromise = null; // allow a fresh attempt later
      console.error("[EchoMark] 🧠 AI room error:", err?.message ?? err);
      sendResponse({ reqId: message.reqId, vectors: null, error: String(err?.message ?? err) });
    }
  })();
  return true; // "I will answer later"
});

console.log("[EchoMark] 🧠 AI room loaded — the meaning engine is waking up");

// self-check: is the model file present in THIS install? One console
// line turns any future file problem into an instant diagnosis.
fetch("/models/minilm/onnx/model_quantized.onnx", { method: "HEAD" })
  .then((r) => console.log(`[EchoMark] 📦 model file check: HTTP ${r.status}`))
  .catch((e) => console.log("[EchoMark] 📦 model file check: FAILED —", e?.message ?? e));
