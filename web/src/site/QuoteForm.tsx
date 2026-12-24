import * as React from "react";
import { Link } from "react-router-dom";
import { ImagePlus, Loader2, X } from "lucide-react";

import { InstallAppButton } from "../components/InstallAppButton";
import { ServicePicker } from "../components/ServicePicker";
import { SERVICE_CATALOG, SERVICE_CATEGORIES } from "../lib/serviceCatalog";
import { postJson, requestJson, trackLandingEvent } from "./api";

const MAX_PHOTOS = 5;
const EMPTY = { firstName: "", lastName: "", email: "", phone: "", vehicleModel: "", quoteDescription: "" };
const STEP_TITLES = ["Votre voiture et vos envies", "Son état aujourd'hui", "Vos coordonnées"];

const ERRORS: Record<string, string> = {
  invalid_email: "Cette adresse e-mail n'est pas valide.",
  invalid_quote_details: "Il manque une prestation ou le modèle de la voiture.",
  photos_required: "Ajoutez au moins une photo nette de la voiture.",
  referral_new_clients_only: "Cette invitation est réservée aux nouveaux clients. Ouvrez plutôt votre espace existant.",
  invalid_referral_code: "Ce lien de parrainage n'est plus valide.",
  quote_already_exists: "Vous avez déjà une demande de devis en cours. Ouvrez votre espace pour la suivre.",
  not_available_for_pro: "Votre compte professionnel n'utilise pas les devis. Ouvrez votre espace pour réserver.",
  too_many_attempts: "Trop d'essais. Réessayez dans 15 minutes.",
};

