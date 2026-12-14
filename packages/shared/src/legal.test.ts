import { describe, expect, it } from "vitest";

import { LEGAL_DOCS, legalDocument, legalDocumentSchema } from "./legal";

const info = { publisher: "Camille Exemple", contact: "contact@exemple.fr", host: "Hébergeur Exemple" };

describe("textes légaux", () => {
  it.each(LEGAL_DOCS)("%s : valide, et l'éditeur et le contact y figurent", (doc) => {
    const d = legalDocument(doc, info);
    expect(legalDocumentSchema.parse(d)).toEqual(d);
    const text = JSON.stringify(d);
    expect(text).toContain("Camille Exemple");
    expect(text).toContain("contact@exemple.fr");
    expect(text).toContain("Hébergeur Exemple");
    expect(new Set(d.sections.map((s) => s.heading)).size).toBe(d.sections.length);
  });

  it("la confidentialité couvre ce que demandent le RGPD et Google Play", () => {
    const headings = legalDocument("confidentialite", info).sections.map((s) => s.heading);
    expect(headings).toEqual(
      expect.arrayContaining([
        "Qui est responsable",
        "Ce qu'on collecte",
        "Pourquoi, et sur quelle base",
        "Combien de temps",
        "Tes droits",
        "Supprimer ton compte",
      ]),
    );
  });
});
