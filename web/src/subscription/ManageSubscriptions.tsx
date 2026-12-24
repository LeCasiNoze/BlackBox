import * as React from "react";
import { Loader2 } from "lucide-react";

import { euros, postJson, requestJson } from "../site/api";
import { SumUpCardForm, confirmUntilSettled } from "./SumUpCardForm";
import { explain, longDate, today } from "./types";
import type { ManagedSubscription } from "./types";

type ManageData = { client: { firstName: string; email: string }; subscriptions: ManagedSubscription[] };
type Action = "cancel" | "withdraw" | "card";

const REASONS = [
  { key: "", label: "Je veux seulement arrêter à la fin de mon engagement" },
  { key: "vehicle_sold", label: "J'ai vendu ma voiture" },
  { key: "moving", label: "Je déménage" },
  { key: "other", label: "Un autre motif" },
];

/** Résilier, se rétracter ou changer de carte, après un code reçu par e-mail. */
export function ManageSubscriptions({ card, initialAction = null, onChanged }: {
  card?: string;
  initialAction?: Action | null;
  onChanged?: () => void;
}) {
  const [data, setData] = React.useState<ManageData | null>(null);
  const [checked, setChecked] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setData(await requestJson<ManageData>("/api/subscriptions/manage"));
    } catch {
      setData(null);
    } finally {
      setChecked(true);
    }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  function update(subscriptions: ManagedSubscription[]) {
    setData((current) => current && { ...current, subscriptions });
    onChanged?.();
  }

  if (!checked) return <p className="muted" role="status"><Loader2 className="spin" /> Chargement</p>;
  if (!data) return <AccessGate card={card} onOpen={load} />;

  const live = data.subscriptions.filter((item) => item.status === "active" || item.status === "past_due");
  if (!live.length) return <p className="muted">Aucun abonnement en cours sur ce compte.</p>;
  return (
    <div className="manage">
      {live.map((item) => (
        <ManagedItem initialAction={live.length === 1 ? initialAction : null} item={item} key={item.id} onUpdate={update} />
      ))}
    </div>
  );
}

function AccessGate({ card, onOpen }: { card?: string; onOpen: () => Promise<void> }) {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const who = card ? { card } : { email };

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(explain(failure));
    } finally {
      setBusy(false);
    }
  }
  const send = () => run(async () => { await postJson("/api/subscriptions/access/request", who); setSent(true); });
  const verify = () => run(async () => { await postJson("/api/subscriptions/access/verify", { ...who, code }); await onOpen(); });

  return (
    <form onSubmit={(event) => { event.preventDefault(); void (sent ? verify() : send()); }}>
      <p className="muted">
        {sent
          ? "Si un compte existe, un code vient de partir par e-mail. Il est valable 15 minutes."
          : "Pour protéger votre abonnement, nous vérifions d'abord que c'est bien vous avec un code envoyé par e-mail."}
      </p>
      {!card && !sent && (
        <label>E-mail du compte<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
      )}
      {sent && (
        <label>Code à 6 chiffres<input autoComplete="one-time-code" autoFocus className="code-input" inputMode="numeric" maxLength={6} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} value={code} /></label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-gold" disabled={busy || (sent && code.length !== 6)} type="submit">
        {busy && <Loader2 className="spin" />}{sent ? "Valider le code" : "Recevoir un code"}
      </button>
      {sent && <button className="link" disabled={busy} onClick={() => void send()} type="button">Renvoyer un code</button>}
    </form>
  );
}

