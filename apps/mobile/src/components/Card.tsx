import { type ReactNode } from "react";
import { type AccessibilityActionEvent, type AccessibilityActionInfo, Pressable, View } from "react-native";

import { StampShadow } from "./Button";

type Props = {
  children: ReactNode;
  /** Carte posée sur le carnet (ombre tampon) ou à plat (listes, champs). */
  flat?: boolean;
  /** Zone à remplir : bordure en pointillés couleur quadrillage. */
  dashed?: boolean;
  className?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Actions en plus pour le lecteur d'écran (ex. « Voir le profil » d'une carte du fil, qui ouvre la recette). */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
};

/**
 * Carte de la DA : fond carte, bordure 1,5 px encre, rayon 6, ombre tampon. Cliquable, elle s'enfonce
 * de 2 × 3 px à l'appui, comme un bouton principal.
 */
export function Card({
  children,
  flat,
  dashed,
  className = "",
  onPress,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
}: Props) {
  const border = dashed ? "border-dashed border-grid border-2" : "border-[1.5px] border-ink";
  const surface = `rounded-card bg-card ${border} ${className}`;
  if (!onPress) {
    return (
      <View className="relative">
        {flat || dashed ? null : <StampShadow rounded="rounded-card" />}
        <View className={surface}>{children}</View>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      onPress={onPress}
      className="relative"
    >
      {({ pressed }) => (
        <>
          {flat || pressed ? null : <StampShadow rounded="rounded-card" />}
          <View className={surface} style={pressed && !flat ? { transform: [{ translateX: 2 }, { translateY: 3 }] } : undefined}>
            {children}
          </View>
        </>
      )}
    </Pressable>
  );
}
