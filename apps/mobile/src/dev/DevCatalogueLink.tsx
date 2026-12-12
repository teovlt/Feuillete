import { router } from "expo-router";

import { Button } from "@/components/Button";

/** Raccourci vers le catalogue du design system, affiché seulement en dev (__DEV__). */
export function DevCatalogueLink() {
  if (!__DEV__) return null;
  return (
    <Button label="Catalogue du design system (dev)" variant="ghost" size="sm" icon="list" onPress={() => router.push("/dev/catalogue")} />
  );
}
