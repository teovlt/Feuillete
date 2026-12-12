import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { useTheme } from "@/theme";

/**
 * Jeu d'icônes de la DA (§8) : grille 24, trait 2 px, bouts et angles arrondis. Tracés repris de
 * docs/design/generators (common.py, gen_ds.py), complétés de quelques icônes utiles aux composants
 * (œil, chevrons, play, moins…), dessinées dans le même esprit.
 */
const PATHS = {
  home: ["M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"],
  search: ["M20 20l-3.5-3.5", { circle: [11, 11, 7] }],
  plus: ["M12 5v14M5 12h14"],
  minus: ["M5 12h14"],
  list: ["M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"],
  user: ["M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6", { circle: [12, 8, 4] }],
  bell: ["M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9", "M10 21a2 2 0 0 0 4 0"],
  back: ["M15 5l-7 7 7 7"],
  forward: ["M9 5l7 7-7 7"],
  close: ["M6 6l12 12M18 6L6 18"],
  mail: ["M3 7l9 6 9-6", "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"],
  bookmark: ["M6 3h12v18l-6-4-6 4z"],
  heart: ["M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"],
  chat: ["M4 5h16v11H9l-5 4z"],
  camera: ["M4 8h3l2-3h6l2 3h3v11H4z", { circle: [12, 13, 3.5] }],
  clock: ["M12 7v5l3 2", { circle: [12, 12, 9] }],
  star: ["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"],
  leaf: ["M5 19c0-8 6-14 15-14 0 9-6 15-14 15", "M5 19l8-8"],
  flame: ["M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 1-3 0-6 0-8z"],
  basket: ["M3 9h18l-2 11H5z", "M8 9l4-6 4 6"],
  share: ["M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6", { circle: [6, 12, 2.5] }, { circle: [18, 6, 2.5] }, { circle: [18, 18, 2.5] }],
  edit: ["M4 20h4L19 9l-4-4L4 16z"],
  trash: ["M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"],
  flag: ["M5 21V4h11l-2 4 2 4H5"],
  calendar: ["M4 10h16M9 3v4M15 3v4", { rect: [4, 5, 16, 15, 2] }],
  mic: ["M5 11a7 7 0 0 0 14 0M12 18v3", { rect: [9, 3, 6, 11, 3] }],
  users: ["M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M15 15c2.7 0 4.6 1.6 5.5 4.5", { circle: [9, 8, 3.5] }, { circle: [17, 9, 2.5] }],
  wifioff: ["M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5-2.7M14 9.8a10 10 0 0 1 5 2.7M12 20h.01"],
  moon: ["M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"],
  check: ["M5 12l5 5 9-10"],
  pause: ["M9 5v14M15 5v14"],
  play: ["M7 4l13 8-13 8z"],
  reset: ["M4 12a8 8 0 1 0 2.3-5.7", "M4 4v4h4"],
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", { circle: [12, 12, 3] }],
  eyeoff: [
    "M3 3l18 18",
    "M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6",
  ],
  more: ["M5 12h.01M12 12h.01M19 12h.01"],
  alert: ["M12 8v5M12 16.5h.01", { circle: [12, 12, 9] }],
  // Réglages (curseurs) et cadenas du compte privé : ajoutés au lot 5, même trait.
  settings: ["M4 7h9M17 7h3M4 17h3M11 17h9", { circle: [15, 7, 2] }, { circle: [9, 17, 2] }],
  lock: ["M8 11V8a4 4 0 0 1 8 0v3", { rect: [5, 11, 14, 10, 2] }],
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

type Props = {
  name: IconName;
  size?: number;
  /** Couleur explicite ; par défaut l'encre du schéma courant. */
  color?: string;
  /** Pleine : réservé au cœur et à l'étoile actifs (règle de la DA). */
  filled?: boolean;
  strokeWidth?: number;
};

/** Icône décorative : le libellé est porté par le bouton qui la contient. */
export function Icon({ name, size = 24, color, filled = false, strokeWidth = 2 }: Props) {
  const { colors } = useTheme();
  const stroke = color ?? colors.ink;
  const common = {
    stroke,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: filled ? stroke : "none",
  };
  return (
    // Les propriétés d'accessibilité vont sur une View : sur le web, react-native-svg les recopierait telles
    // quelles dans le DOM (attributs inconnus, avertissements React).
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {PATHS[name].map((part, i) => {
          if (typeof part === "string") return <Path key={i} d={part} {...common} />;
          if ("circle" in part) {
            const [cx, cy, r] = part.circle;
            return <Circle key={i} cx={cx} cy={cy} r={r} {...common} />;
          }
          const [x, y, width, height, rx] = part.rect;
          return <Rect key={i} x={x} y={y} width={width} height={height} rx={rx} {...common} />;
        })}
      </Svg>
    </View>
  );
}
