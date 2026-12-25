import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
    plugins: [react(), tailwindcss()],
  // During development, /api requests go to the Python server.
    server: { proxy: { '/api': 'http://127.0.0.1:5000' } },
})