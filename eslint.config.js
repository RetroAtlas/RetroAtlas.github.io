// With no build step, a syntax error or stale reference in the page only
// surfaces when that code path runs in a browser; linting every file is the
// safety net.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", ".claude/"] },
  js.configs.recommended,
  {
    files: ["public/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: globals.browser,
    },
  },
  {
    files: ["tests/**/*.js", "tools/**/*.{js,mjs}", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: globals.node,
    },
  },
];
