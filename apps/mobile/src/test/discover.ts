/** Données de test des écrans Découvrir et Recherche. */
import { DEFAULT_NOTIFICATION_PREFS, type FeedItem, type Me, type RecipeCard } from "@feuillete/shared";

import { gratin, lea } from "@/dev/fixtures";

/** Mon compte, avec mes régimes et allergies de l'onboarding. */
export const me = (preferences: Partial<Me["preferences"]> = {}): Me => ({
  id: "u1",
  name: "Hugo Petit",
  email: "hugo@exemple.fr",
  username: "hugo",
  image: null,
  role: "user",
  profile: { bio: null, city: null, isPrivate: false, onboarded: true },
  preferences: {
    diets: [],
    allergies: [],
    cravings: [],
    pantryStaples: ["sel", "poivre", "huile"],
    notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
    ...preferences,
  },
  counts: { recipes: 0, stamps: 0, followers: 0, following: 0, pendingRequests: 0 },
});

/** Une recette de démo : identifiant UUID valide et titre unique. */
export const recipe = (n: number, patch: Partial<RecipeCard> = {}): RecipeCard => ({
  ...gratin,
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title: `Recette ${n}`,
  ...patch,
});

export const stampItem = (n: number): FeedItem => ({
  type: "stamp",
  id: `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  at: "2026-12-12T17:00:00.000Z",
  user: lea,
  recipe: recipe(n),
  stamp: { rating: 5, comment: `Trop bon ${n}`, photo: null },
});
