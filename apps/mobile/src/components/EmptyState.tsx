import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { useTheme } from "@/theme";

import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { markGeometry } from "./Mark";
import { Text } from "./Text";

const { R, C, GAP, ROT, DOT, ringStroke, dotRadius } = markGeometry;

export type EmptyKind = "empty" | "search" | "offline" | "error";

const ICONS: Record<EmptyKind, IconName> = { empty: "bookmark", search: "search", offline: "wifioff", error: "alert" };

/** Illustration des états vides : l'anneau du tampon en tomate, une icône au centre. */
function RingIllustration({ icon, size = 96 }: { icon: IconName; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} viewBox="0 0 108 108" style={{ position: "absolute" }}>
        <Circle
          cx={54}
          cy={54}
          r={R}
          fill="none"
          stroke={colors.tomato}
          strokeWidth={ringStroke}
          strokeLinecap="round"
          strokeDasharray={`${C - GAP} ${GAP}`}
          transform={`rotate(${ROT - 8} 54 54)`}
        />
        <Circle cx={DOT.x} cy={DOT.y} r={dotRadius} fill={colors.ink} transform="rotate(-8 54 54)" />
      </Svg>
      <Icon name={icon} size={size * 0.32} color={colors.ink} />
    </View>
  );
}

type Props = {
  kind?: EmptyKind;
  title: string;
  /** Note manuscrite qui donne envie d'agir (« ta première recette t'attend »). */
  note?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/**
 * État vide, sans résultat, hors ligne ou erreur. Jamais une page blanche : une phrase chaleureuse et, si
 * possible, une action (principe produit n° 6).
 */
export function EmptyState({ kind = "empty", title, note, actionLabel, onAction }: Props) {
  return (
    <View className="items-center gap-3 px-4 py-8" accessibilityLiveRegion={kind === "error" || kind === "offline" ? "polite" : "none"}>
      <RingIllustration icon={ICONS[kind]} />
      <Text variant="cardTitle" accessibilityRole="header" className="text-center text-[22px] leading-[27px]">
        {title}
      </Text>
      {note ? (
        <Text variant="note" className="text-center">
          {note}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant={kind === "empty" ? "primary" : "secondary"} className="mt-2 self-stretch" />
      ) : null}
    </View>
  );
}
