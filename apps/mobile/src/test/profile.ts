/** Données de test du profil, des carnets et des réglages (lot 5). */
import { type Notebook, type Person, type ProfileView } from "@feuillete/shared";

import { camille, lea } from "@/dev/fixtures";

export { me, recipe } from "./discover";

/** Le profil de Léa vu par moi : compte public, je ne la suis pas encore. */
export const profileView = (patch: Partial<ProfileView> = {}, relationship: Partial<ProfileView["relationship"]> = {}): ProfileView => ({
  ...lea,
  bio: "Cuisine de saison et gâteaux du dimanche",
  city: "Lyon",
  isPrivate: false,
  canSeeContent: true,
  counts: { recipes: 12, stamps: 30, followers: 48, following: 20 },
  shareUrl: "https://feuillete.app/u/lea.cuisine",
  ...patch,
  relationship: { following: "none", followsMe: false, blocked: false, isMe: false, ...relationship },
});

/** Camille : compte privé que je ne suis pas. */
export const privateProfile = (relationship: Partial<ProfileView["relationship"]> = {}): ProfileView =>
  profileView({ ...camille, bio: null, city: null, isPrivate: true, canSeeContent: false }, relationship);

export const notebook = (n: number, patch: Partial<Notebook> = {}): Notebook => ({
  id: `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  name: `Carnet ${n}`,
  recipeCount: 2,
  covers: [],
  createdAt: "2026-12-01T10:00:00.000Z",
  ...patch,
});

export const person = (n: number, patch: Partial<Person> = {}): Person => ({
  id: `u-${n}`,
  name: `Personne ${n}`,
  username: `personne.${n}`,
  image: null,
  bio: null,
  following: "none",
  ...patch,
});

export const page = <T>(items: T[], nextCursor: string | null = null) => ({ items, nextCursor });
