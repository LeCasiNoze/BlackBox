import type { Subscription, SubscriptionWash } from "./types";
import { today } from "./types";

type State = "used" | "booked" | "ready" | "lost" | "next" | "off";

const STATE_LABELS: Record<Exclude<State, "off">, string> = {
  used: "soin réalisé",
  booked: "rendez-vous pris",
  ready: "soin à réserver",
  lost: "soin non utilisé",
  next: "soin à venir",
};

function stateOf(wash: SubscriptionWash | undefined): State {
  if (!wash) return "next";
  if (wash.status === "available") return wash.expiresOn < today() ? "lost" : "ready";
  if (wash.status === "expired" || wash.status === "cancelled") return "lost";
  return wash.status;
}

/** L'année d'engagement en douze néons : un par mois, allumé selon l'état du soin. */
export function CareTubes({ subscription }: { subscription: Subscription }) {
  if (!subscription.commitmentEnd) return null;
  // La fin d'engagement est la veille de la date anniversaire.
  const end = new Date(`${subscription.commitmentEnd}T12:00:00`);
  end.setDate(end.getDate() + 1);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(end.getFullYear() - 1, end.getMonth() + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const wash = subscription.washes.find((item) => item.availableFrom.startsWith(key));
    const state: State = index % subscription.intervalMonths || (!wash && key < today().slice(0, 7)) ? "off" : stateOf(wash);
    return { key, state, name: date.toLocaleDateString("fr-FR", { month: "long" }) };
  });
  return (
    <ol className="tubes care-tubes">
      {months.map(({ key, name, state }) => (
        <li data-state={state} key={key} title={state === "off" ? name : `${name} : ${STATE_LABELS[state]}`}>
          <i />
          <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
          <span className="sr-only">{name}{state === "off" ? "" : `, ${STATE_LABELS[state]}`}</span>
        </li>
      ))}
    </ol>
  );
}
