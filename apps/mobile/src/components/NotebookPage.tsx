import { type ReactNode, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";

import { type Section, SECTION_LABELS, sectionColor, SECTIONS, texture, useTheme } from "@/theme";

import { CoffeeStain } from "./Stamp";

/**
 * Intercalaires au bord droit (DA §6) : un onglet par section, l'actif plus large (9 px contre 5). Ils disent
 * où l'on est dans le carnet ; la navigation passe par la barre d'onglets, ils restent donc décoratifs.
 */
export function SectionTabs({ active, top = texture.tab.top }: { active?: Section; top?: number }) {
  const { colors } = useTheme();
  const { width, activeWidth, height, gap } = texture.tab;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute right-0"
      style={{ top }}
    >
      {SECTIONS.map((s, i) => (
        <View
          key={s}
          testID={`intercalaire-${s}`}
          accessibilityLabel={SECTION_LABELS[s]}
          style={{
            position: "absolute",
            right: 0,
            top: i * (height + gap),
            width: s === active ? activeWidth : width,
            height,
            backgroundColor: sectionColor(colors, s),
            borderTopLeftRadius: 3,
            borderBottomLeftRadius: 3,
          }}
        />
      ))}
    </View>
  );
}

type Props = {
  children?: ReactNode;
  /** Section de l'écran : colore l'intercalaire actif. */
  section?: Section;
  /** Tache de café (recette faite 5 fois ou plus). */
  coffeeStain?: boolean;
  /** Trous de reliure ; on les retire dans les feuilles et les petites surfaces. */
  holes?: boolean;
  className?: string;
};

/**
 * Fond « carnet en détail » (texture C) : quadrillage de 16 px, trous de reliure tous les 44 px, marge
 * tomate à 15 px, intercalaires au bord droit. Le dessin est un SVG fixe derrière le contenu ; en nuit, mêmes
 * traits en couleurs atténuées (jetons grid, holes, margin).
 */
export function NotebookPage({ children, section, coffeeStain, holes = true, className = "" }: Props) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { gridSize, gridLine, margin } = texture;

  let grid = "";
  for (let x = gridSize; x < size.w; x += gridSize) grid += `M${x} 0V${size.h}`;
  for (let y = gridSize; y < size.h; y += gridSize) grid += `M0 ${y}H${size.w}`;
  const holeCount = holes ? Math.ceil(size.h / texture.holes.every) : 0;

  return (
    <View
      className={`flex-1 bg-paper-grid ${className}`}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {size.w > 0 ? (
        // Accessibilité et clics portés par une View : sur le web, react-native-svg recopierait ces propriétés dans le DOM.
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: "absolute", width: size.w, height: size.h }}
        >
          <Svg width={size.w} height={size.h}>
            {grid ? <Path d={grid} stroke={colors.grid} strokeWidth={gridLine} /> : null}
            <Line
              x1={margin.x + margin.width / 2}
              y1={0}
              x2={margin.x + margin.width / 2}
              y2={size.h}
              stroke={colors.margin}
              strokeWidth={margin.width}
            />
            {Array.from({ length: holeCount }, (_, i) => (
              <Circle
                key={i}
                cx={texture.holes.x}
                cy={texture.holes.every / 2 + i * texture.holes.every}
                r={texture.holes.radius}
                fill={colors.holes}
              />
            ))}
          </Svg>
        </View>
      ) : null}
      {coffeeStain ? (
        <View className="absolute" style={{ right: "12%", top: "58%" }}>
          <CoffeeStain size={84} />
        </View>
      ) : null}
      {section ? <SectionTabs active={section} /> : null}
      {children}
    </View>
  );
}
