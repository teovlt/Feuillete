/**
 * Thème Feuilleté, généré à la main depuis tokens.json (DA validée le 2026-12-11).
 * À déplacer dans packages/config (phase 3) puis à brancher sur NativeWind (phase 5).
 */
import tokens from './tokens.json';

export type ColorScheme = 'light' | 'dark';
export type ColorToken = keyof typeof tokens.color.light;
export type Section = keyof typeof tokens.color.sections;
export type TextStyleName = keyof typeof tokens.font.scale;

export const colors = tokens.color;
export const fonts = tokens.font.family;
export const textStyles = tokens.font.scale;
export const space = tokens.space;
export const radius = tokens.radius;
export const border = tokens.border;
export const shadow = tokens.shadow;
export const texture = tokens.texture;
export const logo = tokens.logo;
export const motion = tokens.motion;
export const touchTarget = tokens.touchTarget;

/** Couleur d'un jeton pour un schéma donné. */
export function color(scheme: ColorScheme, name: ColorToken): string {
  return tokens.color[scheme][name];
}

/** Couleur de l'intercalaire d'une section (Découvrir, Recettes, Courses, Carnet). */
export function sectionColor(scheme: ColorScheme, section: Section): string {
  return color(scheme, tokens.color.sections[section] as ColorToken);
}

/** Extrait de config Tailwind / NativeWind : couleurs pilotées par variables CSS jour/nuit. */
export const tailwindColors = Object.fromEntries(
  (Object.keys(tokens.color.light) as ColorToken[]).map((name) => [name, `var(--color-${name})`]),
) as Record<ColorToken, string>;

/** Variables CSS à injecter par schéma (vars() de NativeWind). */
export function cssVariables(scheme: ColorScheme): Record<string, string> {
  return Object.fromEntries(
    (Object.keys(tokens.color[scheme]) as ColorToken[]).map((name) => [`--color-${name}`, tokens.color[scheme][name]]),
  );
}
