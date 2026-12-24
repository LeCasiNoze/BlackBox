const crypto = require("crypto");
const { db, nowUnix } = require("./index");
const { refreshFounderStatus } = require("./clients");
const {
  COMMITMENT_MONTHS,
  WITHDRAWAL_DAYS,
  getSubscriptionPlan,
} = require("../config/subscriptionPlans");
const { addDays, addMonths, parisHour, parisToday } = require("../services/parisDate");

// Jours ecoules avant chaque nouvelle tentative apres un refus de carte.
const RETRY_DELAYS_DAYS = [2, 3, 4];

const getById = db.prepare(`SELECT * FROM subscriptions WHERE id = ?`);
const getPaymentRow = db.prepare(`SELECT * FROM subscription_payments WHERE id = ?`);

function getSubscriptionById(id) {
  return getById.get(id) || null;
}

function getSubscriptionPaymentById(id) {
  return getPaymentRow.get(id) || null;
}

function updateSubscription(id, fields) {
  const keys = Object.keys(fields);
  db.prepare(
    `UPDATE subscriptions SET ${keys.map((key) => `${key} = @${key}`).join(", ")},
            updated_at = @updated_at WHERE id = @id`,
  ).run({ ...fields, updated_at: nowUnix(), id });
  return getSubscriptionById(id);
}

function updatePayment(id, fields) {
  const keys = Object.keys(fields);
  db.prepare(
    `UPDATE subscription_payments SET ${keys.map((key) => `${key} = @${key}`).join(", ")},
            updated_at = @updated_at WHERE id = @id`,
  ).run({ ...fields, updated_at: nowUnix(), id });
  return getSubscriptionPaymentById(id);
}

function logSubscriptionEvent(subscriptionId, type, detail = null) {
  db.prepare(
    `INSERT INTO subscription_events (subscription_id, type, detail, created_at) VALUES (?, ?, ?, ?)`,
  ).run(subscriptionId, type, detail, nowUnix());
}

// ── Creation ───────────────────────────────────────────────────────────────
function findLiveSubscriptionForVehicle(vehicleId) {
  return (
    db
      .prepare(
        `SELECT * FROM subscriptions
         WHERE vehicle_id = ? AND status IN ('active', 'past_due') LIMIT 1`,
      )
      .get(vehicleId) || null
  );
}

// Une autre inscription dont le debit n'est pas encore tranche par SumUp peut
// aboutir plus tard : en lancer une seconde debiterait le client deux fois.
function vehicleBlocker(vehicleId, exceptId = 0) {
  const row = db
    .prepare(
      `SELECT s.status FROM subscriptions s
       WHERE s.vehicle_id = ? AND s.id != ? AND (
         s.status IN ('active', 'past_due') OR EXISTS (
           SELECT 1 FROM subscription_payments p
           WHERE p.subscription_id = s.id AND p.status = 'processing'))
       ORDER BY s.status = 'incomplete' LIMIT 1`,
    )
    .get(vehicleId, exceptId);
  if (!row) return null;
  return ["active", "past_due"].includes(row.status)
    ? "vehicle_already_subscribed"
    : "payment_pending";
}

