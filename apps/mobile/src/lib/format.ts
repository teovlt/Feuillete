/** Petits formats d'affichage partagés par les composants (français, tutoiement). */
import { formatNumber, intlLocale, t } from "./i18n";

/** 45 → « 45 min » ; 75 → « 1 h 15 » ; 120 → « 2 h ». */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** Durée lue par le lecteur d'écran : « 1 heure 15 minutes ». */
export function spokenDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts = [];
  if (h) parts.push(`${h} heure${h > 1 ? "s" : ""}`);
  if (m || !h) parts.push(`${m} minute${m > 1 ? "s" : ""}`);
  return parts.join(" ");
}

/** Minuteur : 725 → « 12:05 » ; 3725 → « 1:02:05 ». */
export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
}

/** Minuteur lu par le lecteur d'écran : « 12 minutes 5 secondes ». */
export function spokenTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  const parts = [];
  if (m) parts.push(`${m} minute${m > 1 ? "s" : ""}`);
  if (sec || !m) parts.push(`${sec} seconde${sec > 1 ? "s" : ""}`);
  return parts.join(" ");
}

/** Budget 1 à 3 → « € » à « €€€ ». */
export function formatBudget(budget: number): string {
  return "€".repeat(Math.min(3, Math.max(1, Math.round(budget))));
}

export const BUDGET_LABELS: Record<number, string> = { 1: "pas cher", 2: "budget moyen", 3: "un peu cher" };

/** 4.75 → « 4,8 ». */
export function formatRating(value: number): string {
  return formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** « Léa Martin » → « LM » ; « @jo » → « J ». */
export function initials(name: string): string {
  const words = name.replace(/^@/, "").trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((w) => (w ?? "").charAt(0).toUpperCase()).join("") || "?";
}

/** « il y a 2 h », « hier », « il y a 3 j », puis la date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return t("time.justNow");
  if (min < 60) return t("time.minutesAgo", { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t("time.hoursAgo", { n: h });
  const d = Math.floor(h / 24);
  if (d === 1) return t("time.yesterday");
  if (d < 7) return t("time.daysAgo", { n: d });
  return new Date(iso).toLocaleDateString(intlLocale, { day: "numeric", month: "short" });
}

/** « 1 personne », « 128 personnes ». */
export function plural(n: number, one: string, many: string): string {
  return `${formatNumber(n)} ${n > 1 ? many : one}`;
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Mois de saison en plages : [10, 11, 12, 1, 2] → « oct. à févr. » ; toute l'année → null. */
export function formatSeason(months: number[]): string | null {
  const set = new Set(months.filter((m) => m >= 1 && m <= 12));
  if (set.size === 0 || set.size === 12) return null;
  // Début d'une plage : un mois présent dont le précédent (en boucle) est absent.
  const starts = [...set].filter((m) => !set.has(m === 1 ? 12 : m - 1)).sort((a, b) => a - b);
  return starts
    .map((start) => {
      let end = start;
      while (set.has(end === 12 ? 1 : end + 1) && (end === 12 ? 1 : end + 1) !== start) end = end === 12 ? 1 : end + 1;
      return start === end ? MONTHS[start - 1] : `${MONTHS[start - 1]} à ${MONTHS[end - 1]}`;
    })
    .join(", ");
}
