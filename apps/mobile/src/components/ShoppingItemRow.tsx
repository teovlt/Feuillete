import { type Aisle, AISLE_LABELS, formatAmount, type ShoppingItem } from "@feuillete/shared";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme";

import { Icon } from "./Icon";
import { Text } from "./Text";

type Props = {
  item: ShoppingItem;
  onToggle: (item: ShoppingItem, checked: boolean) => void;
  /** Affiche les recettes d'origine sous l'article (« Gratin · Quiche »). */
  showSources?: boolean;
  /** Suppression : appui long, ou action « Supprimer » du lecteur d'écran. */
  onRemove?: (item: ShoppingItem) => void;
};

/**
 * Ligne de liste de courses cochable. Toute la ligne (48 dp) coche ou décoche ; un article coché est barré et
 * estompé. Le lecteur d'écran lit l'article, la quantité et l'état.
 */
export function ShoppingItemRow({ item, onToggle, showSources = false, onRemove }: Props) {
  const { colors } = useTheme();
  const amount = formatAmount(item);
  const sources = item.sources.map((s) => s.title).filter(Boolean);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={amount ? `${item.label}, ${amount}` : item.label}
      accessibilityState={{ checked: item.checked }}
      onPress={() => onToggle(item, !item.checked)}
      onLongPress={onRemove ? () => onRemove(item) : undefined}
      accessibilityHint={onRemove ? "Appui long pour supprimer" : undefined}
      accessibilityActions={onRemove ? [{ name: "delete", label: "Supprimer" }] : undefined}
      onAccessibilityAction={onRemove ? (e) => e.nativeEvent.actionName === "delete" && onRemove(item) : undefined}
      className="min-h-12 flex-row items-center gap-3 py-1.5 active:bg-mie/60"
    >
      <View
        className={`h-[22px] w-[22px] items-center justify-center rounded-[4px] border-[1.5px] border-ink ${item.checked ? "bg-tomato" : "bg-card"}`}
      >
        {item.checked ? <Icon name="check" size={14} strokeWidth={3.5} color={colors.onTomato} /> : null}
      </View>
      <View className={`flex-1 ${item.checked ? "opacity-50" : ""}`}>
        <Text className={item.checked ? "line-through" : ""}>{item.label}</Text>
        {showSources && sources.length ? (
          <Text variant="caption" tone="soft" numberOfLines={1}>
            {sources.join(" · ")}
          </Text>
        ) : null}
      </View>
      {amount ? (
        <Text variant="bodySmall" className={item.checked ? "line-through opacity-50" : ""}>
          {amount}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Titre de rayon dans la liste de courses (étiquette tomate, capitales). */
export function AisleHeader({ aisle, count }: { aisle: Aisle; count?: number }) {
  return (
    <Text variant="label" tone="tomato" accessibilityRole="header" className="mt-2">
      {AISLE_LABELS[aisle]}
      {count != null ? ` · ${count}` : ""}
    </Text>
  );
}
