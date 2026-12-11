import { confirmationEmail, digestEmail, type DigestPost } from "./email";

type Env = {
  DB: any;
  RESEND_API_KEY: string;
  APP_URL: string;
  EMAIL_ORIGIN: string;
  FROM_EMAIL: string;
  REPLY_TO?: string;
};

type SyncPost = DigestPost & {
  topic: string;
  savedAt?: number;
};

type Subscriber = {
  id: string;
  email: string;
  manage_token: string;
  confirm_token: string;
  status: "pending" | "confirmed" | "paused" | "off";
  created_at: number;
  confirmed_at: number | null;
  paused_until: number | null;
  last_sent_at: number | null;
  last_topic: string | null;
};

const DAY = 24 * 60 * 60 * 1000;
const THREE_DAYS = 3 * DAY;
const PAUSE_DAYS = 30 * DAY;
const MAX_POSTS = 100;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });
}

function htmlPage(title: string, body: string, appUrl: string): Response {
  return new Response(
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} — EchoMark</title>
    <style>
      :root { color-scheme: dark; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: radial-gradient(900px 600px at 50% 0%, #0b1a38, #010205 70%); color: #eef3fc; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
      .card { width: min(100%, 460px); padding: 32px; border: 1px solid rgba(68,122,224,.34); border-radius: 18px; background: #03050a; box-shadow: 0 24px 70px -24px rgba(0,0,0,.95), inset 0 1px 0 rgba(112,160,248,.16); }
      .mark { color: #5c8be6; font-size: 12px; font-weight: 650; }
      h1 { margin: 18px 0 0; font-size: 28px; line-height: 1.15; letter-spacing: -.035em; }
      p { margin: 12px 0 0; color: #8292b0; font-size: 14px; line-height: 1.6; }
      a { display: inline-block; margin-top: 22px; padding: 11px 16px; border-radius: 10px; border: 1px solid rgba(68,122,224,.5); background: #0e2044; color: #dce8ff; font-size: 13px; font-weight: 620; text-decoration: none; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="mark">EchoMark</div>
      <h1>${title}</h1>
      ${body}
      <a href="${appUrl}">Open EchoMark</a>
    </main>
  </body>
</html>`,
    { headers: { ...CORS, "content-type": "text/html; charset=utf-8" } },
  );
}

function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function randomToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

function originOf(request: Request, env: Env): string {
  return new URL(request.url).origin || env.EMAIL_ORIGIN;
}

async function getByEmail(env: Env, email: string): Promise<Subscriber | null> {
  return (await env.DB.prepare("SELECT * FROM subscribers WHERE email = ?")
    .bind(email)
    .first()) as Subscriber | null;
}

async function getByManage(
  env: Env,
  token: string,
): Promise<Subscriber | null> {
  return (await env.DB.prepare(
    "SELECT * FROM subscribers WHERE manage_token = ?",
  )
    .bind(token)
    .first()) as Subscriber | null;
}

async function getByConfirm(
  env: Env,
  token: string,
): Promise<Subscriber | null> {
  return (await env.DB.prepare(
    "SELECT * FROM subscribers WHERE confirm_token = ?",
  )
    .bind(token)
    .first()) as Subscriber | null;
}

async function sendResend(
  env: Env,
  to: string,
  email: { subject: string; html: string; text: string },
  offUrl: string,
): Promise<void> {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is missing");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL,
      to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(env.REPLY_TO ? { reply_to: env.REPLY_TO } : {}),
      headers: {
        "List-Unsubscribe": `<${offUrl}>`,
      },
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend ${response.status}: ${detail.slice(0, 300)}`);
  }
}

async function handleSubscribe(request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
  } | null;
  const email = normalizeEmail(body?.email);
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "invalid_email" }, 400);

  const origin = originOf(request, env);
  const existing = await getByEmail(env, email);

  if (existing?.status === "confirmed") {
    return json({
      ok: true,
      status: "confirmed",
      email: existing.email,
      token: existing.manage_token,
    });
  }
  if (existing?.status === "paused") {
    return json({
      ok: true,
      status: "paused",
      email: existing.email,
      token: existing.manage_token,
    });
  }

  const now = Date.now();
  const manageToken = existing?.manage_token ?? randomToken();
  const confirmToken = randomToken();

  if (existing) {
    await env.DB.prepare(
      `UPDATE subscribers
       SET status = 'pending', confirm_token = ?, created_at = ?,
           confirmed_at = NULL, paused_until = NULL
       WHERE id = ?`,
    )
      .bind(confirmToken, now, existing.id)
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO subscribers
       (id, email, manage_token, confirm_token, status, created_at)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
    )
      .bind(crypto.randomUUID(), email, manageToken, confirmToken, now)
      .run();
  }

  const confirmUrl = `${origin}/api/confirm?token=${confirmToken}`;
  const offUrl = `${origin}/api/off?token=${manageToken}`;
  try {
    await sendResend(
      env,
      email,
      confirmationEmail(confirmUrl, offUrl),
      offUrl,
    );
  } catch (error) {
    console.log("[email] confirmation failed:", error);
    return json({ ok: false, error: "email_send_failed" }, 502);
  }

  return json({
    ok: true,
    status: "pending",
    email,
    token: manageToken,
  });
}

