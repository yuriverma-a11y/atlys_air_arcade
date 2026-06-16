import { defineConfig } from 'vite';

// Fixed port: 5173/5174/5175 belong to the older siblings.
export default defineConfig({
  server: {
    host: true, // expose on the local network so phones on the same WiFi can connect
    port: 5176,
    strictPort: true,
  },
});
