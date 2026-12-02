import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Use the installed Next.js flat configs, rather than importing undeclared
// transitive dependencies (which pnpm deliberately does not expose).
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["scripts/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  // These existing Node CLI files use CommonJS; retain their execution format.
  {
    files: ["scratch/inventory-audit.js", "scripts/check-supabase.js", "scripts/migrate-san-pedro-tours.js"],
    languageOptions: { sourceType: "commonjs" },
    rules: { "@typescript-eslint/no-require-imports": ["error", { allowAsImport: true, allow: ["^@supabase/supabase-js$", "^dotenv$", "^path$"] }] },
  },
  globalIgnores([
    "node_modules/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
