import { Pressable, View } from "react-native";

import { type Palette, useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Puce retirable (« Poireaux × » dans le frigo) : un appui la retire. */
  onRemove?: () => void;
  icon?: IconName;
  /** Basilic : « De saison », végé. */
  tone?: "ink" | "basil";
  disabled?: boolean;
};

/**
 * Puce de filtre ou de choix. La pastille visible fait 32 dp, la zone d'appui 48 dp. Sélectionnée, elle
 * passe en encre pleine ; le lecteur d'écran annonce l'état.
 */
export function Chip({ label, selected = false, onPress, onRemove, icon, tone = "ink", disabled }: ChipProps) {
  const { colors } = useTheme();
  const basil = tone === "basil" && !selected;
  const fg = selected ? colors.paper : basil ? colors.basil : colors.ink;
  const removable = Boolean(onRemove);
  return (
    <Pressable
      accessibilityRole={removable ? "button" : "togglebutton"}
      accessibilityLabel={removable ? `Retirer ${label}` : label}
      accessibilityState={removable ? { disabled: Boolean(disabled) } : { checked: selected, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onRemove ?? onPress}
      className={`min-h-12 justify-center ${disabled ? "opacity-40" : ""}`}
    >
      {({ pressed }) => (
        <View
          className={`min-h-8 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] px-3 ${
            selected ? "border-ink bg-ink" : basil ? "border-basil bg-card" : "border-ink bg-card"
          } ${pressed && !selected ? "bg-mie" : ""}`}
        >
          {icon ? <Icon name={icon} size={14} color={fg} /> : null}
          <Text variant="bodySmall" className="font-medium" style={{ color: fg }} maxFontSizeMultiplier={1.6}>
            {label}
          </Text>
          {removable ? <Icon name="close" size={14} color={fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export type TagVariant = "success" | "warning" | "new" | "neutral" | "seasonal";

const TAG: Record<TagVariant, { box: string; text: string; color: keyof Palette }> = {
  success: { box: "bg-basil rounded-full px-2.5 py-0.5", text: "", color: "onBasil" },
  warning: { box: "border-[1.5px] border-tomato rounded-full px-2 py-px", text: "", color: "tomato" },
  new: { box: "bg-ink rounded-[4px] px-2 py-0.5", text: "uppercase tracking-[1px]", color: "card" },
  neutral: { box: "bg-mie rounded-[4px] px-2 py-0.5", text: "", color: "ink" },
  seasonal: { box: "", text: "uppercase tracking-[1.2px]", color: "basil" },
};

/** Étiquette non cliquable : « Tu as tout », « Il manque 1 », « Nouveau », « Végé », « De saison ». */
export function Tag({ label, variant = "neutral", icon }: { label: string; variant?: TagVariant; icon?: IconName }) {
  const { colors } = useTheme();
  const t = TAG[variant];
  return (
    <View className={`flex-row items-center gap-1 self-start ${t.box}`}>
      {icon ? <Icon name={icon} size={12} color={colors[t.color]} /> : null}
      <Text variant="caption" className={`font-semibold ${t.text}`} style={{ color: colors[t.color] }}>
        {label}
      </Text>
    </View>
  );
}

/** Pastille tomate « non lu ». */
export function UnreadDot({ label = "Non lu" }: { label?: string }) {
  return <View accessible accessibilityLabel={label} className="h-2.5 w-2.5 rounded-full bg-tomato" />;
}
