import * as React from "react";
import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

import { euros, everyLabel, postJson, requestJson } from "../site/api";
import type { PlanKey } from "../site/api";
import { CareTubes } from "./CareTubes";
import { explain, isLive, longDate } from "./types";
import type { Subscription } from "./types";

type AdminSubscription = Subscription & {
  client: { id: number; name: string; email: string | null; phone: string | null };
  conditionScore: number | null;
  cardLabel: string | null;
  photos: string[];
  payments: Array<{ id: number; periodStart: string; amountCents: number; status: string; attempts: number }>;
};
type StudioSettings = {
  surcharges: Record<PlanKey, number | null>;
  openingDays: number[];
  bookingDays: number;
  priorityBookingDays: number;
};
export type SubscriptionOverview = {
  plans: Array<{ key: PlanKey; name: string }>;
  settings: StudioSettings;
  paymentsReady: boolean;
  subscriptions: AdminSubscription[];
  summary: { active: number; monthlyCents: number; pastDue: number; toReview: number; refundDueCents: number };
};

const URL = "/api/admin/subscriptions";
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const PAYMENT_LABELS: Record<string, string> = {
  paid: "payé",
  pending: "en cours",
  processing: "en cours",
  failed: "refusé",
  refunded: "remboursé",
};
const REASONS: Record<string, string> = {
  vehicle_sold: "vente de la voiture",
  moving: "déménagement",
  other: "autre motif",
};

const needsAction = (item: AdminSubscription) =>
  item.cancelStatus === "requested" || item.status === "past_due" || item.refundDueCents > 0;

