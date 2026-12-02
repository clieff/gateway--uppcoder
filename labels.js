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


/**
 * Forme sérialisable du registre, pour la mémoriser avec la session : sans
 * cela, un redémarrage repartirait d’un registre vide (WhatsApp n’envoie que
 * les modifications d’état, pas la liste complète).
 */
export function serializeLabels(labels) {
  return [...(labels?.values?.() ?? [])]
    .filter((label) => label?.id && !label.deleted)
    .map(({ id, name, color }) => ({ id, name: name || "", color: color ?? null }));
}

/** Reconstruit le registre depuis sa forme sérialisée. */
export function deserializeLabels(list) {
  const labels = new Map();
  for (const entry of Array.isArray(list) ? list : []) {
    if (!entry?.id) continue;
    labels.set(entry.id, {
      id: entry.id,
      name: String(entry.name || ""),
      color: entry.color ?? null,
    });
  }
  return labels;
}

/** Résumé lisible des étiquettes connues, pour les logs. */
export function describeLabels(labels) {
  return [...(labels?.values?.() ?? [])]
    .map((label) => `${label.id} (${label.name || "sans nom"})`)
    .sort()
    .join(", ");
}
