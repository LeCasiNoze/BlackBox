const { db, nowUnix } = require("./index");

// Anciens paiements (recharges et acces Fondateur). La vente est arretee :
// ce module ne sert plus qu'aux factures et au suivi SumUp de l'historique.

function mapSumupStatusToLocal(status) {
  switch (String(status || "").toUpperCase()) {
    case "PAID":
      return "paid";
    case "FAILED":
      return "failed";
    case "EXPIRED":
      return "expired";
    default:
      return "pending";
  }
}

function serializePayload(payload) {
  if (!payload) return null;

  try {
    return JSON.stringify(payload);
  } catch (error) {
    return null;
  }
}

function parseUnixMaybe(value) {
  if (!value) return null;
  const timestamp = Date.parse(String(value));
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.floor(timestamp / 1000);
}

function resolvePaidAt(checkout) {
  const successfulTransaction = Array.isArray(checkout?.transactions)
    ? checkout.transactions.find((transaction) => transaction?.status === "SUCCESSFUL")
    : null;

  return (
    parseUnixMaybe(successfulTransaction?.timestamp) ||
    parseUnixMaybe(successfulTransaction?.date) ||
    parseUnixMaybe(checkout?.date) ||
    nowUnix()
  );
}

function getTopupOrderById(id) {
  return (
    db
      .prepare(
        `
        SELECT *
        FROM topup_orders
        WHERE id = ?
        LIMIT 1
      `,
      )
      .get(id) || null
  );
}

function getTopupOrderByCheckoutId(checkoutId) {
  return (
    db
      .prepare(
        `
        SELECT *
        FROM topup_orders
        WHERE checkout_id = ?
        LIMIT 1
      `,
      )
      .get(checkoutId) || null
  );
}

function syncTopupOrderFromCheckout(orderId, checkout) {
  if (!orderId || !checkout) {
    return null;
  }

  const localStatus = mapSumupStatusToLocal(checkout.status);
  const paidAt = localStatus === "paid" ? resolvePaidAt(checkout) : null;

  db.prepare(
    `
    UPDATE topup_orders
    SET checkout_id = COALESCE(?, checkout_id),
        sumup_status = ?,
        status = CASE
          WHEN processed_at IS NOT NULL THEN status
          ELSE ?
        END,
        paid_at = COALESCE(paid_at, ?),
        hosted_checkout_url = COALESCE(?, hosted_checkout_url),
        sumup_payload = ?,
        updated_at = ?
    WHERE id = ?
  `,
  ).run(
    checkout.id || null,
    checkout.status || null,
    localStatus,
    paidAt,
    checkout.hosted_checkout_url || null,
    serializePayload(checkout),
    nowUnix(),
    orderId,
  );

  return getTopupOrderById(orderId);
}

// Paiements regles d'un client (pour les factures).
function listPaidTopupOrdersByClient(clientId) {
  return db
    .prepare(
      `SELECT * FROM topup_orders
       WHERE client_id = ? AND paid_at IS NOT NULL
       ORDER BY paid_at DESC, id DESC`,
    )
    .all(clientId);
}

function getPaidTopupOrderForClient(clientId, orderId) {
  return (
    db
      .prepare(
        `SELECT * FROM topup_orders WHERE id = ? AND client_id = ? AND paid_at IS NOT NULL LIMIT 1`,
      )
      .get(orderId, clientId) || null
  );
}

module.exports = {
  getPaidTopupOrderForClient,
  getTopupOrderByCheckoutId,
  listPaidTopupOrdersByClient,
  syncTopupOrderFromCheckout,
};
