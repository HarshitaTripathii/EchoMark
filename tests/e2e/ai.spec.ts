import fs from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { openPopup, readSaves } from "./helpers";

const extensionPath =
  process.env.EXTENSION_PATH ?? path.resolve(".output/chrome-mv3");
const hasModel = fs.existsSync(
  path.join(extensionPath, "models/minilm/onnx/model_quantized.onnx"),
);

const tweet = (id: string, text: string, handle: string) => ({
  rest_id: id,
  legacy: { full_text: text, created_at: "x" },
  core: {
    user_results: {
      result: { legacy: { screen_name: handle, name: handle } },
    },
  },
});

const bookmarks = {
  data: {
    bookmark_timeline_v2: {
      timeline: {
        instructions: [
          {
            type: "TimelineAddEntries",
            entries: [
              {
                content: {
                  __typename: "TimelineTimelineItem",
                  itemContent: {
                    tweet_results: {
                      result: tweet(
                        "201",
                        "Kubernetes autoscaling guide",
                        "k8sdev",
                      ),
                    },
                  },
                },
              },
              {
                content: {
                  __typename: "TimelineTimelineItem",
                  itemContent: {
                    tweet_results: {
                      result: tweet(
                        "202",
                        "Kubernetes ingress deep dive",
                        "k8sops",
                      ),
                    },
                  },
                },
              },
            ],
          },
        ],
      },
    },
  },
};

test("the local meaning model embeds saves and matches a post", async ({
  context,
  extensionId,
}) => {
  test.skip(
    !hasModel,
    "run `bun run vendor` before `bun run verify` to enable the AI-path test",
  );

  const page = await openPopup(context, extensionId);
  await page.locator(".first-run h1").waitFor();

  const reply = await page.evaluate(
    async (body) => {
      const api = (globalThis as any).chrome;
      return await api.runtime.sendMessage({
        kind: "bookmarks-response",
        body,
      });
    },
    bookmarks,
  );
  expect(reply).toEqual({ stored: 2, total: 2 });

  await expect
    .poll(
      async () => {
        const saves = await readSaves(page);
        const overview = await page.evaluate(async () => {
          const api = (globalThis as any).chrome;
          return await api.runtime.sendMessage({ kind: "get-overview" });
        });
        return {
          embedded: saves.filter((save) => save.embedding).length,
          topics: overview?.topics?.length ?? 0,
        };
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toMatchObject({ embedded: 2, topics: 1 });

  const analysis = await page.evaluate(async () => {
    const api = (globalThis as any).chrome;
    return await api.runtime.sendMessage({
      kind: "analyze-tweet",
      text: "How to autoscale an EKS cluster",
      handle: "dev",
      id: "999",
    });
  });
  expect(analysis.road).toBe("meaning");
  expect(analysis.matches.length).toBeGreaterThan(0);
});
