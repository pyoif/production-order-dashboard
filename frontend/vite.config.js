import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  test: {
    environment: 'happy-dom',
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      include: ['src/**/*.{js,vue}'],
      // main.js is the browser entry point: it only creates the app, installs
      // Pinia and mounts. The view, store, form, domain and API adapter it
      // wires are all covered by tests, so the entry file itself is excluded.
      exclude: ['src/main.js'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 }
    }
  }
})