async function handleSync(request: Request, env: Env): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    token?: string;
    posts?: SyncPost[];
  } | null;
  const token = String(body?.token ?? "");
  if (!token) return json({ ok: false, error: "missing_token" }, 400);
  const subscriber = await getByManage(env, token);
  if (!subscriber) return json({ ok: false, error: "unknown_token" }, 401);

  const posts = Array.isArray(body?.posts) ? body.posts.slice(0, MAX_POSTS) : [];
  const statements: any[] = [];
  for (const post of posts) {
    const topic = String(post?.topic ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    const author = String(post?.author ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    const text = String(post?.text ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
    const url = String(post?.url ?? "").trim();
    const savedAt = Number(post?.savedAt) || Date.now();
    if (!topic || !text) continue;
    if (!/^https:\/\/(x|twitter)\.com\//i.test(url)) continue;
    statements.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO pending_posts
         (subscriber_id, topic, author, text, url, saved_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).bind(subscriber.id, topic, author || "X", text, url, savedAt),
    );
  }
  if (statements.length > 0) await env.DB.batch(statements);
  return json({ ok: true, stored: statements.length });
}

async function handleConfirm(request: Request, env: Env): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token) return htmlPage("That link is incomplete.", "<p>Open the latest confirmation email and try again.</p>", env.APP_URL);
  const subscriber = await getByConfirm(env, token);
  if (!subscriber) return htmlPage("That link has expired.", "<p>Open EchoMark and turn on email again.</p>", env.APP_URL);

  const now = Date.now();
  await env.DB.prepare(
    `UPDATE subscribers
     SET status = 'confirmed', confirmed_at = ?, paused_until = NULL
     WHERE id = ?`,
  )
    .bind(now, subscriber.id)
    .run();

  return htmlPage(
    "You're in.",
    "<p>Your first X bookmarks email is due in three days. If there is nothing new, nothing is sent.</p>",
    env.APP_URL,
  );
}

async function handleStatus(request: Request, env: Env): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token) return json({ ok: true, status: "idle" });
  const subscriber = await getByManage(env, token);
  if (!subscriber) return json({ ok: true, status: "idle" });

  const now = Date.now();
  if (
    subscriber.status === "paused" &&
    subscriber.paused_until !== null &&
    subscriber.paused_until <= now
  ) {
    await env.DB.prepare(
      "UPDATE subscribers SET status = 'confirmed', paused_until = NULL WHERE id = ?",
    )
      .bind(subscriber.id)
      .run();
    subscriber.status = "confirmed";
    subscriber.paused_until = null;
  }

  return json({
    ok: true,
    status: subscriber.status,
    email: subscriber.email,
    pausedUntil: subscriber.paused_until,
    lastSentAt: subscriber.last_sent_at,
  });
}

async function setPaused(
  env: Env,
  token: string,
  paused: boolean,
): Promise<Subscriber | null> {
  const subscriber = await getByManage(env, token);
  if (!subscriber) return null;
  if (paused) {
    await env.DB.prepare(
      "UPDATE subscribers SET status = 'paused', paused_until = ? WHERE id = ?",
    )
      .bind(Date.now() + PAUSE_DAYS, subscriber.id)
      .run();
  } else {
    await env.DB.prepare(
      "UPDATE subscribers SET status = 'confirmed', paused_until = NULL WHERE id = ?",
    )
      .bind(subscriber.id)
      .run();
  }
  return subscriber;
}

async function handlePause(request: Request, env: Env, resume = false): Promise<Response> {
  const body = request.method === "POST"
    ? ((await request.json().catch(() => null)) as { token?: string } | null)
    : null;
  const token =
    body?.token ?? new URL(request.url).searchParams.get("token") ?? "";
  if (!token) return json({ ok: false, error: "missing_token" }, 400);
  const subscriber = await setPaused(env, token, !resume);
  if (!subscriber) return json({ ok: false, error: "unknown_token" }, 401);
  if (request.method === "POST") {
    return json({ ok: true, status: resume ? "confirmed" : "paused" });
  }
  return htmlPage(
    resume ? "Emails are back on." : "Emails paused.",
    resume
      ? "<p>Your next saved-post email will arrive when there is something new.</p>"
      : "<p>We will not send an email for the next 30 days.</p>",
    env.APP_URL,
  );
}

