import test from "node:test";
import assert from "node:assert/strict";

// catalog.js (importé par messages.js) construit un client Supabase au
// chargement : on renseigne l’URL et la clé, sans jamais contacter le réseau.
process.env.SUPABASE_URL ||= "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test-service-role-key";

const {
  buildProductText,
  businessLink,
  canonicalContactJid,
  isOptOutMessage,
  messageBody,
} = await import("../messages.js");

const BUSINESS_JID = "237600000000@s.whatsapp.net";

/** fr-FR utilise des espaces insécables dans les nombres. */
function compact(value) {
  return value.replace(/[\u00a0\u202f]/g, " ");
}

test("canonicalContactJid privilégie le JID téléphone quand WhatsApp livre les deux", () => {
  assert.equal(
    canonicalContactJid({
      key: {
        remoteJid: "1234567890@lid",
        remoteJidAlt: "237600000001@s.whatsapp.net",
      },
    }),
    "237600000001@s.whatsapp.net",
  );
});

test("canonicalContactJid conserve @lid sans JID téléphone", () => {
  assert.equal(
    canonicalContactJid({ key: { remoteJid: "1234567890@lid" } }),
    "1234567890@lid",
  );
});

test("canonicalContactJid complète un numéro brut en JID WhatsApp", () => {
  assert.equal(
    canonicalContactJid({ key: { remoteJid: "+237 600 000 001" } }),
    "237600000001@s.whatsapp.net",
  );
});

test("canonicalContactJid renvoie une chaîne vide sans destinataire", () => {
  assert.equal(canonicalContactJid({}), "");
  assert.equal(canonicalContactJid(undefined), "");
});

test("isOptOutMessage reconnaît les demandes de désinscription", () => {
  for (const body of [
    "STOP",
    "stop",
    " Stop ",
    "stop.",
    "arrêter",
    "arreter",
    "désabonner",
    "unsubscribe",
  ]) {
    assert.equal(isOptOutMessage(body), true, `« ${body} » devrait désinscrire`);
  }
});

test("isOptOutMessage ignore les messages qui ne commencent pas par le mot-clé", () => {
  for (const body of ["bonjour", "je veux arrêter mes relances", "stoppeur", ""]) {
    assert.equal(isOptOutMessage(body), false, `« ${body} » ne doit pas désinscrire`);
  }
  assert.equal(isOptOutMessage(undefined), false);
});

test("messageBody lit le texte, les légendes et les réponses interactives", () => {
  assert.equal(messageBody({ message: { conversation: "Bonjour" } }), "Bonjour");
  assert.equal(
    messageBody({ message: { extendedTextMessage: { text: "Bonsoir" } } }),
    "Bonsoir",
  );
  assert.equal(
    messageBody({ message: { imageMessage: { caption: "Crème hydratante" } } }),
    "Crème hydratante",
  );
  assert.equal(
    messageBody({
      message: {
        listResponseMessage: {
          singleSelectReply: { selectedRowId: "product:42" },
        },
      },
    }),
    "product:42",
  );
  assert.equal(
    messageBody({
      message: { productMessage: { product: { title: "Sérum éclat" } } },
    }),
    "Sérum éclat",
  );
  assert.equal(
    messageBody({
      message: {
        buttonsResponseMessage: { selectedDisplayText: "Oui, le catalogue" },
      },
    }),
    "Oui, le catalogue",
  );
});

test("messageBody déballe les messages éphémères", () => {
  assert.equal(
    messageBody({
      message: { ephemeralMessage: { message: { conversation: "Coucou" } } },
    }),
    "Coucou",
  );
});

test("messageBody renvoie une chaîne vide sans contenu texte", () => {
  assert.equal(messageBody({}), "");
  assert.equal(messageBody(undefined), "");
  assert.equal(messageBody({ message: { reactionMessage: { text: "❤" } } }), "");
});

test("buildProductText compose un repli numéroté avec prix et lien", () => {
  const lines = compact(
    buildProductText(
      [
        {
          id: "42",
          title: "Sérum éclat",
          description: "Vitamine C",
          price: 12500,
          currency: "XAF",
        },
      ],
      "Voici nos best-sellers.",
      BUSINESS_JID,
    ),
  ).split("\n");

  assert.equal(lines[0], "Voici nos best-sellers.");
  assert.equal(lines[1], "1. Sérum éclat — Vitamine C — 12 500 XAF");
  assert.equal(lines[2], "https://wa.me/p/42/237600000000");
});

test("buildProductText garde un en-tête par défaut et omet le prix absent", () => {
  const lines = buildProductText(
    [{ id: "7", title: "Baume nourrissant", description: "", price: null }],
    "",
    BUSINESS_JID,
  ).split("\n");

  assert.equal(lines[0], "Voici les produits correspondants.");
  assert.equal(lines[1], "1. Baume nourrissant");
});

test("buildProductText omet le lien sans numéro d’entreprise", () => {
  const text = buildProductText([{ id: "7", title: "Baume" }], "Catalogue", "");
  assert.equal(text.includes("wa.me"), false);
});

test("buildProductText borne le message à 4000 caractères", () => {
  const text = buildProductText(
    [{ id: "1", title: "x".repeat(5000) }],
    "Catalogue",
    BUSINESS_JID,
  );
  assert.equal(text.length, 4000);
});

test("businessLink cible la fiche produit ou le catalogue complet", () => {
  assert.equal(businessLink("42", BUSINESS_JID), "https://wa.me/p/42/237600000000");
  assert.equal(businessLink(null, BUSINESS_JID), "https://wa.me/c/237600000000");
  assert.equal(businessLink(null, ""), null);
});
