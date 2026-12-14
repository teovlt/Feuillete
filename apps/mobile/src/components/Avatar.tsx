import { type UserSummary } from "@feuillete/shared";
import { Image } from "expo-image";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { initials } from "@/lib/format";
import { type ColorScheme, useTheme } from "@/theme";

import { Text } from "./Text";

/** Teintes des avatars sans photo, reprises des pastilles de la planche (mie, sauge, pêche). */
const TINTS: Record<ColorScheme, string[]> = {
  light: ["#E6D9BF", "#CFDCC9", "#EAD3C4"],
  dark: ["#3A3426", "#2F4034", "#45322C"],
};

function tintFor(id: string, scheme: ColorScheme): string {
  const sum = [...id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tints = TINTS[scheme];
  return tints[sum % tints.length] ?? tints[0]!;
}

type Props = {
  user: Pick<UserSummary, "id" | "name" | "image">;
  size?: number;
  /** Anneau ouvert tomate : cette personne a cuisiné aujourd'hui (DA §9). */
  cookedToday?: boolean;
  /** Libellé pour le lecteur d'écran ; par défaut décoratif (le nom est écrit à côté). */
  label?: string;
};

/** Avatar : la photo, sinon les initiales sur une teinte de papier (pas d'identicon). */
export function Avatar({ user, size = 40, cookedToday = false, label }: Props) {
  const { colors, scheme } = useTheme();
  const ring = cookedToday ? Math.round(size * 0.5) : 0;
  const outer = size + ring;
  const a11y = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };

  const face = user.image ? (
    <Image source={{ uri: user.image }} style={{ width: size, height: size, borderRadius: size / 2 }} cachePolicy="memory-disk" />
  ) : (
    <Text variant="subtitle" style={{ fontSize: Math.round(size * 0.36), lineHeight: Math.round(size * 0.44) }} maxFontSizeMultiplier={1}>
      {initials(user.name)}
    </Text>
  );

  // Anneau « a cuisiné aujourd'hui » : même dessin que le tampon (anneau ouvert + point dans le manque).
  const r = outer / 2 - 3;
  const c = 2 * Math.PI * r;
  const gap = c * 0.06;
  const angle = (-45 * Math.PI) / 180;

  return (
    <View style={{ width: outer, height: outer }} className="items-center justify-center" {...a11y}>
      {cookedToday ? (
        <Svg width={outer} height={outer} style={{ position: "absolute" }}>
          <Circle
            cx={outer / 2}
            cy={outer / 2}
            r={r}
            fill="none"
            stroke={colors.tomato}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${c - gap} ${gap}`}
            transform={`rotate(${-45 + (180 * gap) / c} ${outer / 2} ${outer / 2})`}
          />
          <Circle cx={outer / 2 + r * Math.cos(angle)} cy={outer / 2 + r * Math.sin(angle)} r={3.2} fill={colors.tomato} />
        </Svg>
      ) : null}
      <View
        className="items-center justify-center overflow-hidden rounded-full border-[1.5px] border-ink"
        style={{ width: size, height: size, backgroundColor: tintFor(user.id, scheme) }}
      >
        {face}
      </View>
    </View>
  );
}

/** Groupe d'avatars qui se chevauchent, avec « +n » au-delà de `max`. */
export function AvatarGroup({
  users,
  max = 3,
  size = 32,
}: {
  users: Pick<UserSummary, "id" | "name" | "image">[];
  max?: number;
  size?: number;
}) {
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  const names = users.map((u) => u.name).join(", ");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={names} className="flex-row">
      {shown.map((u, i) => (
        <View key={u.id} style={{ marginLeft: i ? -size * 0.3 : 0 }}>
          <Avatar user={u} size={size} />
        </View>
      ))}
      {rest > 0 ? (
        <View
          style={{ width: size, height: size, marginLeft: -size * 0.3 }}
          className="items-center justify-center rounded-full border-[1.5px] border-ink bg-card"
        >
          <Text variant="caption" className="font-semibold" maxFontSizeMultiplier={1}>
            +{rest}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
