import { formatBudget, formatDuration, formatRating, formatTimer, initials, relativeTime, spokenDuration, spokenTimer } from "../format";

describe("formats", () => {
  it("écrit les durées à la française", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(75)).toBe("1 h 15");
    expect(formatDuration(120)).toBe("2 h");
    expect(spokenDuration(75)).toBe("1 heure 15 minutes");
  });

  it("affiche les minuteurs", () => {
    expect(formatTimer(725)).toBe("12:05");
    expect(formatTimer(3725)).toBe("1:02:05");
    expect(formatTimer(-3)).toBe("00:00");
    expect(spokenTimer(61)).toBe("1 minute 1 seconde");
  });

  it("formate budget, note et initiales", () => {
    expect(formatBudget(2)).toBe("€€");
    expect(formatRating(4.75)).toBe("4,8");
    expect(initials("Léa Martin")).toBe("LM");
    expect(initials("@jo")).toBe("J");
  });

  it("dit depuis quand", () => {
    const now = new Date("2026-12-12T18:00:00Z");
    expect(relativeTime("2026-12-12T16:00:00Z", now)).toBe("il y a 2 h");
    expect(relativeTime("2026-12-11T12:00:00Z", now)).toBe("hier");
    expect(relativeTime("2026-12-12T17:59:40Z", now)).toBe("à l'instant");
  });
});
