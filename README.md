# Blog

My blog built with [HonoX](https://github.com/honojs/honox).

## Features

- Write in Markdown with preview and AI assistance
- Automatic image conversion (WebP) and LQIP generation
- WebAuthn login

## Structure

- `app/services`: what the Worker reads from or writes to (D1, KV, R2, AI, cache, other sites)
- `app/lib`: everything else, without access to bindings
  - `*.client.ts` only works in browsers. Its exports are `undefined` during SSR
  - A file with the same name as a service has the pure logic for it

## Deployment

- Cloudflare Workers
  - D1 (blog posts)
  - KV (auth info, selected AI model)
  - R2 (images)
  - AI (text prediction)
