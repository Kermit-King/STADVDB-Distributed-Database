import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_PROXY_')
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:3001'
  const nodes = Object.fromEntries([1, 2, 3].flatMap((node) => {
    const nodeTarget = env[`API_PROXY_NODE${node}_TARGET`] || (node === 1 ? target : undefined)
    return nodeTarget ? [[`/api/node${node}`, { target: nodeTarget, rewrite: (path: string) => path.replace(`/api/node${node}`, '') }]] : []
  }))
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { ...nodes, '/api': target, '/health': target } },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
