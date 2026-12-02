// Les étiquettes WhatsApp Business sont créées sur le téléphone : un appareil
// lié ne fait que les découvrir (événement `labels.edit`) et les appliquer aux
// discussions. Aucune étiquette n'est donc créée ici.
export const DEFAULT_AI_LABEL_NAME = "Réponse IA";

/** Ajoute, met à jour ou retire une étiquette du registre connu. */
export function upsertLabel(labels, label) {
  if (!labels || !label?.id) return labels;
  if (label.deleted) {
    labels.delete(label.id);
    return labels;
  }
  labels.set(label.id, {
    id: label.id,
    name: String(label.name || ""),
    color: label.color ?? null,
  });
  return labels;
}

/**
 * Choisit l'étiquette à appliquer : l'identifiant explicite d'abord, sinon la
 * première étiquette dont le nom correspond (casse et espaces ignorés).
 */
export function pickLabelId(labels, { id, name } = {}) {
  const explicit = String(id || "").trim();
  if (explicit) return explicit;

  const target = String(name || DEFAULT_AI_LABEL_NAME).trim().toLowerCase();
  if (!target) return null;

  for (const label of labels?.values?.() ?? []) {
    if (String(label.name || "").trim().toLowerCase() === target) return label.id;
  }
  return null;
}

/** Résumé lisible des étiquettes connues, pour les logs. */
export function describeLabels(labels) {
  return [...(labels?.values?.() ?? [])]
    .map((label) => `${label.id} (${label.name || "sans nom"})`)
    .sort()
    .join(", ");
}
