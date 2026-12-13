import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    clearMocks: true,
    coverage: {
      reportsDirectory: ".coverage",
      include: [
        "src/App.tsx",
        "src/api/**",
        "src/context/**",
        "src/layouts/**",
        "src/lib/format.ts",
        "src/pages/**",
        "src/components/events/**",
      ],
      exclude: ["src/**/*.test.{ts,tsx}", "src/components/liquid-glass/**"],
    },
  },
});
