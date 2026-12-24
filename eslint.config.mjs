import js from "@eslint/js";
import globals from "globals";
export default [
  js.configs.recommended,
  { files: ["assets/js/*.js"], languageOptions: { globals: globals.browser } },
  {
    files: ["tools/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
