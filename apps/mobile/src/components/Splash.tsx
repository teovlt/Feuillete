import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, G, Text as SvgText } from "react-native-svg";

import { fonts, logo, motion, useReducedMotion, useTheme } from "@/theme";

import { markGeometry } from "./Mark";

const { R, C, GAP, ROT, DOT, ringStroke, dotRadius, tilt } = markGeometry;

/**
 * Taille du tampon : la même que sur l'écran de lancement natif (app.json : image de 160 dp qui montre
 * 72 unités de la grille de 108), pour que le passage de l'un à l'autre ne bouge pas.
 */
export const SPLASH_MARK_SIZE = (160 * 108) / 72;

/**
 * Écran de chargement au lancement, après l'écran natif : le tampon au centre, l'anneau et son point tournent
 * autour du F (comme le chargement, DA §9), aux couleurs du thème choisi dans l'app (le natif ne suit que le
 * téléphone). Si le téléphone demande moins d'animations, l'anneau pulse en fondu.
 */
export function Splash() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const progress = useState(() => new Animated.Value(0))[0];
  const size = SPLASH_MARK_SIZE;

  useEffect(() => {
    progress.setValue(0);
    const turn = motion.loader.turnMs * 1.4;
    const anim = Animated.loop(
      reduced
        ? Animated.sequence([
            Animated.timing(progress, { toValue: 1, duration: turn, useNativeDriver: true }),
            Animated.timing(progress, { toValue: 0, duration: turn, useNativeDriver: true }),
          ])
        : Animated.timing(progress, { toValue: 1, duration: turn, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
    );
    anim.start();
    return () => anim.stop();
  }, [progress, reduced]);

  const ringStyle = reduced
    ? { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) }
    : { transform: [{ rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] };

  return (
    <View
      className="flex-1 items-center justify-center bg-paper"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Ouverture de Feuilleté"
      accessibilityState={{ busy: true }}
    >
      <View style={{ width: size, height: size }}>
        {/* Le F reste immobile, penché comme dans le logo. */}
        <Svg width={size} height={size} viewBox="0 0 108 108" style={{ position: "absolute" }}>
          <G transform={`rotate(${tilt} 54 54)`}>
            <SvgText x={54} y={67} textAnchor="middle" fontFamily={fonts.display} fontSize={36} fill={colors.ink}>
              {logo.letter}
            </SvgText>
          </G>
        </Svg>
        {/* L'anneau ouvert et le point tournent ensemble. */}
        <Animated.View style={[{ width: size, height: size, position: "absolute" }, ringStyle]}>
          <Svg width={size} height={size} viewBox="0 0 108 108">
            <G transform={`rotate(${tilt} 54 54)`}>
              <Circle
                cx={54}
                cy={54}
                r={R}
                fill="none"
                stroke={colors.ink}
                strokeWidth={ringStroke}
                strokeLinecap="round"
                strokeDasharray={`${C - GAP} ${GAP}`}
                transform={`rotate(${ROT} 54 54)`}
              />
              <Circle cx={DOT.x} cy={DOT.y} r={dotRadius} fill={colors.tomato} />
            </G>
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
}
