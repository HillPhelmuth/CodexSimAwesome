import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { attachRelay } from './relay.js'
const configure = (server) => {
  if (server.httpServer) attachRelay(server.httpServer)
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'fight-relay', configureServer: configure, configurePreviewServer: configure },
  ],
})
