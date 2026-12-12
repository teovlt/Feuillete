import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { motion, useReducedMotion, useTheme } from "@/theme";

import { markGeometry } from "./Mark";

const { R, C, GAP, ROT, DOT, ringStroke, dotRadius } = markGeometry;

type Props = {
  size?: number;
  /** Couleur unique (version blanche dans les boutons) ; par défaut encre + point tomate. */
  color?: string;
  label?: string;
};

/**
 * Chargement aux couleurs du tampon (DA §9) : le manque et le point tournent ensemble, un tour par seconde.
 * Si le téléphone demande moins d'animations, l'anneau pulse doucement en fondu.
 */
export function Loader({ size = 32, color, label = "Chargement" }: Props) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const progress = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    progress.setValue(0);
    const anim = Animated.loop(
      reduced
        ? Animated.sequence([
            Animated.timing(progress, { toValue: 1, duration: motion.loader.turnMs, useNativeDriver: true }),
            Animated.timing(progress, { toValue: 0, duration: motion.loader.turnMs, useNativeDriver: true }),
          ])
        : Animated.timing(progress, { toValue: 1, duration: motion.loader.turnMs, easing: Easing.linear, useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [progress, reduced]);

  const style = reduced
    ? { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }
    : { transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] };

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <Animated.View style={[{ width: size, height: size }, style]}>
        <Svg width={size} height={size} viewBox="0 0 108 108">
          <Circle
            cx={54}
            cy={54}
            r={R}
            fill="none"
            stroke={color ?? colors.ink}
            strokeWidth={ringStroke + 2}
            strokeLinecap="round"
            strokeDasharray={`${C - GAP} ${GAP}`}
            transform={`rotate(${ROT} 54 54)`}
          />
          <Circle cx={DOT.x} cy={DOT.y} r={dotRadius + 1.5} fill={color ?? colors.tomato} />
        </Svg>
      </Animated.View>
    </View>
  );
}
