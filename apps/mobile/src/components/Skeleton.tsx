import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { Animated, type DimensionValue, View } from "react-native";

import { useReducedMotion, useTheme } from "@/theme";

const PulseContext = createContext<Animated.Value | null>(null);

/**
 * Groupe de squelettes : un seul battement partagé (opacité 1 ↔ 0,5), annoncé une fois comme
 * « chargement ». Fixe si le téléphone demande moins d'animations.
 */
export function SkeletonGroup({ children, label = "Chargement" }: { children: ReactNode; label?: string }) {
  const reduced = useReducedMotion();
  const pulse = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (reduced) {
      pulse.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse, reduced]);
  return (
    <PulseContext.Provider value={pulse}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
        {children}
      </View>
    </PulseContext.Provider>
  );
}

type SkeletonProps = { width?: DimensionValue; height: number; radius?: number; soft?: boolean };

/** Bloc gris mie qui remplace un contenu en cours de chargement. À placer dans un SkeletonGroup. */
export function Skeleton({ width = "100%", height, radius = 3, soft }: SkeletonProps) {
  const pulse = useContext(PulseContext);
  const { colors } = useTheme();
  return (
    // Les vues animées ne prennent pas les classes NativeWind : la couleur vient des jetons.
    <Animated.View
      style={{ width, height, borderRadius: radius, backgroundColor: colors.mie, opacity: Animated.multiply(pulse ?? 1, soft ? 0.6 : 1) }}
    />
  );
}

/** Squelette d'une carte recette (variante ligne ou grande). */
export function RecipeCardSkeleton({ variant = "list" }: { variant?: "list" | "large" }) {
  if (variant === "large") {
    return (
      <SkeletonGroup label="Chargement d'une recette">
        <View className="overflow-hidden rounded-card border-[1.5px] border-mie bg-card">
          <Skeleton height={170} radius={0} />
          <View className="gap-2 p-3.5">
            <Skeleton width="30%" height={10} soft />
            <Skeleton width="85%" height={16} />
            <Skeleton width="55%" height={12} soft />
          </View>
        </View>
      </SkeletonGroup>
    );
  }
  return (
    <SkeletonGroup label="Chargement d'une recette">
      <View className="flex-row items-center gap-2.5 rounded-card border-[1.5px] border-mie bg-card p-2.5">
        <Skeleton width={62} height={62} radius={4} />
        <View className="flex-1 gap-2">
          <Skeleton width="80%" height={12} />
          <Skeleton width="45%" height={10} soft />
        </View>
      </View>
    </SkeletonGroup>
  );
}
