// Thème Tailwind (NativeWind) branché sur les jetons de docs/design/tokens.json.
// Les couleurs passent par des variables CSS pour suivre le mode jour / « Carnet de nuit ».
const tokens = require("../../docs/design/tokens.json");

const color = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;
const kebab = (k) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const colors = Object.fromEntries(
  Object.keys(tokens.color.light)
    .filter((k) => tokens.color.light[k].startsWith("#"))
    .map((k) => [kebab(k), color(kebab(k))]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  // « class » : NativeWind refuse sinon tout réglage du thème sur le web. Les couleurs suivent quand même
  // le téléphone grâce aux variables CSS sous @media (prefers-color-scheme: dark) dans global.css.
  darkMode: "class",
  theme: {
    extend: {
      colors,
      fontFamily: {
        display: [tokens.font.family.display],
        body: [tokens.font.family.body],
        medium: [tokens.font.family.bodyMedium],
        semibold: [tokens.font.family.bodySemibold],
        note: [tokens.font.family.note],
      },
      borderRadius: { card: `${tokens.radius.card}px`, control: `${tokens.radius.control}px`, sheet: `${tokens.radius.sheet}px` },
    },
  },
  plugins: [],
};
