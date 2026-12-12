import { fireEvent, render, screen } from "@testing-library/react-native";

import { feedItem, fixtureNow, gratin, draft, notifications, shoppingItems, quiche } from "@/dev/fixtures";

import { Tag } from "../Chip";
import { EmptyState } from "../EmptyState";
import { FeedCard } from "../FeedCard";
import { PersonRow } from "../PersonRow";
import { RecipeCard } from "../RecipeCard";
import { ListRow, NotificationRow } from "../Rows";
import { ShoppingItemRow } from "../ShoppingItemRow";

describe("composants de données", () => {
  it("la carte recette se lit d'une phrase et s'ouvre", async () => {
    const onPress = jest.fn();
    await render(<RecipeCard recipe={gratin} stamped onPress={onPress} />);
    const card = screen.getByRole("button", {
      name: "Le gratin de poireaux de Mamie, par Léa Martin, 45 minutes, Facile, note 4,8 sur 5, 128 personnes l'ont faite, de saison, tu l'as tamponnée",
    });
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("De saison")).toBeOnTheScreen();
  });

  it("la carte en ligne affiche son étiquette, et le brouillon est signalé", async () => {
    await render(
      <>
        <RecipeCard recipe={quiche} variant="list" badge={<Tag label="Tu as tout" variant="success" />} onPress={() => undefined} />
        <RecipeCard recipe={draft} variant="list" onPress={() => undefined} />
        <RecipeCard recipe={gratin} variant="mini" onPress={() => undefined} />
      </>,
    );
    expect(screen.getByText("Tu as tout")).toBeOnTheScreen();
    expect(screen.getByText("Brouillon")).toBeOnTheScreen();
    expect(screen.getAllByText("45 min").length).toBeGreaterThan(0);
  });

  it("la ligne de courses se coche et lit la quantité", async () => {
    const onToggle = jest.fn();
    const poireaux = shoppingItems[0]!;
    await render(<ShoppingItemRow item={poireaux} onToggle={onToggle} showSources />);
    const row = screen.getByRole("checkbox", { name: "Poireaux, 6" });
    expect(row).not.toBeChecked();
    await fireEvent.press(row);
    expect(onToggle).toHaveBeenCalledWith(poireaux, true);
    expect(screen.getByText("Gratin de Mamie · Quiche")).toBeOnTheScreen();
  });

  it("un article coché l'annonce", async () => {
    await render(<ShoppingItemRow item={shoppingItems[1]!} onToggle={() => undefined} />);
    expect(screen.getByRole("checkbox", { name: "Pommes, 1 kg" })).toBeChecked();
  });

  it("la notification dit qui, quoi, quand, et si elle est lue", async () => {
    const onPress = jest.fn();
    await render(<NotificationRow notification={notifications[0]!} now={fixtureNow} onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Léa a tamponné ta recette Gratin de poireaux, il y a 2 h, non lue" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("la carte du fil ouvre la recette", async () => {
    const onPress = jest.fn();
    await render(<FeedCard item={feedItem} now={fixtureNow} onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: /^Hugo Bernard a fait Le gratin de poireaux de Mamie, il y a 2 h/ }));
    expect(onPress).toHaveBeenCalled();
  });

  it("l'avatar de la carte du fil ouvre le profil, aussi par une action du lecteur d'écran", async () => {
    const onPress = jest.fn();
    const onUserPress = jest.fn();
    await render(<FeedCard item={feedItem} now={fixtureNow} onPress={onPress} onUserPress={onUserPress} />);
    await fireEvent.press(screen.getByTestId("feed-card-user"));
    expect(onUserPress).toHaveBeenCalledTimes(1);
    const card = screen.getByRole("button", { name: /^Hugo Bernard a fait/ });
    expect(card.props.accessibilityActions).toEqual([{ name: "profile", label: "Voir le profil de Hugo Bernard" }]);
    await fireEvent(card, "accessibilityAction", { nativeEvent: { actionName: "profile" } });
    expect(onUserPress).toHaveBeenCalledTimes(2);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("la ligne de réglage et l'état vide déclenchent leur action", async () => {
    const onRow = jest.fn();
    const onAction = jest.fn();
    await render(
      <>
        <ListRow label="Carnet de nuit" value="Auto" onPress={onRow} />
        <EmptyState title="Ton carnet est vide" note="ta première recette t'attend" actionLabel="Ajouter une recette" onAction={onAction} />
      </>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Carnet de nuit, Auto" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ajouter une recette" }));
    expect(onRow).toHaveBeenCalled();
    expect(onAction).toHaveBeenCalled();
    expect(screen.getByRole("header", { name: "Ton carnet est vide" })).toBeOnTheScreen();
  });
});

describe("personne à suivre", () => {
  it("annonce la personne et bascule l'abonnement", async () => {
    const onToggle = jest.fn();
    const person = { id: "u2", name: "Hugo Petit", username: "hugo", image: null, bio: "Étudiant", following: "none" as const };
    const { rerender } = await render(<PersonRow person={person} onToggleFollow={onToggle} />);
    expect(screen.getByLabelText("Hugo Petit, @hugo, Étudiant")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Suivre Hugo Petit" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    await rerender(<PersonRow person={person} following="pending" onToggleFollow={onToggle} />);
    expect(screen.getByText("Demandé")).toBeOnTheScreen();
  });
});
