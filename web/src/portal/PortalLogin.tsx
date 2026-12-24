import { LoginForm } from "../site/LoginForm";
import { SiteShell } from "../site/Shell";

/** Remplace une page de l'espace client tant que l'appareil n'est pas connecté. */
export function PortalLogin() {
  function open(portalUrl: string) {
    // Un lien d'e-mail vise une page précise : on y reste, dans l'espace du
    // compte qui vient de s'identifier. Le rechargement complet relance tous
    // les chargements refusés avant la connexion.
    const { pathname, search } = window.location;
    const rest = pathname.split("/").slice(3).join("/");
    window.location.replace(`${portalUrl}${rest ? `/${rest}` : ""}${search}`);
  }

  return (
    <SiteShell>
      <div className="site-wrap portal-login">
        <div className="site-dialog-panel">
          <header><h1>Ouvrir mon espace</h1></header>
          <LoginForm onOpen={open} />
          <p className="muted">Plus accès à cette adresse e-mail ? Appelez l'atelier, nous la mettrons à jour.</p>
        </div>
      </div>
    </SiteShell>
  );
}
