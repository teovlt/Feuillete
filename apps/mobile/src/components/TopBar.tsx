import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme";

import { IconButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Mark } from "./Mark";
import { Text } from "./Text";

/**
 * Barre du haut des écrans principaux : la marque seule à gauche (le tampon, jamais le logo empilé, règle de
 * la DA), les actions à droite (cloche avec pastille…).
 */
export function BrandBar({ right }: { right?: ReactNode }) {
  return (
    <View className="min-h-14 flex-row items-center justify-between py-1">
      <Mark size={44} />
      <View className="flex-row items-center gap-2">{right}</View>
    </View>
  );
}

type TopBarProps = {
  title: string;
  /** Retour (flèche) ou fermeture (croix, pour les écrans en plein écran comme le mode cuisine). */
  left?: "back" | "close" | null;
  onLeft?: () => void;
  right?: ReactNode;
};

/** Barre du haut d'un écran secondaire : retour + titre + action. */
export function TopBar({ title, left = "back", onLeft, right }: TopBarProps) {
  return (
    <View className="min-h-14 flex-row items-center gap-2.5 py-1">
      {left ? <IconButton icon={left} label={left === "back" ? "Retour" : "Fermer"} onPress={onLeft} /> : null}
      <Text variant="title" className="flex-1 text-[23px] leading-[28px]" numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

/** En-tête de page : une note manuscrite (facultative, une par écran) au-dessus du titre, et une action. */
export function ScreenHeader({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
  return (
    <View className="flex-row items-end gap-3">
      <View className="flex-1 gap-1">
        {note ? <Text variant="note">{note}</Text> : null}
        <Text variant="title">{title}</Text>
      </View>
      {action}
    </View>
  );
}

export type TabItem = { key: string; label: string; icon: IconName };

type TabBarProps = { items: TabItem[]; active: string; onSelect: (key: string) => void };

/**
 * Barre d'onglets de la DA : icônes au trait, l'onglet actif en tomate avec un point sous l'icône (comme le
 * point du logo), « + Créer » en rond encre. Chaque onglet fait 48 dp et porte son nom pour le lecteur d'écran.
 */
export function TabBar({ items, active, onSelect }: TabBarProps) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" className="flex-row items-center justify-around border-t-[1.5px] border-ink bg-card px-2 pb-3 pt-2">
      {items.map((item) => {
        const selected = item.key === active;
        if (item.icon === "plus") {
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              onPress={() => onSelect(item.key)}
              className="h-12 w-12 items-center justify-center rounded-full bg-ink active:opacity-80"
            >
              <Icon name="plus" size={22} color={colors.card} strokeWidth={2.4} />
            </Pressable>
          );
        }
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            onPress={() => onSelect(item.key)}
            className="h-12 w-12 items-center justify-center rounded-full active:bg-mie"
          >
            <Icon name={item.icon} color={selected ? colors.tomato : colors.ink} />
            {selected ? <View className="absolute bottom-0.5 h-1.5 w-1.5 rounded-full bg-tomato" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
