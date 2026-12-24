const {
  actionButtons,
  adminInboxEmail,
  basePortalUrl,
  brandEmailShell,
  clientPortalUrl,
  fallbackClientName,
  formatDateFr,
  formatEuros,
  infoRows,
  metricRows,
  panelCard,
  pushAdmin,
  pushClient,
  sendBrevoEmail,
} = require("../email");
const { WITHDRAWAL_DAYS, getSubscriptionPlan } = require("../config/subscriptionPlans");
const { addDays } = require("./parisDate");

const planName = (subscription) =>
  getSubscriptionPlan(subscription.plan_key)?.name || "Abonnement Bryan Cars";

const subscriptionUrl = (client) => {
  const base = clientPortalUrl(client);
  return base ? `${base}?view=subscription` : "";
};

async function sendClientMail(client, { subject, eyebrow, title, subtitle, metrics, rows, note, button, push = true }) {
  if (push) pushClient(client, { title: subject, body: subtitle });
  if (!client?.email) return false;
  const action = button || { label: "Voir mon abonnement", href: subscriptionUrl(client) };
  const lines = (rows || []).filter((row) => row?.value);
  return sendBrevoEmail({
    to: [{ email: client.email, name: fallbackClientName(client) }],
    subject: `[Bryan Cars] ${subject}`,
    text: [title, subtitle, ...lines.map((row) => `${row.label} : ${row.value}`), note, action.href]
      .filter(Boolean)
      .join("\n"),
    html: brandEmailShell({
      eyebrow,
      title,
      subtitle,
      bodyHtml: `
        ${metricRows(metrics || [])}
        ${panelCard({
          title: "Votre abonnement",
          description: note || "",
          bodyHtml: `${infoRows(lines)}${actionButtons([action])}`,
        })}
      `,
    }),
  });
}

async function sendAdminMail(client, { subject, title, subtitle, rows = [] }) {
  pushAdmin({ title, body: subtitle, url: "/admin/abonnements" });
  const inbox = adminInboxEmail();
  if (!inbox) return false;
  const lines = [
    { label: "Client", value: fallbackClientName(client) },
    { label: "E-mail", value: client.email },
    { label: "Téléphone", value: client.phone },
    ...rows,
  ].filter((row) => row.value);
  return sendBrevoEmail({
    to: [{ email: inbox, name: "Bryan Cars" }],
    subject: `[Abonnements] ${subject}`,
    text: [title, subtitle, ...lines.map((row) => `${row.label} : ${row.value}`)].join("\n"),
    html: brandEmailShell({
      eyebrow: "Abonnements",
      title,
      subtitle,
      bodyHtml: panelCard({
        title: "Détails",
        bodyHtml: `${infoRows(lines)}${actionButtons([
          { label: "Ouvrir les abonnements", href: `${basePortalUrl()}/admin/abonnements` },
        ])}`,
      }),
    }),
  });
}

function sendSubscriptionStarted({ client, subscription, payment }) {
  const name = planName(subscription);
  return Promise.allSettled([
    sendClientMail(client, {
      subject: `Bienvenue dans ${name}`,
      eyebrow: "Abonnement actif",
      title: `${name} est actif`,
      subtitle: "Votre premier soin est disponible : choisissez votre créneau dès maintenant.",
      metrics: [{ label: "Premier paiement", value: formatEuros(payment.amount_cents) }],
      rows: [
        { label: "Véhicule", value: subscription.vehicle_label },
        { label: "Prochain prélèvement", value: formatDateFr(addDays(payment.period_end, 1)) },
        { label: "Engagement jusqu'au", value: formatDateFr(subscription.commitment_end) },
        {
          label: "Droit de rétractation jusqu'au",
          value: formatDateFr(addDays(subscription.started_on, WITHDRAWAL_DAYS)),
        },
      ],
      note:
        "Le montant est prélevé automatiquement à chaque échéance, que le soin soit réservé ou non. " +
        "Un soin non utilisé est reporté une fois sur la période suivante.",
    }),
    sendAdminMail(client, {
      subject: `Nouvel abonné ${name}`,
      title: `Nouvel abonné : ${name}`,
      subtitle: `${fallbackClientName(client)} vient de s'abonner.`,
      rows: [
        { label: "Véhicule", value: subscription.vehicle_label },
        { label: "Gabarit", value: subscription.vehicle_size === "large" ? "SUV / utilitaire" : "Standard" },
        { label: "Montant", value: formatEuros(payment.amount_cents) },
        {
          label: "État déclaré",
          value: subscription.condition_score === null ? null : `${subscription.condition_score} / 10`,
        },
      ],
    }),
  ]);
}

