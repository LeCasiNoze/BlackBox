const { getClientById } = require("../db/clients");
const { db, nowUnix } = require("../db");
const {
  attachPaymentCheckout,
  claimPaymentForCharge,
  endSubscription,
  ensurePaymentForPeriod,
  expireOldWashes,
  findLiveSubscriptionForVehicle,
  getPaymentByCheckoutId,
  getSubscriptionById,
  getSubscriptionBySetupCheckoutId,
  getSubscriptionPaymentById,
  listLiveSubscriptions,
  listStuckPayments,
  logSubscriptionEvent,
  mapSubscription,
  markPaymentFailed,
  markPaymentPaid,
  nextPeriodIndex,
  openPaymentFor,
  periodStart,
  updateSubscription,
} = require("../db/subscriptions");
const { getSubscriptionPlan } = require("../config/subscriptionPlans");
const { addDays, parisHour, parisToday } = require("./parisDate");
const {
  chargeSavedCard,
  createCardSetupCheckout,
  createSubscriptionCheckout,
  ensureCustomer,
  findCheckoutByReference,
  listPaymentInstruments,
  removePaymentInstrument,
  retrieveCheckout,
  sumupConfigured,
} = require("./sumup");
const mails = require("./subscriptionMails");

const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const STUCK_AFTER_SECONDS = 10 * 60;
const FIRST_CHARGE_HOUR = 8;
const RENEWAL_NOTICE_DAYS = 60;
const FIRST_REMINDER_DAYS = 7;
const LAST_CALL_DAYS = 10;

const webhookUrl = () => {
  const base = (process.env.CLIENT_PORTAL_BASE_URL || "https://blackboxbc.com").replace(/\/+$/, "");
  return `${base}/api/payments/sumup/webhook`;
};

function paidAtFrom(checkout) {
  const success = (checkout.transactions || []).find((item) => item.status === "SUCCESSFUL");
  const time = Date.parse(success?.timestamp || "");
  return Number.isNaN(time) ? nowUnix() : Math.floor(time / 1000);
}

// ── Carte ──────────────────────────────────────────────────────────────────
async function startCardSetup(subscription) {
  await ensureCustomer(subscription.sumup_customer_id);
  const checkout = await createCardSetupCheckout({
    checkoutReference: `bbx-carte-${subscription.id}-${Date.now().toString(36)}`,
    customerId: subscription.sumup_customer_id,
    description: "Carte de l'abonnement Bryan Cars",
    returnUrl: webhookUrl(),
  });
  updateSubscription(subscription.id, { setup_checkout_id: checkout.id });
  return checkout.id;
}

async function forgetCard(customerId, token) {
  if (!token || !sumupConfigured()) return;
  try {
    await removePaymentInstrument(customerId, token);
  } catch (error) {
    console.error("[ABO] suppression de carte:", error.message);
  }
}

async function closeSubscription(subscriptionId, reason) {
  const { card_token: token, sumup_customer_id: customerId } = getSubscriptionById(subscriptionId);
  const ended = endSubscription(subscriptionId, reason);
  await forgetCard(customerId, token);
  return ended;
}

// Appele par le navigateur ET par le webhook : l'un peut arriver sans l'autre.
async function confirmCardSetup(subscriptionId) {
  let subscription = getSubscriptionById(subscriptionId);
  if (!subscription?.setup_checkout_id) return { ok: true, subscription };

  const checkoutId = subscription.setup_checkout_id;
  const checkout = await retrieveCheckout(checkoutId);
  if (checkout.status !== "PAID") {
    return { ok: false, error: checkout.status === "FAILED" ? "card_refused" : "card_pending" };
  }
  const instruments = await listPaymentInstruments(subscription.sumup_customer_id);
  const active = (Array.isArray(instruments) ? instruments : []).filter(
    (item) => item.active !== false,
  );
  const token = checkout.payment_instrument?.token;
  const instrument = token
    ? active.find((item) => item.token === token) || { token }
    : active.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))[0];
  if (!instrument?.token) return { ok: false, error: "card_not_saved" };

  const previousToken = subscription.card_token;
  // Le second appelant ne trouve plus ce checkout et ne relance pas de debit.
  const claimed = db
    .prepare(
      `UPDATE subscriptions SET card_token = ?, card_label = ?, setup_checkout_id = NULL, updated_at = ?
       WHERE id = ? AND setup_checkout_id = ?`,
    )
    .run(
      instrument.token,
      instrument.card
        ? `${instrument.card.type || "Carte"} •••• ${instrument.card.last_4_digits || ""}`.trim()
        : null,
      nowUnix(),
      subscriptionId,
      checkoutId,
    ).changes;
  subscription = getSubscriptionById(subscriptionId);
  if (claimed) {
    logSubscriptionEvent(subscriptionId, "card_saved", subscription.card_label);
    if (previousToken !== instrument.token) {
      await forgetCard(subscription.sumup_customer_id, previousToken);
    }
  }
  if (!claimed || subscription.status === "ended") return { ok: true, subscription };

  if (subscription.status === "incomplete" || openPaymentFor(subscriptionId)) {
    return chargeCurrentPeriod(subscriptionId);
  }
  return { ok: true, subscription };
}

