import { describe, expect, it } from "vitest";
import { parseBookmarksJson } from "@/lib/parse";

const user = {
  core: {
    user_results: {
      result: {
        legacy: { screen_name: "awscloud", name: "AWS Cloud" },
      },
    },
  },
  legacy: {
    full_text: "EC2 autoscaling tips",
    created_at: "Wed Oct 10 20:19:24 +0000 2018",
  },
  rest_id: "101",
};

function item(tweet: unknown) {
  return {
    content: {
      __typename: "TimelineTimelineItem",
      itemContent: { tweet_results: { result: tweet } },
    },
  };
}

describe("parseBookmarksJson", () => {
  it("reads the known bookmark timeline structure", () => {
    const tweets = parseBookmarksJson({
      data: {
        bookmark_timeline_v2: {
          timeline: {
            instructions: [
              {
                type: "TimelineAddEntries",
                entries: [item(user)],
              },
            ],
          },
        },
      },
    });
    expect(tweets).toHaveLength(1);
    expect(tweets[0]).toMatchObject({
      id: "101",
      authorHandle: "awscloud",
      authorName: "AWS Cloud",
      url: "https://x.com/awscloud/status/101",
    });
  });

  it("reads a timeline module and unwraps visibility results", () => {
    const tweets = parseBookmarksJson({
      data: {
        bookmark_timeline: {
          timeline: {
            instructions: [
              {
                type: "TimelineAddEntries",
                entries: [
                  {
                    content: {
                      __typename: "TimelineTimelineModule",
                      items: [
                        {
                          itemContent: {
                            tweet_results: {
                              result: {
                                __typename: "TweetWithVisibilityResults",
                                tweet: { ...user, rest_id: "202" },
                              },
                            },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        },
      },
    });
    expect(tweets[0]?.id).toBe("202");
  });

  it("falls back to the metal detector when X renames its containers", () => {
    const tweets = parseBookmarksJson({
      data: {
        renamedThing: {
          something: {
            deep: { ...user, rest_id: "303" },
          },
        },
      },
    });
    expect(tweets).toHaveLength(1);
    expect(tweets[0]?.id).toBe("303");
  });

  it("dedupes repeated tweets and skips quoted tweets", () => {
    const tweets = parseBookmarksJson({
      data: {
        anything: {
          a: { ...user, rest_id: "404" },
          b: { ...user, rest_id: "404" },
          quoted_status_result: {
            result: { ...user, rest_id: "505" },
          },
        },
      },
    });
    expect(tweets.map((tweet) => tweet.id)).toEqual(["404"]);
  });

  it("returns an empty list for JSON with no tweets", () => {
    expect(parseBookmarksJson({ data: {} })).toEqual([]);
  });
});
