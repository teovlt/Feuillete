import { useColorScheme } from "react-native";
import Svg, { Circle, G, Text as SvgText } from "react-native-svg";

import tokens from "../../../../docs/design/tokens.json";

const { ringRadius: R, ringStroke, gap: GAP, tilt, gapAngle, dotRadius, letter } = tokens.logo;
const C = 2 * Math.PI * R;
const ROT = gapAngle - (360 - (180 * GAP) / C);
const DOT = { x: 54 + R * Math.cos((gapAngle * Math.PI) / 180), y: 54 + R * Math.sin((gapAngle * Math.PI) / 180) };

type Props = { size?: number; ink?: string; dot?: string; label?: string };

// Transformations en syntaxe SVG : les props rotation/origin produisent des attributs invalides sur le web.
const TILT = `rotate(${tilt} 54 54)`;
const RING_ROTATION = `rotate(${ROT} 54 54)`;

/** Le tampon Feuilleté (logo O8) : anneau ouvert, F en Young Serif, point tomate dans le manque. */
export function Mark({ size = 48, ink, dot, label = "Feuilleté" }: Props) {
  // Encre et point suivent le mode jour / « Carnet de nuit » sauf couleur imposée.
  const palette = tokens.color[useColorScheme() === "dark" ? "dark" : "light"];
  const inkColor = ink ?? palette.ink;
  const dotColor = dot ?? palette.tomato;
  return (
    <Svg width={size} height={size} viewBox="0 0 108 108" accessibilityRole="image" accessibilityLabel={label}>
      <G transform={TILT}>
        <Circle
          cx={54}
          cy={54}
          r={R}
          fill="none"
          stroke={inkColor}
          strokeWidth={ringStroke}
          strokeLinecap="round"
          strokeDasharray={`${C - GAP} ${GAP}`}
          transform={RING_ROTATION}
        />
        <SvgText x={54} y={67} textAnchor="middle" fontFamily={tokens.font.family.display} fontSize={36} fill={inkColor}>
          {letter}
        </SvgText>
        <Circle cx={DOT.x} cy={DOT.y} r={dotRadius} fill={dotColor} />
      </G>
    </Svg>
  );
}
