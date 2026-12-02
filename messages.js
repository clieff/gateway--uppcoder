import { normalizeMessageContent } from "@whiskeysockets/baileys";
import { formatPrice, normalizeJid } from "./catalog.js";

/**
 * Lecture pure des messages WhatsApp (contenu, texte, destinataire).
 * Ces helpers vivent hors de index.js parce qu’importer index.js démarre le
 * serveur HTTP : sans ce module, ils ne seraient pas testables.
 */

/** Types d’événements qui ne portent jamais une demande utilisateur. */
const NON_USER_MESSAGE_TYPES = new Set([
  "messageContextInfo",
  "protocolMessage",
  "senderKeyDistributionMessage",
  "reactionMessage",
  "pollUpdateMessage",
  "keepInChatMessage",
  "eventNotificationMessage",
  "call",
]);

export function messageContent(message) {
  return normalizeMessageContent(message?.message) || message?.message || {};
}

export function messageBody(message) {
  const content = messageContent(message);
  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.productMessage?.product?.title ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId ||
    content.buttonsResponseMessage?.selectedDisplayText ||
    content.buttonsResponseMessage?.selectedButtonId ||
    content.templateButtonReplyMessage?.selectedDisplayText ||
    content.templateButtonReplyMessage?.selectedId ||
    content.interactiveResponseMessage?.body?.text ||
    content.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson ||
    ""
  );
}

export function isNonUserMessageWithoutText(message) {
  const contentTypes = Object.keys(messageContent(message)).filter(
    (type) => type !== "messageContextInfo",
  );
  return (
    contentTypes.length === 0 ||
    contentTypes.every((type) => NON_USER_MESSAGE_TYPES.has(type))
  );
}

/** Une nouvelle discussion correspond à l’absence de tout message antérieur. */
export function isNewDiscussion(hasPreviousMessage) {
  return !hasPreviousMessage;
}

/** Détecte les demandes explicites d’affichage du catalogue complet. */
export function isBroadCatalogRequest(body) {
  const text = String(body || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr-FR")
    .replace(/[’'-]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:bonjour|salut|bonsoir)\s+/, "")
    .replace(/\b(?:svp|s il vous plait)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return /^(?:(?:donne|montre|envoie|affiche|presente|liste)\s+(?:(?:moi|nous)\s+)?|(?:je veux|je voudrais|je souhaite)\s+(?:(?:voir|avoir|recevoir)\s+)?|(?:peux tu|pouvez vous|pourrais je)\s+(?:(?:me\s+)?(?:montrer|envoyer|donner|voir)\s+)?)(?:(?:tous|toutes)\s+)?(?:(?:les|vos|votre|nos|notre|des|le|la|du)\s+)?(?:produits?|articles?|catalogue|gamme)(?:\s+disponibles?)?$/.test(text);
}

/**
 * WhatsApp peut livrer un même contact sous deux identités (@lid et le JID
 * téléphone). On privilégie systématiquement le JID PN quand il est fourni,
 * sinon l’historique et les contacts se retrouvent éclatés entre deux
 * conversations distinctes.
 */
export function canonicalContactJid(message) {
  const primary = normalizeJid(message?.key?.remoteJid || "");
  const alt = normalizeJid(message?.key?.remoteJidAlt || "");
  if (primary.endsWith("@lid") && alt.endsWith("@s.whatsapp.net")) return alt;
  return primary || alt;
}

/** Lien produit ou catalogue complet, ou null sans numéro d’entreprise. */
export function businessLink(productId = null, businessJid) {
  const digits = String(businessJid || "").split("@")[0];
  if (!digits) return null;
  return productId
    ? `https://wa.me/p/${encodeURIComponent(productId)}/${digits}`
    : `https://wa.me/c/${digits}`;
}

/** Repli texte d’une liste interactive refusée par WhatsApp. */
export function buildProductText(products, message, businessJid) {
  const lines = [message || "Voici les produits correspondants."];
  products.forEach((product, index) => {
    const details = [product.description, formatPrice(product)]
      .filter(Boolean)
      .join(" — ");
    lines.push(`${index + 1}. ${product.title}${details ? ` — ${details}` : ""}`);
    const link = businessLink(product.id, businessJid);
    if (link) lines.push(link);
    lines.push("");
  });
  return lines.join("\n").trim().slice(0, 4000);
}