function createIncompleteSubscription({
  clientId,
  vehicle,
  vehicleSize,
  plan,
  surchargeCents,
  consentText,
  conditionScore,
}) {
  const now = nowUnix();
  return db.transaction(() => {
    // Une tentative abandonnee est remplacee, sauf si un paiement y est rattache.
    db.prepare(
      `DELETE FROM subscriptions
       WHERE client_id = ? AND vehicle_id = ? AND status = 'incomplete'
         AND NOT EXISTS (
           SELECT 1 FROM subscription_payments p WHERE p.subscription_id = subscriptions.id
         )`,
    ).run(clientId, vehicle.id);

    const info = db
      .prepare(
        `INSERT INTO subscriptions (
           client_id, vehicle_id, vehicle_label, vehicle_size, plan_key,
           base_price_cents, surcharge_cents, interval_months, sumup_customer_id,
           consent_text, consent_at, condition_score, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        clientId,
        vehicle.id,
        [vehicle.model || vehicle.label, vehicle.plate].filter(Boolean).join(" · ") || null,
        vehicleSize,
        plan.key,
        plan.priceCents,
        surchargeCents,
        plan.intervalMonths,
        `bbx-${clientId}-${crypto.randomBytes(8).toString("hex")}`,
        consentText,
        now,
        conditionScore,
        now,
        now,
      );
    logSubscriptionEvent(info.lastInsertRowid, "created", `${plan.name}`);
    return getSubscriptionById(info.lastInsertRowid);
  })();
}

function insertSubscriptionPhoto(subscriptionId, url) {
  db.prepare(
    `INSERT INTO subscription_photos (subscription_id, url, created_at) VALUES (?, ?, ?)`,
  ).run(subscriptionId, url, nowUnix());
}

function listSubscriptionPhotos(subscriptionId) {
  return db
    .prepare(`SELECT url FROM subscription_photos WHERE subscription_id = ? ORDER BY id`)
    .all(subscriptionId)
    .map((row) => row.url);
}

// ── Periodes et montants ───────────────────────────────────────────────────
function periodStart(subscription, index) {
  return addMonths(
    subscription.anchor_on,
    (index - subscription.anchor_period) * subscription.interval_months,
  );
}

function periodEnd(subscription, index) {
  return addDays(periodStart(subscription, index + 1), -1);
}

function lastPayment(subscriptionId) {
  return (
    db
      .prepare(
        `SELECT * FROM subscription_payments
         WHERE subscription_id = ? ORDER BY period_index DESC LIMIT 1`,
      )
      .get(subscriptionId) || null
  );
}

function nextPeriodIndex(subscription) {
  const last = lastPayment(subscription.id);
  return last ? last.period_index + 1 : 0;
}

// La remise s'applique a partir de la deuxieme annee ; elle porte sur la
// formule, jamais sur le supplement, et ne se cumule pas.
function priceForPeriod(subscription, index) {
  const plan = getSubscriptionPlan(subscription.plan_key);
  const secondYear =
    subscription.started_on &&
    periodStart(subscription, index) >= addMonths(subscription.started_on, COMMITMENT_MONTHS);
  const discountPercent = secondYear ? plan?.renewalDiscountPercent || 0 : 0;
  const base = Math.round((subscription.base_price_cents * (100 - discountPercent)) / 100);
  return { amountCents: base + subscription.surcharge_cents, discountPercent };
}

function openPaymentFor(subscriptionId) {
  return (
    db
      .prepare(
        `SELECT * FROM subscription_payments
         WHERE subscription_id = ? AND status IN ('pending', 'processing', 'failed')
         ORDER BY period_index LIMIT 1`,
      )
      .get(subscriptionId) || null
  );
}

// Prepare la prochaine periode a facturer. Si toute la periode est deja
// passee (carte refusee longtemps, serveur arrete), l'echeancier repart
// d'aujourd'hui : un client n'est jamais debite pour un mois ecoule.
function ensurePaymentForPeriod(subscriptionId, today = parisToday()) {
  return db.transaction(() => {
    let subscription = getSubscriptionById(subscriptionId);
    const open = openPaymentFor(subscriptionId);
    if (open?.status === "processing") return open;

    const index = open ? open.period_index : nextPeriodIndex(subscription);
    const neverStarted = subscription.status === "incomplete";
    if (neverStarted || !subscription.anchor_on || periodEnd(subscription, index) < today) {
      subscription = updateSubscription(subscriptionId, { anchor_on: today, anchor_period: index });
    }
    const { amountCents, discountPercent } = priceForPeriod(subscription, index);
    const fields = {
      period_start: periodStart(subscription, index),
      period_end: periodEnd(subscription, index),
      amount_cents: amountCents,
      discount_percent: discountPercent,
    };
    if (open) return updatePayment(open.id, fields);

    const now = nowUnix();
    const info = db
      .prepare(
        `INSERT INTO subscription_payments (
           subscription_id, client_id, period_index, period_start, period_end,
           amount_cents, discount_percent, next_attempt_on, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        subscriptionId,
        subscription.client_id,
        index,
        fields.period_start,
        fields.period_end,
        amountCents,
        discountPercent,
        today,
        now,
        now,
      );
    return getSubscriptionPaymentById(info.lastInsertRowid);
  })();
}

// Un seul appelant obtient la ligne : c'est le verrou contre le double debit.
function claimPaymentForCharge(paymentId) {
  const payment = getSubscriptionPaymentById(paymentId);
  if (!payment) return null;
  const attempt = payment.attempts + 1;
  const changed = db
    .prepare(
      `UPDATE subscription_payments
       SET status = 'processing', attempts = ?, checkout_reference = ?, checkout_id = NULL,
           processing_at = ?, updated_at = ?
       WHERE id = ? AND status IN ('pending', 'failed')`,
    )
    .run(
      attempt,
      `bbx-abo-${payment.subscription_id}-${payment.period_index}-${attempt}-${crypto.randomBytes(3).toString("hex")}`,
      nowUnix(),
      nowUnix(),
      paymentId,
    ).changes;
  return changed ? getSubscriptionPaymentById(paymentId) : null;
}

function attachPaymentCheckout(paymentId, checkoutId) {
  return updatePayment(paymentId, { checkout_id: checkoutId });
}

function markPaymentPaid(paymentId, paidAt = nowUnix()) {
  return db.transaction(() => {
    const payment = getSubscriptionPaymentById(paymentId);
    if (!payment || payment.status === "paid" || payment.status === "refunded") return null;
    let subscription = getSubscriptionById(payment.subscription_id);
    const activated = subscription.status === "incomplete";

    if (activated) {
      subscription = updateSubscription(subscription.id, {
        status: "active",
        started_on: payment.period_start,
        commitment_end: addDays(addMonths(payment.period_start, COMMITMENT_MONTHS), -1),
      });
      logSubscriptionEvent(subscription.id, "activated");
    } else {
      const fields = { status: subscription.status === "ended" ? "ended" : "active" };
      // Reconduction : l'engagement suivant commence a la fin du precedent.
      if (payment.period_start > subscription.commitment_end) {
        fields.commitment_end = addDays(
          addMonths(addDays(subscription.commitment_end, 1), COMMITMENT_MONTHS),
          -1,
        );
        logSubscriptionEvent(subscription.id, "renewed", fields.commitment_end);
      }
      subscription = updateSubscription(subscription.id, fields);
    }
    refreshFounderStatus(subscription.client_id);

    const bcPoints = Math.floor(payment.amount_cents / 100) * 2;
    updatePayment(paymentId, {
      status: "paid",
      paid_at: paidAt,
      next_attempt_on: null,
      last_error: null,
      bc_points_granted: bcPoints,
    });
    db.prepare(
      `UPDATE clients SET bc_points = COALESCE(bc_points, 0) + ?, updated_at = ? WHERE id = ?`,
    ).run(bcPoints, nowUnix(), subscription.client_id);

    const now = nowUnix();
    db.prepare(
      `INSERT INTO subscription_washes (
         subscription_id, client_id, payment_id, available_from, expires_on, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      subscription.id,
      subscription.client_id,
      paymentId,
      payment.period_start,
      periodEnd(subscription, payment.period_index + 1),
      now,
      now,
    );
    logSubscriptionEvent(subscription.id, "payment_paid", `periode ${payment.period_index + 1}`);
    return { subscription, payment: getSubscriptionPaymentById(paymentId), activated };
  })();
}

// Debit suspendu avant d'avoir ete lance : l'echeance redevient a payer.
function pausePayment(paymentId, today = parisToday()) {
  return updatePayment(paymentId, { status: "pending", next_attempt_on: today });
}

function markPaymentFailed(paymentId, message, today = parisToday()) {
  return db.transaction(() => {
    const payment = getSubscriptionPaymentById(paymentId);
    if (!payment || payment.status !== "processing") return null;
    const subscription = getSubscriptionById(payment.subscription_id);
    const delay = RETRY_DELAYS_DAYS[payment.attempts - 1];
    // A l'inscription, le client est devant l'ecran : aucun debit differe.
    const willRetry = subscription.status !== "incomplete" && delay !== undefined;
    const updated = updatePayment(paymentId, {
      status: "failed",
      last_error: String(message || "refused").slice(0, 300),
      next_attempt_on: willRetry ? addDays(today, delay) : null,
    });
    if (subscription.status === "active") {
      updateSubscription(subscription.id, { status: "past_due" });
    }
    logSubscriptionEvent(subscription.id, "payment_failed", updated.last_error);
    return {
      subscription: getSubscriptionById(subscription.id),
      payment: updated,
      exhausted: subscription.status !== "incomplete" && !willRetry,
    };
  })();
}

function getPaymentByCheckoutId(checkoutId) {
  return (
    db.prepare(`SELECT * FROM subscription_payments WHERE checkout_id = ?`).get(checkoutId) || null
  );
}

function getSubscriptionBySetupCheckoutId(checkoutId) {
  return (
    db.prepare(`SELECT * FROM subscriptions WHERE setup_checkout_id = ?`).get(checkoutId) || null
  );
}

function listStuckPayments(olderThanSeconds) {
  return db
    .prepare(`SELECT * FROM subscription_payments WHERE status = 'processing' AND processing_at <= ?`)
    .all(nowUnix() - olderThanSeconds);
}

function listLiveSubscriptions() {
  return db.prepare(`SELECT * FROM subscriptions WHERE status IN ('active', 'past_due')`).all();
}

// ── Soins inclus ───────────────────────────────────────────────────────────
function listUsableWashes(clientId, date) {
  return db
    .prepare(
      `SELECT w.*, s.vehicle_id, s.vehicle_label, s.plan_key, s.vehicle_size
       FROM subscription_washes w
       JOIN subscriptions s ON s.id = w.subscription_id
       WHERE w.client_id = ? AND w.status = 'available'
         AND w.available_from <= ? AND w.expires_on >= ?
         AND s.status IN ('active', 'ended')
       ORDER BY w.expires_on, w.id`,
    )
    .all(clientId, date, date);
}

function bookWash(washId, appointmentId) {
  return db
    .prepare(
      `UPDATE subscription_washes SET status = 'booked', appointment_id = ?, updated_at = ?
       WHERE id = ? AND status = 'available'`,
    )
    .run(appointmentId, nowUnix(), washId).changes;
}

function getWashForAppointment(appointmentId) {
  return (
    db
      .prepare(`SELECT * FROM subscription_washes WHERE appointment_id = ? LIMIT 1`)
      .get(appointmentId) || null
  );
}

function careHasStarted({ date, time }) {
  const today = parisToday();
  return date < today || (date === today && parisHour() >= Number(String(time || "09").slice(0, 2)));
}

function setWashUsed(appointmentId, used) {
  db.prepare(
    `UPDATE subscription_washes SET status = ?, updated_at = ?
     WHERE appointment_id = ? AND status IN ('booked', 'used')`,
  ).run(used ? "used" : "booked", nowUnix(), appointmentId);
}

// Rend le soin apres une annulation. Quand c'est l'atelier qui annule, le
// client garde au moins 30 jours pour le reprendre.
function releaseWashForAppointment(appointmentId, { byWorkshop = false } = {}) {
  const wash = getWashForAppointment(appointmentId);
  if (!wash) return;
  const today = parisToday();
  const minimum = byWorkshop ? addDays(today, 30) : wash.expires_on;
  const expiresOn = wash.expires_on > minimum ? wash.expires_on : minimum;
  db.prepare(
    `UPDATE subscription_washes
     SET status = ?, appointment_id = NULL, expires_on = ?, updated_at = ? WHERE id = ?`,
  ).run(expiresOn >= today ? "available" : "expired", expiresOn, nowUnix(), wash.id);
}

function expireOldWashes(today = parisToday()) {
  return db
    .prepare(
      `UPDATE subscription_washes SET status = 'expired', updated_at = ?
       WHERE status = 'available' AND expires_on < ?`,
    )
    .run(nowUnix(), today).changes;
}

// ── Avantages Black Edition ────────────────────────────────────────────────
function subscriptionYearStart(subscription, today = parisToday()) {
  let start = subscription.started_on;
  for (let year = 1; start && addMonths(subscription.started_on, year * 12) <= today; year += 1) {
    start = addMonths(subscription.started_on, year * 12);
  }
  return start;
}

function benefitCounters(subscription) {
  const plan = getSubscriptionPlan(subscription.plan_key);
  if (!plan?.benefits.length || !subscription.started_on) return [];
  const uses = db
    .prepare(
      `SELECT benefit_key, used_on FROM subscription_benefit_uses
       WHERE subscription_id = ? AND used_on >= ? ORDER BY used_on`,
    )
    .all(subscription.id, subscriptionYearStart(subscription));
  return plan.benefits.map((benefit) => ({
    ...benefit,
    usedOn: uses.filter((use) => use.benefit_key === benefit.key).map((use) => use.used_on),
  }));
}

function recordBenefitUse(subscription, benefitKey) {
  const counter = benefitCounters(subscription).find((benefit) => benefit.key === benefitKey);
  if (!counter) return { ok: false, error: "unknown_benefit" };
  if (counter.usedOn.length >= counter.perYear) return { ok: false, error: "benefit_exhausted" };
  db.prepare(
    `INSERT INTO subscription_benefit_uses (subscription_id, benefit_key, used_on, created_at)
     VALUES (?, ?, ?, ?)`,
  ).run(subscription.id, benefitKey, parisToday(), nowUnix());
  logSubscriptionEvent(subscription.id, "benefit_used", benefitKey);
  return { ok: true };
}

function undoLastBenefitUse(subscription, benefitKey) {
  db.prepare(
    `DELETE FROM subscription_benefit_uses WHERE id = (
       SELECT id FROM subscription_benefit_uses
       WHERE subscription_id = ? AND benefit_key = ? ORDER BY id DESC LIMIT 1)`,
  ).run(subscription.id, benefitKey);
  logSubscriptionEvent(subscription.id, "benefit_undone", benefitKey);
}

// ── Fin de contrat ─────────────────────────────────────────────────────────
function withdrawalDeadline(subscription) {
  return subscription.started_on ? addDays(subscription.started_on, WITHDRAWAL_DAYS) : null;
}

function paidUntil(subscriptionId) {
  return (
    db
      .prepare(
        `SELECT MAX(period_end) AS value FROM subscription_payments
         WHERE subscription_id = ? AND status = 'paid'`,
      )
      .get(subscriptionId)?.value || null
  );
}

function requestCancellation(subscriptionId, { reason = null, comment = null } = {}) {
  const subscription = getSubscriptionById(subscriptionId);
  const fields = {
    cancel_reason: reason,
    cancel_comment: comment,
    cancel_requested_at: nowUnix(),
    ...(reason
      ? { cancel_status: "requested" }
      : { cancel_status: "scheduled", end_on: subscription.commitment_end }),
  };
  logSubscriptionEvent(subscriptionId, "cancel_requested", reason || "fin d'engagement");
  return updateSubscription(subscriptionId, fields);
}

// Accepte : fin a l'issue de la periode deja payee. Refuse : la demande vaut
// resiliation a la fin de l'engagement.
function resolveCancellation(subscriptionId, accepted) {
  const subscription = getSubscriptionById(subscriptionId);
  const endOn = accepted
    ? paidUntil(subscriptionId) || parisToday()
    : subscription.commitment_end;
  logSubscriptionEvent(subscriptionId, accepted ? "cancel_accepted" : "cancel_refused", endOn);
  return updateSubscription(subscriptionId, { cancel_status: "scheduled", end_on: endOn });
}

function endSubscription(subscriptionId, reason) {
  return db.transaction(() => {
    const subscription = updateSubscription(subscriptionId, {
      status: "ended",
      end_on: parisToday(),
      end_reason: reason,
      card_token: null,
    });
    // Une periode jamais encaissee ne doit plus etre retentee.
    db.prepare(
      `UPDATE subscription_payments SET next_attempt_on = NULL, updated_at = ?
       WHERE subscription_id = ? AND status IN ('pending', 'failed')`,
    ).run(nowUnix(), subscriptionId);
    logSubscriptionEvent(subscriptionId, "ended", reason);
    refreshFounderStatus(subscription.client_id);
    return subscription;
  })();
}

// Retractation : tout est rembourse, sauf une periode dont le soin a deja ete
// realise. Renvoie aussi les rendez-vous a liberer.
function withdrawSubscription(subscriptionId) {
  return db.transaction(() => {
    // Le soin a eu lieu meme si l'atelier ne l'a pas encore marque effectue.
    const booked = db
      .prepare(
        `SELECT a.id, a.date, a.time FROM subscription_washes w
         JOIN appointments a ON a.id = w.appointment_id
         WHERE w.subscription_id = ? AND w.status = 'booked'`,
      )
      .all(subscriptionId);
    for (const appointment of booked) {
      if (careHasStarted(appointment)) setWashUsed(appointment.id, true);
    }
    const rows = db
      .prepare(
        `SELECT p.*, w.status AS wash_status, w.appointment_id
         FROM subscription_payments p
         LEFT JOIN subscription_washes w ON w.payment_id = p.id
         WHERE p.subscription_id = ? AND p.status = 'paid'`,
      )
      .all(subscriptionId);
    const refundable = rows.filter((row) => row.wash_status !== "used");
    const refundCents = refundable.reduce((sum, row) => sum + row.amount_cents, 0);
    const points = refundable.reduce((sum, row) => sum + row.bc_points_granted, 0);
    const subscription = getSubscriptionById(subscriptionId);
    db.prepare(
      `UPDATE clients SET bc_points = MAX(0, COALESCE(bc_points, 0) - ?) WHERE id = ?`,
    ).run(points, subscription.client_id);
    db.prepare(
      `UPDATE subscription_washes SET status = 'expired', appointment_id = NULL, updated_at = ?
       WHERE subscription_id = ? AND status IN ('available', 'booked')`,
    ).run(nowUnix(), subscriptionId);
    endSubscription(subscriptionId, "withdrawal");
    logSubscriptionEvent(subscriptionId, "withdrawn", `${refundCents}`);
    return {
      subscription: updateSubscription(subscriptionId, { refund_due_cents: refundCents }),
      refundCents,
      appointmentIds: refundable.map((row) => row.appointment_id).filter(Boolean),
    };
  })();
}

function markRefundDone(subscriptionId) {
  return db.transaction(() => {
    db.prepare(
      `UPDATE subscription_payments SET status = 'refunded', updated_at = ?
       WHERE subscription_id = ? AND status = 'paid' AND id NOT IN (
         SELECT payment_id FROM subscription_washes WHERE subscription_id = ? AND status = 'used')`,
    ).run(nowUnix(), subscriptionId, subscriptionId);
    logSubscriptionEvent(subscriptionId, "refunded");
    return updateSubscription(subscriptionId, { refund_due_cents: 0 });
  })();
}

// ── Lectures ───────────────────────────────────────────────────────────────
function listSubscriptionsByClient(clientId) {
  return db
    .prepare(
      `SELECT * FROM subscriptions WHERE client_id = ? AND status != 'incomplete'
       ORDER BY status = 'ended', id DESC`,
    )
    .all(clientId);
}

function listAllSubscriptions() {
  return db
    .prepare(
      `SELECT s.*, c.full_name AS client_name, c.email AS client_email, c.phone AS client_phone,
              c.slug AS client_slug
       FROM subscriptions s JOIN clients c ON c.id = s.client_id
       WHERE s.status != 'incomplete'
       ORDER BY s.status = 'ended', s.id DESC`,
    )
    .all();
}

function listPaidSubscriptionPaymentsByClient(clientId) {
  return db
    .prepare(
      `SELECT p.*, s.plan_key, s.vehicle_label
       FROM subscription_payments p JOIN subscriptions s ON s.id = p.subscription_id
       WHERE p.client_id = ? AND p.paid_at IS NOT NULL ORDER BY p.paid_at DESC, p.id DESC`,
    )
    .all(clientId);
}

function nextCharge(subscription) {
  if (!["active", "past_due"].includes(subscription.status)) return null;
  const open = openPaymentFor(subscription.id);
  if (open) {
    return {
      on: open.next_attempt_on,
      amountCents: open.amount_cents,
      discountPercent: open.discount_percent,
    };
  }
  const index = nextPeriodIndex(subscription);
  const on = periodStart(subscription, index);
  if (subscription.end_on && on > subscription.end_on) return null;
  return { on, ...priceForPeriod(subscription, index) };
}

function mapSubscription(subscription) {
  const plan = getSubscriptionPlan(subscription.plan_key);
  const open = openPaymentFor(subscription.id);
  const renewalPrice = plan
    ? Math.round((subscription.base_price_cents * (100 - plan.renewalDiscountPercent)) / 100) +
      subscription.surcharge_cents
    : null;
  return {
    id: subscription.id,
    clientId: subscription.client_id,
    planKey: subscription.plan_key,
    planName: plan?.name || subscription.plan_key,
    vehicleId: subscription.vehicle_id,
    vehicleLabel: subscription.vehicle_label,
    vehicleSize: subscription.vehicle_size,
    priceCents: subscription.base_price_cents + subscription.surcharge_cents,
    intervalMonths: subscription.interval_months,
    status: subscription.status,
    startedOn: subscription.started_on,
    commitmentEnd: subscription.commitment_end,
    nextCharge: nextCharge(subscription),
    paymentIssue:
      subscription.status === "past_due" && open
        ? { amountCents: open.amount_cents, nextAttemptOn: open.next_attempt_on }
        : null,
    renewalDiscountPercent: plan?.renewalDiscountPercent || 0,
    renewalPriceCents: renewalPrice,
    withdrawUntil: withdrawalDeadline(subscription),
    cancelStatus: subscription.cancel_status,
    cancelReason: subscription.cancel_reason,
    cancelComment: subscription.cancel_comment,
    endOn: subscription.end_on,
    endReason: subscription.end_reason,
    refundDueCents: subscription.refund_due_cents,
    washes: db
      .prepare(
        `SELECT w.id, w.available_from AS availableFrom, w.expires_on AS expiresOn, w.status,
                w.appointment_id AS appointmentId, a.date AS appointmentDate
         FROM subscription_washes w LEFT JOIN appointments a ON a.id = w.appointment_id
         WHERE w.subscription_id = ? ORDER BY w.id DESC LIMIT 14`,
      )
      .all(subscription.id),
    benefits: benefitCounters(subscription),
  };
}

function clientHasPriorityBooking(clientId) {
  return listSubscriptionsByClient(clientId).some(
    (subscription) =>
      ["active", "past_due"].includes(subscription.status) &&
      getSubscriptionPlan(subscription.plan_key)?.priorityBooking,
  );
}

module.exports = {
  attachPaymentCheckout,
  bookWash,
  careHasStarted,
  claimPaymentForCharge,
  clientHasPriorityBooking,
  createIncompleteSubscription,
  endSubscription,
  ensurePaymentForPeriod,
  expireOldWashes,
  findLiveSubscriptionForVehicle,
  getPaymentByCheckoutId,
  getSubscriptionById,
  getSubscriptionBySetupCheckoutId,
  getSubscriptionPaymentById,
  getWashForAppointment,
  insertSubscriptionPhoto,
  listAllSubscriptions,
  listLiveSubscriptions,
  listPaidSubscriptionPaymentsByClient,
  listStuckPayments,
  listSubscriptionPhotos,
  listSubscriptionsByClient,
  listUsableWashes,
  logSubscriptionEvent,
  mapSubscription,
  markPaymentFailed,
  markPaymentPaid,
  markRefundDone,
  nextPeriodIndex,
  openPaymentFor,
  pausePayment,
  periodStart,
  recordBenefitUse,
  releaseWashForAppointment,
  requestCancellation,
  resolveCancellation,
  setWashUsed,
  undoLastBenefitUse,
  updateSubscription,
  vehicleBlocker,
  withdrawSubscription,
  withdrawalDeadline,
};
