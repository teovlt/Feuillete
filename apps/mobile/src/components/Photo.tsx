import { Image } from "expo-image";
import { View } from "react-native";

import { useReducedMotion, useTheme } from "@/theme";

type PhotoProps = {
  uri: string | null | undefined;
  height: number;
  /** Largeur fixe (vignette) ; par défaut toute la largeur. */
  width?: number;
  rounded?: boolean;
  /** Description de la photo ; sans elle, la photo est décorative (le titre est écrit à côté). */
  label?: string;
};

/**
 * Photo de recette. Sans photo, une assiette sur fond mie (le motif des maquettes) plutôt qu'un vide.
 * Rayon de 4 (photos) quand elle est isolée.
 */
export function RecipePhoto({ uri, height, width, rounded = false, label }: PhotoProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const plate = Math.min(height, width ?? height) * 0.62;
  const a11y = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  return (
    <View
      style={{ height, width }}
      className={`items-center justify-center overflow-hidden bg-mie ${rounded ? "rounded-[4px]" : ""}`}
      {...a11y}
    >
      {uri ? (
        // Cache disque : les photos des recettes enregistrées restent visibles sans réseau.
        <Image
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={reduced ? 0 : 120}
        />
      ) : (
        <View
          style={{ width: plate, height: plate, borderRadius: plate / 2, backgroundColor: colors.paper }}
          className="items-center justify-center"
        >
          <View style={{ width: plate * 0.62, height: plate * 0.62, borderRadius: plate, backgroundColor: colors.mieDark }} />
        </View>
      )}
    </View>
  );
}

/**
 * Photo « scotchée » (DA §7) : cadre blanc de 6 px, bande de scotch couleur mie, légère rotation (±3°).
 * Pour les photos de « Je l'ai fait » et les souvenirs, pas pour les listes.
 */
export function TapedPhoto({
  uri,
  height,
  rotate = -2,
  label,
}: {
  uri: string | null | undefined;
  height: number;
  rotate?: number;
  label?: string;
}) {
  const angle = Math.max(-3, Math.min(3, rotate));
  return (
    <View className="pt-2.5">
      <View
        pointerEvents="none"
        className="absolute left-[38%] top-0 z-10 h-[22px] w-[78px] bg-mie opacity-90"
        style={{ transform: [{ rotate: "-4deg" }] }}
      />
      <View className="border-[6px] border-white" style={{ transform: [{ rotate: `${angle}deg` }] }}>
        <RecipePhoto uri={uri} height={height} label={label} />
      </View>
    </View>
  );
}
