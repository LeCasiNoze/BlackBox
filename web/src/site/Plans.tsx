import * as React from "react";
import { Check } from "lucide-react";

import { euros, everyLabel } from "./api";
import type { Plan } from "./api";
import { useAccountDialog } from "./Shell";
import { YearTubes } from "./YearTubes";

function PlanPrice({ plan }: { plan: Plan }) {
  return <p className="plan-price"><strong>{euros(plan.priceCents)}</strong> {everyLabel(plan.intervalMonths)}</p>;
}

function PlanFeatures({ plan }: { plan: Plan }) {
  return (
    <ul className="plan-features">
      {plan.features.map((feature) => <li key={feature}><Check aria-hidden="true" />{feature}</li>)}
      {plan.renewalDiscountPercent > 0 && (
        <li><Check aria-hidden="true" />{plan.renewalDiscountPercent} % de moins dès la deuxième année</li>
      )}
    </ul>
  );
}

export function PlanCards({ plans }: { plans: Plan[] }) {
  const openAccount = useAccountDialog();
  return (
    <div className="plans">
      {plans.filter((plan) => !plan.exclusive).map((plan) => (
        <article className="plan" data-recommended={plan.recommended || undefined} key={plan.key}>
          {plan.recommended && <p className="plan-flag">La formule que nous conseillons</p>}
          <h3>{plan.name}</h3>
          <p className="muted">{plan.tagline}</p>
          <PlanPrice plan={plan} />
          <YearTubes plan={plan} />
          <PlanFeatures plan={plan} />
          <button className={`btn ${plan.recommended ? "btn-gold" : "btn-line"}`} onClick={() => openAccount({ mode: "signup", plan })} type="button">
            Choisir {plan.name.replace("BC ", "")}
          </button>
        </article>
      ))}
    </div>
  );
}

function tilt(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const stage = event.currentTarget;
  const box = stage.getBoundingClientRect();
  stage.style.setProperty("--px", String((event.clientX - box.left) / box.width - 0.5));
  stage.style.setProperty("--py", String((event.clientY - box.top) / box.height - 0.5));
}

export function BlackEdition({ plan }: { plan: Plan }) {
  const openAccount = useAccountDialog();
  return (
    <section
      aria-labelledby="black-title"
      className="black"
      onPointerLeave={(event) => { event.currentTarget.style.setProperty("--px", "0"); event.currentTarget.style.setProperty("--py", "0"); }}
      onPointerMove={tilt}
    >
      <div className="site-wrap black-grid">
        <div className="black-stage">
          <div aria-hidden="true" className="black-card">
            <span className="black-card-light" />
            <span className="black-card-brand">Bryan Cars</span>
            <span className="black-card-chip" />
            <span className="black-card-name">Black Edition</span>
            <span className="black-card-foot"><b>Membre</b><b>12 soins par an</b></span>
          </div>
        </div>
        <div className="black-copy">
          <h2 id="black-title">{plan.name}</h2>
          <p className="lead">{plan.tagline} Réservé aux voitures que l'on garde longtemps.</p>
          <PlanPrice plan={plan} />
          <YearTubes plan={plan} />
          <PlanFeatures plan={plan} />
          <button className="btn btn-platinum" onClick={() => openAccount({ mode: "signup", plan })} type="button">
            Demander ma Black Edition
          </button>
        </div>
      </div>
    </section>
  );
}

export function PlansPlaceholder({ failed }: { failed: boolean }) {
  return failed ? (
    <p className="plans-failed" role="alert">
      Les formules ne s'affichent pas pour le moment. Rechargez la page, ou écrivez-nous sur WhatsApp.
    </p>
  ) : (
    <div aria-label="Chargement des formules" className="plans" role="status">
      {[0, 1, 2].map((index) => <div className="plan plan-loading" key={index} />)}
    </div>
  );
}
