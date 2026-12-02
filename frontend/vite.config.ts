import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), 'API_PROXY_').API_PROXY_TARGET || 'http://127.0.0.1:3001'
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { '/api': target, '/health': target } },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
