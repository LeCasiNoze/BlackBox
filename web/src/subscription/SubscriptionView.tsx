import * as React from "react";
import { Plus } from "lucide-react";

import { euros, everyLabel } from "../site/api";
import type { PlanKey } from "../site/api";
import { CareTubes } from "./CareTubes";
import { ManageSubscriptions } from "./ManageSubscriptions";
import { SubscribeFlow } from "./SubscribeFlow";
import type { PortalVehicle } from "./SubscribeFlow";
import { isLive, longDate, ofMonth, readyWash } from "./types";
import type { Subscription } from "./types";

type Props = {
  card: string;
  holder: string;
  subscriptions: Subscription[];
  vehicles: PortalVehicle[];
  initialPlan: PlanKey | null;
  onChanged: () => void;
  onBook: () => void;
};

export function SubscriptionView({ card, holder, subscriptions, vehicles, initialPlan, onChanged, onBook }: Props) {
  const live = subscriptions.filter(isLive);
  const unfinished = subscriptions.find((item) => item.status === "incomplete") ?? null;
  // Le parcours garde la main jusqu'au bout : l'abonnement devient actif avant l'écran de fin.
  const [flow, setFlow] = React.useState<"new" | "resume" | null>(initialPlan || !live.length ? "new" : null);
  const [managing, setManaging] = React.useState<"card" | "all" | null>(null);

  if (flow) {
    return (
      <>
        {flow === "new" && unfinished && (
          <div className="pane pane-row">
            <p>Votre inscription à {unfinished.planName} pour {unfinished.vehicleLabel} n'est pas terminée.</p>
            <button className="btn btn-gold btn-small" onClick={() => setFlow("resume")} type="button">Reprendre</button>
          </div>
        )}
        <SubscribeFlow
          card={card}
          initialPlan={initialPlan}
          key={flow}
          onBook={onBook}
          onCancel={live.length ? () => setFlow(null) : undefined}
          onChanged={onChanged}
          resume={flow === "resume" ? unfinished : null}
          takenVehicleIds={live.flatMap((item) => (item.vehicleId ? [item.vehicleId] : []))}
          vehicles={vehicles}
        />
      </>
    );
  }

  return (
    <section className="subscriptions">
      <header className="portal-head"><h1>{live.length > 1 ? "Mes abonnements" : "Mon abonnement"}</h1></header>
      {live.map((item) => <SubscriptionPane holder={holder} item={item} key={item.id} onBook={onBook} onFixCard={() => setManaging("card")} />)}
      <div className="actions">
        <button className="btn btn-line" onClick={() => setManaging(managing ? null : "all")} type="button">{managing ? "Fermer la gestion" : "Changer de carte ou résilier"}</button>
        <button className="btn btn-line" onClick={() => setFlow("new")} type="button"><Plus aria-hidden="true" />Abonner une autre voiture</button>
      </div>
      {managing && (
        <div className="pane">
          <h2>Gérer mon abonnement</h2>
          <ManageSubscriptions card={card} initialAction={managing === "card" ? "card" : null} key={managing} onChanged={onChanged} />
        </div>
      )}
    </section>
  );
}

function SubscriptionPane({ holder, item, onBook, onFixCard }: {
  holder: string;
  item: Subscription;
  onBook: () => void;
  onFixCard: () => void;
}) {
  const wash = readyWash(item);
  const booked = item.washes.find((entry) => entry.status === "booked");
  return (
    <article className="pane subscription" data-black={item.planKey === "black" || undefined}>
      <header>
        <div>
          <h2>{item.planName}</h2>
          <p className="muted">{item.planKey === "black" ? `${holder}, ${item.vehicleLabel}` : item.vehicleLabel}</p>
        </div>
        <p className="plan-choice-price"><b>{euros(item.priceCents)}</b> {everyLabel(item.intervalMonths)}</p>
      </header>

      {item.paymentIssue && (
        <div className="form-error">
          <p>
            Le paiement de {euros(item.paymentIssue.amountCents)} n'est pas passé. Vos soins reprennent dès qu'il est réglé
            {item.paymentIssue.nextAttemptOn ? `. Prochain essai le ${longDate(item.paymentIssue.nextAttemptOn)}` : ""}.
          </p>
          <button className="btn btn-gold btn-small" onClick={onFixCard} type="button">Mettre une autre carte</button>
        </div>
      )}
      {item.cancelStatus === "requested" && <p className="notice">Votre demande d'arrêt est à l'étude. Aucun prélèvement n'a lieu en attendant.</p>}
      {item.cancelStatus === "scheduled" && <p className="notice">L'abonnement s'arrête le {longDate(item.endOn)}.</p>}

      <CareTubes subscription={item} />

      {wash ? (
        <div className="care-ready">
          <p><strong>Votre soin {ofMonth(wash.availableFrom)} vous attend.</strong> <span className="muted">À utiliser avant le {longDate(wash.expiresOn)}.</span></p>
          <button className="btn btn-gold" onClick={onBook} type="button">Réserver ce soin</button>
        </div>
      ) : booked?.appointmentDate ? (
        <p>Votre prochain soin est réservé pour le <strong>{longDate(booked.appointmentDate)}</strong>.</p>
      ) : null}

      {item.benefits.length > 0 && (
        <ul className="benefit-counters">
          {item.benefits.map((benefit) => (
            <li key={benefit.key}>
              <span>{benefit.label}</span>
              <span className="muted">{benefit.usedOn.length} sur {benefit.perYear} cette année</span>
            </li>
          ))}
        </ul>
      )}

      <dl className="facts">
        {item.nextCharge && <div><dt>Prochain paiement</dt><dd>{euros(item.nextCharge.amountCents)} le {longDate(item.nextCharge.on)}</dd></div>}
        <div><dt>Engagement</dt><dd>jusqu'au {longDate(item.commitmentEnd)}</dd></div>
        {item.renewalPriceCents !== null && item.renewalDiscountPercent > 0 && !item.cancelStatus && item.renewalPriceCents !== item.priceCents && (
          <div><dt>Ensuite</dt><dd>{euros(item.renewalPriceCents)} {everyLabel(item.intervalMonths)}, soit {item.renewalDiscountPercent} % de moins</dd></div>
        )}
      </dl>
    </article>
  );
}
