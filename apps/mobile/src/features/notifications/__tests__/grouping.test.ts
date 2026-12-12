import { dayBucket, groupNotifications, joinNames } from "@/features/notifications/grouping";
import { notificationHref, parsePushData, targetOf } from "@/features/notifications/targets";
import { COMMENT_ID, hugo, lea, malik, notification, OTHER_RECIPE, RECIPE } from "@/test/notifications";

const NOW = new Date(2026, 11, 12, 18, 0);
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();

describe("regroupement de la liste", () => {
  it("range par jour à l'heure du téléphone : aujourd'hui, hier, cette semaine, plus tôt", () => {
    expect(dayBucket(at(12, 0), NOW)).toBe("today");
    expect(dayBucket(at(11, 23), NOW)).toBe("yesterday");
    expect(dayBucket(at(6, 12), NOW)).toBe("week");
    expect(dayBucket(at(5, 12), NOW)).toBe("earlier");
  });

  it("nomme les personnes : 1, 2, 3, puis « et n autres »", () => {
    expect(joinNames([])).toBe("Quelqu'un");
    expect(joinNames(["Léa"])).toBe("Léa");
    expect(joinNames(["Léa", "Malik"])).toBe("Léa et Malik");
    expect(joinNames(["Léa", "Malik", "Hugo"])).toBe("Léa, Malik et Hugo");
    expect(joinNames(["Léa", "Malik", "Hugo", "Jo", "Camille"])).toBe("Léa, Malik et 3 autres");
  });

  it("regroupe les tampons d'une même recette dans la journée, pas les abonnements ni les autres recettes", () => {
    const sections = groupNotifications(
      [
        notification({ actor: lea, createdAt: at(12, 17) }),
        notification({ type: "follow", actor: hugo, recipe: null, text: "Hugo s'est abonné à ton carnet", createdAt: at(12, 16) }),
        notification({ actor: malik, createdAt: at(12, 15), read: true }),
        notification({ actor: hugo, recipe: OTHER_RECIPE, createdAt: at(12, 14) }),
        notification({ actor: hugo, createdAt: at(11, 10) }),
      ],
      NOW,
    );
    expect(sections.map((s) => s.title)).toEqual(["Aujourd'hui", "Hier"]);
    const today = sections[0]!.data;
    expect(today.map((g) => g.text)).toEqual([
      "Léa Martin et Malik Tazi ont tamponné ta recette Gratin de poireaux",
      "Hugo s'est abonné à ton carnet",
      "Hugo Bernard a tamponné ta recette Tarte Tatin",
    ]);
    expect(today[0]).toMatchObject({ read: false, actors: [lea, malik] });
    expect(today[0]!.ids).toHaveLength(2);
    expect(today[0]!.unreadIds).toHaveLength(1);
    expect(sections[1]!.data).toHaveLength(1);
  });

  it("une même personne plusieurs fois : « n fois » ; commentaires et réponses par recette", () => {
    const [today] = groupNotifications(
      [
        notification({ actor: lea, createdAt: at(12, 17) }),
        notification({ actor: lea, createdAt: at(12, 16) }),
        notification({ type: "comment", actor: malik, createdAt: at(12, 15), text: "x" }),
        notification({ type: "comment", actor: malik, createdAt: at(12, 14), text: "x" }),
        notification({ type: "reply", actor: lea, createdAt: at(12, 13), text: "x" }),
        notification({ type: "reply", actor: malik, createdAt: at(12, 12), text: "x" }),
      ],
      NOW,
    );
    expect(today!.data.map((g) => g.text)).toEqual([
      "Léa Martin a tamponné ta recette Gratin de poireaux 2 fois",
      "Malik Tazi a laissé 2 commentaires sur ta recette Gratin de poireaux",
      "Léa Martin et Malik Tazi t'ont répondu sur Gratin de poireaux",
    ]);
  });

  it("une recette devenue invisible n'est pas regroupée (rien ne relie les lignes)", () => {
    const [today] = groupNotifications(
      [notification({ recipe: null, createdAt: at(12, 17) }), notification({ recipe: null, createdAt: at(12, 16) })],
      NOW,
    );
    expect(today!.data).toHaveLength(2);
  });
});

describe("cible d'une notification", () => {
  it("tampon → la recette ; commentaire et réponse → ses commentaires ; abonné → son profil ; demande → les demandes", () => {
    expect(notificationHref(targetOf(notification()))).toEqual({ pathname: "/recipe/[id]", params: { id: RECIPE.id } });
    expect(notificationHref(targetOf(notification({ type: "comment", commentId: COMMENT_ID })))).toEqual({
      pathname: "/recipe/[id]/comments",
      params: { id: RECIPE.id, commentId: COMMENT_ID },
    });
    expect(notificationHref(targetOf(notification({ type: "reply" })))).toEqual({
      pathname: "/recipe/[id]/comments",
      params: { id: RECIPE.id },
    });
    expect(notificationHref(targetOf(notification({ type: "follow", recipe: null })))).toEqual({
      pathname: "/user/[username]",
      params: { username: lea.username },
    });
    expect(notificationHref(targetOf(notification({ type: "follow_request", recipe: null })))).toBe("/follow-requests");
  });

  it("plus rien à ouvrir : recette invisible, compte parti, minuteur", () => {
    expect(notificationHref(targetOf(notification({ recipe: null })))).toBeNull();
    expect(notificationHref(targetOf(notification({ type: "follow", actor: null, recipe: null })))).toBeNull();
    expect(notificationHref({ type: "timer", recipeId: null, commentId: null, actorUsername: null })).toBeNull();
  });

  it("lit les données d'un push de l'API, et ignore les autres (minuteur local)", () => {
    expect(parsePushData({ notificationId: COMMENT_ID, type: "follow", actorUsername: "lea.cuisine" })).toEqual({
      notificationId: COMMENT_ID,
      type: "follow",
      recipeId: null,
      commentId: null,
      actorUsername: "lea.cuisine",
      grouped: false,
    });
    expect(parsePushData({ kind: "timer" })).toBeNull();
    expect(notificationHref(parsePushData({ type: "stamp", grouped: true })!)).toBe("/notifications");
  });
});
