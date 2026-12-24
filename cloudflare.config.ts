import { bindings, defineConfig } from 'cf/config'

const accountId = '96da81fa202c721336c9dafac836c762'

const databases = {
  production: bindings.d1({
    name: 'blog-db',
    id: '77f4589e-54f5-43ad-ab44-ccc96e048bfc',
  }),
  preview: bindings.d1({
    name: 'blog-db',
    id: 'fe62b702-8f6b-4b85-81c0-e315529e6ca7',
  }),
}

const kvNamespaces = {
  production: bindings.kv({ id: 'd5a0fdf0da6541dabb9caac6bbc6b898' }),
  preview: bindings.kv({ id: 'd84d92fad17a46f482622226a8ea11e3' }),
}

export default defineConfig(({ mode, isPreview }) => {
  const worker = {
    // Previews belong to this same Worker. Deploy them with `cf previews deploy`,
    // never `cf deploy --mode preview`, which would replace production.
    name: 'blog',
    entrypoint: './app/server.ts',
    compatibilityDate: '2025-11-29',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: true,
    // Everything is `no-store` unless a route uses the `cacheable` middleware
    cache: { enabled: true },
  }
  const env = {
    SECRET: bindings.secret(),
    BUCKET: bindings.r2({ name: 'blog-images' }),
    AI: bindings.ai(),
  }

  // `cf previews deploy` keeps the default mode, `production`, so check isPreview
  switch (isPreview ? 'preview' : mode) {
    case 'production':
      return {
        accountId,
        worker: {
          ...worker,
          domains: ['blog.object1037.dev'],
          env: {
            ...env,
            RP_ID: bindings.text('blog.object1037.dev'),
            DB: databases.production,
            KV: kvNamespaces.production,
          },
        },
      }
    case 'preview':
      return {
        accountId,
        worker: {
          ...worker,
          env: {
            ...env,
            // Shared by every Preview host: <branch>-blog.object1037.workers.dev
            RP_ID: bindings.text('object1037.workers.dev'),
            DB: databases.preview,
            KV: kvNamespaces.preview,
          },
        },
      }
    default:
      // Local development. The IDs only name the local databases.
      return {
        accountId,
        worker: {
          ...worker,
          env: {
            ...env,
            RP_ID: bindings.text('localhost'),
            DB: databases.preview,
            KV: kvNamespaces.production,
          },
        },
      }
  }
})
