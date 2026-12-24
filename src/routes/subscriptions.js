const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const path = require("path");

const { SUBSCRIPTIONS_UPLOAD_DIR, ensureDir } = require("../config/storage");
const {
  COMMITMENT_MONTHS,
  SUBSCRIPTION_PLANS,
  WITHDRAWAL_DAYS,
  getSubscriptionPlan,
} = require("../config/subscriptionPlans");
const { cancelAppointmentAndRefund, getAppointmentById } = require("../db/appointments");
const { getClientByEmail, getClientById, getClientBySlugOrCardCode } = require("../db/clients");
const {
  answerQuoteRequest,
  createQuoteRequest,
  getActiveQuoteRequestForClient,
} = require("../db/quoteRequests");
const { getSetting, getStudioSettings, setSetting } = require("../db/settings");
const { consumeSignupCode, createSignupCode } = require("../db/signup_codes");
const {
  createIncompleteSubscription,
  findLiveSubscriptionForVehicle,
  getSubscriptionById,
  insertSubscriptionPhoto,
  listSubscriptionsByClient,
  mapSubscription,
  openPaymentFor,
  requestCancellation,
  withdrawSubscription,
  withdrawalDeadline,
} = require("../db/subscriptions");
const { getVehicleById } = require("../db/vehicles");
const { optimizeUploadedImage } = require("../services/imageProcessing");
const { parisToday } = require("../services/parisDate");
const { confirmCardSetup, forgetCard, startCardSetup } = require("../services/subscriptionBilling");
const mails = require("../services/subscriptionMails");
const { sumupConfigured } = require("../services/sumup");
const { notifyWaitlistForFreedSlot } = require("../services/waitlistNotifier");

const router = express.Router();
const MAX_PHOTOS = 8;
const ACCESS_COOKIE = "bbx_abonnement";
const ACCESS_SECONDS = 30 * 60;

ensureDir(SUBSCRIPTIONS_UPLOAD_DIR);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, SUBSCRIPTIONS_UPLOAD_DIR),
    filename: (_req, file, callback) =>
      callback(
        null,
        `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${(path.extname(file.originalname) || ".jpg").toLowerCase()}`,
      ),
  }),
  limits: { files: MAX_PHOTOS, fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) =>
    callback(null, String(file.mimetype || "").startsWith("image/")),
});

function handlePhotos(req, res, next) {
  upload.array("photos", MAX_PHOTOS)(req, res, (error) => {
    if (!error) return next();
    const code = { LIMIT_FILE_SIZE: "image_too_large", LIMIT_FILE_COUNT: "too_many_images" };
    return res.status(400).json({ ok: false, error: code[error.code] || "image_upload_failed" });
  });
}

const attempts = new Map();
// Derriere Render, req.ip est celle du proxy : l'adresse reelle est la derniere
// ajoutee dans x-forwarded-for.
const callerIp = (req) =>
  String(req.get("x-forwarded-for") || "").split(",").pop().trim() || req.ip;

function limited(key, max) {
  const now = Date.now();
  for (const [stored, value] of attempts) if (value.resetAt <= now) attempts.delete(stored);
  const entry = attempts.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count > max;
}

const euros = (cents) =>
  `${(cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} €`;

const everyLabel = (months) => (months === 1 ? "chaque mois" : `tous les ${months} mois`);

// Le texte affiche a cote des cases est celui enregistre comme preuve.
function consentTexts(plan, amountCents) {
  return {
    commitment:
      `Je m'abonne à ${plan.name} pour ${COMMITMENT_MONTHS} mois. J'autorise Bryan Cars à prélever ` +
      `${euros(amountCents)} sur ma carte aujourd'hui, puis ${everyLabel(plan.intervalMonths)}, ` +
      "que le soin soit réservé ou non. J'accepte les conditions de l'abonnement.",
    immediateStart:
      `Je demande que l'abonnement démarre tout de suite, sans attendre la fin du délai de rétractation ` +
      `de ${WITHDRAWAL_DAYS} jours. Si je me rétracte après un soin déjà réalisé, ce soin reste dû.`,
  };
}

function publicPlans() {
  const { surcharges } = getStudioSettings();
  return SUBSCRIPTION_PLANS.map((plan) => ({
    ...plan,
    surchargeCents: surcharges[plan.key],
    consents: {
      standard: consentTexts(plan, plan.priceCents),
      large:
        surcharges[plan.key] === null
          ? null
          : consentTexts(plan, plan.priceCents + surcharges[plan.key]),
    },
  }));
}

function portalClient(req, res) {
  const client = getClientBySlugOrCardCode(req.params.card);
  if (!client) res.status(404).json({ ok: false, error: "client_not_found" });
  return client || null;
}

