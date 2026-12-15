import { type ReactNode, useEffect, useState } from "react";
import { Animated, Pressable, View } from "react-native";

import { formatRating } from "@/lib/format";
import { motion, useReducedMotion, useTheme } from "@/theme";

import { Icon } from "./Icon";
import { Text } from "./Text";

type CheckboxProps = {
  checked: boolean;
  /** « En partie » (tous les ingrédients d'un groupe ne sont pas cochés). */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  children?: ReactNode;
  disabled?: boolean;
  /** Case à cocher obligatoire laissée vide : bord et libellé tomate. */
  error?: boolean;
};

/** Case à cocher : tomate cochée, trait blanc en partie. Toute la ligne (48 dp) est cliquable. */
export function Checkbox({ checked, indeterminate = false, onChange, label, children, disabled, error = false }: CheckboxProps) {
  const { colors } = useTheme();
  const on = checked || indeterminate;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: indeterminate ? "mixed" : checked, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      className={`min-h-12 flex-row items-center gap-3 ${disabled ? "opacity-40" : ""}`}
    >
      <View
        className={`h-[22px] w-[22px] items-center justify-center rounded-[4px] ${error ? "border-2 border-tomato" : "border-[1.5px] border-ink"} ${on ? "bg-tomato" : "bg-card"}`}
      >
        {indeterminate ? (
          <View className="h-[2.5px] w-2.5 rounded-sm bg-on-tomato" />
        ) : checked ? (
          <Icon name="check" size={14} strokeWidth={3.5} color={colors.onTomato} />
        ) : null}
      </View>
      {label ? (
        <Text className="flex-1" variant="body" tone={error ? "tomato" : undefined}>
          {label}
        </Text>
      ) : null}
      {children ? <View className="flex-1">{children}</View> : null}
    </Pressable>
  );
}

type RadioProps = { selected: boolean; onSelect: () => void; label: string; disabled?: boolean };

/** Bouton radio (un choix parmi plusieurs : visibilité, motif de signalement…). */
export function Radio({ selected, onSelect, label, disabled }: RadioProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onSelect}
      className={`min-h-12 flex-row items-center gap-3 ${disabled ? "opacity-40" : ""}`}
    >
      <View className="h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] border-ink bg-card">
        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-tomato" /> : null}
      </View>
      <Text className="flex-1">{label}</Text>
    </Pressable>
  );
}

type SwitchProps = { value: boolean; onValueChange: (value: boolean) => void; label: string; disabled?: boolean };

/** Interrupteur : basilic activé, mie désactivé ; le rond glisse en 120 ms (fondu si moins d'animations). */
export function Switch({ value, onValueChange, label, disabled }: SwitchProps) {
  const reduced = useReducedMotion();
  const x = useState(() => new Animated.Value(value ? 1 : 0))[0];
  useEffect(() => {
    Animated.timing(x, { toValue: value ? 1 : 0, duration: reduced ? 0 : motion.duration.fast, useNativeDriver: true }).start();
  }, [value, reduced, x]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={10}
      className={`justify-center ${disabled ? "opacity-40" : ""}`}
    >
      <View className={`h-7 w-[46px] justify-center rounded-full border-[1.5px] border-ink px-0.5 ${value ? "bg-basil" : "bg-mie"}`}>
        {/* Les vues animées ne prennent pas les classes NativeWind : le style visuel est sur la vue intérieure. */}
        <Animated.View style={{ transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }}>
          <View className="h-5 w-5 rounded-full border-[1.5px] border-ink bg-card" />
        </Animated.View>
      </View>
    </Pressable>
  );
}

type RatingProps = {
  value: number | null;
  /** Sans onChange, la note est seulement affichée. */
  onChange?: (value: number) => void;
  size?: number;
};

/** Note sur 5 en étoiles tomate (les étoiles actives sont pleines, seule exception au trait avec le cœur). */
export function Rating({ value, onChange, size = 18 }: RatingProps) {
  const { colors } = useTheme();
  const current = value ?? 0;
  if (!onChange) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={value == null ? "Pas encore notée" : `Note : ${formatRating(current)} sur 5`}
        className="flex-row gap-0.5"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Icon
            key={n}
            name="star"
            size={size}
            filled={n <= Math.round(current)}
            color={n <= Math.round(current) ? colors.tomato : colors.ink}
          />
        ))}
      </View>
    );
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Ta note" className="flex-row">
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityLabel={`${n} sur 5`}
          accessibilityState={{ checked: current === n }}
          onPress={() => onChange(n)}
          className="h-12 w-12 items-center justify-center"
        >
          <Icon name="star" size={Math.max(size, 28)} filled={n <= current} color={n <= current ? colors.tomato : colors.ink} />
        </Pressable>
      ))}
    </View>
  );
}