export function AdminSubscriptions({ onOverview }: { onOverview: (overview: SubscriptionOverview) => void }) {
  const [data, setData] = React.useState<SubscriptionOverview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [filter, setFilter] = React.useState<"live" | "todo" | "past">("live");

  const receive = React.useCallback((next: SubscriptionOverview) => {
    setData(next);
    onOverview(next);
  }, [onOverview]);
  React.useEffect(() => {
    requestJson<SubscriptionOverview>(URL).then(receive, () => setError("Les abonnements ne se chargent pas. Rechargez la page."));
  }, [receive]);

  async function act(path: string, body: unknown = {}, question?: string) {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    setError(null);
    try {
      receive(await postJson<SubscriptionOverview>(`${URL}/${path}`, body));
    } catch (failure) {
      setError(explain(failure));
      // Un prélèvement refusé change quand même l'état : on relit.
      await requestJson<SubscriptionOverview>(URL).then(receive, () => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <section className="ui pane">
        {error ? <p className="form-error" role="alert">{error}</p> : <p className="muted" role="status"><Loader2 className="spin" /> Chargement des abonnements</p>}
      </section>
    );
  }

  const lists = {
    live: data.subscriptions.filter(isLive),
    todo: data.subscriptions.filter(needsAction),
    past: data.subscriptions.filter((item) => !isLive(item)),
  };
  return (
    <div className="ui subscriptions">
      {!data.paymentsReady && <p className="notice">SumUp n'est pas configuré : personne ne peut s'abonner en ligne.</p>}
      <dl className="admin-figures">
        <div><dt>Abonnés</dt><dd>{data.summary.active}</dd></div>
        <div><dt>Revenu mensuel</dt><dd>{euros(data.summary.monthlyCents)}</dd></div>
        <div data-alert={data.summary.pastDue > 0 || undefined}><dt>Paiements refusés</dt><dd>{data.summary.pastDue}</dd></div>
        <div data-alert={data.summary.toReview > 0 || undefined}><dt>Demandes d'arrêt</dt><dd>{data.summary.toReview}</dd></div>
        <div data-alert={data.summary.refundDueCents > 0 || undefined}><dt>À rembourser</dt><dd>{euros(data.summary.refundDueCents)}</dd></div>
      </dl>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="booking-rights" role="group" aria-label="Filtrer les abonnements">
        {([["live", "En cours"], ["todo", "À traiter"], ["past", "Terminés ou inachevés"]] as const).map(([key, label]) => (
          <button aria-pressed={filter === key} key={key} onClick={() => setFilter(key)} type="button">{label} ({lists[key].length})</button>
        ))}
      </div>
      {lists[filter].map((item) => <AdminItem act={act} busy={busy} item={item} key={item.id} />)}
      {!lists[filter].length && <p className="pane muted">{filter === "todo" ? "Rien à traiter." : filter === "live" ? "Aucun abonnement en cours." : "Aucun abonnement ici."}</p>}
      <SettingsForm busy={busy} data={data} onSave={(settings) => act("settings", settings)} />
    </div>
  );
}

function AdminItem({ item, busy, act }: {
  item: AdminSubscription;
  busy: boolean;
  act: (path: string, body?: unknown, question?: string) => Promise<void>;
}) {
  const live = isLive(item);
  return (
    <article className="pane subscription" data-attention={needsAction(item) || undefined}>
      <header>
        <div>
          <h2><Link to={`/admin/clients?clientId=${item.client.id}`}>{item.client.name}</Link></h2>
          <p className="muted">{[item.vehicleLabel, item.vehicleSize === "large" && "grand gabarit", item.client.phone].filter(Boolean).join(", ")}</p>
        </div>
        <p className="plan-choice-price">{item.planName}<br /><b>{euros(item.priceCents)}</b> {everyLabel(item.intervalMonths)}</p>
      </header>

      {item.status === "incomplete" && <p className="notice">Inscription non terminée : la carte n'a pas été validée, rien n'a été débité.</p>}
      {item.paymentIssue && (
        <div className="form-error">
          <p>Paiement de {euros(item.paymentIssue.amountCents)} refusé{item.paymentIssue.nextAttemptOn ? `, prochain essai le ${longDate(item.paymentIssue.nextAttemptOn)}` : ", plus d'essai automatique"}.</p>
          <button className="btn btn-gold btn-small" disabled={busy} onClick={() => void act(`${item.id}/retry`, {}, `Débiter ${euros(item.paymentIssue!.amountCents)} sur la carte de ${item.client.name} maintenant ?`)} type="button">Réessayer maintenant</button>
        </div>
      )}
      {item.cancelStatus === "requested" && (
        <div className="notice">
          <p><strong>Demande d'arrêt avant la fin de l'engagement : {REASONS[item.cancelReason ?? ""] ?? item.cancelReason}.</strong></p>
          {item.cancelComment && <p>« {item.cancelComment} »</p>}
          <p>Les débits sont suspendus en attendant votre réponse. Le client la reçoit par e-mail.</p>
          <div className="actions">
            <button className="btn btn-gold btn-small" disabled={busy} onClick={() => void act(`${item.id}/cancel-decision`, { accepted: true }, "Accepter l'arrêt de cet abonnement ?")} type="button">Accepter l'arrêt</button>
            <button className="btn btn-line btn-small" disabled={busy} onClick={() => void act(`${item.id}/cancel-decision`, { accepted: false }, "Refuser ? L'abonnement ira jusqu'à la fin de l'engagement.")} type="button">Refuser</button>
          </div>
        </div>
      )}
      {item.cancelStatus === "scheduled" && live && <p className="notice">S'arrête le {longDate(item.endOn)}.</p>}
      {item.refundDueCents > 0 && (
        <div className="notice">
          <p><strong>{euros(item.refundDueCents)} à rembourser.</strong> Faites le remboursement dans SumUp, puis confirmez ici.</p>
          <div className="actions"><button className="btn btn-gold btn-small" disabled={busy} onClick={() => void act(`${item.id}/refund-done`, {}, "Le remboursement est bien fait dans SumUp ?")} type="button">Remboursement fait</button></div>
        </div>
      )}

      {live && <CareTubes subscription={item} />}
      {live && item.benefits.length > 0 && (
        <ul className="benefit-counters">
          {item.benefits.map((benefit) => (
            <li key={benefit.key}>
              <span>{benefit.label} <span className="muted">{benefit.usedOn.length} sur {benefit.perYear}</span></span>
              <span className="actions">
                {benefit.usedOn.length > 0 && <button className="btn btn-line btn-small" disabled={busy} onClick={() => void act(`${item.id}/benefits`, { key: benefit.key, undo: true })} type="button">Annuler le dernier</button>}
                <button className="btn btn-line btn-small" disabled={busy || benefit.usedOn.length >= benefit.perYear} onClick={() => void act(`${item.id}/benefits`, { key: benefit.key })} type="button">Noter comme fait</button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <details>
        <summary>Paiements, photos et engagement</summary>
        <dl className="facts">
          {item.nextCharge && live && <div><dt>Prochain débit</dt><dd>{euros(item.nextCharge.amountCents)} le {longDate(item.nextCharge.on)}</dd></div>}
          {item.commitmentEnd && <div><dt>Engagement</dt><dd>du {longDate(item.startedOn)} au {longDate(item.commitmentEnd)}</dd></div>}
          {item.cardLabel && <div><dt>Carte</dt><dd>{item.cardLabel}</dd></div>}
          {item.conditionScore !== null && <div><dt>Propreté annoncée</dt><dd>{item.conditionScore} sur 10</dd></div>}
          {item.payments.map((payment) => (
            <div key={payment.id}><dt>{longDate(payment.periodStart)}</dt><dd>{euros(payment.amountCents)}, {PAYMENT_LABELS[payment.status] ?? payment.status}</dd></div>
          ))}
        </dl>
        {item.photos.length > 0 && <div className="photo-row">{item.photos.map((url) => <a className="photo" href={url} key={url} rel="noreferrer" target="_blank"><img alt="Voiture à l'inscription" loading="lazy" src={url} /></a>)}</div>}
        {live && <button className="btn btn-line btn-small" disabled={busy} onClick={() => void act(`${item.id}/end`, {}, `Arrêter tout de suite l'abonnement de ${item.client.name} ? Plus aucun débit ne partira.`)} type="button">Arrêter l'abonnement</button>}
      </details>
    </article>
  );
}

function SettingsForm({ data, busy, onSave }: {
  data: SubscriptionOverview;
  busy: boolean;
  onSave: (settings: StudioSettings) => Promise<void>;
}) {
  const [draft, setDraft] = React.useState(() => ({
    surcharges: Object.fromEntries(data.plans.map(({ key }) => {
      const cents = data.settings.surcharges[key];
      return [key, cents === null || cents === undefined ? "" : String(cents / 100).replace(".", ",")];
    })) as Record<PlanKey, string>,
    openingDays: data.settings.openingDays,
    bookingDays: data.settings.bookingDays,
    priorityBookingDays: data.settings.priorityBookingDays,
  }));
  const toCents = (value: string) => {
    const amount = Number(value.replace(",", "."));
    return value.trim() && Number.isFinite(amount) ? Math.round(amount * 100) : null;
  };
  return (
    <form
      className="pane"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave({ ...draft, surcharges: Object.fromEntries(data.plans.map(({ key }) => [key, toCents(draft.surcharges[key])])) as StudioSettings["surcharges"] });
      }}
    >
      <h2>Réglages</h2>
      <fieldset>
        <legend>Supplément pour un SUV ou un grand gabarit, par échéance</legend>
        <p className="muted">Laissez vide tant que le montant n'est pas décidé : ces voitures ne peuvent alors pas s'abonner en ligne.</p>
        <div className="admin-fields">
          {data.plans.map(({ key, name }) => (
            <label key={key}>{name}<input inputMode="decimal" onChange={(event) => setDraft((current) => ({ ...current, surcharges: { ...current.surcharges, [key]: event.target.value } }))} placeholder="en euros" value={draft.surcharges[key]} /></label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Jours d'ouverture</legend>
        <div className="admin-days">
          {[1, 2, 3, 4, 5, 6, 0].map((day) => (
            <label className="check" key={day}>
              <input checked={draft.openingDays.includes(day)} onChange={(event) => setDraft((current) => ({ ...current, openingDays: event.target.checked ? [...current.openingDays, day] : current.openingDays.filter((item) => item !== day) }))} type="checkbox" />
              <span>{DAYS[day]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="form-pair">
        <label>Réservation ouverte, en jours<input min={7} onChange={(event) => setDraft((current) => ({ ...current, bookingDays: Number(event.target.value) }))} type="number" value={draft.bookingDays} /></label>
        <label>Pour Privilège et Black Edition<input min={7} onChange={(event) => setDraft((current) => ({ ...current, priorityBookingDays: Number(event.target.value) }))} type="number" value={draft.priorityBookingDays} /></label>
      </div>
      <div className="actions"><button className="btn btn-gold" disabled={busy || !draft.openingDays.length} type="submit">Enregistrer</button></div>
    </form>
  );
}
