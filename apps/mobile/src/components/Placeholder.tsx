import { Screen } from "./Screen";
import { Body, Card, Note, Title } from "./ui";

/** Écran provisoire d'un onglet, en attendant les lots d'écrans de la phase 6. */
export function Placeholder({ title, note, description }: { title: string; note: string; description: string }) {
  return (
    <Screen>
      <Note>{note}</Note>
      <Title>{title}</Title>
      <Card>
        <Body soft>{description}</Body>
      </Card>
    </Screen>
  );
}
