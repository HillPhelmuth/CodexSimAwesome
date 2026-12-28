import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { serveMountain } from './service.js'
import process from 'node:process'

function mount(server) {
  if (server.httpServer) serveMountain(server.httpServer, process.env.MOUNTAIN_DIR)
}
export default defineConfig({
  plugins: [react(), { name: 'mountain', configureServer: mount, configurePreviewServer: mount }],
  server: { watch: { ignored: ['**/.data/**', '**/.cache/**'] } },
  build: {
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/')) return 'three'
        },
      },
    },
  },
})
