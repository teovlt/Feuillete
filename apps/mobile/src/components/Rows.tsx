import { type AppNotification, formatAmount, type RecipeDetail } from "@feuillete/shared";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { relativeTime } from "@/lib/format";
import { useTheme } from "@/theme";

import { Avatar } from "./Avatar";
import { UnreadDot } from "./Chip";
import { Icon, type IconName } from "./Icon";
import { Mark } from "./Mark";
import { Text } from "./Text";

export type RecipeIngredient = RecipeDetail["ingredients"][number];

/**
 * Ligne d'ingrédient de la fiche : quantité en gras dans une colonne, puis le nom et sa précision. Les
 * quantités viennent déjà ajustées aux portions choisies (scaleQuantity du paquet partagé).
 */
export function IngredientRow({ ingredient }: { ingredient: Pick<RecipeIngredient, "name" | "quantity" | "unit" | "note"> }) {
  const amount = formatAmount(ingredient);
  return (
    <View className="min-h-11 flex-row items-center gap-2 border-b-[1.5px] border-dashed border-grid py-1.5">
      <Text variant="body" className="min-w-[72px] font-semibold">
        {amount}
      </Text>
      <Text className="flex-1">
        {ingredient.name}
        {ingredient.note ? <Text tone="soft">{`, ${ingredient.note}`}</Text> : null}
      </Text>
    </View>
  );
}

type ListRowProps = {
  label: string;
  icon?: IconName;
  /** Valeur à droite (« Auto ») ou élément (interrupteur). */
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  /** Action dangereuse (supprimer mon compte) : en tomate. */
  danger?: boolean;
  /** Dernière ligne : pas de pointillés dessous. */
  last?: boolean;
};

/** Ligne de réglages ou de menu, séparée par des pointillés (DA, « Avatars, étiquettes, listes »). */
export function ListRow({ label, icon, value, right, onPress, danger, last }: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <View className={`min-h-12 flex-row items-center gap-3 py-2 ${last ? "" : "border-b-[1.5px] border-dashed border-grid"}`}>
      {icon ? <Icon name={icon} size={20} color={danger ? colors.tomato : colors.ink} /> : null}
      <Text tone={danger ? "tomato" : "ink"} className={`flex-1 ${danger ? "font-semibold" : ""}`}>
        {label}
      </Text>
      {value ? (
        <Text variant="bodySmall" tone="soft">
          {value}
        </Text>
      ) : null}
      {right}
      {onPress && !right ? <Icon name="forward" size={18} color={colors.inkSoft} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      className="active:bg-mie/60"
    >
      {content}
    </Pressable>
  );
}

/** Notification de la liste : avatar de l'auteur (ou le tampon pour l'app), texte, date, pastille non lue. */
export function NotificationRow({ notification, onPress, now }: { notification: AppNotification; onPress?: () => void; now?: Date }) {
  const when = relativeTime(notification.createdAt, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${notification.text}, ${when}${notification.read ? "" : ", non lue"}`}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-3 rounded-card px-2 py-2.5 active:bg-mie ${notification.read ? "" : "bg-card"}`}
    >
      {notification.actor ? <Avatar user={notification.actor} size={40} /> : <Mark size={40} label={null} />}
      <View className="flex-1 gap-0.5">
        <Text variant="bodySmall" className={notification.read ? "" : "font-medium"}>
          {notification.text}
        </Text>
        <Text variant="caption" tone="soft">
          {when}
        </Text>
      </View>
      {notification.read ? null : <UnreadDot />}
    </Pressable>
  );
}
