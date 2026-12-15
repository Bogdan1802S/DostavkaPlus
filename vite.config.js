import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const proxy = { "/api": process.env.API_URL || "http://127.0.0.1:8000" };
export default defineConfig({
  plugins: [react()],
  server: {
    proxy,
    strictPort: true,
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/*.db*",
        "**/.venv/**",
        "**/backend/**",
        "**/.docs/**",
      ],
    },
  },
  preview: { proxy },
});
