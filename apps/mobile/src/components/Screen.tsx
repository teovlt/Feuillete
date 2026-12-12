import { type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { type Edge, SafeAreaView } from "react-native-safe-area-context";

import { type Section, texture } from "@/theme";

import { NotebookPage } from "./NotebookPage";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  /** Section du carnet (intercalaire actif) : Découvrir, Recettes, Courses ou Carnet. */
  section?: Section;
  coffeeStain?: boolean;
  /** Barre du haut, fixe au-dessus du contenu qui défile. */
  header?: ReactNode;
  /** Pied fixe (bouton principal de l'écran). */
  footer?: ReactNode;
  edges?: Edge[];
};

/**
 * Page de carnet : fond texturé (quadrillage, reliure, marge, intercalaires) et zone sûre. Le contenu
 * commence à 18 px du bord gauche, après la marge, et laisse la place des intercalaires à droite.
 */
export function Screen({ children, scroll = true, section, coffeeStain, header, footer, edges = ["top", "left", "right"] }: Props) {
  const content = (
    <View className="flex-1 gap-5 pb-8 pr-6 pt-4" style={{ paddingLeft: texture.contentInset }}>
      {children}
    </View>
  );
  return (
    <NotebookPage section={section} coffeeStain={coffeeStain}>
      <SafeAreaView className="flex-1" edges={edges}>
        {header ? (
          <View className="pr-6" style={{ paddingLeft: texture.contentInset }}>
            {header}
          </View>
        ) : null}
        {scroll ? (
          <ScrollView contentContainerClassName="flex-grow" keyboardShouldPersistTaps="handled">
            {content}
          </ScrollView>
        ) : (
          content
        )}
        {footer ? <View className="border-t-[1.5px] border-ink bg-card px-5 pb-4 pt-3">{footer}</View> : null}
      </SafeAreaView>
    </NotebookPage>
  );
}
