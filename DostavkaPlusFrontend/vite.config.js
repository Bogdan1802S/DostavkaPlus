import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { API_URL } = loadEnv(mode, process.cwd(), "API_URL");
  const proxy = { "/api": API_URL || "http://127.0.0.1:8000" };
  return {
    plugins: [react()],
    server: { proxy, strictPort: true },
    preview: { proxy },
  };
});
