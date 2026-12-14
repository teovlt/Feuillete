import { Tabs } from "expo-router";
import { type ColorValue } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { t } from "@/lib/i18n";
import { useTheme } from "@/theme";

import tokens from "../../../../../docs/design/tokens.json";

type IconName = "home" | "search" | "plus" | "list" | "user";

/** Icônes au trait (grille 24, trait 2 px), comme dans la DA. */
function Icon({ name, color }: { name: IconName; color: ColorValue }) {
  const p = { stroke: color as string, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {name === "home" && <Path {...p} d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />}
      {name === "search" && (
        <>
          <Circle {...p} cx={11} cy={11} r={7} />
          <Path {...p} d="M20 20l-3.5-3.5" />
        </>
      )}
      {name === "plus" && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === "list" && <Path {...p} d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />}
      {name === "user" && (
        <>
          <Circle {...p} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </>
      )}
    </Svg>
  );
}

export default function TabsLayout() {
  // Suit le réglage « Carnet de nuit » (Réglages), pas seulement le téléphone.
  const c = tokens.color[useTheme().scheme];
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} color={color} />,
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.tomato,
        tabBarInactiveTintColor: c.ink,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.ink, borderTopWidth: 1.5 },
        tabBarLabelStyle: { fontFamily: tokens.font.family.bodyMedium, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={tab(t("tabs.home"), "home")} />
      <Tabs.Screen name="search" options={tab(t("tabs.search"), "search")} />
      <Tabs.Screen name="create" options={tab(t("tabs.create"), "plus")} />
      <Tabs.Screen name="shopping" options={tab(t("tabs.shopping"), "list")} />
      <Tabs.Screen name="profile" options={tab(t("tabs.profile"), "user")} />
    </Tabs>
  );
}
