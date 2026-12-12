import { type ReactNode } from "react";

import { TextField } from "./Field";
import { Text } from "./Text";

/**
 * Raccourcis gardés pour les écrans de la phase 3 (bienvenue, connexion, inscription). Les nouveaux écrans
 * importent directement les composants du design system depuis "@/components".
 */

export function Title({ children }: { children: ReactNode }) {
  return <Text variant="title">{children}</Text>;
}

export function Note({ children }: { children: ReactNode }) {
  return <Text variant="note">{children}</Text>;
}

export function Body({ children, soft }: { children: ReactNode; soft?: boolean }) {
  return <Text tone={soft ? "soft" : "ink"}>{children}</Text>;
}

/** Ancien nom du champ de texte. */
export const Field = TextField;

export { Button } from "./Button";
export { Card } from "./Card";
export { Checkbox } from "./Selection";
