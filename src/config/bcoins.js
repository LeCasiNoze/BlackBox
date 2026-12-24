// Lots des box Bryan Cars, en BC'Coins. Le multiplicateur agrandit tous les
// lots dans la meme proportion.
const CASE_TIERS = [
  { key: "commun", label: "Commun", proba: 0.6, bc: 20 },
  { key: "peu_commun", label: "Peu commun", proba: 0.25, bc: 50 },
  { key: "rare", label: "Rare", proba: 0.1, bc: 120 },
  { key: "epique", label: "Epique", proba: 0.04, bc: 350 },
  { key: "legendaire", label: "Legendaire", proba: 0.01, bc: 1000 },
];

function normalizeMultiplier(multiplier) {
  const value = Math.floor(Number(multiplier) || 0);
  return value > 0 ? value : 1;
}

// Tirage pondere d'un lot.
function rollCaseReward(multiplier) {
  const n = normalizeMultiplier(multiplier);
  const roll = Math.random();
  let cumulative = 0;
  for (const tier of CASE_TIERS) {
    cumulative += tier.proba;
    if (roll < cumulative) {
      return { tier: tier.key, label: tier.label, bc: tier.bc * n };
    }
  }
  const last = CASE_TIERS[CASE_TIERS.length - 1];
  return { tier: last.key, label: last.label, bc: last.bc * n };
}

// Exposition des lots pour l'animation .
function caseTiers(multiplier) {
  const n = normalizeMultiplier(multiplier);
  return CASE_TIERS.map((tier) => ({
    key: tier.key,
    label: tier.label,
    proba: tier.proba,
    bc: tier.bc * n,
  }));
}

module.exports = {
  CASE_TIERS,
  rollCaseReward,
  caseTiers,
};
