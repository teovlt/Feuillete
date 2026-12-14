import * as Haptics from "expo-haptics";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Pressable, type PressableProps, View } from "react-native";

import { plural } from "@/lib/format";
import { motion, shadow, useReducedMotion, useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Loader } from "./Loader";
import { Mark } from "./Mark";
import { Text } from "./Text";
import { formatNumber } from "@/lib/i18n";

const PRESS_OFFSET = { transform: [{ translateX: shadow.stamp.offsetX }, { translateY: shadow.stamp.offsetY }] };

/**
 * Ombre tampon (DA §7) : un aplat encre décalé de 2 × 3 px, sans flou. Une vraie vue plutôt qu'une ombre
 * système : même rendu sur Android, iOS et web, et elle suit le schéma jour / nuit par les jetons.
 */
export function StampShadow({ rounded = "rounded-control" }: { rounded?: string }) {
  return <View pointerEvents="none" className={`absolute inset-0 bg-ink ${rounded}`} style={PRESS_OFFSET} />;
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const SURFACE: Record<ButtonVariant, { idle: string; pressed: string; text: "onTomato" | "ink" | "tomato" }> = {
  primary: { idle: "bg-tomato border-ink", pressed: "bg-tomato-pressed border-ink", text: "onTomato" },
  secondary: { idle: "bg-card border-ink", pressed: "bg-mie border-ink", text: "ink" },
  ghost: { idle: "border-transparent", pressed: "bg-mie border-transparent", text: "ink" },
  danger: { idle: "bg-card border-tomato", pressed: "bg-mie border-tomato", text: "tomato" },
};

type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: "md" | "sm";
  loading?: boolean;
  disabled?: boolean;
  /** Icône ou élément avant le libellé. */
  icon?: IconName;
  leading?: ReactNode;
  className?: string;
};

/**
 * Bouton. Principal (tomate, un seul par écran), secondaire, discret (souligné) ou danger. Appuyé, le
 * principal perd son ombre et s'enfonce de 2 × 3 px, comme un tampon. Hauteur minimale de 48 dp.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  leading,
  className = "",
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;
  const s = SURFACE[variant];
  const textColor = variant === "primary" ? colors.onTomato : variant === "danger" ? colors.tomato : colors.ink;
  const height = size === "md" ? "min-h-[50px] px-5" : "min-h-[48px] px-4";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      className={`relative ${className}`}
      {...rest}
    >
      {({ pressed }) => {
        const down = pressed && !inactive;
        const look = disabled ? "bg-mie border-ink-soft opacity-60" : down ? s.pressed : s.idle;
        return (
          <>
            {variant === "primary" && !down && !disabled ? <StampShadow /> : null}
            <View
              className={`flex-row items-center justify-center gap-2 rounded-control border-[1.5px] ${height} ${look}`}
              style={down && variant === "primary" ? PRESS_OFFSET : undefined}
            >
              {loading ? (
                <Loader size={20} color={textColor} label={`${label}, en cours`} />
              ) : (
                <>
                  {leading}
                  {icon ? <Icon name={icon} size={18} color={disabled ? colors.inkSoft : textColor} /> : null}
                  <Text
                    variant="subtitle"
                    tone={disabled ? "soft" : s.text}
                    className={`${size === "sm" ? "text-[14px]" : "text-[15px]"} ${variant === "ghost" ? "underline" : ""}`}
                    numberOfLines={2}
                  >
                    {label}
                  </Text>
                </>
              )}
            </View>
          </>
        );
      }}
    </Pressable>
  );
}

type IconButtonProps = Omit<PressableProps, "children" | "style"> & {
  icon: IconName;
  /** Obligatoire : c'est ce que dit le lecteur d'écran. */
  label: string;
  onPress?: () => void;
  variant?: "outline" | "plain" | "ink";
  /** Pastille (notifications non lues…). */
  badge?: number;
  /** État actif (enregistrée…) : icône en tomate, pleine pour le cœur et l'étoile. */
  active?: boolean;
  disabled?: boolean;
  className?: string;
};

/** Bouton rond à icône, 48 dp. La variante encre (avec ombre tomate) sert au « + Créer ». */
export function IconButton({
  icon,
  label,
  onPress,
  variant = "outline",
  badge,
  active,
  disabled,
  className = "",
  ...rest
}: IconButtonProps) {
  const { colors } = useTheme();
  const color = variant === "ink" ? colors.paper : active ? colors.tomato : colors.ink;
  const look = { outline: "border-[1.5px] border-ink bg-card", plain: "", ink: "bg-ink" }[variant];
  const a11yLabel = badge ? `${label}, ${plural(badge, "nouvelle", "nouvelles")}` : label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ disabled: Boolean(disabled), selected: active }}
      disabled={disabled}
      onPress={onPress}
      className={`relative h-12 w-12 ${disabled ? "opacity-40" : ""} ${className}`}
      {...rest}
    >
      {({ pressed }) => (
        <>
          {variant === "ink" && !pressed ? (
            <View pointerEvents="none" className="absolute inset-0 rounded-full bg-tomato" style={PRESS_OFFSET} />
          ) : null}
          <View
            className={`h-12 w-12 items-center justify-center rounded-full ${look} ${pressed && variant !== "ink" ? "bg-mie" : ""}`}
            style={pressed && variant === "ink" ? PRESS_OFFSET : undefined}
          >
            <Icon name={icon} size={variant === "ink" ? 26 : 22} color={color} filled={active && (icon === "heart" || icon === "star")} />
          </View>
          {badge ? (
            <View
              pointerEvents="none"
              className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full border-[1.5px] border-paper bg-tomato px-1"
            >
              <Text variant="caption" tone="onTomato" className="font-semibold" maxFontSizeMultiplier={1.2}>
                {badge > 99 ? "99+" : badge}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

type StampButtonProps = {
  /** Nombre de personnes distinctes qui ont fait la recette. */
  count: number;
  /** Je l'ai déjà tamponnée. */
  stamped: boolean;
  onPress?: () => void;
  disabled?: boolean;
};

/**
 * « On ne like pas, on tamponne » (DA §9) : pastille avec le tampon et le compteur. Au passage à
 * « tamponnée », le tampon retombe avec un léger rebond et une vibration courte.
 */
export function StampButton({ count, stamped, onPress, disabled }: StampButtonProps) {
  const reduced = useReducedMotion();
  const scale = useState(() => new Animated.Value(1))[0];
  const wasStamped = useRef(stamped);

  useEffect(() => {
    if (stamped && !wasStamped.current) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      if (!reduced) {
        scale.setValue(motion.stamp.fromScale);
        Animated.spring(scale, { toValue: 1, ...motion.stamp.spring, useNativeDriver: true }).start();
      }
    }
    wasStamped.current = stamped;
  }, [stamped, reduced, scale]);

  const people = count ? plural(count, "personne l'a faite", "personnes l'ont faite") : "Personne ne l'a encore faite";
  return (
    <Pressable
      accessibilityRole="togglebutton"
      accessibilityLabel={stamped ? `Tamponnée. ${people}` : `Tamponner. ${people}`}
      accessibilityState={{ checked: stamped, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-1.5 self-start rounded-full border-[1.5px] border-tomato py-1 pl-2 pr-4 active:opacity-80 ${
        stamped ? "bg-tomato" : "bg-card"
      } ${disabled ? "opacity-40" : ""}`}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Mark size={32} variant={stamped ? "white" : "stamp"} label={null} />
      </Animated.View>
      <Text variant="subtitle" tone={stamped ? "onTomato" : "tomato"}>
        {formatNumber(count)}
      </Text>
    </Pressable>
  );
}
