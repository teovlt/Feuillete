// Génère src/theme/global.css (variables de couleur jour / nuit) depuis docs/design/tokens.json.
import { readFileSync, writeFileSync } from "node:fs";

const tokens = JSON.parse(readFileSync(new URL("../../../docs/design/tokens.json", import.meta.url), "utf8"));
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 3 - 1), 16)).join(" ");
const kebab = (k) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const names = Object.keys(tokens.color.light).filter((k) => tokens.color.light[k].startsWith("#"));
const vars = (scheme, indent) => names.map((k) => `${indent}--color-${kebab(k)}: ${toRgb(tokens.color[scheme][k])};`).join("\n");

const css = `/* Généré depuis docs/design/tokens.json (couleurs jour / « Carnet de nuit »). Ne pas modifier à la main :
   relancer \`pnpm --filter @feuillete/mobile theme\` après une modification des jetons. */
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
${vars("light", "  ")}
}

@media (prefers-color-scheme: dark) {
  :root {
${vars("dark", "    ")}
  }
}
`;
writeFileSync(new URL("../src/theme/global.css", import.meta.url), css);
console.log(`global.css : ${names.length} couleurs`);
