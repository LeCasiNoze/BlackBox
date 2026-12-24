import * as React from "react";
import { Loader2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { formatUnixDateTimeFR } from "../lib/portal";
import { TERMS_ACCEPTANCE_LABEL, TERMS_SECTIONS, TERMS_UPDATED_LABEL } from "../lib/terms";
import { PortalLogin } from "../portal/PortalLogin";
import { SiteShell } from "../site/Shell";
import { postJson, requestJson } from "../site/api";

type TermsResponse = { client: { termsAcceptedAt: number | null } };

export function ClientTermsPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [client, setClient] = React.useState<TermsResponse["client"] | null>(null);
  const [accepted, setAccepted] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = React.useState(false);
  const base = `/api/client/${encodeURIComponent(slug)}`;

  React.useEffect(() => {
    document.title = "Conditions générales | Bryan Cars Detailing";
    requestJson<TermsResponse>(base).then(
      (json) => setClient(json.client),
      (failure: Error) => {
        if (failure.message === "login_required") setNeedsLogin(true);
        else setError("Votre espace n'a pas été retrouvé. Les conditions restent lisibles ci-dessous.");
      },
    );
  }, [base]);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setClient((await postJson<TermsResponse>(`${base}/terms/accept`)).client);
    } catch {
      setError("Votre accord n'a pas pu être enregistré. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  if (needsLogin) return <PortalLogin />;

  return (
    <SiteShell>
      <div className="site-wrap page-head">
        <h1>Conditions générales</h1>
        <p className="lead">Version du {TERMS_UPDATED_LABEL}.</p>
      </div>
      <div className="site-wrap legal">
        <nav aria-label="Navigation"><Link to={`/card/${encodeURIComponent(slug)}`}>Retour à mon espace</Link></nav>
        <div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {client?.termsAcceptedAt && <p className="notice">Vous avez accepté les conditions le {formatUnixDateTimeFR(client.termsAcceptedAt)}.</p>}
          {client && !client.termsAcceptedAt && (
            <form className="manage-item" onSubmit={(event) => void accept(event)}>
              <label className="check"><input checked={accepted} onChange={(event) => setAccepted(event.target.checked)} required type="checkbox" /><span>{TERMS_ACCEPTANCE_LABEL}</span></label>
              <button className="btn btn-gold" disabled={busy || !accepted} type="submit">{busy && <Loader2 className="spin" />}Accepter</button>
            </form>
          )}
          {TERMS_SECTIONS.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
        </div>
      </div>
    </SiteShell>
  );
}
