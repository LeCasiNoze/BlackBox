import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, X } from "lucide-react";

import { MediaDialog } from "../components/MediaDialog";
import { euros, everyLabel, postJson, requestJson, trackLandingEvent } from "./api";
import type { Plan } from "./api";

type Mode = "signup" | "login";

function portalTarget(portalUrl: string, plan?: Plan) {
  return plan ? `${portalUrl}?view=subscription&plan=${plan.key}` : portalUrl;
}

export function AccountDialog({ mode: initialMode, plan, onClose }: { mode: Mode; plan?: Plan; onClose: () => void }) {
  const navigate = useNavigate();
  const [mode, setMode] = React.useState<Mode>(initialMode);
  const [step, setStep] = React.useState<"form" | "code">("form");
  const [fields, setFields] = React.useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (key: keyof typeof fields) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setFields((current) => ({ ...current, [key]: event.target.value }));

  async function run(action: () => Promise<void>, message: (reason: string) => string) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(message(failure instanceof Error ? failure.message : ""));
    } finally {
      setBusy(false);
    }
  }

  const findPortal = () =>
    run(async () => {
      const { portalUrl } = await postJson<{ portalUrl: string }>("/api/client/public/find-portal", { email: fields.email });
      navigate(portalTarget(portalUrl, plan));
    }, () => "Aucun espace n'existe avec cette adresse. Vérifiez-la ou créez votre espace.");

  const requestCode = () =>
    run(async () => {
      const payload = new FormData();
      Object.entries(fields).forEach(([key, value]) => payload.append(key, value));
      const referral = new URLSearchParams(window.location.search).get("parrain")?.trim();
      if (referral) payload.append("referralCode", referral);
      await requestJson("/api/client/signup/request-code", { method: "POST", body: payload });
      trackLandingEvent("submit_account");
      setStep("code");
    }, (reason) =>
      reason === "referral_new_clients_only"
        ? "Cette invitation est réservée aux nouveaux clients. Ouvrez plutôt votre espace existant."
        : reason === "invalid_email"
          ? "Cette adresse e-mail n'est pas valide."
          : "Le code n'a pas pu être envoyé. Réessayez dans un instant.");

  const verifyCode = () =>
    run(async () => {
      const { portalUrl } = await postJson<{ portalUrl: string }>("/api/client/signup/verify", { email: fields.email, code });
      navigate(portalTarget(portalUrl, plan));
    }, () => "Ce code est faux ou a expiré. Vous pouvez en demander un nouveau.");

  const title = step === "code" ? "Entrez votre code" : mode === "signup" ? "Créer mon espace" : "Ouvrir mon espace";

  return (
    <MediaDialog className="site-dialog" label={title} onClose={onClose}>
      <div className="site-dialog-panel">
        <header>
          <h2>{title}</h2>
          <button aria-label="Fermer" className="icon-btn" onClick={onClose} type="button"><X /></button>
        </header>

        {plan && (
          <p className="site-dialog-plan">
            <strong>{plan.name}</strong>
            <span>{euros(plan.priceCents)} {everyLabel(plan.intervalMonths)}</span>
          </p>
        )}

        {step === "form" ? (
          <form onSubmit={(event) => { event.preventDefault(); void (mode === "signup" ? requestCode() : findPortal()); }}>
            <p className="muted">
              {mode === "login"
                ? "Entrez l'adresse e-mail de votre compte."
                : plan
                  ? "Votre espace d'abord, puis votre voiture et votre carte. Rien n'est débité avant votre accord."
                  : "Vous y retrouverez vos rendez-vous, vos factures et vos devis."}
            </p>
            {mode === "signup" && (
              <div className="form-pair">
                <label>Prénom<input autoComplete="given-name" onChange={set("firstName")} required value={fields.firstName} /></label>
                <label>Nom<input autoComplete="family-name" onChange={set("lastName")} required value={fields.lastName} /></label>
              </div>
            )}
            <label>E-mail<input autoComplete="email" onChange={set("email")} required type="email" value={fields.email} /></label>
            {mode === "signup" && (
              <>
                <label>Téléphone <small>facultatif</small><input autoComplete="tel" onChange={set("phone")} type="tel" value={fields.phone} /></label>
                <label className="check">
                  <input required type="checkbox" />
                  <span>J'accepte les <a href="/conditions" target="_blank">conditions générales</a> et la <a href="/confidentialite" target="_blank">politique de confidentialité</a>.</span>
                </label>
              </>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-gold" disabled={busy} type="submit">
              {busy && <Loader2 className="spin" />}
              {mode === "signup" ? "Recevoir mon code" : "Ouvrir mon espace"}
            </button>
            <button className="link" onClick={() => { setError(null); setMode(mode === "signup" ? "login" : "signup"); }} type="button">
              {mode === "signup" ? "J'ai déjà un espace" : "Je n'ai pas encore d'espace"}
            </button>
          </form>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); void verifyCode(); }}>
            <p className="muted">Nous l'avons envoyé à <strong>{fields.email}</strong>. Pensez à regarder les indésirables.</p>
            <label>
              Code à 6 chiffres
              <input
                autoComplete="one-time-code"
                autoFocus
                className="code-input"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                value={code}
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-gold" disabled={busy || code.length !== 6} type="submit">
              {busy && <Loader2 className="spin" />}Valider et continuer
            </button>
            <button className="link" disabled={busy} onClick={() => void requestCode()} type="button">Renvoyer un code</button>
          </form>
        )}
      </div>
    </MediaDialog>
  );
}