function sendSubscriptionCharged({ client, subscription, payment }) {
  return sendClientMail(client, {
    subject: "Paiement de votre abonnement reçu",
    eyebrow: "Paiement reçu",
    title: "Un nouveau soin vous attend",
    subtitle: `${planName(subscription)} : votre soin est disponible, il ne reste qu'à choisir la date.`,
    metrics: [{ label: "Montant prélevé", value: formatEuros(payment.amount_cents) }],
    rows: [
      {
        label: "Période",
        value: `du ${formatDateFr(payment.period_start)} au ${formatDateFr(payment.period_end)}`,
      },
    ],
  });
}

function sendSubscriptionPaymentFailed({ client, subscription, payment, exhausted }) {
  const next = payment.next_attempt_on
    ? `Nouvelle tentative le ${formatDateFr(payment.next_attempt_on)}.`
    : "Aucune nouvelle tentative n'aura lieu sans votre accord.";
  const jobs = [
    sendClientMail(client, {
      subject: "Votre paiement n'est pas passé",
      eyebrow: "Action nécessaire",
      title: "Votre carte a été refusée",
      subtitle: "Mettez votre carte à jour pour retrouver vos soins inclus.",
      metrics: [{ label: "Montant à régler", value: formatEuros(payment.amount_cents) }],
      rows: [{ label: "Suite", value: next }],
      button: { label: "Mettre ma carte à jour", href: subscriptionUrl(client) },
    }),
  ];
  if (exhausted || payment.attempts === 1) {
    jobs.push(
      sendAdminMail(client, {
        subject: exhausted ? "Abonnement impayé" : "Carte refusée",
        title: exhausted ? "Un abonnement reste impayé" : "La carte d'un abonné a été refusée",
        subtitle: exhausted
          ? "Toutes les tentatives de prélèvement ont échoué."
          : `Le client est prévenu et ses soins sont suspendus. ${next}`,
        rows: [
          { label: "Formule", value: planName(subscription) },
          { label: "Montant dû", value: formatEuros(payment.amount_cents) },
        ],
      }),
    );
  }
  return Promise.allSettled(jobs);
}

function sendPaymentStuck({ client, subscription, payment }) {
  return sendAdminMail(client, {
    subject: "Paiement à vérifier",
    title: "SumUp n'a pas confirmé un paiement",
    subtitle: "Vérifiez dans SumUp si ce paiement est passé. Aucun nouveau débit n'est lancé en attendant.",
    rows: [
      { label: "Formule", value: planName(subscription) },
      { label: "Montant", value: formatEuros(payment.amount_cents) },
      { label: "Référence", value: payment.checkout_reference },
    ],
  });
}

const CANCEL_REASONS = {
  vehicle_sold: "Vente du véhicule",
  moving: "Déménagement",
  other: "Autre motif légitime",
};

function sendCancellationRequested({ client, subscription }) {
  const reason = CANCEL_REASONS[subscription.cancel_reason];
  return Promise.allSettled([
    sendClientMail(client, {
      subject: "Votre demande de résiliation",
      eyebrow: "Résiliation",
      title: "Votre demande est enregistrée",
      subtitle: reason
        ? "Bryan Cars étudie votre motif. Aucun prélèvement n'aura lieu en attendant."
        : `Votre abonnement prendra fin le ${formatDateFr(subscription.end_on)}.`,
      rows: [
        { label: "Formule", value: planName(subscription) },
        { label: "Motif", value: reason },
        { label: "Fin prévue", value: subscription.end_on ? formatDateFr(subscription.end_on) : null },
      ],
      note: "Les soins déjà payés restent utilisables jusqu'à leur date limite.",
    }),
    sendAdminMail(client, {
      subject: reason ? "Résiliation à étudier" : "Résiliation programmée",
      title: reason ? "Une résiliation attend votre réponse" : "Résiliation à la fin de l'engagement",
      subtitle: reason || `Fin prévue le ${formatDateFr(subscription.end_on)}.`,
      rows: [
        { label: "Formule", value: planName(subscription) },
        { label: "Message", value: subscription.cancel_comment },
      ],
    }),
  ]);
}

function sendCancellationResolved({ client, subscription, accepted }) {
  return sendClientMail(client, {
    subject: accepted ? "Résiliation acceptée" : "Réponse à votre demande de résiliation",
    eyebrow: "Résiliation",
    title: `Fin de l'abonnement le ${formatDateFr(subscription.end_on)}`,
    subtitle: accepted
      ? "Votre motif est accepté : aucun autre prélèvement n'aura lieu."
      : "Votre motif ne permet pas une fin anticipée. L'abonnement s'arrêtera à la fin de l'engagement.",
    rows: [{ label: "Formule", value: planName(subscription) }],
  });
}

