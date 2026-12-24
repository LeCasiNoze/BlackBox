import * as React from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";

import { SERVICE_CATALOG } from "../lib/serviceCatalog";
import { GOOGLE_MAPS_URL, WHATSAPP_URL, requestJson } from "./api";
import type { PlansResponse } from "./api";

const STEPS = [
  { title: "Vous choisissez votre formule", copy: "Vous créez votre espace, vous ajoutez votre voiture et quelques photos. Si elle demande d'abord une remise en état, nous vous envoyons un devis avant de commencer." },
  { title: "Vous enregistrez votre carte", copy: "La première échéance est débitée à l'inscription. Elle ouvre tout de suite votre premier soin, que vous réservez quand vous voulez." },
  { title: "Le soin suivant arrive tout seul", copy: "À chaque échéance, votre carte est débitée et un nouveau soin s'ajoute à votre espace. Un rappel vous prévient tant qu'il n'est pas réservé." },
];

export function HowItWorks({ data }: { data: PlansResponse | null }) {
  const example = data?.plans.find((plan) => plan.recommended);
  return (
    <section aria-labelledby="how-title" className="site-section how" id="fonctionnement">
      <div className="site-wrap how-grid">
        <div className="section-head">
          <h2 id="how-title">Une échéance, un soin</h2>
          <p className="lead">Vous payez au début de chaque période, et un soin vous attend. Rien d'autre à calculer.</p>
          {example && (
            <dl className="receipt">
              <div><dt>{example.careLabel}</dt><dd>0 €</dd></div>
              <p>Compris dans votre abonnement. Un soin de plus dans la même période se fait sur devis.</p>
            </dl>
          )}
        </div>
        <ol className="steps">
          {STEPS.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.copy}</p></li>)}
        </ol>
      </div>
    </section>
  );
}

const FAMILIES = [
  { key: "complete", title: "Complet" },
  { key: "exterior", title: "Extérieur" },
  { key: "interior", title: "Intérieur" },
];

export function Services() {
  return (
    <section aria-labelledby="services-title" className="site-section" id="prestations">
      <div className="site-wrap">
        <div className="section-head">
          <h2 id="services-title">À la carte</h2>
          <p className="lead">Sans abonnement, vous choisissez vos prestations et recevez un prix ferme avant de réserver.</p>
        </div>
        <div className="services">
          {FAMILIES.map((family) => (
            <div key={family.key}>
              <h3>{family.title}</h3>
              <ul>
                {SERVICE_CATALOG.filter((item) => item.category === family.key).map((item) => <li key={item.key}>{item.label}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <Link className="btn btn-line" to="/#devis">Composer mon devis</Link>
      </div>
    </section>
  );
}

type Review = { id: number; author: string; rating: number; comment: string; vehicleModel: string | null };

export function Reviews() {
  const [reviews, setReviews] = React.useState<Review[]>([]);
  React.useEffect(() => {
    requestJson<{ reviews: Review[] }>("/api/client/public/reviews").then((json) => setReviews(json.reviews), () => undefined);
  }, []);
  return (
    <section aria-labelledby="reviews-title" className="site-section reviews" id="avis">
      <div className="site-wrap">
        <div className="section-head">
          <h2 id="reviews-title">Ce qu'en disent les clients</h2>
          {reviews.length > 0 && <p className="muted">Avis laissés après un rendez-vous à l'atelier, à partir de 4 étoiles.</p>}
        </div>
        {reviews.length > 0 && (
          <ul className="review-rail" tabIndex={0}>
            {reviews.map((review) => (
              <li key={review.id}>
                <span aria-label={`${review.rating} étoiles sur 5`} className="stars" role="img">
                  {Array.from({ length: review.rating }, (_, index) => <Star aria-hidden="true" fill="currentColor" key={index} />)}
                </span>
                <blockquote>{review.comment}</blockquote>
                <p><strong>{review.author}</strong>{review.vehicleModel ? `, ${review.vehicleModel}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
        <a className="btn btn-line" href={GOOGLE_MAPS_URL} rel="noreferrer" target="_blank">Lire les avis Google</a>
      </div>
    </section>
  );
}

const QUESTIONS = [
  { q: "Suis-je engagé ?", a: "Oui, pour 12 mois. L'abonnement se renouvelle ensuite pour un an, sauf si vous l'arrêtez avant : nous vous écrivons à temps pour y penser." },
  { q: "Puis-je arrêter avant la fin ?", a: "Oui, si vous vendez la voiture ou si vous déménagez : la demande se fait en ligne en quelques clics. Vous avez aussi 14 jours pour changer d'avis après l'inscription." },
  { q: "Et si je veux un deuxième soin dans la même période ?", a: "Il se fait sur devis, comme pour un client sans abonnement. Vous le demandez depuis votre espace." },
  { q: "Que devient un soin que je n'ai pas utilisé ?", a: "Il est reporté une fois, sur la période suivante. Passé ce délai, il est perdu : nos rappels sont là pour l'éviter." },
  { q: "Ma voiture est très sale, est-ce un problème ?", a: "Non. Les photos demandées à l'inscription nous permettent de voir son état. Si elle a besoin d'une remise à niveau, vous recevez un devis à part avant le premier soin." },
  { q: "Et pour un SUV ou un grand véhicule ?", a: "Un supplément s'applique à chaque échéance, car le travail est plus long. Son montant s'affiche avant l'inscription." },
  { q: "Que se passe-t-il si ma carte est refusée ?", a: "Nous réessayons quelques jours plus tard et vous pouvez changer de carte depuis votre espace. Les soins compris reprennent dès que l'échéance est réglée." },
  { q: "Où se passe le soin ?", a: "À l'atelier de Louhans, du mardi au samedi, le matin ou l'après-midi. Vous pouvez déposer la voiture la veille au soir si cela vous arrange." },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="site-section">
      <div className="site-wrap faq">
        <h2 id="faq-title">Bon à savoir avant de s'abonner</h2>
        <div>
          {QUESTIONS.map((item) => (
            <details key={item.q} name="faq"><summary>{item.q}</summary><p>{item.a}</p></details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Contact() {
  return (
    <section aria-labelledby="contact-title" className="site-section contact" id="contact">
      <div className="site-wrap contact-grid">
        <h2 id="contact-title">L'atelier est à Louhans</h2>
        <dl>
          <div><dt>Ouverture</dt><dd>Du mardi au samedi, sur rendez-vous</dd></div>
          <div><dt>Téléphone</dt><dd><a href="tel:+33603125186">06 03 12 51 86</a></dd></div>
          <div><dt>WhatsApp</dt><dd><a href={WHATSAPP_URL} rel="noreferrer" target="_blank">Envoyer un message ou des photos</a></dd></div>
          <div><dt>Adresse</dt><dd><a href={GOOGLE_MAPS_URL} rel="noreferrer" target="_blank">71500 Louhans, voir l'itinéraire</a></dd></div>
        </dl>
      </div>
    </section>
  );
}
