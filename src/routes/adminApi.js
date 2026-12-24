const express = require("express");
const multer = require("multer");
const { optimizeUploadedImage } = require("../services/imageProcessing");
const path = require("path");

const router = express.Router();

const {
  APPOINTMENTS_UPLOAD_DIR,
  FOUNDERS_UPLOAD_DIR,
  VEHICLES_UPLOAD_DIR,
  ensureDir,
} = require("../config/storage");
const { nowUnix } = require("../db");
const {
  createClient,
  deleteClient,
  getClientById,
  listClients,
  listClientsForSegment,
  markWelcomeEmailSent,
  sanitizeString,
  updateClientProfile,
} = require("../db/clients");
const { getSubscriptionPlan } = require("../config/subscriptionPlans");
const {
  findLiveSubscriptionForVehicle,
  listSubscriptionsByClient,
  mapSubscription,
  setWashUsed,
} = require("../db/subscriptions");
const { getReviewBoxGoodie } = require("../config/reviewBox");
const { getConsolationGoodie } = require("../config/eventRewards");
const { notifyWaitlistForFreedSlot } = require("../services/waitlistNotifier");
const { getCompanyInfo, setCompanyInfo } = require("../db/settings");
const {
  countParticipants,
  createEvent,
  deleteEvent,
  drawWinner,
  getEventById,
  getEventDrawHistory,
  getEventDrawParticipants,
  listEvents,
  listParticipants,
  mapEventRow,
  recordEventDraw,
  setActive,
  setEventDrawNames,
  updateEvent,
} = require("../db/events");
const {
  cancelAppointmentForClientOnDate,
  cancelAppointmentAndRefund,
  getAllAppointmentsWithClient,
  getAppointmentById,
  getAppointmentPhotos,
  getAppointmentsForClient,
  getClientCleanlinessAverage,
  insertAppointmentPhoto,
  isIncludedCare,
  expireUnpaidAppointmentQuotes,
  normalizeCleanlinessRating,
  normalizeAppointmentSlot,
  reviewAppointmentPrice,
  revertAppointmentToRequested,
  updateAppointmentAdminWorkspace,
  updateAppointmentPhotoCategory,
  updateAppointmentStatus,
} = require("../db/appointments");
const {
  awardPointsForAppointment,
  changeClientPoints,
  listRewardRedemptionsByClient,
  revokePointsForAppointment,
} = require("../db/rewards");
const {
  createVehicleForClient,
  deleteVehicleForClient,
  getVehicleById,
  listVehiclesByClient,
  setPrimaryVehicle,
  updateVehicleForClient,
} = require("../db/vehicles");
const {
  sendAdminDataExportEmail,
  sendAdminNotification,
  sendClientAppointmentStatusEmail,
  sendClientPhotosRequestedEmail,
  sendBroadcastEmail,
  sendClientPriceApprovalEmail,
  sendClientWelcomeEmail,
  sendClientYearRecapEmail,
  sendClientQuoteAnsweredEmail,
  sendEventAnnouncementEmail,
  sendEventWinnerEmail,
} = require("../email");
const { getClientYearRecap } = require("../db/recap");
const {
  answerQuoteRequest,
  getQuoteRequestById,
  listQuoteRequestsForAdmin,
  deleteQuoteRequest,
  archiveQuoteRequest,
  unarchiveQuoteRequest,
} = require("../db/quoteRequests");
const {
  applyReferralDiscountToAnsweredQuote,
  releaseReferralDiscountForQuote,
} = require("../db/referrals");
const { getAdminMonthlyStats, getAdminAnalytics } = require("../db/stats");
const { getLandingStats } = require("../db/landingStats");
const { listPartnerOrders } = require("../db/partner_orders");
const {
  attachPendingGoodieWinsToNextAppointment,
  countPendingGoodieWins,
  honorGoodieWinsForAppointment,
  listGoodieWins,
  listPendingGoodieWinsForAppointment,
  markGoodieWinHonored,
} = require("../db/goodieWins");
const {
  createDataExportFile,
  markExportJobEmailSent,
} = require("../services/dataExport");
const { getVapidPublicKey, isPushConfigured, sendAdminPush } = require("../services/webPush");
const {
  saveSubscription,
  deleteSubscriptionByEndpoint,
  listSubscriptions,
} = require("../db/pushSubscriptions");

ensureDir(APPOINTMENTS_UPLOAD_DIR);
ensureDir(FOUNDERS_UPLOAD_DIR);
ensureDir(VEHICLES_UPLOAD_DIR);

function diskStorageFor(uploadDir) {
  return multer.diskStorage({
    destination: (_req, _file, callback) => {
      callback(null, uploadDir);
    },
    filename: (_req, file, callback) => {
      const ext = path.extname(file.originalname) || ".png";
      const base = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      callback(null, `${base}${ext.toLowerCase()}`);
    },
  });
}

const founderUpload = multer({ storage: diskStorageFor(FOUNDERS_UPLOAD_DIR) });
const appointmentPhotoUpload = multer({
  storage: diskStorageFor(APPOINTMENTS_UPLOAD_DIR),
});
const adminVehicleUpload = multer({
  storage: diskStorageFor(VEHICLES_UPLOAD_DIR),
  limits: { files: 1, fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) =>
    callback(null, typeof file.mimetype === "string" && file.mimetype.startsWith("image/")),
});

const ALLOWED_STATUSES = ["requested", "confirmed", "done", "cancelled"];

function parseBoolean(value, fallback = false) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }

  return fallback;
}

function parseInteger(value, fallback = 0) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.floor(numeric);
}

function parseClientType(value) {
  return ["bbx", "data", "pro"].includes(value) ? value : "bbx";
}

function founderMediaUrlFromFile(file) {
  if (!file) return null;
  return `/uploads/founders/${file.filename}`;
}

function mapVehicleRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    clientId: row.client_id,
    label: row.label || null,
    model: row.model || null,
    plate: row.plate || null,
    imageUrl: row.image_url || null,
    isPrimary: !!row.is_primary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapClientRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    cardCode: row.card_code,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    company: row.company || null,
    clientType: row.client_type || "bbx",
    isFounder: !!row.is_founder,
    founderLifetime: !!row.founder_lifetime,
    founderMediaUrl: row.founder_media_url || null,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    postalCode: row.postal_code,
    city: row.city,
    vehicleModel: row.vehicle_model,
    vehiclePlate: row.vehicle_plate,
    termsAcceptedAt: row.terms_accepted_at ?? null,
    welcomeEmailSentAt: row.welcome_email_sent_at ?? null,
    bcPoints: row.bc_points ?? 0,
    founderUntil: row.founder_until ?? null,
    reviewBoxOpenedAt: row.review_box_opened_at ?? null,
    reviewBoxReward: row.review_box_reward || null,
    reviewBoxRewardLabel: row.review_box_reward
      ? getReviewBoxGoodie(row.review_box_reward)?.label ?? row.review_box_reward
      : null,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAppointmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    clientId: row.client_id,
    vehicleId: row.vehicle_id ?? null,
    date: row.date,
    slot: row.slot || null,
    time: row.time,
    status: row.status,
    clientNote: row.client_note,
    adminNote: row.admin_note,
    userRating: row.user_rating ?? null,
    userReview: row.user_review ?? null,
    cleanlinessRating: normalizeCleanlinessRating(row.cleanliness_rating),
    clientCleanlinessEstimate: row.client_cleanliness_estimate || null,
    adminCleanlinessEstimate: row.admin_cleanliness_estimate || null,
    priceStatus: row.price_status || "pending_admin",
    photosRequestedAt: row.photos_requested_at ?? null,
    photosRequestMessage: row.photos_request_message || null,
    priceComment: row.price_comment || null,
    serviceKey: row.service_key || null,
    serviceLabel: row.service_label || null,
    serviceItems: (() => {
      try {
        const items = JSON.parse(row.service_items_json || "[]");
        return Array.isArray(items) ? items : [];
      } catch (_error) {
        return [];
      }
    })(),
    standardPriceCents: row.standard_price_cents ?? null,
    approvedPriceCents: row.approved_price_cents ?? null,
    amountPaidCents: row.amount_paid_cents ?? 0,
    paidAt: row.paid_at ?? null,
    quoteExpiresAt: row.quote_expires_at ?? null,
    bcPointsAwarded: !!row.bc_points_awarded,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    clientName: row.full_name || row.client_full_name || null,
    vehicleLabel: row.vehicle_label || null,
    vehicleModel: row.vehicle_model || null,
    vehiclePlate: row.vehicle_plate || null,
    location: row.location || null,
    includedPlanName: getSubscriptionPlan(row.included_plan_key)?.name || null,
    eveDropOff: !!row.eve_drop_off,
    goodies: listPendingGoodieWinsForAppointment(row.id).map((win) => win.rewardLabel),
  };
}

function mapPhotoRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    url: row.url,
    caption: row.caption || null,
    isCover: !!row.is_cover,
    isPublic: !!row.is_public,
    category: row.category || null,
  };
}

function mapRewardRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    clientId: row.client_id,
    rewardKey: row.reward_key,
    rewardLabel: row.reward_label,
    pointsCost: row.points_cost,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildClientPayloadFromRequest(req, options = {}) {
  const body = req.body || {};
  const clientType = parseClientType(body.clientType);
  const founderMediaUrl = founderMediaUrlFromFile(req.file);
  const founderRequested = parseBoolean(body.isFounder, false);

  return {
    firstName: body.firstName,
    lastName: body.lastName,
    email: body.email,
    phone: body.phone,
    company: body.company,
    addressLine1: body.addressLine1,
    addressLine2: body.addressLine2,
    postalCode: body.postalCode,
    city: body.city,
    vehicleLabel: body.vehicleLabel,
    vehicleModel: body.vehicleModel,
    vehiclePlate: body.vehiclePlate,
    notes: body.notes,
    clientType,
    isFounder: clientType === "bbx" ? founderRequested : false,
    founderMediaUrl:
      founderMediaUrl ??
      (options.allowExistingFounderMedia ? body.founderMediaUrl : null) ??
      null,
    clearFounderMedia: parseBoolean(body.clearFounderMedia, false),
    bcPoints: parseInteger(body.bcPoints, 0),
  };
}

async function maybeSendWelcomeEmail(client, enabled) {
  if (!enabled || !client || client.client_type !== "bbx" || !client.email) {
    return false;
  }

  const sent = await sendClientWelcomeEmail(client);
  if (sent) {
    markWelcomeEmailSent(client.id);
  }
  return sent;
}

