import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      include: ['src/**/*.js'],
      // server.js is the process entry point: it only binds a port and wires the
      // real SQLite file. Everything it wires (createApp, repository) is covered
      // through the API tests, so the entry file itself is excluded.
      exclude: ['src/presentation/server.js'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 }
    }
  }
})