// ── Prelevement ────────────────────────────────────────────────────────────
async function notifyPaid(result) {
  const client = getClientById(result.subscription.client_id);
  if (!client) return;
  if (result.activated) await mails.sendSubscriptionStarted({ client, ...result });
  else await mails.sendSubscriptionCharged({ client, ...result });
}

async function settleFromCheckout(paymentId, checkout) {
  const payment = getSubscriptionPaymentById(paymentId);
  if (checkout.status === "PAID") {
    if (Math.round(Number(checkout.amount) * 100) !== payment.amount_cents) {
      console.error(`[ABO] montant inattendu (paiement ${paymentId})`);
      logSubscriptionEvent(payment.subscription_id, "amount_mismatch", String(checkout.amount));
      return "processing";
    }
    const result = markPaymentPaid(paymentId, paidAtFrom(checkout));
    if (result) await notifyPaid(result).catch((error) => console.error("[ABO] mail:", error));
    return "paid";
  }
  if (checkout.status === "FAILED" || checkout.status === "EXPIRED") {
    const result = markPaymentFailed(paymentId, checkout.status);
    // Pendant l'inscription, le refus s'affiche a l'ecran : pas d'e-mail.
    if (result && result.subscription.status !== "incomplete") {
      const client = getClientById(result.subscription.client_id);
      if (client) await mails.sendSubscriptionPaymentFailed({ client, ...result });
    }
    return "failed";
  }
  return "processing";
}

// Traite le checkout d'une ligne deja verrouillee. Tant que SumUp n'a pas dit
// PAID ou FAILED, la ligne reste "processing" et aucun autre checkout n'est
// cree : c'est ce qui empeche un second debit apres une coupure reseau.
async function processClaimedPayment(payment, { retrieveFirst = false } = {}) {
  const subscription = getSubscriptionById(payment.subscription_id);
  const plan = getSubscriptionPlan(subscription.plan_key);
  let checkoutId = payment.checkout_id;

  if (!checkoutId) {
    const existing = retrieveFirst ? await findCheckoutByReference(payment.checkout_reference) : null;
    const checkout =
      existing ||
      (await createSubscriptionCheckout({
        checkoutReference: payment.checkout_reference,
        amountCents: payment.amount_cents,
        customerId: subscription.sumup_customer_id,
        description: `${plan?.name || "Abonnement"} - echeance ${payment.period_index + 1}`,
        returnUrl: webhookUrl(),
      }));
    checkoutId = checkout.id;
    attachPaymentCheckout(payment.id, checkoutId);
  }

  if (retrieveFirst) {
    const status = await settleFromCheckout(payment.id, await retrieveCheckout(checkoutId));
    if (status !== "processing") return status;
  }
  if (!subscription.card_token) return "processing";

  try {
    await chargeSavedCard(checkoutId, {
      token: subscription.card_token,
      customerId: subscription.sumup_customer_id,
    });
  } catch (error) {
    console.error(`[ABO] debit (paiement ${payment.id}):`, error.message);
    const checkout = await retrieveCheckout(checkoutId);
    // Requete refusee sans debit. Les autres codes (cle API, conflit, quota)
    // ne disent rien de la carte : la ligne reste a verifier.
    if (checkout.status === "PENDING" && [400, 402, 422].includes(error.status)) {
      return settleFromCheckout(payment.id, { ...checkout, status: "FAILED" });
    }
    return settleFromCheckout(payment.id, checkout);
  }
  return settleFromCheckout(payment.id, await retrieveCheckout(checkoutId));
}

async function chargeCurrentPeriod(subscriptionId) {
  const subscription = getSubscriptionById(subscriptionId);
  if (!subscription?.card_token) return { ok: false, error: "card_missing" };
  if (
    subscription.status === "incomplete" &&
    findLiveSubscriptionForVehicle(subscription.vehicle_id)
  ) {
    return { ok: false, error: "vehicle_already_subscribed" };
  }

  // Rien n'est du : ne jamais entamer l'echeance suivante en avance.
  if (
    subscription.status !== "incomplete" &&
    !openPaymentFor(subscriptionId) &&
    periodStart(subscription, nextPeriodIndex(subscription)) > parisToday()
  ) {
    return { ok: true, subscription };
  }

  const claimed = claimPaymentForCharge(ensurePaymentForPeriod(subscriptionId).id);
  if (!claimed) return { ok: false, error: "payment_pending" };

  let status = "processing";
  try {
    status = await processClaimedPayment(claimed);
  } catch (error) {
    // Etat inconnu : le planificateur interrogera SumUp avant toute reprise.
    console.error(`[ABO] paiement ${claimed.id} a verifier:`, error.message);
  }
  if (status === "paid") return { ok: true, subscription: getSubscriptionById(subscriptionId) };
  return { ok: false, error: status === "failed" ? "payment_refused" : "payment_pending" };
}

