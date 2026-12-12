import { type ReactNode, useEffect, useState } from "react";
import { Animated, Modal, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { motion, ThemeProvider, useReducedMotion, useTheme } from "@/theme";

import { Button, IconButton } from "./Button";
import { Text } from "./Text";

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Bouton principal en pied de feuille. */
  footer?: ReactNode;
};

/**
 * Feuille du bas (filtres, partage, signalement, « Ajouter aux courses ») : rayon 12, fond carte, voile encre.
 * Elle se ferme par la croix, en touchant le voile ou par le bouton retour d'Android ; le lecteur d'écran reste
 * dans la feuille tant qu'elle est ouverte. Elle monte en 200 ms (fondu seul si moins d'animations).
 */
export function BottomSheet({ visible, onClose, title, children, footer }: SheetProps) {
  const { colors, scheme } = useTheme();
  const reduced = useReducedMotion();
  const rise = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    if (!visible) return;
    rise.setValue(reduced ? 0 : 1);
    Animated.timing(rise, { toValue: 0, duration: motion.duration.base, useNativeDriver: true }).start();
  }, [visible, reduced, rise]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* La modale est une nouvelle racine : on y repasse le schéma courant. */}
      <ThemeProvider scheme={scheme}>
        <View className="flex-1 justify-end">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fermer"
            onPress={onClose}
            className="absolute inset-0"
            style={{ backgroundColor: colors.scrim }}
          />
          {/* Les vues animées ne prennent pas les classes NativeWind : la forme est sur la vue intérieure. */}
          <Animated.View
            accessibilityViewIsModal
            style={{ maxHeight: "90%", transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, 48] }) }] }}
          >
            <View className="rounded-t-sheet border-x-[1.5px] border-t-[1.5px] border-ink bg-card">
              <SafeAreaView edges={["bottom"]}>
                <View className="items-center pt-2">
                  <View className="h-1 w-10 rounded-full bg-grid" />
                </View>
                {title ? (
                  <View className="flex-row items-center gap-3 pb-1 pl-5 pr-3 pt-2">
                    <Text variant="cardTitle" accessibilityRole="header" className="flex-1">
                      {title}
                    </Text>
                    <IconButton icon="close" label="Fermer" variant="plain" onPress={onClose} />
                  </View>
                ) : null}
                <View className="gap-3 px-5 pb-4 pt-2">{children}</View>
                {footer ? <View className="px-5 pb-4">{footer}</View> : null}
              </SafeAreaView>
            </View>
          </Animated.View>
        </View>
      </ThemeProvider>
    </Modal>
  );
}

type DialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
  cancelLabel?: string;
  onCancel: () => void;
  /** Action irréversible (supprimer) : bouton danger. */
  destructive?: boolean;
  loading?: boolean;
  /** Contenu en plus (ex. saisir son pseudo pour supprimer le compte). */
  children?: ReactNode;
  confirmDisabled?: boolean;
};

/** Dialogue de confirmation (supprimer une recette, son compte…). Centré, sans fermeture au toucher du voile. */
export function Dialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  cancelLabel = "Annuler",
  onCancel,
  destructive,
  loading,
  children,
  confirmDisabled,
}: DialogProps) {
  const { colors, scheme } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <ThemeProvider scheme={scheme}>
        <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: colors.scrim }}>
          <View accessibilityViewIsModal className="w-full max-w-[400px] gap-4 rounded-sheet border-[1.5px] border-ink bg-card p-5">
            <Text variant="cardTitle" accessibilityRole="header">
              {title}
            </Text>
            {message ? <Text tone="soft">{message}</Text> : null}
            {children}
            <View className="gap-2.5">
              <Button
                label={confirmLabel}
                variant={destructive ? "danger" : "primary"}
                onPress={onConfirm}
                loading={loading}
                disabled={confirmDisabled}
                icon={destructive ? "trash" : undefined}
              />
              <Button label={cancelLabel} variant="ghost" onPress={onCancel} disabled={loading} />
            </View>
          </View>
        </View>
      </ThemeProvider>
    </Modal>
  );
}
