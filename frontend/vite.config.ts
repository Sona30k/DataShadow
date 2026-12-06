import { offlinePlugin } from "./scripts/offlinePlugin";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss(), offlinePlugin()],
  test: { environment: "jsdom", restoreMocks: true },
});
