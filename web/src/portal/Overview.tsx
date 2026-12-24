import { ArrowRight } from "lucide-react";

import { euros, everyLabel } from "../site/api";
import { usePlans } from "../site/usePlans";
import { formatTimeHHMM, frDate, slotLabel } from "../lib/portal";
import type { AppointmentSlot } from "../lib/portal";
import { CareTubes } from "../subscription/CareTubes";
import { isLive, longDate, ofMonth, readyWash } from "../subscription/types";
import type { Subscription } from "../subscription/types";

type Upcoming = {
  date: string;
  slot: AppointmentSlot;
  time: string | null;
  status: string;
  vehicleModel: string | null;
  includedPlanName: string | null;
  eveDropOff: boolean;
};

export type QuoteState = { stage: "none" | "pending" | "answered" | "paid"; amountCents: number | null; vehicle: string | null };

type Props = {
  firstName: string;
  subscriptions: Subscription[];
  upcoming: Upcoming | null;
  quote: QuoteState;
  points: number;
  onSubscription: () => void;
  onBook: () => void;
  onAppointment: () => void;
  onQuote: () => void;
  onRewards: () => void;
};

export function Overview(props: Props) {
  const live = props.subscriptions.filter(isLive);
  const { upcoming } = props;
  const quoteFirst = toAct(props.quote);
  return (
    <section className="overview">
      <header className="portal-head"><h1>Bonjour {props.firstName}</h1></header>

      {upcoming && (
        <button className="pane next-visit" onClick={props.onAppointment} type="button">
          <time dateTime={upcoming.date}>
            <b>{frDate(upcoming.date, { day: "numeric" })}</b>
            {frDate(upcoming.date, { month: "long" })}
          </time>
          <span>
            <strong>{upcoming.status === "confirmed" ? "Votre prochain rendez-vous" : "Rendez-vous en attente"}</strong>
            <span>{frDate(upcoming.date, { weekday: "long" })} {slotLabel(upcoming.slot).toLowerCase()}, {upcoming.eveDropOff ? "dépôt la veille au soir" : formatTimeHHMM(upcoming.time)}</span>
            <span className="muted">{[upcoming.vehicleModel, upcoming.includedPlanName && `compris dans ${upcoming.includedPlanName}`].filter(Boolean).join(", ")}</span>
          </span>
          <ArrowRight aria-hidden="true" />
        </button>
      )}

      {quoteFirst && <QuotePane {...props} subscribed={live.length > 0} />}
      {live.map((item) => <SubscriptionSummary item={item} key={item.id} onBook={props.onBook} onOpen={props.onSubscription} />)}
      {!live.length && <SubscriptionOffer onOpen={props.onSubscription} />}

      <div className="overview-pair">
        {!quoteFirst && <QuotePane {...props} subscribed={live.length > 0} />}
        <div className="pane">
          <h2>{props.points.toLocaleString("fr-FR")} BC'Coins</h2>
          <p className="muted">{live.length ? "Vos paiements comptent double tant que vous êtes abonné." : "Chaque soin payé vous en rapporte, à échanger contre des cadeaux."}</p>
          <div className="actions"><button className="btn btn-line" onClick={props.onRewards} type="button">Voir les récompenses</button></div>
        </div>
      </div>
    </section>
  );
}

function SubscriptionSummary({ item, onBook, onOpen }: { item: Subscription; onBook: () => void; onOpen: () => void }) {
  const wash = readyWash(item);
  const booked = item.washes.find((entry) => entry.status === "booked");
  return (
    <article className="pane subscription" data-black={item.planKey === "black" || undefined}>
      <header>
        <div>
          <p className="muted">{item.planName}, {item.vehicleLabel}</p>
          <h2>
            {item.paymentIssue
              ? "Un paiement n'est pas passé"
              : wash
                ? `Votre soin ${ofMonth(wash.availableFrom)} vous attend`
                : booked
                  ? "Votre soin est réservé"
                  : item.nextCharge
                    ? `Prochain soin le ${longDate(item.nextCharge.on)}`
                    : `Abonnement jusqu'au ${longDate(item.endOn ?? item.commitmentEnd)}`}
          </h2>
        </div>
      </header>
      <CareTubes subscription={item} />
      <div className="actions">
        {item.paymentIssue
          ? <button className="btn btn-gold" onClick={onOpen} type="button">Régler ce paiement</button>
          : wash && <button className="btn btn-gold" onClick={onBook} type="button">Choisir un créneau</button>}
        <button className="btn btn-line" onClick={onOpen} type="button">Mon abonnement</button>
      </div>
    </article>
  );
}

function SubscriptionOffer({ onOpen }: { onOpen: () => void }) {
  const { data } = usePlans();
  const plan = data?.plans.find((item) => item.recommended);
  return (
    <article className="pane offer">
      <h2>Une voiture propre toute l'année, sans devis à chaque fois</h2>
      <p className="muted">
        {plan ? `Avec ${plan.name}, un soin est compris ${everyLabel(plan.intervalMonths)} pour ${euros(plan.priceCents)}.` : "Avec un abonnement, un soin est compris à chaque échéance."}
        {" "}Vous choisissez le jour, il n'y a rien à régler sur place.
      </p>
      <div className="actions"><button className="btn btn-gold" onClick={onOpen} type="button">Voir les abonnements</button></div>
    </article>
  );
}

const toAct = (quote: Props["quote"]) => quote.stage === "answered" || quote.stage === "paid";

function QuotePane({ quote, subscribed, onBook, onQuote }: Props & { subscribed: boolean }) {
  const view = {
    none: {
      title: subscribed ? "Un autre soin ?" : "Un soin à la demande",
      copy: subscribed ? "Un deuxième lavage dans la période ou une autre prestation passe par un devis." : "Décrivez la voiture et ce que vous voulez, l'atelier vous répond avec un prix.",
      action: "Demander un devis",
    },
    pending: { title: "Votre devis est à l'étude", copy: "Vous recevez un e-mail dès que le prix est prêt.", action: "Voir ma demande" },
    answered: { title: `Votre devis est prêt, ${euros(quote.amountCents ?? 0)}`, copy: "Réglez-le pour choisir votre créneau, ou refusez-le.", action: "Voir le devis" },
    paid: { title: "Votre devis est payé", copy: "Il reste à choisir le jour.", action: "Choisir un créneau" },
  }[quote.stage];
  return (
    <div className="pane" data-attention={toAct(quote) || undefined}>
      <h2>{view.title}</h2>
      <p className="muted">{view.copy}</p>
      <div className="actions"><button className={`btn ${toAct(quote) ? "btn-gold" : "btn-line"}`} onClick={quote.stage === "paid" ? onBook : onQuote} type="button">{view.action}</button></div>
    </div>
  );
}
