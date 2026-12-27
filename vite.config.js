import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Konfigurasi Vite: menghubungkan Vite dengan plugin React (JSX & Fast Refresh)
export default defineConfig({
  plugins: [react()],
})
