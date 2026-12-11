export type DigestPost = {
  author: string;
  text: string;
  url: string;
};

export type EmailContent = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cleanText(value: string, limit: number): string {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
}

const FONT =
  'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function shell(content: string, preheader: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <title>EchoMark</title>
  </head>
  <body style="margin:0;padding:0;background:#010205;color:#eef3fc;font-family:${FONT};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#010205;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#03050a;border:1px solid rgba(68,122,224,0.34);border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 26px 8px;">
                <div style="font-size:12px;font-weight:650;color:#c8dcff;letter-spacing:-0.01em;">EchoMark</div>
              </td>
            </tr>
            ${content}
            <tr>
              <td style="padding:0 26px 24px;color:#536280;font-size:10px;line-height:1.6;">
                You turned on X bookmarks by email. Pause or stop from the links above.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function confirmationEmail(
  confirmUrl: string,
  offUrl: string,
): EmailContent {
  const html = shell(
    `<tr>
      <td style="padding:6px 26px 0;">
        <h1 style="margin:0;color:#eef3fc;font-size:26px;line-height:1.2;letter-spacing:-0.03em;font-weight:650;">Confirm your X bookmarks by email</h1>
        <p style="margin:14px 0 0;color:#8292b0;font-size:14px;line-height:1.6;">You turned on X bookmarks by email. Confirm this address to get a few posts you bookmarked on X, sent to your inbox every three days.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px 6px;">
        <a href="${escapeHtml(confirmUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#0e2044;border:1px solid rgba(68,122,224,0.5);color:#dce8ff;font-size:13px;font-weight:650;text-decoration:none;">Confirm email</a>
      </td>
    </tr>
    <tr>
      <td style="padding:12px 26px 0;">
        <a href="${escapeHtml(offUrl)}" style="color:#536280;font-size:11px;text-decoration:underline;">Not now</a>
      </td>
    </tr>`,
    "Confirm your X bookmarks by email.",
  );

  return {
    subject: "Confirm your X bookmarks by email",
    html,
    text: [
      "You turned on X bookmarks by email.",
      "Confirm this address to get a few posts you bookmarked on X, sent to your inbox every three days.",
      "",
      `Confirm: ${confirmUrl}`,
      `Not now: ${offUrl}`,
    ].join("\n"),
  };
}

export function digestEmail(
  topic: string,
  posts: DigestPost[],
  pauseUrl: string,
  offUrl: string,
): EmailContent {
  const rows = posts
    .map((post) => {
      const author = cleanText(post.author || "X", 60);
      const text = cleanText(post.text, 180);
      return `<tr>
        <td style="padding:16px 0 0;border-top:1px solid rgba(68,122,224,0.16);">
          <div style="color:#c8dcff;font-size:11px;font-weight:600;">${escapeHtml(author)}</div>
          <p style="margin:5px 0 8px;color:#aebbd0;font-size:12px;line-height:1.55;">${escapeHtml(text)}</p>
          <a href="${escapeHtml(post.url)}" style="color:#5c8be6;font-size:11px;font-weight:600;text-decoration:none;">Open on X</a>
        </td>
      </tr>`;
    })
    .join("");

  const html = shell(
    `<tr>
      <td style="padding:6px 26px 0;">
        <h1 style="margin:0;color:#eef3fc;font-size:26px;line-height:1.2;letter-spacing:-0.03em;font-weight:650;">X posts worth another look</h1>
        <p style="margin:12px 0 0;color:#8292b0;font-size:13px;line-height:1.6;">You saved these posts on X. Here are a few worth another look.</p>
        <div style="display:inline-block;margin-top:16px;padding:5px 9px;border-radius:999px;border:1px solid rgba(68,122,224,0.34);background:#0e2044;color:#dce8ff;font-size:10px;font-weight:600;">${escapeHtml(topic)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:4px 26px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${rows}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 26px 4px;">
        <a href="${escapeHtml(pauseUrl)}" style="color:#5c8be6;font-size:10px;font-weight:600;text-decoration:none;">Pause emails</a>
        <span style="color:#536280;font-size:10px;"> · </span>
        <a href="${escapeHtml(offUrl)}" style="color:#536280;font-size:10px;text-decoration:underline;">Stop emails</a>
      </td>
    </tr>`,
    "A few posts you saved on X.",
  );

  return {
    subject: "X posts worth another look",
    html,
    text: [
      "X posts worth another look",
      `You saved these posts on X. Here are a few worth another look.`,
      `Topic: ${topic}`,
      "",
      ...posts.map(
        (post) =>
          `${cleanText(post.author || "X", 60)}: ${cleanText(post.text, 180)}\n${post.url}`,
      ),
      "",
      `Pause: ${pauseUrl}`,
      `Stop: ${offUrl}`,
    ].join("\n"),
  };
}
