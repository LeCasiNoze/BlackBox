export const GOOGLE_MAPS_URL = "https://maps.app.goo.gl/SNXz7PaTRSWWMxLa8";
export const WHATSAPP_URL = "https://wa.me/message/FSJMNKNGPVTTK1";

export type PlanKey = "essential" | "signature" | "privilege" | "black";

export type Plan = {
  key: PlanKey;
  name: string;
  priceCents: number;
  intervalMonths: number;
  washesPerYear: number;
  renewalDiscountPercent: number;
  tagline: string;
  careLabel: string;
  features: string[];
  benefits: Array<{ key: string; label: string; perYear: number }>;
  recommended: boolean;
  exclusive: boolean;
  priorityBooking: boolean;
  surchargeCents: number | null;
  consents: { standard: PlanConsent; large: PlanConsent | null };
};

export type PlanConsent = { commitment: string; immediateStart: string };

export type PlansResponse = {
  plans: Plan[];
  commitmentMonths: number;
  withdrawalDays: number;
  paymentsReady: boolean;
};

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.ok === false) throw new Error(json.error || "request_failed");
  return json as T;
}

export function postJson<T>(url: string, body: unknown = {}) {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function euros(cents: number) {
  return (cents / 100).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

export function everyLabel(months: number) {
  return months === 1 ? "par mois" : `tous les ${months} mois`;
}

function getVisitorId(): string {
  try {
    let id = localStorage.getItem("bbx_visitor_id");
    if (!id) {
      id = "v_" + Math.random().toString(36).substring(2, 11) + "_" + Date.now();
      localStorage.setItem("bbx_visitor_id", id);
    }
    return id;
  } catch {
    return "v_anon_" + Date.now();
  }
}

export function trackLandingEvent(eventType: string) {
  try {
    const payload = JSON.stringify({
      eventType,
      visitorId: getVisitorId(),
      referrer: document.referrer || null,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/client/landing/track", new Blob([payload], { type: "application/json" }));
    } else {
      void fetch("/api/client/landing/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
    }
  } catch {
    // La mesure d'audience ne doit jamais gêner la visite.
  }
}