function ownSubscription(clientId, subscriptionId, res) {
  const subscription = getSubscriptionById(Number(subscriptionId) || 0);
  if (!subscription || subscription.client_id !== clientId) {
    res.status(404).json({ ok: false, error: "subscription_not_found" });
    return null;
  }
  return subscription;
}

router.get("/plans", (_req, res) => {
  const { carePrices, openingDays } = getStudioSettings();
  return res.json({
    ok: true,
    plans: publicPlans(),
    carePrices,
    openingDays,
    commitmentMonths: COMMITMENT_MONTHS,
    withdrawalDays: WITHDRAWAL_DAYS,
    paymentsReady: sumupConfigured(),
  });
});

// ── Souscription depuis l'espace client ────────────────────────────────────
router.post("/portal/:card/start", handlePhotos, async (req, res) => {
  const client = portalClient(req, res);
  if (!client) return undefined;
  if ((client.client_type || "bbx") !== "bbx") {
    return res.status(403).json({ ok: false, error: "not_available_for_pro" });
  }
  if (!sumupConfigured()) return res.status(503).json({ ok: false, error: "sumup_not_ready" });
  if (limited(`start:${callerIp(req)}`, 12)) {
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }

  const plan = getSubscriptionPlan(req.body?.planKey);
  if (!plan) return res.status(400).json({ ok: false, error: "invalid_plan" });
  const vehicle = getVehicleById(Number(req.body?.vehicleId) || 0);
  if (!vehicle || vehicle.client_id !== client.id) {
    return res.status(400).json({ ok: false, error: "vehicle_required" });
  }
  if (findLiveSubscriptionForVehicle(vehicle.id)) {
    return res.status(409).json({ ok: false, error: "vehicle_already_subscribed" });
  }
  const size = req.body?.vehicleSize;
  if (!["standard", "large"].includes(size)) {
    return res.status(400).json({ ok: false, error: "vehicle_size_required" });
  }
  const surchargeCents = size === "large" ? getStudioSettings().surcharges[plan.key] : 0;
  if (surchargeCents === null) {
    return res.status(409).json({ ok: false, error: "large_vehicle_contact" });
  }
  const conditionScore = Number(req.body?.conditionScore);
  if (!Number.isInteger(conditionScore) || conditionScore < 0 || conditionScore > 10) {
    return res.status(400).json({ ok: false, error: "vehicle_condition_required" });
  }
  // Le montant vu a l'ecran doit etre celui qui sera debite.
  if (Number(req.body?.amountCents) !== plan.priceCents + surchargeCents) {
    return res.status(409).json({ ok: false, error: "price_changed" });
  }
  if (req.body?.acceptCommitment !== "true" || req.body?.acceptImmediateStart !== "true") {
    return res.status(400).json({ ok: false, error: "consent_required" });
  }

  const photos = [];
  for (const file of req.files || []) {
    try {
      photos.push(
        await optimizeUploadedImage(SUBSCRIPTIONS_UPLOAD_DIR, file.filename, { required: true }),
      );
    } catch {
      // Fichier illisible : ignore, le controle ci-dessous exige une photo valable.
    }
  }
  if (!photos.length) return res.status(400).json({ ok: false, error: "photos_required" });

  try {
    const texts = consentTexts(plan, plan.priceCents + surchargeCents);
    const subscription = createIncompleteSubscription({
      clientId: client.id,
      vehicle,
      vehicleSize: size,
      plan,
      surchargeCents,
      consentText: `${texts.commitment}\n${texts.immediateStart}`,
      conditionScore,
    });
    for (const name of photos) {
      insertSubscriptionPhoto(subscription.id, `/uploads/subscriptions/${name}`);
    }
    const checkoutId = await startCardSetup(subscription);
    return res.status(201).json({ ok: true, subscriptionId: subscription.id, checkoutId });
  } catch (error) {
    console.error("[ABO] souscription:", error);
    return res.status(502).json({ ok: false, error: "sumup_checkout_failed" });
  }
});

function cardOutcome(subscriptionId, result) {
  const subscription = getSubscriptionById(subscriptionId);
  if (subscription.setup_checkout_id) return { ok: false, error: result.error || "card_pending" };
  const open = openPaymentFor(subscriptionId);
  if (open?.status === "processing") return { ok: false, error: "payment_pending" };
  if (open?.status === "failed") return { ok: false, error: "payment_refused" };
  if (subscription.status === "incomplete") {
    return { ok: false, error: result.error || "payment_pending" };
  }
  return { ok: true, subscription: mapSubscription(subscription) };
}

router.post("/portal/:card/:id/confirm", async (req, res) => {
  const client = portalClient(req, res);
  if (!client) return undefined;
  const subscription = ownSubscription(client.id, req.params.id, res);
  if (!subscription) return undefined;
  try {
    const result = await confirmCardSetup(subscription.id);
    return res.json(cardOutcome(subscription.id, result));
  } catch (error) {
    console.error("[ABO] confirmation:", error);
    return res.status(502).json({ ok: false, error: "payment_pending" });
  }
});

