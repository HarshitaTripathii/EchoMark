import { useEffect, useState } from "react";
import { sendMessage } from "@/lib/messages";
import type { SaveRecord } from "@/lib/types";
import { SavesApp } from "./SavesApp";

export function Saves() {
  const params = new URLSearchParams(location.search);
  const topic = params.get("topic") ?? "";
  const kind = params.get("kind") ?? "meaning";
  const [tweets, setTweets] = useState<SaveRecord[] | null>(null);

  useEffect(() => {
    document.title = topic
      ? `EchoMark — saved posts about ${topic}`
      : "EchoMark — saved posts";
    if (topic) {
      sendMessage({
        kind: "mark-topic-opened",
        topic,
        kindOf: kind,
      }).catch(() => {});
    }
    sendMessage({ kind: "get-topic-tweets", topic, kindOf: kind })
      .then((reply) => setTweets(reply?.tweets ?? []))
      .catch(() => setTweets([]));
  }, [topic, kind]);

  return (
    <SavesApp
      topic={topic}
      kind={kind}
      tweets={tweets}
      onClose={() => {
        sendMessage({ kind: "close-current-tab" }).catch(() => {});
      }}
    />
  );
}
