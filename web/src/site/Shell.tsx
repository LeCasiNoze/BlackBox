import * as React from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

import { AccountDialog } from "./AccountDialog";
import { GOOGLE_MAPS_URL, WHATSAPP_URL, trackLandingEvent } from "./api";
import type { Plan } from "./api";
import "./site.css";

type AccountRequest = { mode: "signup" | "login"; plan?: Plan };

const AccountContext = React.createContext<(request: AccountRequest) => void>(() => undefined);

export function useAccountDialog() {
  return React.useContext(AccountContext);
}

const NAV = [
  { label: "Abonnements", to: "/abonnements" },
  { label: "Réalisations", to: "/#realisations" },
  { label: "À la carte", to: "/#prestations" },
  { label: "Contact", to: "/#contact" },
];

export function SiteShell({ children, overHero = false }: { children: React.ReactNode; overHero?: boolean }) {
  const [account, setAccount] = React.useState<AccountRequest | null>(null);
  const openAccount = React.useCallback((request: AccountRequest) => {
    if (request.mode === "login") trackLandingEvent("click_login");
    if (request.plan) trackLandingEvent(`click_plan_${request.plan.key}`);
    setAccount(request);
  }, []);

  return (
    <AccountContext.Provider value={openAccount}>
      <div className="site">
        <a className="site-skip" href="#contenu">Aller au contenu</a>
        <SiteHeader overHero={overHero} />
        <main id="contenu">{children}</main>
        <SiteFooter />
        {account && <AccountDialog mode={account.mode} onClose={() => setAccount(null)} plan={account.plan} />}
      </div>
    </AccountContext.Provider>
  );
}

function SiteHeader({ overHero }: { overHero: boolean }) {
  const openAccount = useAccountDialog();
  const [open, setOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="site-header" data-solid={!overHero || scrolled || open || undefined}>
      <div className="site-wrap site-header-row">
        <Link aria-label="Bryan Cars Detailing, accueil" className="site-brand" to="/">
          <img alt="" height="44" src="/brand/bc-mark.webp" width="44" />
          <span>Bryan Cars<small>Detailing, Louhans</small></span>
        </Link>
        <nav aria-label="Navigation principale" className="site-nav" data-open={open || undefined}>
          {NAV.map((item) => (
            <Link key={item.to} onClick={() => setOpen(false)} to={item.to}>{item.label}</Link>
          ))}
          <button className="site-nav-account" onClick={() => { setOpen(false); openAccount({ mode: "login" }); }} type="button">
            Mon espace
          </button>
        </nav>
        <Link className="btn btn-gold btn-small site-header-cta" to="/#devis"><span className="wide-only">Demander un devis</span><span className="narrow-only">Devis</span></Link>
        <button
          aria-expanded={open}
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          className="site-burger"
          onClick={() => setOpen(!open)}
          type="button"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-wrap site-footer-grid">
        <div className="site-footer-brand">
          <img alt="Bryan Cars Detailing" height="72" loading="lazy" src="/brand/bc-mark.webp" width="72" />
          <p>Atelier de detailing automobile à Louhans, en Saône-et-Loire.</p>
        </div>
        <nav aria-label="Prestations">
          <h2>L'atelier</h2>
          <Link to="/abonnements">Abonnements</Link>
          <Link to="/nettoyage-voiture-louhans">Nettoyage voiture à Louhans</Link>
          <Link to="/preparation-vente">Préparation avant vente</Link>
          <Link to="/#devis">Demander un devis</Link>
        </nav>
        <nav aria-label="Nous joindre">
          <h2>Nous joindre</h2>
          <a href={WHATSAPP_URL} rel="noreferrer" target="_blank">WhatsApp</a>
          <a href="tel:+33603125186">06 03 12 51 86</a>
          <a href={GOOGLE_MAPS_URL} rel="noreferrer" target="_blank">Itinéraire</a>
        </nav>
        <nav aria-label="Informations légales">
          <h2>Informations</h2>
          <Link to="/conditions">Conditions générales</Link>
          <Link to="/confidentialite">Confidentialité</Link>
          <Link to="/cookies">Cookies</Link>
          <Link to="/mentions-legales">Mentions légales</Link>
          <Link className="site-footer-cancel" to="/resiliation">Résilier un abonnement</Link>
        </nav>
      </div>
      <p className="site-wrap site-copyright">© {new Date().getFullYear()} Bryan Cars Detailing</p>
    </footer>
  );
}

/** Les ancres (/#devis) doivent aussi marcher en arrivant d'une autre page. */
export function useHashScroll(hash: string, navigationKey: string, ready: boolean) {
  React.useEffect(() => {
    if (!ready) return;
    if (!hash) return window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, navigationKey, ready]);
}
