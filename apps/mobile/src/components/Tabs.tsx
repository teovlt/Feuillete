import { Pressable, View } from "react-native";

import { Text } from "./Text";

type Option<K extends string> = { key: K; label: string };

type TabsProps<K extends string> = { options: Option<K>[]; value: K; onChange: (key: K) => void; label?: string };

/** Onglets soulignés du profil (Mon carnet · Tamponnées · Favoris) : trait tomate sous l'actif. */
export function UnderlineTabs<K extends string>({ options, value, onChange, label }: TabsProps<K>) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} className="flex-row gap-5 border-b-[1.5px] border-ink">
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.key)}
            className={`-mb-[1.5px] min-h-12 justify-end pb-2 ${selected ? "border-b-[3px] border-tomato" : ""}`}
          >
            <Text variant="body" className={selected ? "font-semibold" : ""} tone={selected ? "ink" : "soft"}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Sélecteur segmenté de l'accueil (Pour toi · Amis) : pastille encre pleine sous l'option active. */
export function SegmentedControl<K extends string>({ options, value, onChange, label }: TabsProps<K>) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      className="flex-row overflow-hidden rounded-full border-[1.5px] border-ink bg-card"
    >
      {options.map((o, i) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.key)}
            className={`min-h-12 flex-1 items-center justify-center px-3 ${selected ? "bg-ink" : "active:bg-mie"} ${i > 0 ? "border-l-[1.5px] border-ink" : ""}`}
          >
            <Text variant="bodySmall" className="font-semibold" tone={selected ? "paper" : "ink"}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Progression des étapes (mode cuisine, création) : barres tomate pour les étapes faites. */
export function StepProgress({ current, total }: { current: number; total: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Étape ${current} sur ${total}`}
      accessibilityValue={{ min: 1, max: total, now: current }}
      className="flex-row gap-1"
    >
      {Array.from({ length: total }, (_, i) => (
        <View key={i} className={`h-[5px] flex-1 rounded-full ${i < current ? "bg-tomato" : "bg-mie"}`} />
      ))}
    </View>
  );
}