// Nouvelle carte pendant l'inscription. Une fois l'abonnement actif, il faut
// passer par la verification par e-mail (/manage).
router.post("/portal/:card/:id/card", async (req, res) => {
  const client = portalClient(req, res);
  if (!client) return undefined;
  const subscription = ownSubscription(client.id, req.params.id, res);
  if (!subscription) return undefined;
  if (subscription.status !== "incomplete") {
    return res.status(403).json({ ok: false, error: "verification_required" });
  }
  if (openPaymentFor(subscription.id)?.status === "processing") {
    return res.status(409).json({ ok: false, error: "payment_pending" });
  }
  try {
    return res.json({ ok: true, checkoutId: await startCardSetup(subscription) });
  } catch (error) {
    console.error("[ABO] nouvelle carte:", error);
    return res.status(502).json({ ok: false, error: "sumup_checkout_failed" });
  }
});

// Soin supplementaire au tarif normal : il suit ensuite le parcours habituel
// d'un devis (paiement SumUp puis choix du creneau).
router.post("/portal/:card/:id/extra-care", (req, res) => {
  const client = portalClient(req, res);
  if (!client) return undefined;
  const subscription = ownSubscription(client.id, req.params.id, res);
  if (!subscription) return undefined;
  const plan = getSubscriptionPlan(subscription.plan_key);
  const priceCents = getStudioSettings().carePrices[plan?.key]?.[subscription.vehicle_size];
  if (subscription.status !== "active") {
    return res.status(409).json({ ok: false, error: "subscription_not_active" });
  }
  if (!priceCents) return res.status(409).json({ ok: false, error: "price_on_quote" });
  if (getActiveQuoteRequestForClient(client.id)) {
    return res.status(409).json({ ok: false, error: "quote_already_exists" });
  }
  const vehicle = getVehicleById(subscription.vehicle_id);
  const quoteId = createQuoteRequest({
    clientId: client.id,
    description: "Soin supplémentaire de l'abonnement",
    serviceItems: [
      { key: `care-${plan.key}`, category: "subscription", label: plan.careLabel, founderOnly: false },
    ],
    vehicleId: vehicle?.id || null,
    vehicleLabel: vehicle?.label || subscription.vehicle_label,
    vehicleModel: vehicle?.model || subscription.vehicle_label,
    vehiclePlate: vehicle?.plate || null,
    vehicleConditionScore: null,
  });
  answerQuoteRequest(quoteId, { estimatedPriceCents: priceCents });
  return res.status(201).json({ ok: true, quoteId, priceCents });
});

// ── Verification par e-mail ────────────────────────────────────────────────
// L'espace client s'ouvre avec un simple lien : les actions qui engagent de
// l'argent exigent en plus un code recu par e-mail.
function accessSecret() {
  let secret = getSetting("subscription_access_secret");
  if (!secret) {
    secret = crypto.randomBytes(32).toString("hex");
    setSetting("subscription_access_secret", secret);
  }
  return secret;
}

const sign = (value) => crypto.createHmac("sha256", accessSecret()).update(value).digest("hex");

function writeAccessCookie(req, res, value, maxAge) {
  const secure = req.get("x-forwarded-proto") === "https" || req.secure ? "; Secure" : "";
  res.append(
    "Set-Cookie",
    `${ACCESS_COOKIE}=${value}; Max-Age=${maxAge}; Path=/api/subscriptions; HttpOnly; SameSite=Strict${secure}`,
  );
}

function verifiedClient(req) {
  const match = /(?:^|;\s*)bbx_abonnement=(\d+)\.(\d+)\.([0-9a-f]{64})/.exec(req.headers.cookie || "");
  if (!match) return null;
  const [, clientId, expires, signature] = match;
  const expected = sign(`${clientId}.${expires}`);
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  if (Number(expires) < Date.now() / 1000) return null;
  return getClientById(Number(clientId)) || null;
}

function requireVerified(req, res, next) {
  req.verifiedClient = verifiedClient(req);
  if (!req.verifiedClient) {
    return res.status(401).json({ ok: false, error: "verification_required" });
  }
  return next();
}

function clientFromAccessBody(body) {
  if (body?.card) return getClientBySlugOrCardCode(String(body.card)) || null;
  const email = String(body?.email || "").trim().toLowerCase();
  return email ? getClientByEmail(email) || null : null;
}

// La reponse est la meme que le compte existe ou non.
router.post("/access/request", async (req, res) => {
  if (limited(`request:${callerIp(req)}`, 6)) {
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }
  const client = clientFromAccessBody(req.body);
  if (client?.email) {
    const signup = createSignupCode({
      email: client.email,
      payload: { purpose: "subscription", clientId: client.id },
      ttlMinutes: 15,
    });
    try {
      await mails.sendAccessCode({ client, code: signup.code });
    } catch (error) {
      console.error("[ABO] code de securite:", error);
    }
  }
  return res.json({ ok: true });
});

