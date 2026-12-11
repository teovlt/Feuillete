import { type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Page de carnet : fond papier quadrillé (la texture complète « carnet en détail » arrive en phase 5). */
export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const content = <View className="flex-1 gap-5 px-5 pb-8 pt-4">{children}</View>;
  return (
    <SafeAreaView className="flex-1 bg-paper" edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView contentContainerClassName="flex-grow" keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
