// ─────────────────────────────────────────────────────────────
// The saves page — what the toast opens.
//
// "Somebody comes to me and shows me what I have saved."
// That's this page. No scrolling through X's graveyard —
// the posts you saved about this exact topic, right here.
// ─────────────────────────────────────────────────────────────

// read the topic from the address (?topic=aws&kind=word)
const params = new URLSearchParams(location.search);
const topic = params.get("topic") ?? "";
const kind = params.get("kind") ?? "word";

// the page title tells you exactly what you're looking at
const title = document.getElementById("title");
if (title) {
  title.textContent =
    kind === "author"
      ? `posts you saved from @${topic}`
      : `posts you saved about "${topic}"`;
}

// ask the brain for this topic's saves
chrome.runtime.sendMessage({ kind: "get-topic-tweets", topic, kindOf: kind }, (reply: any) => {
  const list = document.getElementById("list");
  if (!list) return;

  const tweets: any[] = reply?.tweets ?? [];

  if (tweets.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent =
      "This topic re-grouped while you were away. Open the EchoMark popup to see your current topics.";
    list.appendChild(empty);
    return;
  }

  for (const tweet of tweets) {
    // each card IS a link — clicking anywhere opens the exact post on X
    const card = document.createElement("a");
    card.className = "card";
    card.href = tweet.url;
    card.target = "_blank";
    card.rel = "noopener";

    const author = document.createElement("div");
    author.className = "author";
    author.textContent = `${tweet.authorName} · @${tweet.authorHandle}`;

    const text = document.createElement("div");
    text.className = "text";
    text.textContent = tweet.text; // textContent = safe, no HTML surprises

    // the bottom row: saved date (left) + a clearly labeled
    // "Go to post ↗" affordance (right) — never a mystery destination
    const metaRow = document.createElement("div");
    metaRow.className = "meta-row";

    const meta = document.createElement("span");
    meta.textContent = `saved on ${new Date(tweet.savedAt).toLocaleDateString()}`;

    const goToPost = document.createElement("span");
    goToPost.className = "goto";
    goToPost.textContent = "Go to post ↗";

    metaRow.append(meta, goToPost);
    card.append(author, text, metaRow);
    list.appendChild(card);
  }
});

// the close button — one tap, this window goes away
const closeButton = document.getElementById("close");
closeButton?.addEventListener("click", () => {
  window.close(); // works: this page was opened by EchoMark's own script
});

console.log(`[EchoMark] saves page opened for ${kind}:${topic}`);
