import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  root: "client",
  base: process.env.VITE_BASE || (command === "build" ? "/babbled-cms-playground/" : "/"),
  plugins: [react()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
  preview: {
    port: 4173,
    proxy: {},
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:4173",
      "/uploads": "http://127.0.0.1:4173",
    },
  },
}));
