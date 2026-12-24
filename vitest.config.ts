import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['app/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Its import.meta.glob has to be transformed to load the routes
    server: { deps: { inline: ['honox'] } },
  },
})
