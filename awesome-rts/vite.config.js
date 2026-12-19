import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { attach } from './service.js'
function configure(server) {
  if (server.httpServer) attach(server.httpServer)
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'rimefront', configureServer: configure, configurePreviewServer: configure },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-renderer', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*'] },
    watch: { ignored: ['**/*.sqlite*'] },
  },
})
