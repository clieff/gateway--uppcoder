import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_AI_LABEL_NAME,
  describeLabels,
  deserializeLabels,
  pickLabelId,
  serializeLabels,
  upsertLabel,
} from "../labels.js";

function registry(...labels) {
  const map = new Map();
  for (const label of labels) upsertLabel(map, label);
  return map;
}

test("upsertLabel enregistre puis met à jour une étiquette", () => {
  const labels = registry({ id: "1", name: "Commandes", color: 3 });
  assert.equal(labels.get("1").name, "Commandes");

  upsertLabel(labels, { id: "1", name: "Clients", color: 5 });
  assert.deepEqual(labels.get("1"), { id: "1", name: "Clients", color: 5 });
});

test("upsertLabel retire une étiquette supprimée sur le téléphone", () => {
  const labels = registry({ id: "1", name: "Commandes", color: 3 });
  upsertLabel(labels, { id: "1", deleted: true });

  assert.equal(labels.has("1"), false);
});

test("upsertLabel ignore une entrée sans identifiant", () => {
  const labels = registry();
  assert.equal(upsertLabel(labels, { name: "Sans id" }).size, 0);
  assert.equal(upsertLabel(null, { id: "1" }), null);
});

test("pickLabelId privilégie l’identifiant configuré", () => {
  const labels = registry({ id: "1", name: "Réponse IA", color: 6 });
  assert.equal(pickLabelId(labels, { id: "42", name: "Réponse IA" }), "42");
});

test("pickLabelId retrouve l’étiquette créée sur le téléphone par son nom", () => {
  const labels = registry(
    { id: "9", name: "Commandes", color: 1 },
    { id: "3", name: "réponse ia ", color: 6 },
  );
  assert.equal(pickLabelId(labels, { name: DEFAULT_AI_LABEL_NAME }), "3");
});

test("pickLabelId renvoie null quand aucune étiquette ne correspond", () => {
  const labels = registry({ id: "9", name: "Commandes", color: 1 });
  assert.equal(pickLabelId(labels, { name: "Réponse IA" }), null);
  assert.equal(pickLabelId(new Map(), { name: "Réponse IA" }), null);
});

test("serializeLabels produit une forme mémorisable sans les étiquettes supprimées", () => {
  const labels = registry(
    { id: "3", name: "Réponse IA", color: 6 },
    { id: "9", name: "Commandes", color: 1 },
  );
  upsertLabel(labels, { id: "9", deleted: true });

  assert.deepEqual(serializeLabels(labels), [
    { id: "3", name: "Réponse IA", color: 6 },
  ]);
  assert.deepEqual(serializeLabels(new Map()), []);
  assert.deepEqual(serializeLabels(undefined), []);
});

test("deserializeLabels restaure le registre mémorisé", () => {
  const labels = deserializeLabels([
    { id: "3", name: "Réponse IA", color: 6 },
    { name: "sans id" },
  ]);

  assert.equal(labels.size, 1);
  assert.deepEqual(labels.get("3"), { id: "3", name: "Réponse IA", color: 6 });
  assert.equal(pickLabelId(labels, { name: "réponse ia" }), "3");
  assert.equal(deserializeLabels(undefined).size, 0);
});

test("describeLabels liste les étiquettes connues", () => {
  const labels = registry(
    { id: "9", name: "Commandes", color: 1 },
    { id: "3", name: "Réponse IA", color: 6 },
  );
  assert.equal(describeLabels(labels), "3 (Réponse IA), 9 (Commandes)");
  assert.equal(describeLabels(new Map()), "");
});
