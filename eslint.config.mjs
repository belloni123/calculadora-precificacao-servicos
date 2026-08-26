import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", ".test-dist/**", "node_modules/**", "out/**", "dist/**", "build/**", "next-env.d.ts"])
]);
