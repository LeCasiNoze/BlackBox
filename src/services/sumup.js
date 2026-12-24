const SUMUP_API_BASE_URL = process.env.SUMUP_API_BASE_URL || "https://api.sumup.com";

function sumupConfigured() {
  return Boolean(process.env.SUMUP_API_KEY && process.env.SUMUP_MERCHANT_CODE);
}

async function sumupRequest(path, { method = "GET", body } = {}) {
  if (!sumupConfigured()) {
    throw new Error("sumup_not_configured");
  }

  const response = await fetch(`${SUMUP_API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.SUMUP_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(`[SUMUP] ${method} ${path} -> ${response.status} ${text}`);
    error.status = response.status;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}

async function createHostedCheckout({
  checkoutReference,
  amountCents,
  currency = "EUR",
  description,
  redirectUrl,
  returnUrl,
}) {
  return sumupRequest("/v0.1/checkouts", {
    method: "POST",
    body: {
      amount: Number(amountCents) / 100,
      checkout_reference: checkoutReference,
      currency,
      description,
      merchant_code: process.env.SUMUP_MERCHANT_CODE,
      redirect_url: redirectUrl,
      return_url: returnUrl,
      hosted_checkout: {
        enabled: true,
      },
    },
  });
}

async function retrieveCheckout(checkoutId) {
  return sumupRequest(`/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
    method: "GET",
  });
}

async function findCheckoutByReference(checkoutReference) {
  const found = await sumupRequest(
    `/v0.1/checkouts?checkout_reference=${encodeURIComponent(checkoutReference)}`,
  );
  return Array.isArray(found) ? found[0] || null : null;
}

// Un client deja connu de SumUp (409) n'est pas une erreur : l'identifiant est
// le notre et reste valable pour enregistrer une nouvelle carte.
async function ensureCustomer(customerId) {
  try {
    await sumupRequest("/v0.1/customers", { method: "POST", body: { customer_id: customerId } });
  } catch (error) {
    if (error.status !== 409) throw error;
  }
}

// Enregistrement de carte a 0 EUR : aucun debit, le client valide le 3-D Secure.
async function createCardSetupCheckout({ checkoutReference, customerId, description, returnUrl }) {
  return sumupRequest("/v0.1/checkouts", {
    method: "POST",
    body: {
      amount: 0,
      checkout_reference: checkoutReference,
      currency: "EUR",
      merchant_code: process.env.SUMUP_MERCHANT_CODE,
      description,
      customer_id: customerId,
      purpose: "SETUP_RECURRING_PAYMENT",
      return_url: returnUrl,
    },
  });
}

async function createSubscriptionCheckout({
  checkoutReference,
  amountCents,
  customerId,
  description,
  returnUrl,
}) {
  return sumupRequest("/v0.1/checkouts", {
    method: "POST",
    body: {
      amount: Number(amountCents) / 100,
      checkout_reference: checkoutReference,
      currency: "EUR",
      merchant_code: process.env.SUMUP_MERCHANT_CODE,
      description,
      customer_id: customerId,
      return_url: returnUrl,
    },
  });
}

async function chargeSavedCard(checkoutId, { token, customerId }) {
  return sumupRequest(`/v0.1/checkouts/${encodeURIComponent(checkoutId)}`, {
    method: "PUT",
    body: {
      payment_type: "card",
      token,
      customer_id: customerId,
      credentials_on_file: { initiator: "merchant", usage: "recurring" },
    },
  });
}

async function listPaymentInstruments(customerId) {
  return sumupRequest(`/v0.1/customers/${encodeURIComponent(customerId)}/payment-instruments`);
}

async function removePaymentInstrument(customerId, token) {
  return sumupRequest(
    `/v0.1/customers/${encodeURIComponent(customerId)}/payment-instruments/${encodeURIComponent(token)}`,
    { method: "DELETE" },
  );
}

module.exports = {
  chargeSavedCard,
  createCardSetupCheckout,
  createHostedCheckout,
  createSubscriptionCheckout,
  ensureCustomer,
  findCheckoutByReference,
  listPaymentInstruments,
  removePaymentInstrument,
  retrieveCheckout,
  sumupConfigured,
};
