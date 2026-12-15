import { type ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { type Edge, SafeAreaView } from "react-native-safe-area-context";

import { type Section, texture } from "@/theme";

import { NotebookPage } from "./NotebookPage";

type Props = {
  children: ReactNode;
  scroll?: boolean;
  /**
   * Le contenu défile déjà lui-même (FlatList : fils, résultats) : ni ScrollView ni marges autour, la liste
   * reprend les marges de la page avec `listContentStyle` pour que toute la largeur reste « attrapable ».
   */
  list?: boolean;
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
export function Screen({ children, scroll = true, list, section, coffeeStain, header, footer, edges = ["top", "left", "right"] }: Props) {
  const content = list ? (
    <View className="flex-1">{children}</View>
  ) : (
    <View className="flex-1 gap-5 pb-8 pr-6 pt-4" style={{ paddingLeft: texture.contentInset }}>
      {children}
    </View>
  );
  return (
    <NotebookPage section={section} coffeeStain={coffeeStain}>
      {/* Android est en bord à bord : la fenêtre ne se redimensionne plus pour le clavier, la vue s'en écarte elle-même. */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <SafeAreaView className="flex-1" edges={edges}>
          {header ? (
            <View className="pr-6" style={{ paddingLeft: texture.contentInset }}>
              {header}
            </View>
          ) : null}
          {scroll && !list ? (
            <ScrollView contentContainerClassName="flex-grow" keyboardShouldPersistTaps="handled">
              {content}
            </ScrollView>
          ) : (
            content
          )}
          {footer ? <View className="border-t-[1.5px] border-ink bg-card px-5 pb-4 pt-3">{footer}</View> : null}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </NotebookPage>
  );
}

/** Marges d'une liste posée dans `<Screen list>` : les mêmes que celles d'une page (contenu après la marge). */
export const listContentStyle = {
  paddingLeft: texture.contentInset,
  paddingRight: 24,
  paddingTop: 16,
  paddingBottom: 32,
  gap: 16,
} as const;
