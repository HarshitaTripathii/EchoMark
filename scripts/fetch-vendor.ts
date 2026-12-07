// ─────────────────────────────────────────────────────────────
// The vendor fetcher — downloads the AI's raw materials into
// public/ so EchoMark works fully offline.
//
// Run ONCE on a new machine:   bun run vendor
// (or again whenever we upgrade the model / engines)
//
// What it fetches:
//   • transformers.js — the library that runs AI models in-browser
//   • ORT wasm engines — the "muscles" that crunch the numbers
//   • MiniLM model — the small meaning model (22 MB, quantized)
// ─────────────────────────────────────────────────────────────

import { mkdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
const TRANSFORMERS_VERSION = "4.3.2";
const ORT_VERSION = "1.31.0-dev.20260914-8d85527a0";
const MODEL_REPO = "Xenova/all-MiniLM-L6-v2";

async function download(url: string, to: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed (${response.status}): ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0) throw new Error(`empty file: ${url}`);

  // Hugging Face serves a tiny valid config.json, so only binary files
  // get the size floor. HTML error pages are rejected for every file.
  const isBinary = /\.(wasm|onnx|bin|safetensors)$/i.test(to);
  if (isBinary && bytes.length < 1000) {
    throw new Error(`suspiciously small file: ${url}`);
  }
  const head = bytes.subarray(0, 100).toString("utf8").trim().toLowerCase();
  if (head.startsWith("<!doctype") || head.startsWith("<html")) {
    throw new Error(`got an HTML page instead of a file: ${url}`);
  }
  if (to.endsWith(".json")) {
    try {
      JSON.parse(bytes.toString("utf8"));
    } catch {
      throw new Error(`invalid JSON: ${url}`);
    }
  }

  mkdirSync(path.dirname(to), { recursive: true });
  writeFileSync(to, bytes);
  console.log(`[vendor] ${(bytes.length / 1_000_000).toFixed(1)} MB ← ${path.relative(ROOT, to)}`);
}

async function main() {
  // 1. the library (from our own node_modules — the exact version)
  const libSource = path.join(ROOT, "node_modules/@huggingface/transformers/dist");
  mkdirSync(path.join(ROOT, "public/offscreen/vendor"), { recursive: true });
  mkdirSync(path.join(ROOT, "public/offscreen/ort"), { recursive: true });
  copyFileSync(
    path.join(libSource, "transformers.min.js"),
    path.join(ROOT, "public/offscreen/vendor/transformers.min.js")
  );
  copyFileSync(
    path.join(libSource, "ort-wasm-simd-threaded.jsep.mjs"),
    path.join(ROOT, "public/offscreen/ort/ort-wasm-simd-threaded.jsep.mjs")
  );
  console.log("[vendor] transformers.min.js + glue ← node_modules");

  // 2. the wasm engines (from the ORT package transformers pins).
  //    NOTE: extension pages have no SharedArrayBuffer, so ORT
  //    always picks the "asyncify" pair — the .mjs glue is just
  //    as required as the .wasm muscle.
  for (const file of [
    "ort-wasm-simd-threaded.wasm",
    "ort-wasm-simd-threaded.jsep.wasm",
    "ort-wasm-simd-threaded.asyncify.wasm",
    "ort-wasm-simd-threaded.mjs",
    "ort-wasm-simd-threaded.asyncify.mjs",
  ]) {
    await download(
      `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/${file}`,
      path.join(ROOT, "public/offscreen/ort", file)
    );
  }

  // 3. the model (from Hugging Face — the small quantized MiniLM)
  const modelDir = path.join(ROOT, "public/models/minilm");
  for (const file of [
    "config.json",
    "tokenizer.json",
    "tokenizer_config.json",
    "special_tokens_map.json",
  ]) {
    await download(
      `https://huggingface.co/${MODEL_REPO}/resolve/main/${file}`,
      path.join(modelDir, file)
    );
  }
  await download(
    `https://huggingface.co/${MODEL_REPO}/resolve/main/onnx/model_quantized.onnx`,
    path.join(modelDir, "onnx", "model_quantized.onnx") // onnx/ subfolder — HF layout
  );

  // sanity: everything in place?
  const needed = [
    "public/offscreen/vendor/transformers.min.js",
    "public/offscreen/ort/ort-wasm-simd-threaded.wasm",
    "public/models/minilm/onnx/model_quantized.onnx",
  ];
  for (const rel of needed) {
    if (!existsSync(path.join(ROOT, rel))) throw new Error(`missing after fetch: ${rel}`);
  }
  console.log("\n[vendor] DONE ✅ — EchoMark's AI is fully offline now");
}

main();
