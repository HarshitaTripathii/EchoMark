export const bookmarksPageHtml = `<!doctype html>
<html>
  <body>
    <h1>Bookmarks</h1>
    <script>
      let attempts = 0;
      const timer = setInterval(() => {
        fetch("/i/api/graphql/test-hash/Bookmarks?variables=abc")
          .then((response) => response.json())
          .catch(() => {});
        if (++attempts >= 16) clearInterval(timer);
      }, 100);
    </script>
  </body>
</html>`;

export const bookmarksResponse = {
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
                      result: {
                        rest_id: "101",
                        legacy: {
                          full_text: "EC2 autoscaling tips",
                          created_at: "Wed Oct 10 20:19:24 +0000 2018",
                        },
                        core: {
                          user_results: {
                            result: {
                              legacy: {
                                screen_name: "awscloud",
                                name: "AWS Cloud",
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
              {
                content: {
                  __typename: "TimelineTimelineItem",
                  itemContent: {
                    tweet_results: {
                      result: {
                        rest_id: "102",
                        legacy: {
                          full_text: "Kubernetes on EKS handbook",
                          created_at: "Thu Oct 11 08:00:00 +0000 2018",
                        },
                        core: {
                          user_results: {
                            result: {
                              legacy: {
                                screen_name: "awsdevs",
                                name: "AWS Developers",
                              },
                            },
                          },
                        },
                      },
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
