import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  server: {
    // Allow the ngrok host used for testing in Bluefy (explicit whitelist).
    allowedHosts: ['stoppage-karate-oasis.ngrok-free.dev'],
  },
  plugins: [
    react(),
    viteSingleFile(),
  ],
})
