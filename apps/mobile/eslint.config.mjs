import base from "@feuillete/config/eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  ...base,
  { ignores: ["babel.config.js", "metro.config.js", "tailwind.config.js", "jest.setup.js", "scripts/**", ".expo/**", "expo-env.d.ts"] },
  reactHooks.configs.flat["recommended-latest"] ?? reactHooks.configs["recommended-latest"],
  { languageOptions: { globals: { ...globals.browser } } },
];
