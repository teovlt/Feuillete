import { View } from "react-native";
import Svg, { Circle, G, Text as SvgText } from "react-native-svg";

import { fonts, logo, type Palette, useTheme } from "@/theme";

const { ringRadius: R, ringStroke, gap: GAP, tilt, gapAngle, dotRadius, letter } = logo;
const C = 2 * Math.PI * R;
const ROT = gapAngle - (360 - (180 * GAP) / C);
const DOT = { x: 54 + R * Math.cos((gapAngle * Math.PI) / 180), y: 54 + R * Math.sin((gapAngle * Math.PI) / 180) };

// Transformations en syntaxe SVG : les props rotation/origin produisent des attributs invalides sur le web.
const TILT = `rotate(${tilt} 54 54)`;
const RING_ROTATION = `rotate(${ROT} 54 54)`;

/** Géométrie du tampon, partagée avec le chargement et le coup de tampon. */
export const markGeometry = { R, C, GAP, ROT, DOT, ringStroke, dotRadius, tilt };

/**
 * Variantes autorisées par la DA (§3) :
 * - default : encre + point tomate (crème + point corail la nuit, par les jetons) ;
 * - stamp : tomate + point encre, le tampon « Je l'ai fait » ;
 * - white : blanc + point encre, sur fond tomate (bleu nuit + point crème sur le corail de nuit) ;
 * - mono : une seule couleur (notification, icône à thème).
 */
export type MarkVariant = "default" | "stamp" | "white" | "mono";

function markColors(variant: MarkVariant, c: Palette, mono?: string) {
  switch (variant) {
    case "stamp":
      return { ink: c.tomato, dot: c.ink };
    case "white":
      // « Sur fond tomate » : blanc et point encre le jour ; sur le corail de nuit, bleu nuit et point crème.
      return { ink: c.onTomato, dot: c.onTomato === "#FFFFFF" ? "#1E2A47" : c.ink };
    case "mono":
      return { ink: mono ?? c.ink, dot: mono ?? c.ink };
    default:
      return { ink: c.ink, dot: c.tomato };
  }
}

type Props = {
  size?: number;
  variant?: MarkVariant;
  /** Couleur de la variante mono. */
  color?: string;
  /** Libellé pour le lecteur d'écran ; null pour un tampon décoratif. */
  label?: string | null;
};

/** Le tampon Feuilleté (logo O8) : anneau ouvert, F en Young Serif, point dans le manque, penché à −8°. */
export function Mark({ size = 48, variant = "default", color, label = "Feuilleté" }: Props) {
  const { colors } = useTheme();
  const { ink, dot } = markColors(variant, colors, color);
  const a11y = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  return (
    // Accessibilité portée par une View : sur le web, react-native-svg recopierait ces propriétés dans le DOM.
    <View {...a11y} style={{ width: Math.max(size, logo.minSize), height: Math.max(size, logo.minSize) }}>
      <Svg width={Math.max(size, logo.minSize)} height={Math.max(size, logo.minSize)} viewBox="0 0 108 108">
        <G transform={TILT}>
          <Circle
            cx={54}
            cy={54}
            r={R}
            fill="none"
            stroke={ink}
            strokeWidth={ringStroke}
            strokeLinecap="round"
            strokeDasharray={`${C - GAP} ${GAP}`}
            transform={RING_ROTATION}
          />
          <SvgText x={54} y={67} textAnchor="middle" fontFamily={fonts.display} fontSize={36} fill={ink}>
            {letter}
          </SvgText>
          <Circle cx={DOT.x} cy={DOT.y} r={dotRadius} fill={dot} />
        </G>
      </Svg>
    </View>
  );
}