async function handleOff(request: Request, env: Env): Promise<Response> {
  const body = request.method === "POST"
    ? ((await request.json().catch(() => null)) as { token?: string } | null)
    : null;
  const token =
    body?.token ?? new URL(request.url).searchParams.get("token") ?? "";
  if (!token) return json({ ok: false, error: "missing_token" }, 400);
  const subscriber = await getByManage(env, token);
  if (!subscriber) {
    if (request.method === "POST") return json({ ok: true, status: "idle" });
    return htmlPage("You're already off.", "<p>No more emails will be sent.</p>", env.APP_URL);
  }
  await env.DB.prepare("DELETE FROM pending_posts WHERE subscriber_id = ?")
    .bind(subscriber.id)
    .run();
  await env.DB.prepare("DELETE FROM subscribers WHERE id = ?")
    .bind(subscriber.id)
    .run();
  if (request.method === "POST") return json({ ok: true, status: "idle" });
  return htmlPage("You're off.", "<p>No more emails will be sent.</p>", env.APP_URL);
}

async function processDue(env: Env): Promise<void> {
  const now = Date.now();
  const origin = env.EMAIL_ORIGIN.replace(/\/$/, "");
  await env.DB.prepare(
    "UPDATE subscribers SET status = 'confirmed', paused_until = NULL WHERE status = 'paused' AND paused_until IS NOT NULL AND paused_until <= ?",
  )
    .bind(now)
    .run();

  const due = (await env.DB.prepare(
    `SELECT * FROM subscribers
     WHERE status = 'confirmed'
       AND (last_sent_at IS NULL OR last_sent_at <= ?)`,
  )
    .bind(now - THREE_DAYS)
    .all()) as { results: Subscriber[] };

  for (const subscriber of due.results ?? []) {
    const topic = (await env.DB.prepare(
      `SELECT topic FROM pending_posts
       WHERE subscriber_id = ?
       GROUP BY topic
       ORDER BY RANDOM()
       LIMIT 1`,
    )
      .bind(subscriber.id)
      .first()) as { topic: string } | null;
    if (!topic) continue;

    const posts = (await env.DB.prepare(
      `SELECT id, author, text, url FROM pending_posts
       WHERE subscriber_id = ? AND topic = ?
       ORDER BY saved_at DESC
       LIMIT 3`,
    )
      .bind(subscriber.id, topic.topic)
      .all()) as {
      results: { id: number; author: string; text: string; url: string }[];
    };
    const selected = posts.results ?? [];
    if (selected.length === 0) continue;

    const pauseUrl = `${origin}/api/pause?token=${subscriber.manage_token}`;
    const offUrl = `${origin}/api/off?token=${subscriber.manage_token}`;

    try {
      await sendResend(
        env,
        subscriber.email,
        digestEmail(topic.topic, selected, pauseUrl, offUrl),
        offUrl,
      );
    } catch (error) {
      console.log("[email] digest failed:", subscriber.email, error);
      continue;
    }

    const ids = selected.map((post) => post.id);
    await env.DB.prepare(
      `DELETE FROM pending_posts WHERE id IN (${ids.map(() => "?").join(",")})`,
    )
      .bind(...ids)
      .run();
    await env.DB.prepare(
      "UPDATE subscribers SET last_sent_at = ?, last_topic = ? WHERE id = ?",
    )
      .bind(now, topic.topic, subscriber.id)
      .run();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url = new URL(request.url);
    switch (`${request.method} ${url.pathname}`) {
      case "GET /api/health":
        return json({ ok: true });
      case "POST /api/subscribe":
        return handleSubscribe(request, env);
      case "POST /api/sync":
        return handleSync(request, env);
      case "GET /api/confirm":
        return handleConfirm(request, env);
      case "GET /api/status":
        return handleStatus(request, env);
      case "GET /api/pause":
        return handlePause(request, env);
      case "POST /api/pause":
        return handlePause(request, env);
      case "POST /api/resume":
        return handlePause(request, env, true);
      case "GET /api/off":
        return handleOff(request, env);
      case "POST /api/off":
        return handleOff(request, env);
      default:
        return json({ ok: false, error: "not_found" }, 404);
    }
  },

  async scheduled(_event: any, env: Env): Promise<void> {
    await processDue(env);
  },
};
