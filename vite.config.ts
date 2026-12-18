import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Three.js lives in its own lazily-loaded chunk (see Sky.tsx), so a ~600 kB chunk is expected
  build: { chunkSizeWarningLimit: 800 },
})