router.post("/access/verify", (req, res) => {
  const client = clientFromAccessBody(req.body);
  if (limited(`verify:${client?.id || callerIp(req)}`, 8)) {
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }
  const payload = client ? consumeSignupCode(client.email, String(req.body?.code || "")) : null;
  if (payload?.purpose !== "subscription" || payload.clientId !== client.id) {
    return res.status(400).json({ ok: false, error: "invalid_or_expired_code" });
  }
  const value = `${client.id}.${Math.floor(Date.now() / 1000) + ACCESS_SECONDS}`;
  writeAccessCookie(req, res, `${value}.${sign(value)}`, ACCESS_SECONDS);
  return res.json({ ok: true });
});

router.post("/access/close", (req, res) => {
  writeAccessCookie(req, res, "", 0);
  return res.json({ ok: true });
});

function manageView(clientId) {
  return listSubscriptionsByClient(clientId).map((subscription) => ({
    ...mapSubscription(subscription),
    cardLabel: subscription.card_label,
  }));
}

router.get("/manage", requireVerified, (req, res) => {
  const client = req.verifiedClient;
  return res.json({
    ok: true,
    client: { firstName: client.first_name, email: client.email, card: client.card_code || client.slug },
    subscriptions: manageView(client.id),
  });
});

router.post("/manage/:id/cancel", requireVerified, async (req, res) => {
  const client = req.verifiedClient;
  const subscription = ownSubscription(client.id, req.params.id, res);
  if (!subscription) return undefined;
  if (!["active", "past_due"].includes(subscription.status) || subscription.cancel_status) {
    return res.status(409).json({ ok: false, error: "already_cancelled" });
  }
  const reason = req.body?.reason || null;
  if (reason && !mails.CANCEL_REASONS[reason]) {
    return res.status(400).json({ ok: false, error: "invalid_reason" });
  }
  const updated = requestCancellation(subscription.id, {
    reason,
    comment: String(req.body?.comment || "").trim().slice(0, 600) || null,
  });
  await mails.sendCancellationRequested({ client, subscription: updated });
  return res.json({ ok: true, subscriptions: manageView(client.id) });
});

router.post("/manage/:id/withdraw", requireVerified, async (req, res) => {
  const client = req.verifiedClient;
  const subscription = ownSubscription(client.id, req.params.id, res);
  if (!subscription) return undefined;
  if (
    !["active", "past_due"].includes(subscription.status) ||
    parisToday() > withdrawalDeadline(subscription)
  ) {
    return res.status(409).json({ ok: false, error: "withdrawal_expired" });
  }
  if (openPaymentFor(subscription.id)?.status === "processing") {
    return res.status(409).json({ ok: false, error: "payment_pending" });
  }
  const result = withdrawSubscription(subscription.id);
  for (const appointmentId of result.appointmentIds) {
    const appointment = getAppointmentById(appointmentId);
    cancelAppointmentAndRefund(appointmentId);
    if (appointment) void notifyWaitlistForFreedSlot(appointment.date, appointment.slot);
  }
  await forgetCard(subscription.sumup_customer_id, subscription.card_token);
  await mails.sendWithdrawal({ client, ...result });
  return res.json({
    ok: true,
    refundCents: result.refundCents,
    subscriptions: manageView(client.id),
  });
});

router.post("/manage/:id/card", requireVerified, async (req, res) => {
  const subscription = ownSubscription(req.verifiedClient.id, req.params.id, res);
  if (!subscription) return undefined;
  if (!["active", "past_due"].includes(subscription.status)) {
    return res.status(409).json({ ok: false, error: "subscription_not_active" });
  }
  if (!sumupConfigured()) return res.status(503).json({ ok: false, error: "sumup_not_ready" });
  try {
    return res.json({ ok: true, checkoutId: await startCardSetup(subscription) });
  } catch (error) {
    console.error("[ABO] changement de carte:", error);
    return res.status(502).json({ ok: false, error: "sumup_checkout_failed" });
  }
});

router.post("/manage/:id/confirm", requireVerified, async (req, res) => {
  const subscription = ownSubscription(req.verifiedClient.id, req.params.id, res);
  if (!subscription) return undefined;
  try {
    const result = await confirmCardSetup(subscription.id);
    return res.json({
      ...cardOutcome(subscription.id, result),
      subscriptions: manageView(req.verifiedClient.id),
    });
  } catch (error) {
    console.error("[ABO] confirmation de carte:", error);
    return res.status(502).json({ ok: false, error: "payment_pending" });
  }
});

module.exports = router;
