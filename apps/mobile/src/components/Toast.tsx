import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, View } from "react-native";

import { motion, palettes, useReducedMotion, useTheme } from "@/theme";

import { IconButton, StampShadow } from "./Button";
import { Icon } from "./Icon";
import { Mark } from "./Mark";
import { Text } from "./Text";

export type ToastVariant = "success" | "info" | "error" | "offline";

export type ToastOptions = {
  message: string;
  detail?: string;
  variant?: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
};

type ToastProps = ToastOptions & { onDismiss?: () => void };

/** Les erreurs et le hors-ligne restent jusqu'à ce qu'on les ferme (DA, page « Le tampon partout »). */
const isSticky = (variant: ToastVariant) => variant === "error" || variant === "offline";

/**
 * Message bref en bas de l'écran. Succès : fond encre et tampon (« Recette tamponnée ! ») ; info : carte ;
 * erreur et hors-ligne : carte avec une croix pour fermer.
 */
export function Toast({ message, detail, variant = "info", actionLabel, onAction, onDismiss }: ToastProps) {
  const { colors, scheme } = useTheme();
  const dark = variant === "success";
  // Sur l'aplat encre, le rouge d'action est celui de l'autre schéma (corail sur bleu nuit, tomate sur crème).
  const actionColor = dark ? palettes[scheme === "light" ? "dark" : "light"].tomato : colors.tomato;
  const fg = dark ? "paper" : "ink";
  return (
    <View className="relative">
      {dark ? null : <StampShadow rounded="rounded-lg" />}
      <View
        className={`min-h-14 flex-row items-center gap-3 rounded-lg py-2.5 pl-3.5 pr-2 ${dark ? "bg-ink" : "border-[1.5px] border-ink bg-card"}`}
      >
        {variant === "success" ? <Mark size={32} variant="mono" color={actionColor} label={null} /> : null}
        {variant === "info" ? <Icon name="check" size={20} color={colors.basil} /> : null}
        {variant === "error" ? <Icon name="alert" size={20} color={colors.tomato} /> : null}
        {variant === "offline" ? <Icon name="wifioff" size={20} color={colors.ink} /> : null}
        <View className="flex-1 py-1">
          <Text variant="body" tone={fg} className="font-medium">
            {message}
          </Text>
          {detail ? (
            <Text variant="bodySmall" tone={dark ? "paper" : "soft"}>
              {detail}
            </Text>
          ) : null}
        </View>
        {actionLabel ? (
          <Pressable accessibilityRole="button" onPress={onAction} hitSlop={6} className="min-h-12 justify-center px-2">
            <Text variant="label" style={{ color: actionColor }}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
        {isSticky(variant) && onDismiss ? <IconButton icon="close" label="Fermer le message" variant="plain" onPress={onDismiss} /> : null}
      </View>
    </View>
  );
}

type ToastApi = { show: (options: ToastOptions) => void; hide: () => void };
const ToastContext = createContext<ToastApi | null>(null);

/**
 * Affiche un toast à la fois, au-dessus de la barre d'onglets (`bottomOffset`), 4 s ou jusqu'à l'action.
 * Il est annoncé au lecteur d'écran.
 */
export function ToastProvider({ children, bottomOffset = 88 }: { children: ReactNode; bottomOffset?: number }) {
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const reduced = useReducedMotion();
  const appear = useState(() => new Animated.Value(0))[0];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((options: ToastOptions) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...options, id: Date.now() });
    AccessibilityInfo.announceForAccessibility([options.message, options.detail].filter(Boolean).join(". "));
    if (!isSticky(options.variant ?? "info")) timer.current = setTimeout(() => setToast(null), motion.toastMs);
  }, []);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  useEffect(() => {
    if (!toast) return;
    appear.setValue(0);
    Animated.timing(appear, { toValue: 1, duration: motion.duration.base, useNativeDriver: true }).start();
  }, [toast, appear]);

  const api = useMemo(() => ({ show, hide }), [show, hide]);
  const style = {
    opacity: appear,
    transform: reduced ? [] : [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? (
        <Animated.View
          key={toast.id}
          accessibilityLiveRegion="polite"
          pointerEvents="box-none"
          style={[{ position: "absolute", left: 16, right: 16, bottom: bottomOffset }, style]}
        >
          <Toast
            {...toast}
            onAction={() => {
              toast.onAction?.();
              hide();
            }}
            onDismiss={hide}
          />
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

/** `const toast = useToast(); toast.show({ message: "Enregistrée dans ton carnet" })`. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast doit être utilisé sous un ToastProvider.");
  return api;
}
