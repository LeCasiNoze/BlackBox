import * as React from "react";
import { useLocation } from "react-router-dom";

import { Hero } from "../site/Hero";
import { BlackEdition, PlanCards, PlansPlaceholder } from "../site/Plans";
import { usePlans } from "../site/usePlans";
import { QuoteForm } from "../site/QuoteForm";
import { Contact, HowItWorks, Reviews, Services } from "../site/Sections";
import { SiteShell, useHashScroll } from "../site/Shell";
import { Work } from "../site/Work";
import { Link } from "react-router-dom";
import { trackLandingEvent } from "../site/api";

export function LandingPage() {
  const { hash, key } = useLocation();
  const { data, failed } = usePlans();
  const black = data?.plans.find((plan) => plan.exclusive);
  useHashScroll(hash, key, Boolean(data) || failed);
  React.useEffect(() => trackLandingEvent("pageview"), []);

  return (
    <SiteShell overHero>
      <Hero />
      <section aria-labelledby="plans-title" className="site-section" id="abonnements">
        <div className="site-wrap">
          <div className="section-head">
            <h2 id="plans-title">Une voiture nette toute l'année</h2>
            <p className="lead">Quatre abonnements, un soin compris à chaque échéance. Les néons montrent les mois où votre voiture passe à l'atelier.</p>
          </div>
          {data ? <PlanCards plans={data.plans} /> : <PlansPlaceholder failed={failed} />}
          <p className="muted plans-note">
            Engagement de 12 mois, une voiture par abonnement. Un supplément s'applique aux grands véhicules.{" "}
            <Link to="/abonnements">Comparer les formules en détail</Link>
          </p>
        </div>
      </section>
      {black && <BlackEdition plan={black} />}
      <HowItWorks data={data} />
      <Work />
      <Services />
      <Reviews />
      <QuoteForm />
      <Contact />
    </SiteShell>
  );
}
