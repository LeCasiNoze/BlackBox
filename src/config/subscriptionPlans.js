// Les quatre abonnements Bryan Cars. Les montants sont en centimes et par
// periode ; chaque periode payee donne droit a un soin.
const SUBSCRIPTION_PLANS = [
  {
    key: "essential",
    name: "BC Essential",
    priceCents: 19900,
    intervalMonths: 3,
    washesPerYear: 4,
    renewalDiscountPercent: 0,
    tagline: "Un grand soin à chaque saison.",
    careLabel: "Soin Essential intérieur et extérieur",
    features: [
      "Nettoyage intérieur et extérieur",
      "Entretien des plastiques et des textiles",
      "Finition esthétique",
    ],
    benefits: [],
    recommended: false,
    exclusive: false,
    priorityBooking: false,
  },
  {
    key: "signature",
    name: "BC Signature",
    priceCents: 15900,
    intervalMonths: 2,
    washesPerYear: 6,
    renewalDiscountPercent: 5,
    tagline: "Le soin en profondeur, tous les deux mois.",
    careLabel: "Soin Signature approfondi",
    features: [
      "Nettoyage intérieur et extérieur approfondi",
      "Protection et entretien de la carrosserie",
    ],
    benefits: [],
    recommended: false,
    exclusive: false,
    priorityBooking: false,
  },
  {
    key: "privilege",
    name: "BC Privilège",
    priceCents: 10900,
    intervalMonths: 1,
    washesPerYear: 12,
    renewalDiscountPercent: 10,
    tagline: "Une voiture impeccable, chaque mois.",
    careLabel: "Soin Privilège mensuel",
    features: [
      "Nettoyage intérieur et extérieur",
      "Entretien des cuirs et des textiles",
      "Finition detailing",
      "Créneau prioritaire",
    ],
    benefits: [],
    recommended: true,
    exclusive: false,
    priorityBooking: true,
  },
  {
    key: "black",
    name: "BC Black Edition",
    priceCents: 14900,
    intervalMonths: 1,
    washesPerYear: 12,
    renewalDiscountPercent: 15,
    tagline: "Notre plus haut niveau de soin.",
    careLabel: "Soin Black Edition premium",
    features: [
      "Nettoyage intérieur et extérieur approfondi",
      "Entretien et protection des cuirs",
      "Protection hydrophobe chaque trimestre",
      "Un traitement à l'ozone par an, si nécessaire",
      "Une rénovation des phares avant par an, si nécessaire",
      "Priorité de réservation",
    ],
    benefits: [
      { key: "hydrophobic", label: "Protection hydrophobe", perYear: 4 },
      { key: "ozone", label: "Traitement à l'ozone", perYear: 1 },
      { key: "headlights", label: "Rénovation des phares avant", perYear: 1 },
    ],
    recommended: false,
    exclusive: true,
    priorityBooking: true,
  },
];

const COMMITMENT_MONTHS = 12;
const WITHDRAWAL_DAYS = 14;

function getSubscriptionPlan(key) {
  return SUBSCRIPTION_PLANS.find((plan) => plan.key === key) || null;
}

module.exports = {
  COMMITMENT_MONTHS,
  SUBSCRIPTION_PLANS,
  WITHDRAWAL_DAYS,
  getSubscriptionPlan,
};
