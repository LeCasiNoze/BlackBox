import * as React from "react";
import { Check, ImagePlus, Loader2, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { SiteShell } from "../site/Shell";

type SalesForfait = {
  key: string;
  label: string;
  priceCents: number;
  currency: string;
  startingAt?: boolean;
  tagline: string;
  features: string[];
};

type SalesPageData = {
  ok: boolean;
  paymentsReady: boolean;
  partner: { label: string } | null;
  forfaits: SalesForfait[];
};

type ImageDraft = { id: string; file: File; url: string };

function formatMoney(cents: number, currency = "EUR") {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function SalesPrepPage() {
  const { token = "" } = useParams();
  const [data, setData] = React.useState<SalesPageData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [fatalError, setFatalError] = React.useState(false);
  const [selectedKey, setSelectedKey] = React.useState("");
  const [form, setForm] = React.useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    vehicleModel: "",
    vehiclePlate: "",
    vehicleDetails: "",
  });
  const [images, setImages] = React.useState<ImageDraft[]>([]);
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement | null>(null);

  React.useEffect(() => {
    let active = true;
    const endpoint = token
      ? `/api/client/public/partner-sales/${encodeURIComponent(token)}`
      : "/api/client/public/partner-sales";
    void fetch(endpoint)
      .then(async (response) => {
        if (!response.ok) throw new Error("not_found");
        return (await response.json()) as SalesPageData;
      })
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch(() => {
        if (active) setFatalError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const selected = data?.forfaits.find((forfait) => forfait.key === selectedKey) ?? null;

  function chooseForfait(key: string) {
    setSelectedKey(key);
    window.setTimeout(() => formRef.current?.querySelector(".sales-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  function selectImages(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || [])
      .filter((file) => file.type.startsWith("image/"))
      .slice(0, Math.max(0, 8 - images.length));
    setImages((current) => [
      ...current,
      ...files.map((file, index) => ({
        id: `${Date.now()}-${index}-${file.name}`,
        file,
        url: URL.createObjectURL(file),
      })),
    ]);
    event.target.value = "";
  }

  function removeImage(id: string) {
    setImages((current) => {
      const image = current.find((item) => item.id === id);
      if (image) URL.revokeObjectURL(image.url);
      return current.filter((item) => item.id !== id);
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError(null);
    try {
      const payload = new FormData();
      payload.set("forfaitKey", selected.key);
      Object.entries(form).forEach(([key, value]) => payload.set(key, value));
      payload.set("acceptedTerms", String(acceptedTerms));
      images.forEach((image) => payload.append("images", image.file));

      const response = await fetch(
        token
          ? `/api/client/public/partner-sales/${encodeURIComponent(token)}/orders`
          : "/api/client/public/partner-sales/orders",
        { method: "POST", body: payload },
      );
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        if (json.error === "too_many_requests") throw new Error("Trop de tentatives. Réessayez dans une heure.");
        if (json.error === "image_too_large") throw new Error("Une photo est trop lourde (10 Mo maximum).");
        throw new Error("Vérifiez vos coordonnées, le véhicule et ajoutez au moins une photo.");
      }

      if (!json.paymentsReady) {
        window.location.href = json.paymentPath as string;
        return;
      }
      const checkoutResponse = await fetch(json.checkoutPath as string, { method: "POST" });
      const checkout = await checkoutResponse.json().catch(() => ({}));
      if (checkout.ok && checkout.hostedCheckoutUrl) {
        window.location.href = checkout.hostedCheckoutUrl as string;
        return;
      }
      window.location.href = json.paymentPath as string;
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Impossible de préparer le paiement.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <SiteShell><div className="site-wrap page-head"><p className="muted" role="status"><Loader2 className="spin" /> Chargement des forfaits</p></div></SiteShell>;
  }
  if (fatalError || !data) {
    return (
      <SiteShell>
        <div className="site-wrap page-head">
          <h1>Ce lien n'est plus disponible</h1>
          <p className="lead">Contactez Bryan Cars pour obtenir le bon accès.</p>
          <div className="actions page-head-actions"><Link className="btn btn-gold" to="/">Aller à l'accueil</Link></div>
        </div>
      </SiteShell>
    );
  }

  const valid = Boolean(
    selected &&
      form.customerName.trim() &&
      form.customerEmail.includes("@") &&
      form.customerPhone.replace(/\D/g, "").length >= 8 &&
      form.vehicleModel.trim() &&
      images.length > 0 &&
      acceptedTerms,
  );

  return (
    <SiteShell>
      <div className="site-wrap page-head">
        <h1>Préparez votre voiture pour la vente</h1>
        <p className="lead">
          Choisissez la préparation, envoyez quelques photos et réglez en ligne. Bryan Cars vous contacte ensuite pour fixer le rendez-vous.
          {data.partner && ` Vous venez de la part de ${data.partner.label}.`}
        </p>
      </div>
      <form className="site-wrap sales" onSubmit={(event) => void submit(event)} ref={formRef}>
        <fieldset className="sales-choices">
          <legend className="sr-only">Votre préparation</legend>
          {data.forfaits.map((forfait) => (
            <label className="plan" data-checked={selectedKey === forfait.key || undefined} key={forfait.key}>
              <input checked={selectedKey === forfait.key} className="sr-only" name="forfait" onChange={() => chooseForfait(forfait.key)} type="radio" />
              <h2 className="sales-title">{forfait.label}</h2>
              <p className="plan-price">{forfait.startingAt && "à partir de "}<strong>{formatMoney(forfait.priceCents, forfait.currency)}</strong></p>
              <p className="muted">{forfait.tagline}</p>
              <ul className="plan-features">{forfait.features.map((feature) => <li key={feature}><Check aria-hidden="true" />{feature}</li>)}</ul>
            </label>
          ))}
        </fieldset>
        <p className="muted">Les forfaits « à partir de » sont encaissés à leur prix de base. Si l&apos;état de la voiture demande un complément, il vous est proposé à part et reste à accepter.</p>

        {selected && (
          <div className="quote-card sales-form">
            <h2 className="sales-title">{selected.label}, {formatMoney(selected.priceCents)}</h2>
            <p className="muted">Déjà client ? Utilisez la même adresse e-mail.</p>
            <div className="form-pair">
              {([
                ["customerName", "Nom et prénom", "Jeanne Martin", "text", "name"],
                ["customerEmail", "E-mail", "jeanne@email.com", "email", "email"],
                ["customerPhone", "Téléphone", "06 12 34 56 78", "tel", "tel"],
                ["vehicleModel", "Marque et modèle", "Peugeot 3008", "text", "off"],
              ] as const).map(([key, label, placeholder, type, autoComplete]) => (
                <label key={key}>{label}<input autoComplete={autoComplete} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} placeholder={placeholder} required type={type} value={form[key]} /></label>
              ))}
            </div>
            <label>Immatriculation <small>facultatif</small><input onChange={(event) => setForm((current) => ({ ...current, vehiclePlate: event.target.value }))} placeholder="AB-123-CD" value={form.vehiclePlate} /></label>
            <label>État de la voiture <small>facultatif</small><textarea maxLength={600} onChange={(event) => setForm((current) => ({ ...current, vehicleDetails: event.target.value }))} placeholder="Taches sur la banquette, rayures légères côté conducteur" rows={3} value={form.vehicleDetails} /></label>
            <div>
              <p><strong>Photos de la voiture</strong> <small>une au minimum, huit au plus</small></p>
              <div className="photo-row">
                {images.map((image) => (
                  <div className="photo" key={image.id}><img alt="" src={image.url} /><button aria-label="Retirer la photo" onClick={() => removeImage(image.id)} type="button"><X /></button></div>
                ))}
                {images.length < 8 && <label className="photo-add"><ImagePlus aria-hidden="true" />Ajouter<input accept="image/*" aria-label="Ajouter des photos" multiple onChange={selectImages} type="file" /></label>}
              </div>
            </div>
            <label className="check"><input checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} type="checkbox" /><span>J&apos;accepte les <Link target="_blank" to="/conditions">conditions générales</Link> et la <Link target="_blank" to="/confidentialite">politique de confidentialité</Link>.</span></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="actions"><button className="btn btn-gold" disabled={!valid || busy} type="submit">{busy && <Loader2 className="spin" />}Payer {formatMoney(selected.priceCents)}</button></div>
          </div>
        )}
      </form>
    </SiteShell>
  );
}
