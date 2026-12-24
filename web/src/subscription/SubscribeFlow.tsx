import * as React from "react";
import { Check, ImagePlus, Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";

import { euros, everyLabel, postJson, requestJson } from "../site/api";
import type { PlanKey } from "../site/api";
import { usePlans } from "../site/usePlans";
import { SumUpCardForm, confirmUntilSettled } from "./SumUpCardForm";
import { explain } from "./types";
import type { Subscription } from "./types";

export type PortalVehicle = { id: number; label: string | null; model: string | null; plate: string | null };

const MAX_PHOTOS = 8;
const vehicleName = (vehicle: PortalVehicle) =>
  [vehicle.model || vehicle.label || "Voiture", vehicle.plate].filter(Boolean).join(", ");

type Props = {
  card: string;
  vehicles: PortalVehicle[];
  takenVehicleIds: number[];
  initialPlan: PlanKey | null;
  /** Une inscription commencée dont la carte n'est pas encore validée. */
  resume: Subscription | null;
  onChanged: () => void;
  onBook: () => void;
  onCancel?: () => void;
};

export function SubscribeFlow({ card, vehicles, takenVehicleIds, initialPlan, resume, onChanged, onBook, onCancel }: Props) {
  const { data, failed } = usePlans();
  const [planKey, setPlanKey] = React.useState<PlanKey | null>(resume?.planKey ?? initialPlan);
  const [vehicleId, setVehicleId] = React.useState<number | "new" | null>(null);
  const [newVehicle, setNewVehicle] = React.useState({ model: "", plate: "" });
  const [size, setSize] = React.useState<"standard" | "large">("standard");
  const [score, setScore] = React.useState(6);
  const [photos, setPhotos] = React.useState<Array<{ file: File; url: string }>>([]);
  const [accepted, setAccepted] = React.useState({ commitment: false, start: false });
  const [subscriptionId, setSubscriptionId] = React.useState<number | null>(resume?.id ?? null);
  const [checkoutId, setCheckoutId] = React.useState<string | null>(null);
  const [step, setStep] = React.useState<"form" | "payment" | "done">(resume ? "payment" : "form");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const top = React.useRef<HTMLElement>(null);

  const free = vehicles.filter((vehicle) => !takenVehicleIds.includes(vehicle.id));
  const chosenVehicle = vehicleId ?? free[0]?.id ?? "new";
  const plan = data?.plans.find((item) => item.key === planKey) ?? null;
  const consents = plan?.consents[size] ?? null;
  const amount = plan ? plan.priceCents + (size === "large" ? plan.surchargeCents ?? 0 : 0) : 0;
  const base = `/api/subscriptions/portal/${encodeURIComponent(card)}`;

  const photoUrls = React.useRef<string[]>([]);
  React.useEffect(() => () => photoUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);
  React.useEffect(() => { if (step !== "form") top.current?.scrollIntoView({ block: "start" }); }, [step]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(explain(failure));
    } finally {
      setBusy(false);
    }
  }

  function addPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].filter((file) => file.type.startsWith("image/"));
    const added = files.slice(0, MAX_PHOTOS - photos.length).map((file) => ({ file, url: URL.createObjectURL(file) }));
    photoUrls.current.push(...added.map((photo) => photo.url));
    setPhotos((current) => [...current, ...added]);
    event.target.value = "";
  }

  // Tout changement de montant demande un nouvel accord : le texte affiché n'est plus le même.
  function choose(change: () => void) {
    change();
    setAccepted({ commitment: false, start: false });
    setError(null);
  }

  const start = () => run(async () => {
    if (!plan) return;
    let target = chosenVehicle;
    if (target === "new") {
      const created = await postJson<{ vehicle: PortalVehicle }>(`/api/client/${encodeURIComponent(card)}/vehicles`, newVehicle);
      target = created.vehicle.id;
      setVehicleId(target);
      onChanged();
    }
    const body = new FormData();
    body.set("planKey", plan.key);
    body.set("vehicleId", String(target));
    body.set("vehicleSize", size);
    body.set("conditionScore", String(score));
    body.set("amountCents", String(amount));
    body.set("acceptCommitment", String(accepted.commitment));
    body.set("acceptImmediateStart", String(accepted.start));
    photos.forEach((photo) => body.append("photos", photo.file));
    const result = await requestJson<{ subscriptionId: number; checkoutId: string }>(`${base}/start`, { method: "POST", body });
    setSubscriptionId(result.subscriptionId);
    setCheckoutId(result.checkoutId);
    setStep("payment");
  });

  const openCard = () => run(async () => {
    setCheckoutId(null);
    setCheckoutId((await postJson<{ checkoutId: string }>(`${base}/${subscriptionId}/card`)).checkoutId);
  });
  const resumed = React.useRef(false);
  React.useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    void openCard();
    // Une reprise rouvre le formulaire de carte une seule fois.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = () => run(async () => {
    try {
      await confirmUntilSettled(() => postJson(`${base}/${subscriptionId}/confirm`));
    } catch (failure) {
      setCheckoutId(null);
      throw failure;
    }
    setStep("done");
    onChanged();
  });

  if (step === "done") {
    return (
      <section className="pane subscribe-done" ref={top}>
        <Check aria-hidden="true" />
        <h1>Votre abonnement est actif</h1>
        <p className="muted">Le premier paiement est passé et votre premier soin est prêt à être réservé. Un e-mail récapitule tout.</p>
        <div className="actions"><button className="btn btn-gold" onClick={onBook} type="button">Réserver mon premier soin</button></div>
      </section>
    );
  }

  if (step === "payment") {
    return (
      <section className="pane subscribe-pay" ref={top}>
        <h1>Votre carte</h1>
        <p className="muted">
          {resume && !plan ? resume.planName : plan?.name}, {euros(resume?.priceCents ?? amount)} {everyLabel(resume?.intervalMonths ?? plan?.intervalMonths ?? 1)}.
          Le premier paiement part maintenant, les suivants à chaque échéance. SumUp garde la carte, pas nous.
        </p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {busy
          ? <p className="muted" role="status"><Loader2 className="spin" /> Vérification auprès de la banque</p>
          : checkoutId
            ? <SumUpCardForm checkoutId={checkoutId} onDone={() => void confirm()} onError={(failure) => { setCheckoutId(null); setError(explain(failure)); }} />
            : (
              <div className="actions">
                <button className="btn btn-gold" onClick={() => void openCard()} type="button">Saisir une carte</button>
                <button className="btn btn-line" onClick={() => void confirm()} type="button">Vérifier le paiement</button>
              </div>
            )}
      </section>
    );
  }

  if (!data) {
    return failed
      ? <p className="form-error" role="alert">Les formules ne s'affichent pas pour le moment. Rechargez la page.</p>
      : <p className="muted" role="status"><Loader2 className="spin" /> Chargement des formules</p>;
  }

  const vehicleReady = chosenVehicle !== "new" || newVehicle.model.trim() !== "";
  const ready = plan && consents && vehicleReady && photos.length > 0 && accepted.commitment && accepted.start;
  return (
    <section className="subscribe" ref={top}>
      <header className="portal-head">
        <h1>Choisir mon abonnement</h1>
        <p className="muted">Un soin compris à chaque échéance, réservé quand vous voulez. Un abonnement couvre une voiture.</p>
      </header>
      <form onSubmit={(event) => { event.preventDefault(); void start(); }}>
        <fieldset className="plan-choices">
          <legend className="sr-only">Formule</legend>
          {data.plans.map((item) => (
            <label className="plan-choice" data-black={item.exclusive || undefined} data-checked={planKey === item.key || undefined} key={item.key}>
              <input checked={planKey === item.key} name="plan" onChange={() => choose(() => setPlanKey(item.key))} type="radio" />
              <span className="plan-choice-head">
                <strong>{item.name}</strong>
                {item.recommended && <small>Conseillée</small>}
              </span>
              <span className="plan-choice-price"><b>{euros(item.priceCents)}</b> {everyLabel(item.intervalMonths)}</span>
              <span className="muted">{item.tagline}</span>
            </label>
          ))}
        </fieldset>

        {plan && (
          <>
            <ul className="plan-features">
              {plan.features.map((feature) => <li key={feature}><Check aria-hidden="true" />{feature}</li>)}
              {plan.renewalDiscountPercent > 0 && <li><Check aria-hidden="true" />{plan.renewalDiscountPercent} % de moins dès la deuxième année</li>}
            </ul>

            <div className="pane">
              <h2>Votre voiture</h2>
              <fieldset className="choices">
                <legend className="sr-only">Voiture concernée</legend>
                {free.map((vehicle) => (
                  <label className="check" key={vehicle.id}>
                    <input checked={chosenVehicle === vehicle.id} name="vehicle" onChange={() => setVehicleId(vehicle.id)} type="radio" />
                    <span>{vehicleName(vehicle)}</span>
                  </label>
                ))}
                <label className="check">
                  <input checked={chosenVehicle === "new"} name="vehicle" onChange={() => setVehicleId("new")} type="radio" />
                  <span>{vehicles.length ? "Une autre voiture" : "Ma voiture"}</span>
                </label>
              </fieldset>
              {chosenVehicle === "new" && (
                <div className="form-pair">
                  <label>Marque et modèle<input maxLength={80} onChange={(event) => setNewVehicle((current) => ({ ...current, model: event.target.value }))} placeholder="Peugeot 308" value={newVehicle.model} /></label>
                  <label>Plaque<input autoCapitalize="characters" maxLength={20} onChange={(event) => setNewVehicle((current) => ({ ...current, plate: event.target.value }))} placeholder="AB-123-CD" value={newVehicle.plate} /></label>
                </div>
              )}
              <fieldset className="choices">
                <legend>Gabarit</legend>
                <label className="check"><input checked={size === "standard"} name="size" onChange={() => choose(() => setSize("standard"))} type="radio" /><span>Citadine, compacte, berline ou break</span></label>
                <label className="check">
                  <input checked={size === "large"} name="size" onChange={() => choose(() => setSize("large"))} type="radio" />
                  <span>SUV, 4x4, monospace ou utilitaire{plan.surchargeCents ? `, ${euros(plan.surchargeCents)} de plus par échéance` : ""}</span>
                </label>
              </fieldset>
              {!consents && <p className="notice">Le tarif de ce gabarit se fixe avec l'atelier. Contactez Bryan Cars pour vous inscrire.</p>}
              <label>
                <span className="range-label">Propreté actuelle <output>{score} sur 10</output></span>
                <input max={10} min={0} onChange={(event) => setScore(Number(event.target.value))} step={1} type="range" value={score} />
                <span className="range-ends"><span>Très sale</span><span>Très propre</span></span>
              </label>
              <div className="photo-field">
                <p><strong>Photos de la voiture</strong> <small>une au minimum, huit au plus</small></p>
                <div className="photo-row">
                  {photos.map((photo) => (
                    <div className="photo" key={photo.url}>
                      <img alt="" src={photo.url} />
                      <button aria-label="Retirer la photo" onClick={() => setPhotos((current) => current.filter((item) => item !== photo))} type="button"><X /></button>
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <label className="photo-add"><ImagePlus aria-hidden="true" />Ajouter<input accept="image/*" aria-label="Ajouter des photos" multiple onChange={addPhotos} type="file" /></label>
                  )}
                </div>
                <p className="muted">Si la voiture demande une remise en état avant le premier soin, vous recevez un devis séparé, à accepter ou non.</p>
              </div>
            </div>

            {consents && (
              <div className="pane">
                <h2>{plan.name}, {euros(amount)} {everyLabel(plan.intervalMonths)}</h2>
                <label className="check"><input checked={accepted.commitment} onChange={(event) => setAccepted((current) => ({ ...current, commitment: event.target.checked }))} type="checkbox" /><span>{consents.commitment}</span></label>
                <label className="check"><input checked={accepted.start} onChange={(event) => setAccepted((current) => ({ ...current, start: event.target.checked }))} type="checkbox" /><span>{consents.immediateStart}</span></label>
                <Link className="link" target="_blank" to="/conditions">Lire les conditions</Link>
                {!data.paymentsReady && <p className="notice">Le paiement en ligne n'est pas encore ouvert. Contactez l'atelier pour vous inscrire.</p>}
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="actions">
                  <button className="btn btn-gold" disabled={!ready || busy || !data.paymentsReady} type="submit">
                    {busy && <Loader2 className="spin" />}S'abonner et payer {euros(amount)}
                  </button>
                  {onCancel && <button className="btn btn-line" disabled={busy} onClick={onCancel} type="button">Annuler</button>}
                </div>
                {!photos.length && <p className="muted">Il manque au moins une photo de la voiture.</p>}
              </div>
            )}
          </>
        )}
      </form>
    </section>
  );
}
