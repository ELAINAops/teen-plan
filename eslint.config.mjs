import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Electron 桌面封装：main.cjs 是 CommonJS，renderer 是构建产物
    "desktop/**",
    "release/**",
    // Android 封装：assets 是构建产物
    "android/**",
  ]),
]);

export default eslintConfig;