function sendWithdrawal({ client, subscription, refundCents }) {
  return Promise.allSettled([
    sendClientMail(client, {
      subject: "Votre rétractation est enregistrée",
      eyebrow: "Rétractation",
      title: "Votre abonnement est annulé",
      subtitle: refundCents
        ? "Vous serez remboursé sur la carte utilisée, sous 14 jours au plus tard."
        : "Le soin de la période ayant déjà été réalisé, aucun remboursement n'est dû.",
      metrics: refundCents ? [{ label: "Remboursement", value: formatEuros(refundCents) }] : [],
      rows: [{ label: "Formule", value: planName(subscription) }],
    }),
    sendAdminMail(client, {
      subject: "Rétractation",
      title: refundCents ? "Remboursement à faire sous 14 jours" : "Rétractation sans remboursement",
      subtitle: refundCents
        ? "Faites le remboursement depuis SumUp, puis marquez-le comme fait dans l'admin."
        : "Le soin de la période a déjà été réalisé.",
      rows: [
        { label: "Formule", value: planName(subscription) },
        { label: "Montant à rembourser", value: refundCents ? formatEuros(refundCents) : null },
      ],
    }),
  ]);
}

function sendWashReminder({ client, wash, monthLabel, lastCall }) {
  return sendClientMail(client, {
    subject: lastCall ? "Votre soin arrive à sa date limite" : `Votre soin de ${monthLabel} vous attend`,
    eyebrow: "Soin inclus",
    title: lastCall ? "Dernière chance d'en profiter" : `Votre soin de ${monthLabel} vous attend`,
    subtitle: lastCall
      ? `Il est à utiliser au plus tard le ${formatDateFr(wash.expires_on)}.`
      : "Il est déjà payé par votre abonnement. Choisissez simplement votre créneau.",
    rows: [
      { label: "Véhicule", value: wash.vehicle_label },
      { label: "À utiliser avant le", value: formatDateFr(wash.expires_on) },
    ],
    button: { label: "Choisir mon créneau", href: subscriptionUrl(client) },
  });
}

function sendRenewalNotice({ client, subscription, priceCents }) {
  const plan = getSubscriptionPlan(subscription.plan_key);
  return sendClientMail(client, {
    subject: "Votre abonnement va être reconduit",
    eyebrow: "Reconduction",
    title: `Reconduction le ${formatDateFr(addDays(subscription.commitment_end, 1))}`,
    subtitle: "Sans action de votre part, votre abonnement repart pour douze mois.",
    metrics: [{ label: "Nouveau montant par échéance", value: formatEuros(priceCents) }],
    rows: [
      { label: "Formule", value: planName(subscription) },
      {
        label: "Remise de fidélité",
        value: plan?.renewalDiscountPercent ? `${plan.renewalDiscountPercent} %` : null,
      },
    ],
    note: `Vous pouvez refuser la reconduction en ligne jusqu'au ${formatDateFr(subscription.commitment_end)} inclus.`,
    button: { label: "Gérer mon abonnement", href: subscriptionUrl(client) },
    // Retente jusqu'a l'envoi de l'e-mail : une notification partirait en boucle.
    push: false,
  });
}

async function sendAccessCode({ client, code, purpose = "subscription" }) {
  return sendBrevoEmail({
    to: [{ email: client.email, name: fallbackClientName(client) }],
    subject: "[Bryan Cars] Votre code de sécurité",
    text: `Votre code de sécurité est ${code}. Il est valable 15 minutes.`,
    html: brandEmailShell({
      eyebrow: "Sécurité",
      title: "Votre code de sécurité",
      subtitle: `Saisissez ce code pour ${
        purpose === "portal" ? "ouvrir votre espace client" : "gérer votre abonnement"
      }. Il est valable 15 minutes.`,
      bodyHtml: `${metricRows([{ label: "Code", value: code }])}${panelCard({
        title: "Vous n'avez rien demandé ?",
        description: "Ignorez cet e-mail : rien ne changera sans ce code.",
      })}`,
    }),
  });
}

module.exports = {
  CANCEL_REASONS,
  sendAccessCode,
  sendCancellationRequested,
  sendCancellationResolved,
  sendPaymentStuck,
  sendRenewalNotice,
  sendSubscriptionCharged,
  sendSubscriptionPaymentFailed,
  sendSubscriptionStarted,
  sendWashReminder,
  sendWithdrawal,
};
