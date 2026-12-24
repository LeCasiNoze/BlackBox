import * as React from "react";
import { Loader2 } from "lucide-react";

type MountedCard = { unmount: () => void };
declare global {
  interface Window {
    SumUpCard?: {
      mount: (options: {
        id: string;
        checkoutId: string;
        locale: string;
        onResponse: (type: string) => void;
      }) => MountedCard;
    };
  }
}

const SDK = "https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js";
let loading: Promise<void> | null = null;

function loadSdk() {
  if (window.SumUpCard) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("sumup_checkout_failed"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Le formulaire appartient à SumUp : le numéro de carte ne passe jamais par nos serveurs. */
export function SumUpCardForm({ checkoutId, onDone, onError }: {
  checkoutId: string;
  onDone: () => void;
  onError: (error: Error) => void;
}) {
  const id = `sumup-${React.useId().replace(/\W/g, "")}`;
  const [ready, setReady] = React.useState(false);
  const callbacks = React.useRef({ onDone, onError });
  React.useEffect(() => {
    callbacks.current = { onDone, onError };
  });

  React.useEffect(() => {
    let card: MountedCard | undefined;
    let cancelled = false;
    loadSdk().then(
      () => {
        if (cancelled) return;
        card = window.SumUpCard?.mount({
          id,
          checkoutId,
          locale: "fr-FR",
          // Le serveur interroge SumUp dans tous les cas : ce retour ne fait que déclencher la vérification.
          onResponse: (type) => {
            if (["success", "error", "fail"].includes(type)) callbacks.current.onDone();
          },
        });
        setReady(true);
      },
      (error: Error) => {
        if (!cancelled) callbacks.current.onError(error);
      },
    );
    return () => {
      cancelled = true;
      card?.unmount();
    };
  }, [checkoutId, id]);

  return (
    <div className="card-form">
      {!ready && <p className="muted" role="status"><Loader2 className="spin" /> Ouverture du paiement sécurisé</p>}
      <div id={id} />
    </div>
  );
}

const PENDING = ["card_pending", "payment_pending"];

/** La banque peut mettre quelques secondes à répondre : on redemande tant que c'est en cours. */
export async function confirmUntilSettled<T>(confirm: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await confirm();
    } catch (failure) {
      const pending = failure instanceof Error && PENDING.includes(failure.message);
      if (!pending || attempt >= 14) throw failure;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}
