/**
 * Jetons de la DA « Carnet de cuisine », lus dans docs/design/tokens.json (la source de vérité).
 * Les classes NativeWind couvrent le cas courant ; ce module sert là où une classe ne suffit pas :
 * couleurs passées à un SVG, durées d'animation, tailles calculées.
 */
import tokens from "../../../../docs/design/tokens.json";

export type ColorScheme = "light" | "dark";
export type ColorToken = keyof typeof tokens.color.light;
export type Palette = Record<ColorToken, string>;
export type Section = keyof typeof tokens.color.sections;
export type TextVariant = keyof typeof tokens.font.scale;

export const palettes: Record<ColorScheme, Palette> = { light: tokens.color.light, dark: tokens.color.dark };
export const fonts = tokens.font.family;
export const textStyles = tokens.font.scale;
export const space = tokens.space;
export const radius = tokens.radius;
export const border = tokens.border;
export const shadow = tokens.shadow;
export const texture = tokens.texture;
export const logo = tokens.logo;
export const motion = tokens.motion;

/** Zone tactile minimale, en dp (48 : recommandation Android, au-dessus des 44 de la DA). */
export const touchTarget = tokens.touchTarget;

/** Ordre des intercalaires au bord droit du carnet. */
export const SECTIONS: Section[] = ["decouvrir", "recettes", "courses", "carnet"];
export const SECTION_LABELS: Record<Section, string> = {
  decouvrir: "Découvrir",
  recettes: "Recettes",
  courses: "Courses",
  carnet: "Carnet",
};

/** Couleur de l'intercalaire d'une section. */
export function sectionColor(palette: Palette, section: Section): string {
  return palette[tokens.color.sections[section] as ColorToken];
}

/**
 * Agrandissement maximal du texte selon le style. La DA garantit la mise en page jusqu'à ×1,3 ; le texte courant
 * peut aller plus loin (accessibilité), les gros titres restent plafonnés pour ne pas déborder.
 */
export const maxFontScale: Record<TextVariant, number> = {
  display: 1.3,
  title: 1.3,
  cardTitle: 1.5,
  cookingStep: 1.3,
  subtitle: 2,
  body: 2,
  bodySmall: 2,
  label: 1.6,
  caption: 1.6,
  note: 1.5,
};

/** Variables CSS d'un schéma (« 30 42 71 »), au format attendu par les couleurs Tailwind de tailwind.config.js. */
export function cssVariables(scheme: ColorScheme): Record<string, string> {
  const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  const entries = Object.entries(palettes[scheme])
    .filter(([, value]) => value.startsWith("#"))
    .map(([name, value]) => [`--color-${kebab(name)}`, hexToRgbTriplet(value)]);
  return Object.fromEntries(entries);
}

export function hexToRgbTriplet(hex: string): string {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");
}

/** Luminance relative WCAG d'une couleur #RRGGBB. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG entre deux couleurs #RRGGBB (de 1 à 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
