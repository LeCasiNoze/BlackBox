import * as React from "react";
import { useLocation } from "react-router-dom";

import { BlackEdition, PlanCards, PlansPlaceholder } from "../site/Plans";
import { usePlans } from "../site/usePlans";
import { Faq, HowItWorks } from "../site/Sections";
import { SiteShell, useHashScroll } from "../site/Shell";
import { euros, everyLabel, trackLandingEvent } from "../site/api";
import type { Plan } from "../site/api";

const ROWS: Array<{ label: string; value: (plan: Plan) => string }> = [
  { label: "Prix", value: (plan) => `${euros(plan.priceCents)} ${everyLabel(plan.intervalMonths)}` },
  { label: "Soins par an", value: (plan) => String(plan.washesPerYear) },
  { label: "Total sur un an", value: (plan) => euros(plan.priceCents * plan.washesPerYear) },
  { label: "Remise dès la deuxième année", value: (plan) => (plan.renewalDiscountPercent ? `${plan.renewalDiscountPercent} %` : "Non") },
  { label: "Priorité de réservation", value: (plan) => (plan.priorityBooking ? "Oui" : "Non") },
  { label: "Protection hydrophobe", value: (plan) => (plan.benefits.some((item) => item.key === "hydrophobic") ? "Chaque trimestre" : "Non") },
  { label: "Supplément grand véhicule", value: (plan) => (plan.surchargeCents === null ? "Sur demande" : `+ ${euros(plan.surchargeCents)} par échéance`) },
];

export function SubscriptionsPage() {
  const { hash, key } = useLocation();
  const { data, failed } = usePlans();
  const black = data?.plans.find((plan) => plan.exclusive);
  useHashScroll(hash, key, Boolean(data) || failed);
  React.useEffect(() => {
    document.title = "Abonnement nettoyage voiture à Louhans | Bryan Cars Detailing";
    trackLandingEvent("pageview_abonnements");
  }, []);

  return (
    <SiteShell>
      <div className="site-wrap page-head">
        <h1>Quatre abonnements, un même soin du détail</h1>
        <p className="lead">Votre voiture passe à l'atelier au rythme que vous choisissez. Le soin est compris, le créneau se réserve depuis votre espace.</p>
      </div>
      <div className="site-wrap">{data ? <PlanCards plans={data.plans} /> : <PlansPlaceholder failed={failed} />}</div>
      <div className="page-gap" />
      {black && <BlackEdition plan={black} />}
      {data && (
        <section aria-labelledby="compare-title" className="site-section">
          <div className="site-wrap">
            <div className="section-head"><h2 id="compare-title">Côte à côte</h2></div>
            <div className="compare-scroll" tabIndex={0}>
              <table className="compare">
                <thead><tr><td />{data.plans.map((plan) => <th data-recommended={plan.recommended || undefined} key={plan.key} scope="col">{plan.name}</th>)}</tr></thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {data.plans.map((plan) => <td data-recommended={plan.recommended || undefined} key={plan.key}>{row.value(plan)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
      <HowItWorks data={data} />
      <Faq />
    </SiteShell>
  );
}
