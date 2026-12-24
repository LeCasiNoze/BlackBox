import * as React from "react";
import { Link } from "react-router-dom";

/** La photo est peinte deux fois : sombre, puis éclairée seulement sous la lampe. */
export function Hero() {
  const ref = React.useRef<HTMLElement>(null);

  function follow(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    ref.current.dataset.held = "";
    ref.current.style.setProperty("--lamp", `${Math.min(96, Math.max(46, x))}%`);
  }

  return (
    <section className="hero" onPointerMove={follow} ref={ref}>
      <div aria-hidden="true" className="hero-photo">
        <picture>
          <source media="(max-width: 767px)" srcSet="/brand/atelier-mobile.webp" />
          <img alt="" fetchPriority="high" src="/brand/atelier.webp" />
        </picture>
        <picture className="hero-lit">
          <source media="(max-width: 767px)" srcSet="/brand/atelier-mobile.webp" />
          <img alt="" src="/brand/atelier.webp" />
        </picture>
      </div>
      <div className="site-wrap hero-copy">
        <h1>L'exigence jusque dans les moindres détails</h1>
        <p className="lead">
          Nettoyage, rénovation et protection haut de gamme, dans notre atelier de Louhans. Une fois, ou toute l'année.
        </p>
        <div className="actions">
          <Link className="btn btn-gold" to="/#abonnements">Voir les abonnements</Link>
          <Link className="btn btn-line" to="/#devis">Demander un devis</Link>
        </div>
      </div>
    </section>
  );
}
