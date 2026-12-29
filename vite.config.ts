import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    // The page asks for /api/notes; the API serves /notes.
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${process.env.PORT ?? 3001}`,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    reporters: ["default", "junit"],
    outputFile: { junit: "artifacts/unit.xml" },
  },
});