// Webhook SumUp. Renvoie true si le checkout concerne un abonnement.
async function handleSubscriptionCheckout(checkout) {
  const payment = getPaymentByCheckoutId(checkout.id);
  if (payment) {
    if (payment.status === "processing") await settleFromCheckout(payment.id, checkout);
    return true;
  }
  const subscription = getSubscriptionBySetupCheckoutId(checkout.id);
  if (subscription) {
    if (checkout.status === "PAID") await confirmCardSetup(subscription.id);
    return true;
  }
  return false;
}

// ── Taches periodiques ─────────────────────────────────────────────────────
async function runBilling(today) {
  for (const payment of listStuckPayments(STUCK_AFTER_SECONDS)) {
    try {
      await processClaimedPayment(payment, { retrieveFirst: true });
    } catch (error) {
      console.error(`[ABO] reprise du paiement ${payment.id}:`, error.message);
    }
  }

  for (const subscription of listLiveSubscriptions()) {
    try {
      if (subscription.end_on && subscription.end_on < today) {
        await closeSubscription(subscription.id, "cancelled");
        continue;
      }
      if (subscription.cancel_status === "requested") continue;
      const open = openPaymentFor(subscription.id);
      if (open) {
        if (open.next_attempt_on && open.next_attempt_on <= today) {
          await chargeCurrentPeriod(subscription.id);
        }
        continue;
      }
      const start = periodStart(subscription, nextPeriodIndex(subscription));
      if (start <= today && !(subscription.end_on && start > subscription.end_on)) {
        await chargeCurrentPeriod(subscription.id);
      }
    } catch (error) {
      console.error(`[ABO] abonnement ${subscription.id}:`, error.message);
    }
  }
}

async function runReminders(today) {
  expireOldWashes(today);

  const washes = db
    .prepare(
      `SELECT w.*, s.vehicle_label FROM subscription_washes w
       JOIN subscriptions s ON s.id = w.subscription_id
       WHERE w.status = 'available' AND s.status IN ('active', 'ended')
         AND ((w.expiry_reminder_sent_at IS NULL AND w.expires_on <= ?)
           OR (w.reminder_sent_at IS NULL AND w.available_from <= ?))`,
    )
    .all(addDays(today, LAST_CALL_DAYS), addDays(today, -FIRST_REMINDER_DAYS));
  for (const wash of washes) {
    const client = getClientById(wash.client_id);
    if (!client) continue;
    const lastCall = wash.expires_on <= addDays(today, LAST_CALL_DAYS);
    const monthLabel = new Date(`${wash.available_from}T12:00:00Z`).toLocaleDateString("fr-FR", {
      month: "long",
      timeZone: "UTC",
    });
    // Marque avant l'envoi : mieux vaut un rappel perdu qu'un rappel en boucle.
    db.prepare(
      `UPDATE subscription_washes SET reminder_sent_at = COALESCE(reminder_sent_at, ?),
              expiry_reminder_sent_at = ? WHERE id = ?`,
    ).run(nowUnix(), lastCall ? nowUnix() : wash.expiry_reminder_sent_at, wash.id);
    await mails.sendWashReminder({ client, wash, monthLabel, lastCall });
  }

  for (const subscription of listLiveSubscriptions()) {
    if (
      subscription.cancel_status ||
      subscription.renewal_notice_for === subscription.commitment_end ||
      subscription.commitment_end > addDays(today, RENEWAL_NOTICE_DAYS)
    ) {
      continue;
    }
    const client = getClientById(subscription.client_id);
    if (!client) continue;
    updateSubscription(subscription.id, { renewal_notice_for: subscription.commitment_end });
    logSubscriptionEvent(subscription.id, "renewal_notice", subscription.commitment_end);
    await mails.sendRenewalNotice({
      client,
      subscription,
      priceCents: mapSubscription(subscription).renewalPriceCents,
    });
  }
}

let running = false;

async function runSubscriptionTasks({ today = parisToday(), hour = parisHour() } = {}) {
  if (running) return;
  running = true;
  try {
    if (hour < FIRST_CHARGE_HOUR) return;
    if (sumupConfigured()) await runBilling(today);
    await runReminders(today);
  } catch (error) {
    console.error("[ABO] taches periodiques:", error);
  } finally {
    running = false;
  }
}

function startSubscriptionScheduler() {
  void runSubscriptionTasks();
  setInterval(() => void runSubscriptionTasks(), CHECK_INTERVAL_MS);
}

module.exports = {
  chargeCurrentPeriod,
  closeSubscription,
  confirmCardSetup,
  forgetCard,
  handleSubscriptionCheckout,
  runSubscriptionTasks,
  startCardSetup,
  startSubscriptionScheduler,
};
