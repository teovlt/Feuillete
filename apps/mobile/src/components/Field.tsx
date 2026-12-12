import { type ComponentRef, forwardRef, type ReactNode, useState } from "react";
import { Pressable, TextInput, type TextInputProps, View } from "react-native";

import { useTheme } from "@/theme";

import { Icon } from "./Icon";
import { Text } from "./Text";

type InputRef = ComponentRef<typeof TextInput>;

type BaseProps = Omit<TextInputProps, "style"> & {
  /** Étiquette visible (capitales) ; elle sert aussi de libellé au lecteur d'écran. */
  label?: string;
  /** Message d'erreur : bordure tomate et message annoncé au lecteur d'écran. */
  error?: string | undefined | null;
  /** Aide sous le champ, quand il n'y a pas d'erreur. */
  hint?: string;
  left?: ReactNode;
  right?: ReactNode;
  /** Zone de note : écriture manuscrite (Caveat) en tomate. */
  handwritten?: boolean;
  className?: string;
};

/**
 * Champ de texte de la DA : fond carte, bordure 1,5 px encre, bordure tomate de 2 px quand on écrit, tomate en
 * cas d'erreur. Hauteur minimale de 48 dp. Le message d'erreur est lu par le lecteur d'écran dès qu'il apparaît.
 */
export const TextField = forwardRef<InputRef, BaseProps>(function TextField(
  { label, error, hint, left, right, handwritten, multiline, className = "", onFocus, onBlur, accessibilityLabel, ...input },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? "border-tomato border-[1.5px]" : focused ? "border-tomato border-2" : "border-ink border-[1.5px]";
  const font = handwritten ? "font-note text-[21px] leading-[24px] text-tomato" : "font-body text-[15px] text-ink";

  return (
    <View className={`gap-1.5 ${className}`}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View
        className={`flex-row gap-2 rounded-control bg-card px-3 ${multiline ? "min-h-[96px] items-start py-2" : "min-h-12 items-center"} ${border}`}
      >
        {left}
        <TextInput
          ref={ref}
          accessibilityLabel={accessibilityLabel ?? label ?? input.placeholder}
          accessibilityHint={error ?? hint}
          accessibilityState={{ disabled: input.editable === false }}
          placeholderTextColor={colors.inkSoft}
          selectionColor={colors.tomato}
          cursorColor={colors.tomato}
          maxFontSizeMultiplier={2}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={`min-h-11 flex-1 py-2 ${font}`}
          {...input}
        />
        {right}
      </View>
      {error ? (
        <View className="flex-row items-start gap-1.5" accessibilityLiveRegion="polite">
          <Icon name="alert" size={16} color={colors.tomato} />
          <Text variant="bodySmall" tone="tomato" className="flex-1 font-semibold">
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="bodySmall" tone="soft">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/** Mot de passe, avec un bouton pour l'afficher ou le masquer. */
export const PasswordField = forwardRef<InputRef, Omit<BaseProps, "secureTextEntry" | "right">>(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false);
  const { colors } = useTheme();
  return (
    <TextField
      ref={ref}
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onPress={() => setVisible((v) => !v)}
          hitSlop={4}
          className="-mr-2 h-11 w-11 items-center justify-center rounded-full active:bg-mie"
        >
          <Icon name={visible ? "eyeoff" : "eye"} size={20} color={colors.inkSoft} />
        </Pressable>
      }
    />
  );
});

type SearchProps = Omit<BaseProps, "left" | "right" | "value" | "onChangeText"> & {
  value: string;
  onChangeText: (text: string) => void;
};

/** Recherche : loupe à gauche, bouton pour effacer dès qu'il y a du texte. */
export const SearchField = forwardRef<InputRef, SearchProps>(function SearchField(
  { value, onChangeText, placeholder = "Une recette, un ingrédient, un ami…", ...props },
  ref,
) {
  const { colors } = useTheme();
  return (
    <TextField
      ref={ref}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      accessibilityLabel={props.label ?? "Rechercher"}
      returnKeyType="search"
      autoCorrect={false}
      {...props}
      left={<Icon name="search" size={20} />}
      right={
        value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Effacer la recherche"
            onPress={() => onChangeText("")}
            hitSlop={4}
            className="-mr-2 h-11 w-11 items-center justify-center rounded-full active:bg-mie"
          >
            <Icon name="close" size={18} color={colors.inkSoft} />
          </Pressable>
        ) : null
      }
    />
  );
});

/** Zone de texte sur plusieurs lignes, avec compteur si `maxLength` est donné. */
export const TextArea = forwardRef<InputRef, Omit<BaseProps, "multiline">>(function TextArea({ maxLength, value, hint, ...props }, ref) {
  const counter = maxLength != null ? `${(value ?? "").length} / ${maxLength}` : undefined;
  return <TextField ref={ref} multiline maxLength={maxLength} value={value} hint={hint ?? counter} {...props} />;
});

type StepperProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Texte affiché (« 4 pers. ») ; par défaut le nombre. */
  format?: (value: number) => string;
};

/**
 * Compteur − / + (portions…). Pour le lecteur d'écran, c'est un réglage : on l'ajuste en balayant vers le
 * haut ou le bas, et chaque bouton a sa propre cible de 48 dp.
 */
export function Stepper({ label, value, onChange, min = 1, max = 99, format = String }: StepperProps) {
  const { colors } = useTheme();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  const button = (dir: -1 | 1) => {
    const disabled = dir < 0 ? value <= min : value >= max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? `Moins, ${label}` : `Plus, ${label}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => set(value + dir)}
        className={`h-12 w-12 items-center justify-center rounded-full active:bg-mie ${disabled ? "opacity-30" : ""}`}
      >
        <Icon name={dir < 0 ? "minus" : "plus"} size={18} color={colors.ink} />
      </Pressable>
    );
  };
  return (
    <View
      accessible={false}
      className="flex-row items-center self-start rounded-full border-[1.5px] border-ink bg-card"
      accessibilityLabel={label}
    >
      {button(-1)}
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: format(value) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
        className="min-w-12 items-center px-1"
      >
        <Text variant="subtitle">{format(value)}</Text>
      </View>
      {button(1)}
    </View>
  );
}
