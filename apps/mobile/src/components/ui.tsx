import { type ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, type TextInputProps, View } from "react-native";

/**
 * Composants de base provisoires, fidèles aux jetons de la DA. Le vrai design system mobile
 * (variantes, états, accessibilité complète, animation du tampon) arrive en phase 5.
 */

export function Title({ children }: { children: ReactNode }) {
  return <Text className="font-display text-[26px] leading-[30px] text-ink">{children}</Text>;
}

export function Note({ children }: { children: ReactNode }) {
  return <Text className="font-note text-[22px] leading-[24px] text-tomato">{children}</Text>;
}

export function Body({ children, soft }: { children: ReactNode; soft?: boolean }) {
  return <Text className={`font-body text-[15px] leading-[22px] ${soft ? "text-ink-soft" : "text-ink"}`}>{children}</Text>;
}

export function Card({ children }: { children: ReactNode }) {
  return <View className="rounded-card border-[1.5px] border-ink bg-card p-4 shadow-[2px_3px_0_rgba(30,42,71,1)]">{children}</View>;
}

type ButtonProps = { label: string; onPress: () => void; variant?: "primary" | "secondary"; loading?: boolean; disabled?: boolean };

export function Button({ label, onPress, variant = "primary", loading, disabled }: ButtonProps) {
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      className={`min-h-[48px] items-center justify-center rounded-control border-[1.5px] border-ink px-5 ${primary ? "bg-tomato active:bg-tomato-pressed" : "bg-card"} ${disabled ? "opacity-50" : ""}`}
    >
      {loading ? (
        <ActivityIndicator color={primary ? "#FFFFFF" : undefined} />
      ) : (
        <Text className={`font-semibold text-[15px] ${primary ? "text-on-tomato" : "text-ink"}`}>{label}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string | undefined };

export function Field({ label, error, ...input }: FieldProps) {
  return (
    <View className="gap-1.5">
      <Text className="font-semibold text-[12px] uppercase tracking-[1.2px] text-ink">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#5A6480"
        className={`min-h-[48px] rounded-control border-[1.5px] bg-card px-3 font-body text-[15px] text-ink ${error ? "border-tomato" : "border-ink"}`}
        {...input}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" className="font-body text-[13px] text-tomato">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className="min-h-[44px] flex-row items-center gap-3"
    >
      <View className={`h-6 w-6 items-center justify-center rounded-[4px] border-[1.5px] border-ink ${checked ? "bg-basil" : "bg-card"}`}>
        {checked ? <Text className="font-semibold text-[14px] text-on-basil">✓</Text> : null}
      </View>
      <View className="flex-1">{children}</View>
    </Pressable>
  );
}