router.get("/clients", (req, res) => {
  try {
    const filter =
      req.query.filter === "all"
        ? "all"
        : req.query.filter === "founder"
          ? "founder"
          : req.query.filter === "data"
            ? "data"
            : req.query.filter === "pro"
              ? "pro"
              : "bbx";
    const clients = listClients(filter).map(mapClientRow);
    return res.json({ ok: true, clients });
  } catch (error) {
    console.error("[adminApi] GET /clients:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.get("/clients/:id", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    expireUnpaidAppointmentQuotes();
    const client = getClientById(id);
    if (!client) {
      return res.status(404).json({ ok: false, error: "client_not_found" });
    }

    const appointments = getAppointmentsForClient(id, {
      includeCancelled: true,
    }).map(mapAppointmentRow);
    const vehicles = listVehiclesByClient(id).map(mapVehicleRow);
    const rewardRedemptions = listRewardRedemptionsByClient(id).map(mapRewardRow);
    const cleanliness = getClientCleanlinessAverage(id);

    return res.json({
      ok: true,
      client: mapClientRow(client),
      vehicles,
      appointments,
      rewardRedemptions,
      subscriptions: listSubscriptionsByClient(id).map(mapSubscription),
      cleanliness,
    });
  } catch (error) {
    console.error("[adminApi] GET /clients/:id:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.delete("/clients/:id", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }
  try {
    const ok = deleteClient(id);
    if (!ok) {
      return res.status(404).json({ ok: false, error: "client_not_found" });
    }
    return res.json({ ok: true });
  } catch (error) {
    if (error.message === "client_has_subscription") {
      return res.status(409).json({ ok: false, error: "client_has_subscription" });
    }
    console.error("[adminApi] DELETE /clients/:id:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/clients", founderUpload.single("founderImage"), async (req, res) => {
  try {
    const payload = buildClientPayloadFromRequest(req);
    const client = createClient(payload);
    const sendWelcomeEmail = parseBoolean(
      req.body?.sendWelcomeEmail,
      payload.clientType === "bbx",
    );
    const welcomeEmailSent = await maybeSendWelcomeEmail(client, sendWelcomeEmail);

    return res.json({
      ok: true,
      client: mapClientRow(getClientById(client.id)),
      vehicles: listVehiclesByClient(client.id).map(mapVehicleRow),
      welcomeEmailSent,
    });
  } catch (error) {
    console.error("[adminApi] POST /clients:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/clients/:id/profile", founderUpload.single("founderImage"), (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    const client = getClientById(id);
    if (!client) {
      return res.status(404).json({ ok: false, error: "client_not_found" });
    }

    const payload = buildClientPayloadFromRequest(req, {
      allowExistingFounderMedia: true,
    });
    if (
      payload.clientType &&
      payload.clientType !== "bbx" &&
      listSubscriptionsByClient(id).some((item) => ["active", "past_due"].includes(item.status))
    ) {
      return res.status(409).json({ ok: false, error: "client_has_subscription" });
    }
    const updated = updateClientProfile(id, payload);

    return res.json({
      ok: true,
      client: mapClientRow(updated),
      vehicles: listVehiclesByClient(id).map(mapVehicleRow),
    });
  } catch (error) {
    console.error("[adminApi] POST /clients/:id/profile:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/clients/:id/vehicles", (req, res) => {
  const clientId = Number(req.params.id || 0);
  if (!clientId) {
    return res.status(400).json({ ok: false, error: "invalid_client_id" });
  }

  try {
    const client = getClientById(clientId);
    if (!client) {
      return res.status(404).json({ ok: false, error: "client_not_found" });
    }

    const vehicle = createVehicleForClient(clientId, {
      label: req.body?.label,
      model: req.body?.model,
      plate: req.body?.plate,
      isPrimary: parseBoolean(req.body?.isPrimary, false),
    });

    return res.json({
      ok: true,
      vehicle: mapVehicleRow(vehicle),
      vehicles: listVehiclesByClient(clientId).map(mapVehicleRow),
    });
  } catch (error) {
    console.error("[adminApi] POST /clients/:id/vehicles:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/clients/:id/vehicles/:vehicleId", (req, res) => {
  const clientId = Number(req.params.id || 0);
  const vehicleId = Number(req.params.vehicleId || 0);

  if (!clientId || !vehicleId) {
    return res.status(400).json({ ok: false, error: "invalid_identifiers" });
  }

  try {
    const vehicle = updateVehicleForClient(clientId, vehicleId, {
      label: req.body?.label,
      model: req.body?.model,
      plate: req.body?.plate,
      isPrimary: parseBoolean(req.body?.isPrimary, false),
    });

    if (!vehicle) {
      return res.status(404).json({ ok: false, error: "vehicle_not_found" });
    }

    return res.json({
      ok: true,
      vehicle: mapVehicleRow(vehicle),
      vehicles: listVehiclesByClient(clientId).map(mapVehicleRow),
    });
  } catch (error) {
    console.error("[adminApi] POST /clients/:id/vehicles/:vehicleId:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post(
  "/clients/:id/vehicles/:vehicleId/photo",
  adminVehicleUpload.single("image"),
  async (req, res) => {
    const clientId = Number(req.params.id || 0);
    const vehicleId = Number(req.params.vehicleId || 0);
    const existing = getVehicleById(vehicleId);
    if (!clientId || !vehicleId || !existing || existing.client_id !== clientId) {
      return res.status(404).json({ ok: false, error: "vehicle_not_found" });
    }
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "image_required" });
    }

    try {
      const finalName = await optimizeUploadedImage(VEHICLES_UPLOAD_DIR, req.file.filename);
      const vehicle = updateVehicleForClient(clientId, vehicleId, {
        imageUrl: `/uploads/vehicles/${finalName}`,
      });
      return res.json({
        ok: true,
        vehicle: mapVehicleRow(vehicle),
        vehicles: listVehiclesByClient(clientId).map(mapVehicleRow),
      });
    } catch (error) {
      console.error("[adminApi] vehicle photo:", error);
      return res.status(500).json({ ok: false, error: "image_processing_failed" });
    }
  },
);

router.post("/clients/:id/vehicles/:vehicleId/primary", (req, res) => {
  const clientId = Number(req.params.id || 0);
  const vehicleId = Number(req.params.vehicleId || 0);

  if (!clientId || !vehicleId) {
    return res.status(400).json({ ok: false, error: "invalid_identifiers" });
  }

  try {
    const primary = setPrimaryVehicle(clientId, vehicleId);
    return res.json({
      ok: true,
      primaryVehicle: mapVehicleRow(primary),
      vehicles: listVehiclesByClient(clientId).map(mapVehicleRow),
    });
  } catch (error) {
    console.error("[adminApi] POST /clients/:id/vehicles/:vehicleId/primary:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.delete("/clients/:id/vehicles/:vehicleId", (req, res) => {
  const clientId = Number(req.params.id || 0);
  const vehicleId = Number(req.params.vehicleId || 0);

  if (!clientId || !vehicleId) {
    return res.status(400).json({ ok: false, error: "invalid_identifiers" });
  }

  try {
    if (findLiveSubscriptionForVehicle(vehicleId)) {
      return res.status(409).json({ ok: false, error: "vehicle_has_subscription" });
    }
    const deleted = deleteVehicleForClient(clientId, vehicleId);
    if (!deleted) {
      return res.status(400).json({ ok: false, error: "cannot_delete_vehicle" });
    }

    return res.json({
      ok: true,
      vehicles: listVehiclesByClient(clientId).map(mapVehicleRow),
    });
  } catch (error) {
    console.error("[adminApi] DELETE /clients/:id/vehicles/:vehicleId:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.get("/appointments", (req, res) => {
  expireUnpaidAppointmentQuotes();
  const limit = Math.max(1, Math.min(5000, Number(req.query.limit || 300)));

  try {
    const appointments = getAllAppointmentsWithClient(limit).map(mapAppointmentRow);
    return res.json({ ok: true, appointments });
  } catch (error) {
    console.error("[adminApi] GET /appointments:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/clients/:id/bc-points", (req, res) => {
  const id = Number(req.params.id || 0);
  const delta = parseInteger(req.body?.delta, 0);

  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  if (!delta) {
    return res.status(400).json({ ok: false, error: "invalid_delta" });
  }

  try {
    const client = getClientById(id);
    if (!client) {
      return res.status(404).json({ ok: false, error: "not_found" });
    }

    const nextPoints = changeClientPoints(id, delta);
    if (nextPoints == null) {
      return res.status(400).json({ ok: false, error: "not_enough_points" });
    }

    return res.json({
      ok: true,
      client: mapClientRow(getClientById(id)),
      bcPoints: nextPoints,
    });
  } catch (error) {
    console.error("[adminApi] POST /clients/:id/bc-points:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.get("/test-email", async (_req, res) => {
  try {
    await sendAdminNotification({
      type: "test",
      client: {
        id: 999,
        first_name: "Test",
        last_name: "Email",
        email: "test@example.com",
        phone: "+33 600000000",
        vehicle_model: "TestCar",
        vehicle_plate: "TEST-001",
        card_code: "TEST-CARD",
      },
      date: "2026-06-10",
      time: "14:00",
      location: "atelier",
    });

    return res.json({ ok: true, message: "Email de test tente." });
  } catch (error) {
    console.error("[adminApi] GET /test-email:", error);
    return res.status(500).json({ ok: false, error: String(error) });
  }
});

// ── Devis : liste des demandes d'estimation (en attente en premier) ─────────
router.get("/quotes", (_req, res) => {
  try {
    // Un devis se chiffre au-dessus de l'abonnement : l'admin doit voir le repere.
    const quotes = listQuoteRequestsForAdmin().map((quote) => {
      const live = listSubscriptionsByClient(quote.client.id).find((item) => item.status !== "ended");
      const plan = live && getSubscriptionPlan(live.plan_key);
      return {
        ...quote,
        subscriber: plan ? { planName: plan.name, priceCents: live.base_price_cents + live.surcharge_cents } : null,
      };
    });
    return res.json({ ok: true, quotes });
  } catch (error) {
    console.error("[adminApi] GET /quotes:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.get("/partner-orders", (_req, res) => {
  try {
    return res.json({ ok: true, orders: listPartnerOrders({ limit: 250 }) });
  } catch (error) {
    console.error("[adminApi] GET /partner-orders:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// ── Devis : reponse de l'admin avec un montant personnalise en euros ────────
router.post("/quotes/:id/answer", async (req, res) => {
  const id = Number(req.params.id) || 0;
  const quote = getQuoteRequestById(id);
  if (!quote) {
    return res.status(404).json({ ok: false, error: "quote_not_found" });
  }
  if (["paid", "archived", "refused"].includes(quote.status) || quote.paymentStatus === "paid") {
    return res.status(409).json({ ok: false, error: "quote_locked" });
  }
  if (quote.paymentStatus === "pending") {
    return res.status(409).json({ ok: false, error: "payment_started" });
  }

  const estimatedPriceCents = Math.round(Number(req.body?.estimatedPriceCents) || 0);
  if (estimatedPriceCents <= 0) {
    return res.status(400).json({ ok: false, error: "invalid_price" });
  }
  const adminComment =
    (req.body?.adminComment || "").toString().trim().slice(0, 600) || null;

  let updated;
  try {
    answerQuoteRequest(id, { estimatedPriceCents, adminComment });
    applyReferralDiscountToAnsweredQuote(id);
    updated = getQuoteRequestById(id);
  } catch (error) {
    console.error("[adminApi] answerQuoteRequest:", error);
    return res.status(500).json({ ok: false, error: "db_error" });
  }

  const client = getClientById(quote.clientId);
  if (client) {
    try {
      await sendClientQuoteAnsweredEmail({
        client,
        quoteId: quote.id,
        estimatedPriceCents: updated.estimatedPriceCents,
        amountDueCents: updated.amountDueCents,
        discountPercent: updated.discountPercent,
        discountCents: updated.discountCents,
        adminComment,
      });
    } catch (error) {
      console.error("[MAIL] notif devis client:", error);
    }
  }

  return res.json({ ok: true, quote: updated });
});

// ── Devis : archivage d'une demande (admin) ───────────────────────────────
router.post("/quotes/:id/archive", (req, res) => {
  try {
    const id = Number(req.params.id) || 0;
    if (!id) {
      return res.status(400).json({ ok: false, error: "invalid_id" });
    }
    const quote = getQuoteRequestById(id);
    if (!quote) {
      return res.status(404).json({ ok: false, error: "quote_not_found" });
    }
    if (quote.status === "paid" || ["pending", "paid"].includes(quote.paymentStatus)) {
      return res.status(409).json({ ok: false, error: "quote_must_be_planned" });
    }
    releaseReferralDiscountForQuote(id);
    archiveQuoteRequest(id);
    return res.json({ ok: true });
  } catch (error) {
    console.error("[adminApi] POST /quotes/:id/archive error:", error);
    return res.status(500).json({ ok: false, error: String(error) });
  }
});

// ── Devis : désarchivage d'une demande (admin) ─────────────────────────────
router.post("/quotes/:id/unarchive", (req, res) => {
  try {
    const id = Number(req.params.id) || 0;
    if (!id) {
      return res.status(400).json({ ok: false, error: "invalid_id" });
    }
    const quote = getQuoteRequestById(id);
    if (!quote) {
      return res.status(404).json({ ok: false, error: "quote_not_found" });
    }
    if (quote.appointmentId) {
      return res.status(409).json({ ok: false, error: "quote_converted" });
    }
    unarchiveQuoteRequest(id);
    return res.json({ ok: true });
  } catch (error) {
    console.error("[adminApi] POST /quotes/:id/unarchive error:", error);
    return res.status(500).json({ ok: false, error: String(error) });
  }
});


// ── Devis : suppression d'une demande (admin) ───────────────────────────────
router.delete("/quotes/:id", (req, res) => {
  const id = Number(req.params.id) || 0;
  const quote = getQuoteRequestById(id);
  if (quote && quote.paymentStatus === "paid" && !quote.appointmentId) {
    return res.status(409).json({ ok: false, error: "paid_quote_must_be_planned" });
  }
  if (quote) releaseReferralDiscountForQuote(id);
  deleteQuoteRequest(id);
  return res.json({ ok: true });
});


router.post("/appointments/:id/status", async (req, res) => {
  const id = Number(req.params.id || 0);
  const { status } = req.body || {};

  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, error: "invalid_status" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    if (appointment.status === status) {
      return res.json({
        ok: true,
        appointment: mapAppointmentRow(appointment),
      });
    }

    if (status === "done") {
      const owner = getClientById(appointment.client_id);
      const isPro =
        (owner?.client_type || "bbx") === "pro" || appointment.price_status === "not_required";
      if (!isPro && !isIncludedCare(id) && Number(appointment.amount_paid_cents || 0) <= 0) {
        return res.status(409).json({ ok: false, error: "payment_required" });
      }
    }

    if (status === "cancelled") {
      cancelAppointmentAndRefund(id, { byWorkshop: true });

      if (appointment.status === "done") {
        revokePointsForAppointment(appointment.client_id, appointment.id);
      }

      // Les lots a remettre rattaches a ce RDV repartent vers le prochain a venir.
      attachPendingGoodieWinsToNextAppointment(appointment.client_id);

      // Creneau libere -> on previent les inscrits en liste d'attente.
      void notifyWaitlistForFreedSlot(appointment.date, appointment.slot);

      return res.json({
        ok: true,
        appointment: mapAppointmentRow(getAppointmentById(id)),
      });
    }

    if (status === "confirmed") {
      const result = reviewAppointmentPrice(id, {
        customPriceCents: req.body?.customPriceCents,
        priceComment: sanitizeString(req.body?.priceComment),
      });
      const updatedAppointment = getAppointmentById(id);
      if (result.ok === false && result.error === "price_required") {
        return res.status(400).json({ ok: false, error: "price_required" });
      }
      const client = getClientById(appointment.client_id);

      if (client && updatedAppointment) {
        try {
          if (updatedAppointment.price_status === "waiting_payment") {
            await sendClientPriceApprovalEmail({ client, appointment: updatedAppointment });
          } else if (updatedAppointment.status === "confirmed") {
            await sendClientAppointmentStatusEmail({
              client,
              appointment: updatedAppointment,
              eventType: "confirmed",
            });
          }
        } catch (mailError) {
          console.error("[MAIL] client price/confirmed:", mailError);
        }
      }

      return res.json({
        ok: result.ok !== false,
        appointment: mapAppointmentRow(updatedAppointment),
        warning: result.error || null,
      });
    }

    if (appointment.status === "done" && status !== "done") {
      revokePointsForAppointment(appointment.client_id, appointment.id);
    }

    // Deconfirmation: repasser un RDV non-Pro en attente de nouveau tarif.
    if (status === "requested") {
      revertAppointmentToRequested(id);
    } else {
      updateAppointmentStatus(id, status);
    }

    setWashUsed(id, status === "done");

    if (status === "done") {
      if (appointment.price_status !== "not_required") {
        awardPointsForAppointment(appointment.client_id, appointment.id);
      }
      // Le passage est effectue: les lots rattaches a ce RDV sont remis.
      honorGoodieWinsForAppointment(appointment.id);
    }

    const updatedAppointment = getAppointmentById(id);
    const client = getClientById(appointment.client_id);

    if (client && updatedAppointment) {
      try {
        if (["confirmed", "done"].includes(status)) {
          await sendClientAppointmentStatusEmail({
            client,
            appointment: updatedAppointment,
            eventType: status === "done" ? "done" : "confirmed",
          });
        } else if (status === "requested" && appointment.status !== "requested") {
          await sendClientAppointmentStatusEmail({
            client,
            appointment: updatedAppointment,
            eventType: "reverted",
          });
        }
      } catch (mailError) {
        console.error("[MAIL] client appointment status:", mailError);
      }
    }

    return res.json({
      ok: true,
      appointment: mapAppointmentRow(updatedAppointment),
    });
  } catch (error) {
    console.error("[adminApi] POST /appointments/:id/status:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/appointments/:id/request-photos", async (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    const result = reviewAppointmentPrice(id, {
      requestPhotos: true,
      photosMessage: sanitizeString(req.body?.message),
    });
    const updatedAppointment = getAppointmentById(id);
    const client = getClientById(appointment.client_id);

    try {
      await sendClientPhotosRequestedEmail({
        client,
        appointment: updatedAppointment,
        message: updatedAppointment.photos_request_message,
      });
    } catch (mailError) {
      console.error("[MAIL] client photos requested:", mailError);
    }

    return res.json({
      ok: result.ok !== false,
      appointment: mapAppointmentRow(updatedAppointment),
    });
  } catch (error) {
    console.error("[adminApi] POST /appointments/:id/request-photos:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/appointments/:id/workspace", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    updateAppointmentAdminWorkspace(id, {
      adminNote: sanitizeString(req.body?.adminNote),
      cleanlinessRating: req.body?.cleanlinessRating || null,
    });

    return res.json({
      ok: true,
      appointment: mapAppointmentRow(getAppointmentById(id)),
    });
  } catch (error) {
    console.error("[adminApi] POST /appointments/:id/workspace:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/appointments/:id/admin-note", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    updateAppointmentAdminWorkspace(id, {
      adminNote: sanitizeString(req.body?.adminNote),
      cleanlinessRating: req.body?.cleanlinessRating || null,
    });

    return res.json({
      ok: true,
      appointment: mapAppointmentRow(getAppointmentById(id)),
    });
  } catch (error) {
    console.error("[adminApi] POST /appointments/:id/admin-note:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post(
  "/appointments/:id/photos/upload",
  appointmentPhotoUpload.single("file"),
  async (req, res) => {
    const id = Number(req.params.id || 0);
    if (!id) {
      return res.status(400).json({ ok: false, error: "invalid_id" });
    }
    if (!req.file) {
      return res.status(400).json({ ok: false, error: "no_file" });
    }

    try {
      const appointment = getAppointmentById(id);
      if (!appointment) {
        return res.status(404).json({ ok: false, error: "appointment_not_found" });
      }

      const caption =
        typeof req.body.caption === "string" && req.body.caption.trim() !== ""
          ? req.body.caption.trim()
          : null;
      const finalName = await optimizeUploadedImage(APPOINTMENTS_UPLOAD_DIR, req.file.filename);
      const url = `/uploads/appointments/${finalName}`;
      // Photo postee par l'admin -> "apres" (resultat de la prestation).
      const row = insertAppointmentPhoto(id, url, caption, 0, 1, "after");

      return res.json({ ok: true, photo: mapPhotoRow(row) });
    } catch (error) {
      console.error("[adminApi] POST /appointments/:id/photos/upload:", error);
      return res.status(500).json({ ok: false, error: "server_error" });
    }
  },
);

router.get("/appointments/:id/photos", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    return res.json({
      ok: true,
      photos: getAppointmentPhotos(id).map(mapPhotoRow),
    });
  } catch (error) {
    console.error("[adminApi] GET /appointments/:id/photos:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Tag avant/apres d'une photo (optionnel).
router.post("/appointments/:id/photos/:photoId/category", (req, res) => {
  const id = Number(req.params.id || 0);
  const photoId = Number(req.params.photoId || 0);
  if (!id || !photoId) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }
  const category =
    req.body?.category === "before" || req.body?.category === "after"
      ? req.body.category
      : null;
  try {
    updateAppointmentPhotoCategory(photoId, id, category);
    return res.json({ ok: true, category });
  } catch (error) {
    console.error("[adminApi] POST photo category:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/appointments/:id/photos", (req, res) => {
  const id = Number(req.params.id || 0);
  if (!id) {
    return res.status(400).json({ ok: false, error: "invalid_id" });
  }

  const { url, caption } = req.body || {};
  if (!url || typeof url !== "string" || !url.trim()) {
    return res.status(400).json({ ok: false, error: "invalid_url" });
  }

  try {
    const appointment = getAppointmentById(id);
    if (!appointment) {
      return res.status(404).json({ ok: false, error: "appointment_not_found" });
    }

    const row = insertAppointmentPhoto(
      id,
      url.trim(),
      typeof caption === "string" && caption.trim() !== "" ? caption.trim() : null,
      0,
      1,
    );

    return res.json({ ok: true, photo: mapPhotoRow(row) });
  } catch (error) {
    console.error("[adminApi] POST /appointments/:id/photos:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/exports", async (_req, res) => {
  try {
    const exportFile = createDataExportFile("manual");
    const emailSent = await sendAdminDataExportEmail({
      fileName: exportFile.fileName,
      buffer: exportFile.buffer,
      triggerType: "manual",
    });

    if (emailSent) {
      markExportJobEmailSent(exportFile.filePath);
    }

    return res.json({
      ok: true,
      fileName: exportFile.fileName,
      filePath: exportFile.filePath,
      emailSent,
      createdAt: nowUnix(),
    });
  } catch (error) {
    console.error("[adminApi] POST /exports:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// ============================
// Web Push (notifications admin)
// ============================
router.get("/push/public-key", (req, res) => {
  return res.json({
    ok: true,
    configured: isPushConfigured(),
    publicKey: getVapidPublicKey(),
  });
});

// Etat reel cote serveur : le navigateur peut afficher "granted" alors que
// l'abonnement a ete supprime en base (endpoint expire/nettoye apres 404/410).
router.get("/push/status", (req, res) => {
  return res.json({
    ok: true,
    subscribed: listSubscriptions("admin").length > 0,
  });
});

// Envoie une vraie notif push a tous les appareils admin abonnes, pour que
// l'admin puisse verifier lui-meme la reception (au lieu de devoir attendre
// une vraie reservation ou demander a Claude de simuler un test).
router.post("/push/test", async (req, res) => {
  try {
    const result = await sendAdminPush({
      title: "Test Bryan Cars",
      body: "Si tu vois cette notification, tout fonctionne correctement.",
      url: "/admin",
    });
    return res.json({ ok: true, sent: result?.sent ?? 0 });
  } catch (error) {
    console.error("[adminApi] POST /push/test:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/push/subscribe", (req, res) => {
  const subscription = req.body?.subscription || req.body || {};
  const endpoint = subscription.endpoint;
  const keys = subscription.keys || {};

  if (!endpoint || !keys.p256dh || !keys.auth) {
    return res.status(400).json({ ok: false, error: "invalid_subscription" });
  }

  try {
    const saved = saveSubscription({
      role: "admin",
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: req.headers["user-agent"] || null,
    });

    if (!saved) {
      return res.status(400).json({ ok: false, error: "invalid_subscription" });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error("[adminApi] POST /push/subscribe:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/push/unsubscribe", (req, res) => {
  const endpoint = req.body?.endpoint || req.body?.subscription?.endpoint;
  if (!endpoint) {
    return res.status(400).json({ ok: false, error: "missing_endpoint" });
  }

  try {
    deleteSubscriptionByEndpoint(endpoint);
    return res.json({ ok: true });
  } catch (error) {
    console.error("[adminApi] POST /push/unsubscribe:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// --- Evenements (jeux concours) ---------------------------------------------
function parseEventBody(body) {
  const out = {};
  if (typeof body?.title === "string") out.title = body.title.trim();
  if (typeof body?.description === "string") out.description = body.description;
  if (["global", "founder", "bbx"].includes(body?.audience)) out.audience = body.audience;
  if (body?.startsAt !== undefined) out.startsAt = body.startsAt ? Number(body.startsAt) : null;
  if (body?.endsAt !== undefined) out.endsAt = body.endsAt ? Number(body.endsAt) : null;
  if (typeof body?.isActive === "boolean") out.isActive = body.isActive;
  if (typeof body?.requireInstagram === "boolean") out.requireInstagram = body.requireInstagram;
  if (typeof body?.requireTiktok === "boolean") out.requireTiktok = body.requireTiktok;
  if (typeof body?.requireFacebook === "boolean") out.requireFacebook = body.requireFacebook;
  if (typeof body?.requireReview === "boolean") out.requireReview = body.requireReview;
  if (typeof body?.conditionsText === "string") out.conditionsText = body.conditionsText;
  if (typeof body?.conditionsLink === "string") out.conditionsLink = body.conditionsLink;
  if (["text", "inapp"].includes(body?.prizeKind)) out.prizeKind = body.prizeKind;
  if (typeof body?.prizeText === "string") out.prizeText = body.prizeText;
  if (["bc", "founder_month"].includes(body?.prizeInappType)) {
    out.prizeInappType = body.prizeInappType;
  }
  if (body?.prizeInappAmount !== undefined)
    out.prizeInappAmount = body.prizeInappAmount ? Number(body.prizeInappAmount) : 0;
  if (typeof body?.consolationEnabled === "boolean") out.consolationEnabled = body.consolationEnabled;
  return out;
}

function clientDisplayName(client) {
  if (!client) return null;
  return client.full_name || `${client.first_name || ""} ${client.last_name || ""}`.trim() || null;
}

function eventView(row) {
  const event = mapEventRow(row);
  if (!event) return null;
  event.participants = countParticipants(event.id);
  event.winnerName = event.winnerClientId
    ? clientDisplayName(getClientById(event.winnerClientId))
    : null;
  return event;
}

router.get("/events", (_req, res) => {
  try {
    return res.json({ ok: true, events: listEvents().map(eventView) });
  } catch (error) {
    console.error("[adminApi] GET /events:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Liste des participants d'un evenement (avec leur nombre de tickets).
router.get("/events/:id/participants", (req, res) => {
  try {
    const id = Number(req.params.id || 0);
    const participants = listParticipants(id).map((p) => ({
      ...p,
      consolationLabel: p.consolationReward
        ? getConsolationGoodie(p.consolationReward)?.label || p.consolationReward
        : null,
    }));
    return res.json({ ok: true, participants });
  } catch (error) {
    console.error("[adminApi] GET /events/:id/participants:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/events", (req, res) => {
  try {
    const event = createEvent(parseEventBody(req.body));
    return res.json({ ok: true, event: eventView(event) });
  } catch (error) {
    console.error("[adminApi] POST /events:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/events/:id", (req, res) => {
  try {
    const event = updateEvent(Number(req.params.id || 0), parseEventBody(req.body));
    if (!event) return res.status(404).json({ ok: false, error: "event_not_found" });
    return res.json({ ok: true, event: eventView(event) });
  } catch (error) {
    console.error("[adminApi] POST /events/:id:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/events/:id/active", (req, res) => {
  try {
    const activate = req.body?.active === true;
    const event = setActive(Number(req.params.id || 0), activate);
    if (!event) return res.status(404).json({ ok: false, error: "event_not_found" });

    // Lancement: on annonce l'evenement a l'audience (best-effort, jamais Pro).
    if (activate) {
      void (async () => {
        for (const client of eventAudienceClients(event)) {
          try {
            await sendEventAnnouncementEmail({ client, event, kind: "launch" });
          } catch (error) {
            console.error("[adminApi] event launch announce:", error);
          }
        }
      })();
    }

    return res.json({ ok: true, event: eventView(event) });
  } catch (error) {
    console.error("[adminApi] POST /events/:id/active:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/events/:id/draw", (req, res) => {
  try {
    const id = Number(req.params.id || 0);
    const result = drawWinner(id);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }
    // Notifie le gagnant (push + email), best-effort.
    const eventRow = getEventById(id);
    if (result.winner && eventRow) {
      void sendEventWinnerEmail({ client: result.winner, event: eventRow }).catch((error) => {
        console.error("[adminApi] sendEventWinnerEmail:", error);
      });
    }

    // Annonce de fin d'evenement a l'audience (best-effort, jamais Pro).
    if (eventRow) {
      const winnerId = result.winnerClientId ?? null;
      void (async () => {
        for (const client of eventAudienceClients(eventRow)) {
          if (client.id === winnerId) continue; // le gagnant a deja son e-mail dedie
          try {
            await sendEventAnnouncementEmail({ client, event: eventRow, kind: "end" });
          } catch (error) {
            console.error("[adminApi] event end announce:", error);
          }
        }
      })();
    }
    return res.json({
      ok: true,
      event: eventView(eventRow),
      winnerName: clientDisplayName(result.winner),
    });
  } catch (error) {
    console.error("[adminApi] POST /events/:id/draw:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Tirage immersif (filmable) : liste combinee des participants + historique.
router.get("/events/:id/draw", (req, res) => {
  try {
    const id = Number(req.params.id || 0);
    return res.json({
      ok: true,
      participants: getEventDrawParticipants(id),
      history: getEventDrawHistory(id),
    });
  } catch (error) {
    console.error("[adminApi] GET /events/:id/draw:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Noms ajoutes a la main (collage / saisie) pour le tirage.
router.post("/events/:id/draw-names", (req, res) => {
  try {
    const id = Number(req.params.id || 0);
    const raw = req.body?.names;
    const names = Array.isArray(raw)
      ? raw
      : String(req.body?.text || "")
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line.length > 0);
    const saved = setEventDrawNames(id, names);
    return res.json({ ok: true, names: saved, participants: getEventDrawParticipants(id) });
  } catch (error) {
    console.error("[adminApi] POST /events/:id/draw-names:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Cloture du tirage : enregistre les gagnants dans l'historique + clot l'event.
router.post("/events/:id/draw-finish", (req, res) => {
  try {
    const id = Number(req.params.id || 0);
    const result = recordEventDraw(id, req.body?.winners);
    if (!result.ok) return res.status(400).json({ ok: false, error: result.error });
    return res.json({ ok: true, event: eventView(getEventById(id)), history: result.history });
  } catch (error) {
    console.error("[adminApi] POST /events/:id/draw-finish:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Clients d'un evenement selon son audience (jamais les Pro).
function eventAudienceClients(event) {
  return listClientsForSegment("bbx").filter((client) => {
    if (event.audience === "founder") return !!client.is_founder;
    if (event.audience === "bbx") return !client.is_founder;
    return true; // global
  });
}

// Email groupe libre (composer admin) vers un segment.
router.post("/broadcast", async (req, res) => {
  try {
    const { subject, title, body, buttonLabel, buttonUrl, segment } = req.body || {};
    if (!body && !title) {
      return res.status(400).json({ ok: false, error: "empty" });
    }
    const clients = listClientsForSegment(segment || "all");
    let sent = 0;
    for (const client of clients) {
      try {
        const ok = await sendBroadcastEmail({ client, subject, title, body, buttonLabel, buttonUrl });
        if (ok) sent += 1;
      } catch (error) {
        console.error("[adminApi] broadcast:", error);
      }
    }
    return res.json({ ok: true, sent, total: clients.length });
  } catch (error) {
    console.error("[adminApi] POST /broadcast:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Analytics (funnel, retention, heatmap).
router.get("/analytics", (_req, res) => {
  try {
    return res.json({ ok: true, analytics: getAdminAnalytics() });
  } catch (error) {
    console.error("[adminApi] GET /analytics:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Statistiques mensuelles (tableau de bord admin).
router.get("/stats", (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const monthIndex =
      req.query.month !== undefined ? Number(req.query.month) : now.getMonth();
    return res.json({
      ok: true,
      stats: getAdminMonthlyStats(year, monthIndex),
      landingStats: getLandingStats(year, monthIndex),
    });
  } catch (error) {
    console.error("[adminApi] GET /stats:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Envoi du recap annuel a tous les clients BBX ayant au moins 1 prestation
// dans l'annee (best-effort, sequentiel).
router.post("/recap/send", async (req, res) => {
  try {
    const year = Number(req.body?.year) || new Date().getFullYear();
    const clients = listClients().filter(
      (client) => (client.client_type || "bbx") === "bbx" && client.email,
    );
    let sent = 0;
    let eligible = 0;
    for (const client of clients) {
      const recap = getClientYearRecap(client.id, year);
      if (recap.visits <= 0) continue;
      eligible += 1;
      try {
        const ok = await sendClientYearRecapEmail({ client, recap });
        if (ok) sent += 1;
      } catch (error) {
        console.error("[adminApi] recap send:", error);
      }
    }
    return res.json({ ok: true, year, eligible, sent });
  } catch (error) {
    console.error("[adminApi] POST /recap/send:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

// Reglages societe (mentions sur les factures).
router.get("/settings/company", (_req, res) => {
  try {
    return res.json({ ok: true, company: getCompanyInfo() });
  } catch (error) {
    console.error("[adminApi] GET /settings/company:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/settings/company", (req, res) => {
  try {
    return res.json({ ok: true, company: setCompanyInfo(req.body || {}) });
  } catch (error) {
    console.error("[adminApi] POST /settings/company:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.get("/goodies", (req, res) => {
  try {
    const status = req.query.status === "honored" ? "honored" : "pending";
    return res.json({
      ok: true,
      goodies: listGoodieWins(status),
      pendingCount: countPendingGoodieWins(),
    });
  } catch (error) {
    console.error("[adminApi] GET /goodies:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.post("/goodies/:id/honor", (req, res) => {
  try {
    markGoodieWinHonored(Number(req.params.id || 0), req.body?.honored !== false);
    return res.json({ ok: true, pendingCount: countPendingGoodieWins() });
  } catch (error) {
    console.error("[adminApi] POST /goodies/:id/honor:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

router.delete("/events/:id", (req, res) => {
  try {
    deleteEvent(Number(req.params.id || 0));
    return res.json({ ok: true });
  } catch (error) {
    console.error("[adminApi] DELETE /events/:id:", error);
    return res.status(500).json({ ok: false, error: "server_error" });
  }
});

module.exports = router;
