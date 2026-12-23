import { mkdir, rename } from 'node:fs/promises'
import path from 'node:path'
import { cloudflare } from '@cloudflare/vite-plugin'
import { init, parse } from 'es-module-lexer'
import honox from 'honox/vite'
import { defineConfig, type Plugin } from 'vite'

export default defineConfig({
  environments: {
    client: {
      build: {
        assetsDir: 'static',
        manifest: true,
        rollupOptions: { input: ['./app/client.ts', './app/styles/index.css'] },
      },
      optimizeDeps: {
        entries: ['app/client.ts', 'app/islands/**/*.tsx'],
        include: ['honox/vite/components'],
      },
    },
    ssr: {
      build: { minify: true },
      // Routes are loaded with import.meta.glob, so the scanner misses their
      // dependencies, and re-optimizing during startup crashes the dev server.
      optimizeDeps: {
        entries: ['app/**/*.{ts,tsx}', '!app/**/*.test.{ts,tsx}'],
        include: ['hono', 'honox/vite/components'],
      },
    },
  },
  plugins: [
    // The Cloudflare plugin serves every request, so turn off HonoX's own server
    honox({ devServer: { exclude: [/.*/] } }),
    clientOnly(),
    clientFirst(),
    reloadOnServerChange(),
    cloudflare(),
  ],
})

// HonoX inlines dist/.vite/manifest.json into the Worker to resolve asset URLs,
// but the Cloudflare plugin builds the Worker before the client by default.
function clientFirst(): Plugin {
  return {
    name: 'client-first',
    async buildApp(builder) {
      const client = builder.environments.client
      if (!client) return
      await builder.build(client)
      const { root } = builder.config
      const manifest = path.resolve(root, 'dist/.vite/manifest.json')
      await mkdir(path.dirname(manifest), { recursive: true })
      await rename(
        path.resolve(root, client.config.build.outDir, '.vite/manifest.json'),
        manifest,
      )
    },
  }
}

// The browser does not know about server-rendered modules, so tell it to reload
function reloadOnServerChange(): Plugin {
  return {
    name: 'reload-on-server-change',
    hotUpdate({ modules, server }) {
      if (this.environment.name === 'ssr' && modules.length > 0) {
        server.environments.client.hot.send({ type: 'full-reload' })
      }
    },
  }
}

function clientOnly(): Plugin {
  return {
    name: 'dot-client-only',
    async transform(code, id, options) {
      if (!options?.ssr) return
      const clientFileRE = /\.client(\.[cm]?[jt]sx?)?$/
      const clientDirRE = /\/\.client\//
      if (clientFileRE.test(id) || clientDirRE.test(id)) {
        await init()
        const names = new Set<string>()
        for (const e of parse(code)[1]) {
          // types do not exist at runtime; star-reexports have no single name
          if ('name' in e && !e.typeOnly) {
            names.add(e.name)
          }
        }
        return {
          code: [...names]
            .map((name) =>
              name === 'default'
                ? 'export default undefined;'
                : `export const ${name} = undefined;`,
            )
            .join('\n'),
          map: null,
        }
      }
      return
    },
  }
}
