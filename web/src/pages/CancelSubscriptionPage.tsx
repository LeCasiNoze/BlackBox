import * as React from "react";

import { SiteShell } from "../site/Shell";
import { ManageSubscriptions } from "../subscription/ManageSubscriptions";

export function CancelSubscriptionPage() {
  React.useEffect(() => { document.title = "Résilier un abonnement | Bryan Cars Detailing"; }, []);
  return (
    <SiteShell>
      <div className="site-wrap page-head">
        <h1>Résilier ou changer d'avis</h1>
        <p className="lead">Tout se fait ici, sans appeler. Vous recevez une confirmation par e-mail.</p>
      </div>
      <div className="site-wrap page-narrow"><ManageSubscriptions initialAction="cancel" /></div>
    </SiteShell>
  );
}
