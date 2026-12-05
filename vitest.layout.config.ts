import { defineConfig } from "vitest/config";
import config from "./vitest.config";

export default defineConfig({
  ...config,
  test: { ...config.test, include: ["tests/**/*.browser.ts"], testTimeout: 15000 },
});
