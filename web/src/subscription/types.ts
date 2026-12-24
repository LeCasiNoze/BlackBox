import type { PlanKey } from "../site/api";

export type SubscriptionWash = {
  id: number;
  availableFrom: string;
  expiresOn: string;
  status: "available" | "booked" | "used" | "expired" | "cancelled";
  appointmentId: number | null;
  appointmentDate: string | null;
};

export type Subscription = {
  id: number;
  clientId: number;
  planKey: PlanKey;
  planName: string;
  vehicleId: number | null;
  vehicleLabel: string;
  vehicleSize: "standard" | "large";
  priceCents: number;
  intervalMonths: number;
  status: "incomplete" | "active" | "past_due" | "ended";
  startedOn: string | null;
  commitmentEnd: string | null;
  nextCharge: { on: string; amountCents: number; discountPercent: number } | null;
  paymentIssue: { amountCents: number; nextAttemptOn: string | null } | null;
  renewalDiscountPercent: number;
  renewalPriceCents: number | null;
  withdrawUntil: string | null;
  cancelStatus: "requested" | "scheduled" | null;
  cancelReason: string | null;
  cancelComment: string | null;
  endOn: string | null;
  endReason: string | null;
  refundDueCents: number;
  washes: SubscriptionWash[];
  benefits: Array<{ key: string; label: string; perYear: number; usedOn: string[] }>;
};

export type ManagedSubscription = Subscription & { cardLabel: string | null };

export const today = () => new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });

export const isLive = (subscription: Subscription) =>
  subscription.status === "active" || subscription.status === "past_due";

/** Le soin que le client peut réserver tout de suite, le plus ancien d'abord. */
export function readyWash(subscription: Subscription) {
  if (subscription.status !== "active" && subscription.status !== "ended") return null;
  return (
    subscription.washes
      .filter((wash) => wash.status === "available" && wash.expiresOn >= today())
      .sort((left, right) => left.expiresOn.localeCompare(right.expiresOn))[0] ?? null
  );
}

/** « de février », « d'avril » */
export function ofMonth(iso: string) {
  const month = new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { month: "long" });
  return /^[aeiouéèê]/.test(month) ? `d'${month}` : `de ${month}`;
}

export function longDate(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

const MESSAGES: Record<string, string> = {
  too_many_attempts: "Trop d'essais en peu de temps. Réessayez dans quelques minutes.",
  invalid_or_expired_code: "Ce code est faux ou a expiré. Vous pouvez en demander un nouveau.",
  verification_required: "La vérification a expiré. Demandez un nouveau code.",
  already_cancelled: "Une demande de résiliation est déjà enregistrée.",
  withdrawal_expired: "Le délai de 14 jours pour changer d'avis est passé.",
  sumup_not_ready: "Le paiement en ligne n'est pas encore ouvert. Contactez l'atelier pour vous inscrire.",
  vehicle_required: "Choisissez la voiture concernée.",
  vehicle_already_subscribed: "Cette voiture a déjà un abonnement.",
  vehicle_size_required: "Indiquez le gabarit de la voiture.",
  large_vehicle_contact: "Pour ce gabarit, contactez l'atelier : nous fixerons le tarif ensemble.",
  price_changed: "Le tarif vient de changer. Rechargez la page pour voir le nouveau montant.",
  consent_required: "Cochez les deux cases pour continuer.",
  photos_required: "Ajoutez au moins une photo nette de la voiture.",
  sumup_checkout_failed: "SumUp ne répond pas pour le moment. Réessayez dans un instant.",
  card_refused: "Cette carte a été refusée. Essayez avec une autre carte.",
  card_not_saved: "La carte n'a pas pu être enregistrée. Réessayez, ou utilisez une autre carte.",
  payment_pending: "SumUp vérifie encore un paiement pour cette voiture. Attendez l'e-mail de confirmation avant de recommencer.",
  email_required: "Votre compte n'a pas d'adresse e-mail. Contactez l'atelier pour l'ajouter, puis revenez vous abonner.",
  charge_paused: "Aucun débit possible : une demande d'arrêt est en cours ou l'abonnement se termine.",
  payment_refused: "Le paiement a été refusé par votre banque. Essayez avec une autre carte.",
  subscription_not_active: "Votre abonnement doit être à jour pour cette action.",
  not_available_for_pro: "Les abonnements sont réservés aux particuliers.",
};

export function explain(failure: unknown) {
  return MESSAGES[failure instanceof Error ? failure.message : ""] || "L'action n'a pas abouti. Réessayez dans un instant.";
}
