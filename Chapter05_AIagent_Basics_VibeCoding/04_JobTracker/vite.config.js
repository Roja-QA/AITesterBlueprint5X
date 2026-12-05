import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Browser data is stored per address (origin). Pinning the port makes the dev
// server fail loudly when 5173 is busy, instead of silently moving to 5174
// where the app would open with an empty database.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, open: true },
  preview: { port: 4173, strictPort: true },
});
