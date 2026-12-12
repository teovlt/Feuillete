import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { maxFontScale, type TextVariant } from "@/theme";

/** Styles de texte de la DA (§5), en classes NativeWind. */
const VARIANT: Record<TextVariant, string> = {
  display: "font-display text-[34px] leading-[38px]",
  title: "font-display text-[26px] leading-[30px]",
  cardTitle: "font-display text-[19px] leading-[23px]",
  cookingStep: "font-display text-[27px] leading-[34px]",
  subtitle: "font-semibold text-[16px] leading-[22px]",
  body: "font-body text-[15px] leading-[22px]",
  bodySmall: "font-body text-[13px] leading-[18px]",
  label: "font-semibold text-[12px] leading-[16px] uppercase tracking-[1.2px]",
  caption: "font-body text-[11px] leading-[14px]",
  // La note manuscrite est toujours en tomate (une par écran au plus).
  note: "font-note text-[22px] leading-[24px]",
};

export type Tone = "ink" | "soft" | "tomato" | "basil" | "onTomato" | "onBasil" | "paper";
const TONE: Record<Tone, string> = {
  ink: "text-ink",
  soft: "text-ink-soft",
  tomato: "text-tomato",
  basil: "text-basil",
  onTomato: "text-on-tomato",
  onBasil: "text-on-basil",
  paper: "text-paper",
};

// Groupes de classes qu'une classe passée en prop remplace (taille, interligne, interlettrage, police) : deux
// classes du même groupe sur un élément n'ont pas d'ordre garanti avec NativeWind.
const GROUPS = [/^text-\[/, /^leading-/, /^tracking-/, /^font-/];

/** Fusionne les classes du style avec celles passées en prop, ces dernières l'emportant. */
export function mergeClasses(base: string, extra: string): string {
  const added = extra.split(/\s+/).filter(Boolean);
  const kept = base.split(/\s+/).filter((c) => !GROUPS.some((g) => g.test(c) && added.some((a) => g.test(a))));
  return [...kept, ...added].join(" ");
}

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: Tone; className?: string };

/**
 * Texte de l'app. Il suit la taille de texte du téléphone (plafonnée par style : voir maxFontScale) et
 * les titres sont annoncés comme en-têtes au lecteur d'écran.
 */
export function Text({ variant = "body", tone, className = "", ...props }: TextProps) {
  const color = TONE[tone ?? (variant === "note" ? "tomato" : "ink")];
  const isHeading = variant === "display" || variant === "title";
  return (
    <RNText
      accessibilityRole={isHeading ? "header" : undefined}
      maxFontSizeMultiplier={maxFontScale[variant]}
      className={mergeClasses(`${VARIANT[variant]} ${color}`, className)}
      {...props}
    />
  );
}