function ManagedItem({ item, initialAction, onUpdate }: {
  item: ManagedSubscription;
  initialAction: Action | null;
  onUpdate: (subscriptions: ManagedSubscription[]) => void;
}) {
  const [action, setAction] = React.useState<Action | null>(item.cancelStatus && initialAction === "cancel" ? null : initialAction);
  const [reason, setReason] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [checkoutId, setCheckoutId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const base = `/api/subscriptions/manage/${item.id}`;
  const canWithdraw = Boolean(item.withdrawUntil && today() <= item.withdrawUntil);

  async function run(work: () => Promise<{ subscriptions: ManagedSubscription[] } | void>, done: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await work();
      if (result) onUpdate(result.subscriptions);
      setNotice(done);
      setAction(null);
    } catch (failure) {
      setError(explain(failure));
    } finally {
      setBusy(false);
    }
  }

  async function openCard() {
    setAction("card");
    setError(null);
    setNotice(null);
    try {
      setCheckoutId((await postJson<{ checkoutId: string }>(`${base}/card`)).checkoutId);
    } catch (failure) {
      setError(explain(failure));
    }
  }
  const initial = React.useRef(initialAction);
  React.useEffect(() => {
    if (initial.current === "card") void openCard();
    initial.current = null;
    // Ouverture directe demandée par l'écran appelant, une seule fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <article className="manage-item">
      <h3>{item.planName}</h3>
      <p className="muted">
        {item.vehicleLabel}, {euros(item.priceCents)}{item.cardLabel ? `, carte ${item.cardLabel}` : ""}
      </p>
      {item.cancelStatus === "requested" && <p className="notice">Votre demande d'arrêt est à l'étude. Aucun prélèvement n'aura lieu en attendant la réponse.</p>}
      {item.cancelStatus === "scheduled" && <p className="notice">L'abonnement s'arrête le {longDate(item.endOn)}.</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {!action && (
        <div className="actions">
          <button className="btn btn-line" onClick={() => void openCard()} type="button">Changer de carte</button>
          {!item.cancelStatus && <button className="btn btn-line" onClick={() => { setNotice(null); setAction("cancel"); }} type="button">Résilier</button>}
          {canWithdraw && <button className="btn btn-line" onClick={() => { setNotice(null); setAction("withdraw"); }} type="button">Me rétracter</button>}
        </div>
      )}

      {action === "cancel" && (
        <form onSubmit={(event) => {
          event.preventDefault();
          void run(
            () => postJson(`${base}/cancel`, { reason: reason || null, comment }),
            "Votre demande est enregistrée. Un e-mail de confirmation vient de partir.",
          );
        }}>
          <fieldset className="choices">
            <legend>Pourquoi souhaitez-vous arrêter ?</legend>
            {REASONS.map((choice) => (
              <label className="check" key={choice.key}>
                <input checked={reason === choice.key} name={`reason-${item.id}`} onChange={() => setReason(choice.key)} type="radio" />
                <span>{choice.label}</span>
              </label>
            ))}
          </fieldset>
          <p className="muted">
            {reason
              ? "Un arrêt avant la fin de l'engagement demande un motif réel. Nous étudions votre demande et vous répondons par e-mail."
              : `L'abonnement continue jusqu'au ${longDate(item.commitmentEnd)}, puis il s'arrête sans renouvellement.`}
          </p>
          {reason && <label>Précisions <small>facultatif</small><textarea maxLength={600} onChange={(event) => setComment(event.target.value)} rows={3} value={comment} /></label>}
          <div className="actions">
            <button className="btn btn-gold" disabled={busy} type="submit">{busy && <Loader2 className="spin" />}Confirmer la résiliation</button>
            <button className="btn btn-line" disabled={busy} onClick={() => setAction(null)} type="button">Garder mon abonnement</button>
          </div>
        </form>
      )}

      {action === "withdraw" && (
        <form onSubmit={(event) => {
          event.preventDefault();
          void run(() => postJson(`${base}/withdraw`), "Votre rétractation est enregistrée. Bryan Cars vous rembourse sur la carte utilisée.");
        }}>
          <p>
            Vous pouvez changer d'avis jusqu'au {longDate(item.withdrawUntil)}. L'abonnement s'arrête aussitôt et vous êtes remboursé,
            sauf si un soin a déjà été réalisé : ce soin reste dû.
          </p>
          <div className="actions">
            <button className="btn btn-gold" disabled={busy} type="submit">{busy && <Loader2 className="spin" />}Confirmer la rétractation</button>
            <button className="btn btn-line" disabled={busy} onClick={() => setAction(null)} type="button">Annuler</button>
          </div>
        </form>
      )}

      {action === "card" && (
        <div className="manage-card">
          <p className="muted">SumUp vérifie la carte sans la débiter. Elle servira aux prochaines échéances{item.paymentIssue ? ", à commencer par celle en attente" : ""}.</p>
          {checkoutId && (busy
            ? <p className="muted" role="status"><Loader2 className="spin" /> Vérification auprès de la banque</p>
            : <SumUpCardForm
                checkoutId={checkoutId}
                onDone={() => void run(() => confirmUntilSettled(() => postJson(`${base}/confirm`)), "Votre nouvelle carte est enregistrée.")}
                onError={(failure) => setError(explain(failure))}
              />)}
          <button className="link" disabled={busy} onClick={() => setAction(null)} type="button">Annuler</button>
        </div>
      )}
    </article>
  );
}
