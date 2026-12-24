const { db, nowUnix } = require("./index");
const { SUBSCRIPTION_PLANS } = require("../config/subscriptionPlans");

function getSetting(key) {
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = ? LIMIT 1`).get(key);
  return row ? row.value : null;
}

function setSetting(key, value) {
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, value == null ? null : String(value), nowUnix());
}

const COMPANY_KEY = "company_info";
// Champs de la societe utilises sur les factures ET les mentions legales.
const COMPANY_FIELDS = [
  "name",
  "legalForm",
  "address",
  "city",
  "siret",
  "vatNote",
  "email",
  "phone",
  // Ajouts pour les mentions legales :
  "publisher", // Directeur de la publication (nom prenom)
  "rcs", // Immatriculation (ex: "Immatriculee au RNE" ou "RCS Paris 807 723 614")
];

function getCompanyInfo() {
  const raw = getSetting(COMPANY_KEY);
  let parsed = {};
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch (_error) {
      parsed = {};
    }
  }
  const out = {};
  for (const field of COMPANY_FIELDS) {
    out[field] = typeof parsed[field] === "string" ? parsed[field] : "";
  }
  return out;
}

function setCompanyInfo(input = {}) {
  const next = getCompanyInfo();
  for (const field of COMPANY_FIELDS) {
    if (typeof input[field] === "string") {
      next[field] = input[field].trim();
    }
  }
  setSetting(COMPANY_KEY, JSON.stringify(next));
  return next;
}

const STUDIO_KEY = "studio_settings";
const PLAN_KEYS = SUBSCRIPTION_PLANS.map((plan) => plan.key);

// Reglages de l'atelier. Un tarif absent (null) n'est jamais remplace par un
// montant par defaut : le site affiche alors "sur devis".
function normalizeStudioSettings(input = {}) {
  const cents = (value) => {
    const amount = Math.round(Number(value));
    return value !== null && value !== "" && Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  const days = Array.isArray(input.openingDays)
    ? [...new Set(input.openingDays.map(Number))].filter((day) => day >= 0 && day <= 6).sort()
    : [];
  const window = (value, fallback) => {
    const count = Math.round(Number(value));
    return count >= 7 && count <= 365 ? count : fallback;
  };
  return {
    carePrices: Object.fromEntries(
      PLAN_KEYS.map((key) => [
        key,
        {
          standard: cents(input.carePrices?.[key]?.standard ?? null) || null,
          large: cents(input.carePrices?.[key]?.large ?? null) || null,
        },
      ]),
    ),
    // 0 est un choix valable : pas de supplement pour cette formule.
    surcharges: Object.fromEntries(
      PLAN_KEYS.map((key) => [key, cents(input.surcharges?.[key] ?? null)]),
    ),
    openingDays: days.length ? days : [2, 3, 4, 5, 6],
    bookingDays: window(input.bookingDays, 60),
    priorityBookingDays: window(input.priorityBookingDays, 90),
  };
}

function getStudioSettings() {
  try {
    return normalizeStudioSettings(JSON.parse(getSetting(STUDIO_KEY) || "{}"));
  } catch (_error) {
    return normalizeStudioSettings();
  }
}

function setStudioSettings(input) {
  const next = normalizeStudioSettings(input);
  setSetting(STUDIO_KEY, JSON.stringify(next));
  return next;
}

module.exports = {
  getStudioSettings,
  setStudioSettings,
  COMPANY_FIELDS,
  getCompanyInfo,
  getSetting,
  setCompanyInfo,
  setSetting,
};
