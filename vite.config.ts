import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Backend HTTP API (see backend/.env API_PORT). The dashboard talks to it via the
// `/api` prefix, proxied here so the browser never makes a cross-origin request.
const API_TARGET = process.env.VITE_API_TARGET || 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
