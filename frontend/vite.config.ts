import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The deployed API allows one browser origin, http://localhost:5173 (the WebOrigin parameter in template.yaml).
  // If something else already holds the port, fail with an error instead of quietly moving to 5174, where every
  // request would be blocked by CORS.
  server: { port: 5173, strictPort: true },
})
