import { browser } from "wxt/browser";
import type { OffscreenRequest, OffscreenResponse } from "@/lib/messages";

type Pipeline = (
  task: string,
  model: string,
  options: { dtype: string },
) => (text: string, options: { pooling: string; normalize: boolean }) => Promise<{
  data: Float32Array;
}>;

let pipeline: Pipeline | undefined;
let modelPromise: Promise<unknown> | null = null;

async function loadVendor(): Promise<void> {
  if (pipeline) return;
  const vendorUrl = new URL(
    "/offscreen/vendor/transformers.min.js",
    browser.runtime.getURL("/"),
  );
  const mod = (await import(/* @vite-ignore */ vendorUrl.href)) as {
    pipeline: Pipeline;
    env: {
      allowLocalModels: boolean;
      allowRemoteModels: boolean;
      localModelPath: string;
      backends: { onnx: { wasm: { wasmPaths: string } } };
    };
  };
  pipeline = mod.pipeline;
  mod.env.allowLocalModels = true;
  mod.env.allowRemoteModels = false;
  mod.env.localModelPath = "/models/";
  mod.env.backends.onnx.wasm.wasmPaths = "/offscreen/ort/";
}

async function getModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadVendor();
      return pipeline!("feature-extraction", "minilm", { dtype: "q8" });
    })();
  }
  return modelPromise;
}

browser.runtime.onMessage.addListener(
  (message: OffscreenRequest, _sender, sendResponse) => {
    if (message?.kind !== "embed-offscreen") return false;

    (async () => {
      try {
        const extractor = (await getModel()) as (
          text: string,
          options: { pooling: string; normalize: boolean },
        ) => Promise<{ data: Float32Array }>;
        const vectors: number[][] = [];
        for (const text of message.texts) {
          const output = await extractor(text, {
            pooling: "mean",
            normalize: true,
          });
          vectors.push(Array.from(output.data));
        }
        const response: OffscreenResponse = {
          reqId: message.reqId,
          vectors,
        };
        sendResponse(response);
      } catch (error) {
        modelPromise = null;
        const messageText =
          error instanceof Error ? error.message : String(error);
        console.error("[EchoMark] AI room error:", messageText);
        const response: OffscreenResponse = {
          reqId: message.reqId,
          vectors: null,
          error: messageText,
        };
        sendResponse(response);
      }
    })();
    return true;
  },
);

console.log("[EchoMark] AI room loaded — the meaning engine is waking up");
