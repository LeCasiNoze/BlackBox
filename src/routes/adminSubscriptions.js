const express = require("express");

const { SUBSCRIPTION_PLANS } = require("../config/subscriptionPlans");
const { getClientById } = require("../db/clients");
const { db } = require("../db");
const { getStudioSettings, setStudioSettings } = require("../db/settings");
const {
  getSubscriptionById,
  listAllSubscriptions,
  listSubscriptionPhotos,
  mapSubscription,
  markRefundDone,
  openPaymentFor,
  recordBenefitUse,
  resolveCancellation,
  undoLastBenefitUse,
} = require("../db/subscriptions");
const { chargeCurrentPeriod, closeSubscription } = require("../services/subscriptionBilling");
const { sendCancellationResolved } = require("../services/subscriptionMails");
const { sumupConfigured } = require("../services/sumup");

const router = express.Router();

function adminView(row) {
  return {
    ...mapSubscription(row),
    client: {
      id: row.client_id,
      name: row.client_name || "Client",
      email: row.client_email,
      phone: row.client_phone,
      slug: row.client_slug,
    },
    conditionScore: row.condition_score,
    cardLabel: row.card_label,
    photos: listSubscriptionPhotos(row.id),
    payments: db
      .prepare(
        `SELECT id, period_index AS periodIndex, period_start AS periodStart, period_end AS periodEnd,
                amount_cents AS amountCents, status, attempts, paid_at AS paidAt,
                next_attempt_on AS nextAttemptOn
         FROM subscription_payments WHERE subscription_id = ? ORDER BY period_index DESC LIMIT 24`,
      )
      .all(row.id),
  };
}

function overview() {
  const subscriptions = listAllSubscriptions().map(adminView);
  const live = subscriptions.filter((item) => ["active", "past_due"].includes(item.status));
  return {
    ok: true,
    plans: SUBSCRIPTION_PLANS,
    settings: getStudioSettings(),
    paymentsReady: sumupConfigured(),
    subscriptions,
    summary: {
      active: live.length,
      monthlyCents: Math.round(
        live.reduce((sum, item) => sum + item.priceCents / item.intervalMonths, 0),
      ),
      pastDue: live.filter((item) => item.status === "past_due").length,
      toReview: live.filter((item) => item.cancelStatus === "requested").length,
      refundDueCents: subscriptions.reduce((sum, item) => sum + item.refundDueCents, 0),
    },
  };
}

router.get("/", (_req, res) => res.json(overview()));

router.post("/settings", (req, res) => {
  setStudioSettings(req.body || {});
  return res.json(overview());
});

router.param("id", (req, res, next, id) => {
  req.subscription = getSubscriptionById(Number(id) || 0);
  if (!req.subscription) {
    return res.status(404).json({ ok: false, error: "subscription_not_found" });
  }
  return next();
});

const isLive = (subscription) => ["active", "past_due"].includes(subscription.status);

router.post("/:id/cancel-decision", async (req, res) => {
  if (!isLive(req.subscription) || req.subscription.cancel_status !== "requested") {
    return res.status(409).json({ ok: false, error: "no_pending_request" });
  }
  const accepted = req.body?.accepted === true;
  const subscription = resolveCancellation(req.subscription.id, accepted);
  await sendCancellationResolved({
    client: getClientById(subscription.client_id),
    subscription,
    accepted,
  });
  return res.json(overview());
});

router.post("/:id/retry", async (req, res) => {
  if (req.subscription.status !== "past_due") {
    return res.status(409).json({ ok: false, error: "nothing_to_charge" });
  }
  const result = await chargeCurrentPeriod(req.subscription.id);
  return res.json({ ...overview(), ok: result.ok, error: result.error });
});

router.post("/:id/end", async (req, res) => {
  if (!isLive(req.subscription)) {
    return res.status(409).json({ ok: false, error: "already_ended" });
  }
  if (openPaymentFor(req.subscription.id)?.status === "processing") {
    return res.status(409).json({ ok: false, error: "payment_pending" });
  }
  await closeSubscription(req.subscription.id, "admin");
  return res.json(overview());
});

router.post("/:id/refund-done", (req, res) => {
  markRefundDone(req.subscription.id);
  return res.json(overview());
});

router.post("/:id/benefits", (req, res) => {
  const { key, undo } = req.body || {};
  if (undo) {
    undoLastBenefitUse(req.subscription, key);
  } else {
    const result = recordBenefitUse(req.subscription, key);
    if (!result.ok) return res.status(409).json(result);
  }
  return res.json(overview());
});

module.exports = router;
