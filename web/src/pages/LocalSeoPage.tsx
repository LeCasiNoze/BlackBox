import * as React from "react";
import { Link } from "react-router-dom";

import { Contact } from "../site/Sections";
import { SiteShell } from "../site/Shell";
import { Work } from "../site/Work";

const SERVICES = [
  { title: "Intérieur", copy: "Aspiration, plastiques, vitres, sellerie en tissu, cuir ou Alcantara, ciel de toit et traitement des odeurs, selon l'état de l'habitacle." },
  { title: "Extérieur", copy: "Lavage soigné, décontamination de la carrosserie, jantes, pneus, plastiques et protection adaptée à l'usage de la voiture." },
  { title: "Polissage et protection", copy: "Correction légère ou intensive, rénovation des phares, cire, céramique et traitements hydrophobes." },
];

const STEPS = [
  { title: "Vous décrivez la voiture", copy: "Vous choisissez les prestations, vous indiquez l'état et vous ajoutez des photos si vous en avez." },
  { title: "Vous recevez un prix ferme", copy: "Bryan Cars étudie la demande et vous répond avec un montant en euros." },
  { title: "Vous réservez", copy: "Une fois le devis réglé, vous choisissez votre matin ou votre après-midi dans l'agenda." },
];

export function LocalSeoPage() {
  React.useEffect(() => {
    document.title = "Nettoyage voiture à Louhans | Bryan Cars Detailing";
    document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute(
      "content",
      "Nettoyage intérieur et extérieur, polissage et protection automobile à Louhans. Devis personnalisé ou abonnement chez Bryan Cars Detailing.",
    );
  }, []);

  return (
    <SiteShell>
      <div className="site-wrap page-head">
        <h1>Nettoyage voiture et detailing à Louhans</h1>
        <p className="lead">Un entretien intérieur et extérieur pensé pour l'état réel de votre voiture, dans notre atelier de Louhans.</p>
        <div className="actions page-head-actions">
          <Link className="btn btn-gold" to="/#devis">Demander un devis</Link>
          <Link className="btn btn-line" to="/abonnements">Voir les abonnements</Link>
        </div>
      </div>
      <section className="site-wrap">
        <div className="services">
          {SERVICES.map((service) => <div key={service.title}><h2 className="services-title">{service.title}</h2><p className="muted">{service.copy}</p></div>)}
        </div>
      </section>
      <section className="site-section">
        <div className="site-wrap how-grid">
          <div className="section-head">
            <h2>Un prix juste, connu d'avance</h2>
            <p className="lead">Deux voitures du même modèle ne demandent pas le même travail. Les taches, les micro-rayures et la finition attendue changent la durée : c'est pour cela que chaque soin à la carte passe par un devis.</p>
          </div>
          <ol className="steps">{STEPS.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.copy}</p></li>)}</ol>
        </div>
      </section>
      <Work />
      <section className="site-section">
        <div className="site-wrap how-grid">
          <h2>Au cœur de la Bresse bourguignonne</h2>
          <p className="lead">L'atelier accueille les voitures de Louhans, de Châteaurenaud et des communes proches, du mardi au samedi. Voiture du quotidien, préparation avant une vente, peinture ternie ou carrosserie à protéger : la demande commence toujours par quelques photos.</p>
        </div>
      </section>
      <Contact />
    </SiteShell>
  );
}
