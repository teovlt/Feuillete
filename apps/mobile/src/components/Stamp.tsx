import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { motion, useReducedMotion, useTheme } from "@/theme";

import { Mark } from "./Mark";

type ImpactProps = {
  size?: number;
  /** Joue le coup de tampon à l'affichage (une fois par écran au plus, règle de la DA). */
  animate?: boolean;
  label?: string;
  onDone?: () => void;
};

const DROPS = [
  { x: -0.52, y: -0.18, r: 3 },
  { x: 0.5, y: 0.34, r: 2.4 },
  { x: -0.3, y: 0.52, r: 2 },
  { x: 0.4, y: -0.5, r: 1.6 },
];

/**
 * Le tampon « Je l'ai fait » (tomate, point encre) et son coup de tampon (DA §9, 320 ms) : il arrive agrandi
 * ×1,4 et penché à −14°, retombe à ×1 et −8° avec un léger rebond, des gouttes d'encre et une vibration courte.
 * Moins d'animations demandées : simple fondu, sans vibration.
 */
export function StampImpact({ size = 104, animate = true, label = "Je l'ai fait", onDone }: ImpactProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const t = useState(() => new Animated.Value(animate ? 0 : 1))[0];
  const drops = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (!animate) return;
    t.setValue(0);
    drops.setValue(0);
    if (reduced) {
      Animated.timing(t, { toValue: 1, duration: motion.duration.base, useNativeDriver: true }).start(() => onDone?.());
      return;
    }
    const impact = setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined), 200);
    Animated.parallel([
      Animated.spring(t, { toValue: 1, ...motion.stamp.spring, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(180),
        Animated.timing(drops, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.timing(drops, { toValue: 0, duration: 260, useNativeDriver: true }),
      ]),
    ]).start(() => onDone?.());
    return () => clearTimeout(impact);
    // onDone n'est pas une raison de rejouer le tampon.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, reduced, t, drops]);

  const fromTilt = motion.stamp.fromRotate - motion.stamp.toRotate; // −6° de plus que l'inclinaison du logo
  const style = reduced
    ? { opacity: t }
    : {
        opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [motion.stamp.fromScale, 1] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${fromTilt}deg`, "0deg"] }) },
        ],
      };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      <Animated.View style={style}>
        <Mark size={size} variant="stamp" label={null} />
      </Animated.View>
      {reduced ? null : (
        <Animated.View pointerEvents="none" style={{ position: "absolute", inset: 0, opacity: drops }}>
          <Svg width={size} height={size}>
            {DROPS.map((d, i) => (
              <Circle key={i} cx={size / 2 + d.x * size} cy={size / 2 + d.y * size} r={(d.r * size) / 104} fill={colors.tomato} />
            ))}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/**
 * Tache de café (DA §6) : sur la fiche d'une recette que j'ai faite 5 fois ou plus (viewer.coffeeStain),
 * visible par moi seul, jamais sous du texte important. Purement décorative.
 */
export function CoffeeStain({ size = 84 }: { size?: number }) {
  const { scheme } = useTheme();
  const brown = scheme === "dark" ? "200,160,110" : "150,100,50";
  const c = size / 2;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={c} cy={c} r={size * 0.42} fill="none" stroke={`rgba(${brown},0.10)`} strokeWidth={size * 0.09} />
        <Circle cx={c} cy={c} r={size * 0.43} fill="none" stroke={`rgba(${brown},0.24)`} strokeWidth={size * 0.03} />
        {/* Second anneau légèrement décalé : la trace d'une tasse posée deux fois. */}
        <Circle
          cx={c + size * 0.03}
          cy={c - size * 0.02}
          r={size * 0.4}
          fill="none"
          stroke={`rgba(${brown},0.12)`}
          strokeWidth={size * 0.015}
        />
      </Svg>
    </View>
  );
}
