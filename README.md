# Blog

My blog built with [HonoX](https://github.com/honojs/honox).

## Features

- Write in Markdown with preview and AI assistance
- Automatic image conversion (WebP) and LQIP generation
- WebAuthn login

## Deployment

- Cloudflare Workers
  - D1 (blog posts)
  - KV (auth info, selected AI model)
  - R2 (images)
  - AI (text prediction)
