import * as React from "react";
import { Loader2 } from "lucide-react";

import { postJson } from "./api";

const ERRORS: Record<string, string> = {
  invalid_or_expired_code: "Ce code est faux ou a expiré. Vous pouvez en demander un nouveau.",
  too_many_attempts: "Trop d'essais. Réessayez dans 15 minutes.",
};

/** Connexion à l'espace client par un code reçu par e-mail. */
export function LoginForm({ onOpen }: { onOpen: (portalUrl: string) => void }) {
  const [email, setEmail] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(ERRORS[failure instanceof Error ? failure.message : ""] || "La connexion n'a pas abouti. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  const send = () => run(async () => {
    await postJson("/api/client/session/request", { email });
    setCode("");
    setSent(true);
  });
  const verify = () => run(async () => {
    const { portalUrl } = await postJson<{ portalUrl: string }>("/api/client/session/verify", { email, code });
    onOpen(portalUrl);
  });

  return (
    <form onSubmit={(event) => { event.preventDefault(); void (sent ? verify() : send()); }}>
      <p className="muted">
        {sent
          ? <>Si un espace existe avec <strong>{email}</strong>, un code vient d'y être envoyé. Il est valable 15 minutes. Pensez à regarder les indésirables.</>
          : "Entrez l'adresse e-mail de votre compte. Nous vous envoyons un code, et cet appareil reste ensuite connecté."}
      </p>
      {sent ? (
        <label>
          Code à 6 chiffres
          <input
            autoComplete="one-time-code"
            autoFocus
            className="code-input"
            inputMode="numeric"
            key="code"
            maxLength={6}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            value={code}
          />
        </label>
      ) : (
        <label>E-mail<input autoComplete="email" key="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-gold" disabled={busy || (sent && code.length !== 6)} type="submit">
        {busy && <Loader2 className="spin" />}{sent ? "Ouvrir mon espace" : "Recevoir mon code"}
      </button>
      {sent && (
        <>
          <button className="link" disabled={busy} onClick={() => void send()} type="button">Renvoyer un code</button>
          <button className="link" disabled={busy} onClick={() => { setError(null); setSent(false); }} type="button">Changer d'adresse e-mail</button>
        </>
      )}
    </form>
  );
}
