# EchoMark email Worker

Cloudflare Worker + D1 for confirmation, pause/stop, and the three-day digest.
Resend delivers the email. This Worker never exposes the Resend key to the extension.

## 1. Install / login

```bash
cd ~/echomark
bun install
bunx wrangler login
```

## 2. Create the D1 database

```bash
bunx wrangler d1 create echomark-email
```

Copy the `database_id` it prints into `worker/wrangler.toml`.

## 3. Apply the schema

```bash
bunx wrangler d1 migrations apply echomark-email --remote --config worker/wrangler.toml
```

## 4. Store the Resend key

```bash
bunx wrangler secret put RESEND_API_KEY --config worker/wrangler.toml
```

Paste the `re_...` key when prompted. Never put it in the extension.

## 5. Deploy

```bash
bunx wrangler deploy --config worker/wrangler.toml
```

Wrangler prints the Worker URL, for example:

```text
https://echomark-email.<account>.workers.dev
```

Use that URL as the email API base in the extension.

## Local development

```bash
cp worker/.dev.vars.example worker/.dev.vars
# put a real key in worker/.dev.vars
bunx wrangler dev --config worker/wrangler.toml
```

## Cron

The Worker runs daily at 09:00 UTC. It only sends when:

- the subscriber is confirmed,
- the subscriber is not paused,
- at least three days have passed since the last email,
- and there is a pending saved post.

It sends one topic and up to three posts, then removes only those sent posts.