export function QuoteForm() {
  const [fields, setFields] = React.useState(EMPTY);
  const [services, setServices] = React.useState<string[]>([]);
  const [condition, setCondition] = React.useState(5);
  const [photos, setPhotos] = React.useState<Array<{ file: File; url: string }>>([]);
  const [step, setStep] = React.useState(0);
  const [phase, setPhase] = React.useState<"form" | "code" | "sent">("form");
  const [code, setCode] = React.useState("");
  const [portalUrl, setPortalUrl] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [referral, setReferral] = React.useState<{ code: string; name: string; percent: number } | null>(null);
  const card = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const parrain = new URLSearchParams(window.location.search).get("parrain")?.trim();
    if (!parrain) return;
    requestJson<{ referral: { referrerFirstName: string; discountPercent: number } }>(
      `/api/client/referral/${encodeURIComponent(parrain)}`,
    ).then(
      (json) => setReferral({ code: parrain, name: json.referral.referrerFirstName, percent: json.referral.discountPercent }),
      () => setError("Ce lien de parrainage n'est pas valide. Vous pouvez demander un devis sans remise."),
    );
  }, []);

  const set = (key: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields((current) => ({ ...current, [key]: event.target.value }));

  function goTo(next: number) {
    setError(null);
    setStep(next);
    card.current?.scrollIntoView({ block: "start" });
  }

  function addPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []).slice(0, MAX_PHOTOS - photos.length);
    setPhotos((current) => [...current, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
    event.target.value = "";
  }

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(ERRORS[failure instanceof Error ? failure.message : ""] || fallback);
    } finally {
      setBusy(false);
    }
  }

  const sendRequest = () =>
    run(async () => {
      const payload = new FormData();
      Object.entries(fields).forEach(([key, value]) => payload.append(key, value));
      payload.append("quoteServiceKeys", JSON.stringify(services));
      payload.append("vehicleConditionScore", String(condition));
      if (referral) payload.append("referralCode", referral.code);
      photos.forEach(({ file }) => payload.append("images", file));
      await requestJson("/api/client/signup/request-code", { method: "POST", body: payload });
      setPhase("code");
    }, "La demande n'est pas partie. Vérifiez vos informations et réessayez.");

  const verify = () =>
    run(async () => {
      const json = await postJson<{ portalUrl: string }>("/api/client/signup/verify", { email: fields.email, code });
      setPortalUrl(json.portalUrl);
      setPhase("sent");
    }, "Ce code est faux ou a expiré. Vous pouvez en demander un nouveau.");

  function submitStep(event: React.FormEvent) {
    event.preventDefault();
    if (step === 0) {
      if (services.length === 0) return setError("Choisissez au moins une prestation.");
      trackLandingEvent("click_devis");
      return goTo(1);
    }
    if (step === 1) {
      if (photos.length === 0) return setError("Ajoutez au moins une photo : c'est elle qui permet de fixer un prix juste.");
      return goTo(2);
    }
    void sendRequest();
  }

  return (
    <section aria-labelledby="quote-title" className="site-section quote" id="devis">
      <div className="site-wrap quote-grid">
        <div className="section-head">
          <h2 id="quote-title">Demander un devis</h2>
          <p className="lead">Décrivez votre voiture, ajoutez une photo, et recevez un prix ferme par e-mail. Vous ne payez qu'après l'avoir accepté.</p>
          {phase === "form" && (
            <ol className="quote-progress">
              {STEP_TITLES.map((title, index) => (
                <li aria-current={index === step ? "step" : undefined} data-done={index < step || undefined} key={title}>{title}</li>
              ))}
            </ol>
          )}
        </div>

        <div className="quote-card" ref={card}>
          {referral && <p className="quote-referral">{referral.name} vous invite : {referral.percent} % de remise sur votre premier devis.</p>}

          {phase === "form" && (
            <form onSubmit={submitStep}>
              {step === 0 && (
                <>
                  <label>Modèle de la voiture<input onChange={set("vehicleModel")} placeholder="Peugeot 3008 rouge" required value={fields.vehicleModel} /></label>
                  <ServicePicker catalog={SERVICE_CATALOG} categories={SERVICE_CATEGORIES} onChange={setServices} selectedKeys={services} />
                </>
              )}
              {step === 1 && (
                <>
                  <label>
                    <span className="range-label">Propreté actuelle <output>{condition} sur 10</output></span>
                    <input max="10" min="0" onChange={(event) => setCondition(Number(event.target.value))} type="range" value={condition} />
                    <span className="range-ends"><span>Très sale</span><span>Très propre</span></span>
                  </label>
                  <fieldset>
                    <legend>Photos de la voiture <small>de 1 à {MAX_PHOTOS}</small></legend>
                    <div className="photo-row">
                      {photos.map((photo) => (
                        <span className="photo" key={photo.url}>
                          <img alt="Votre voiture" src={photo.url} />
                          <button aria-label="Retirer la photo" onClick={() => { URL.revokeObjectURL(photo.url); setPhotos((current) => current.filter((item) => item !== photo)); }} type="button"><X /></button>
                        </span>
                      ))}
                      {photos.length < MAX_PHOTOS && (
                        <label className="photo-add"><ImagePlus aria-hidden="true" />Ajouter<input accept="image/*" multiple onChange={addPhotos} type="file" /></label>
                      )}
                    </div>
                  </fieldset>
                  <label>À signaler <small>facultatif</small><textarea onChange={set("quoteDescription")} placeholder="Taches sur les sièges, rayures, odeur…" rows={3} value={fields.quoteDescription} /></label>
                </>
              )}
              {step === 2 && (
                <>
                  <div className="form-pair">
                    <label>Prénom<input autoComplete="given-name" onChange={set("firstName")} required value={fields.firstName} /></label>
                    <label>Nom<input autoComplete="family-name" onChange={set("lastName")} required value={fields.lastName} /></label>
                    <label>E-mail<input autoComplete="email" onChange={set("email")} required type="email" value={fields.email} /></label>
                    <label>Téléphone<input autoComplete="tel" onChange={set("phone")} required type="tel" value={fields.phone} /></label>
                  </div>
                  <dl className="quote-recap">
                    <div><dt>Voiture</dt><dd>{fields.vehicleModel}, {condition} sur 10</dd></div>
                    <div><dt>Prestations</dt><dd>{SERVICE_CATALOG.filter((item) => services.includes(item.key)).map((item) => item.label).join(", ")}</dd></div>
                    <div><dt>Photos</dt><dd>{photos.length}</dd></div>
                  </dl>
                  <label className="check">
                    <input required type="checkbox" />
                    <span>J'accepte les <a href="/conditions" target="_blank">conditions générales</a> et la <a href="/confidentialite" target="_blank">politique de confidentialité</a>.</span>
                  </label>
                </>
              )}
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="actions">
                {step > 0 && <button className="btn btn-line" disabled={busy} onClick={() => goTo(step - 1)} type="button">Retour</button>}
                <button className="btn btn-gold" disabled={busy} type="submit">
                  {busy && <Loader2 className="spin" />}{step === 2 ? "Envoyer ma demande" : "Continuer"}
                </button>
              </div>
            </form>
          )}

          {phase === "code" && (
            <form onSubmit={(event) => { event.preventDefault(); void verify(); }}>
              <h3>Confirmez votre adresse</h3>
              <p className="muted">Un code vient de partir vers <strong>{fields.email}</strong>. Votre demande sera transmise dès qu'il sera validé.</p>
              <label>Code à 6 chiffres<input autoComplete="one-time-code" autoFocus className="code-input" inputMode="numeric" maxLength={6} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} value={code} /></label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="actions">
                <button className="btn btn-gold" disabled={busy || code.length !== 6} type="submit">{busy && <Loader2 className="spin" />}Valider</button>
                <button className="btn btn-line" disabled={busy} onClick={() => void sendRequest()} type="button">Renvoyer un code</button>
              </div>
            </form>
          )}

          {phase === "sent" && (
            <div className="quote-sent">
              <h3>Votre demande est partie</h3>
              <p className="muted">Bryan étudie vos photos. Vous recevrez un e-mail avec votre prix, puis vous choisirez votre rendez-vous depuis votre espace.</p>
              <div className="actions">
                <Link className="btn btn-gold" to={portalUrl}>Ouvrir mon espace</Link>
                <InstallAppButton appName="Bryan Cars" className="btn btn-line" startUrl={portalUrl || "/"} />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
