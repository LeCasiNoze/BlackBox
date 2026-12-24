# BlackBox — Roadmap

Suivi des évolutions demandées. Statuts : ✅ fait · 🚧 en cours · ⏳ planifié.

La version applicative et le détail des livraisons sont dans
[`web/src/data/patchNotes.ts`](web/src/data/patchNotes.ts) (consultable dans
l'admin → Hall → « Notes de version »).

---

## Fait récemment

- ✅ **Connexion à l'espace client (v2.1.0)** : code reçu par e-mail, session de six mois
  par appareil, accès direct conservé depuis l'admin. Contrôle unique sur toute adresse
  qui contient un numéro de client (`src/auth/clientSession.js`).
- ✅ **Abonnements SumUp et nouveau site (v2.0.0)** : quatre formules de 12 mois,
  débit automatique à chaque échéance, un soin compris par échéance, reporté une
  fois. Crédits et vente du statut Fondateur retirés. Hors abonnement, tout passe
  par un devis. Site, espace client et admin redessinés. Disque
  persistant Render de 1 Go ajouté le 24/12/2026. Reste à faire : `ADMIN_PASSWORD` et
  `ADMIN_SESSION_SECRET` sur Render, suppléments grand gabarit à saisir dans l'admin,
  un vrai petit paiement SumUp, reprise des anciens clients, relecture des
  conditions par un juriste.
- ✅ **Photos obligatoires pour les devis (v1.44.1)** : contrôle client et serveur, au moins une photo exploitable ; inscription seule conservée.
- ✅ **Finition Atelier (v1.45.0)** : surfaces, navigation, contrôles, tableaux et écrans publics harmonisés ; thèmes BBX/Fondateur/Pro conservés. Retour visuel possible par réversion du commit v1.45.0 ; tag de référence `blackbox-before-visual-rework-2026-10-22` (photos obligatoires conservées).

- ✅ **Archives devis + livraisons effectuées (v1.44.0)** : la page Archives
  dispose de deux sous-onglets avec consultation fiche par fiche et navigation
  précédent/suivant. Les rendez-vous marqués effectués quittent désormais la
  Livraison active et rejoignent automatiquement les archives, y compris pour
  tout l'historique déjà terminé.
- ✅ **Réservation pro simplifiée (v1.43.1)** : les comptes pro saisissent un
  libellé véhicule libre directement pendant la réservation (par exemple
  « 8008 rouge »), sans sélection ni création dans un garage permanent. La
  rubrique Véhicules disparaît de leur portail, tandis que le libellé reste
  disponible dans l'admin, l'historique et les notifications du rendez-vous.
- ✅ **Réservation : aucun lieu présélectionné (v1.41.3)** : à l'étape « Lieu
  souhaité », ni Atelier ni Domicile n'apparaît plus coché par défaut — le
  client doit cliquer explicitement. Avant, l'atelier semblait déjà choisi
  visuellement dès l'affichage de l'étape, donnant l'impression d'un blocage.
- ✅ **Fix bandeau notifications + badge goodies déplacé (v1.41.2)** : le
  bandeau restait bloqué sur "à activer" après un clic réussi sur Activer
  (l'état local n'était pas mis à jour) — passe maintenant bien au vert. Badge
  des lots/goodies à remettre déplacé de l'onglet Hall vers Événements.
- ✅ **Fix filtre clients qui ne rafraîchissait pas la liste (v1.41.1)** :
  changer de filtre revient maintenant directement à la liste à jour au lieu
  de laisser la fiche du client précédent affichée jusqu'à un tap manuel sur
  « Liste ».
- ✅ **Filtre clients toujours visible + preuve d'état notifications (v1.41.0)** :
  le filtre de type de compte (BBX/Fondateur/Pro/Tout) dans Admin → Clients ne
  disparaît plus quand une fiche est ouverte sur mobile (il était piégé dans le
  panneau liste, masqué dès l'ouverture auto de la première fiche). Le bandeau
  notifications de l'accueil admin reste désormais visible même une fois actif
  (vert, « Notifications activées ») au lieu de disparaître — avec un bouton
  « Envoyer une notification test » pour vérifier soi-même sans attendre une
  vraie réservation.
- ✅ **Nouveau logo (v1.40.1)** : logo BC doré (cercle brossé) fourni par Lucas,
  rogné serré et centré (retrait de la marge noire excédentaire) ; remplace
  `app-icon-192.png` / `app-icon-512.png` — favicon, icône PWA, avatars header.
- ✅ **Bandeau accueil « Photos demandées » (v1.40.0)** : quand l'admin demande
  des photos pour valider un tarif, un bandeau bien visible apparaît en haut
  de l'accueil client (au-dessus du bandeau tarif) ; un tap ouvre directement
  la fiche du RDV concerné. Avant, seul un email/push signalait la demande —
  rien de visible en permanence tant que le client n'ouvrait pas la fiche.
- ✅ **Fiabilisation notifications client, en miroir de l'admin (v1.39.2)** :
  même correctif « statut réel serveur + resync au retour au premier plan »
  appliqué au bandeau/icône notifications du portail client (`ClientCardPage`)
  — jusque-là seule la permission navigateur était vérifiée, avec le même
  angle mort que l'admin avant v1.39.1.
- ✅ **Notifications admin et client indépendantes (v1.39.1)** : vraie cause
  trouvée pour les notifs admin qui se désactivaient « toutes seules » — sur
  un même téléphone, l'abonnement push admin et un abonnement push client
  (ex. fiche d'un client consultée sur le même appareil) partageaient le même
  service worker/endpoint ; la dernière activation écrasait silencieusement
  l'autre côté serveur (`push_subscriptions`, rôle exclusif par endpoint).
  Chaque espace a maintenant sa propre portée de service worker (`/admin/`
  vs `/`), donc son propre abonnement. Réactivation ponctuelle nécessaire
  une dernière fois après la mise à jour.
- ✅ **« À l'atelier » + adresse domicile (v1.39.0)** : libellé « Au studio »
  remplacé par « À l'atelier » partout ; pour les RDV à domicile, l'adresse du
  client est affichée dans la push admin, l'email de réservation (ligne
  Adresse) et le Résumé de la fiche RDV admin avec lien Google Maps.
- ✅ **Fiabilisation notifications push admin (v1.38.1)** : le statut affiché
  (bouton menu + bandeau accueil) reflète l'état réel côté serveur, pas
  seulement la permission navigateur — un abonnement supprimé en base
  (endpoint expiré) est maintenant détecté même si le navigateur pense encore
  être autorisé. Resynchronisation à chaque retour au premier plan (pas
  seulement à l'ouverture). Log serveur explicite quand une notif ne peut
  atteindre aucun appareil admin abonné. Suite à l'incident RDV Chantal Sieuw
  (10/08 après-midi) sans notif admin — cause : 0 abonnement `role='admin'`
  en base malgré la permission navigateur affichée comme accordée.
- ✅ **Clients admin + landing (v1.38.0)** : page Clients en wizard mobile
  (liste ⇄ fiche, précédent/suivant avec compteur, identité en cadre doré) ;
  landing avec inscription en tête sur mobile, carte membre animée, paliers
  aux couleurs de leur univers, bandeau « Comment ça marche ». Étape véhicule
  sautée quand le compte n'a qu'un véhicule (v1.37.1).
- ✅ **Réservation 100 % séquentielle + admin étape par étape (v1.37.0)** :
  calendrier direct (sans textes d'aide ni étape demi-journée), déroulé un
  clic = un bloc (heure → véhicule → lieu → estimation+note → photos →
  envoi), historique véhicule replié en lignes compactes, admin
  Agenda/Livraison en une étape à la fois sur mobile (liste ⇄ panneau,
  flèches précédent/suivant avec compteur), pastilles date + numéros
  d'étape côté admin, helper `dateBlockParts` (fix pastilles).
- ✅ **Étape par étape + ergonomie (v1.36.0)** : réservation verrouillée clic
  par clic (heure à confirmer avant les détails, étape validée = résumé +
  Modifier), scroll remis en haut à chaque changement d'onglet (client +
  admin), véhicules aérés (actions sur la sélection uniquement), image perso
  fondateur/pro en fond de carte membre, admin désencombré (liste complète
  agenda + historique client repliés par défaut).
- ✅ **Réservation progressive + suivi timeline (v1.35.0)** : le flow de
  réservation se déroule inline sous le calendrier (demi-journée → heure en
  stepper 30 min → détails → récap), la modale ne sert plus qu'à
  gérer/annuler ; liste d'attente en un tap sur créneau complet ; suivi en
  timeline (fil + points) ; en-têtes de pages allégés.
- ✅ **Design v2 étendu à tout le portail + admin (v1.34.0)** : boutique crédits
  BBX en cartes d'offres (1/3/5/10, badge Populaire, prix réels SumUp),
  « Recharger » → boutique, badge « Meilleur tarif » auto sur les packs
  fondateur, portefeuille BC'Coins, véhicules avec vignettes + ajout en
  pointillés, suivi avec pastilles date + chips photos/avis, stepper de
  réservation, assistant thémé (plus de brun fixe), poignée bottom-sheet sur
  toutes les modales mobiles, bandeau admin façon carte membre.
- ✅ **Design v2 — carte membre & accueil repensé (v1.33.0)** : carte membre
  BlackBox sur l'accueil (palier BBX/Fondateur/Pro, jauge de lavages, Recharger,
  BC'Coins fondateur, reflet animé), carte « Prochain rendez-vous » avec pastille
  date (ouvre la fiche RDV), navs pilule 100 % tokenisées (halo actif par univers),
  récompenses BC affichées sur les packs fondateur, halo événement thémé,
  admin tokenisé (`#ffe8a8` → accentSoft) + menu actif lumineux.
- ✅ **Admin — navigation repensée (v1.20.0)** : Hall allégé (aperçu + lanceur),
  pages dédiées Statistiques / Événements / Communication / Réglages, barre
  d'onglets (toutes les sections) + barre du bas mobile (sections principales).
- ✅ **Refonte visuelle « Nocturne Raffiné » (portail client)** : typographie Inter,
  base sombre affinée, **un univers par type de compte** (Fondateur or rose/onyx,
  BBX violet néon, Pro bleu blueprint) piloté par tokens CSS ; accueil mobile-first
  (CTA « Prendre rendez-vous » dominant et guidé, statut clair, accès rapides en
  grille), landing + en-tête + agenda guidé refondus, micro-animations. Système
  documenté dans [`web/DESIGN_SYSTEM.md`](web/DESIGN_SYSTEM.md).
- ✅ **Optimisation mobile** : scroll fluide (suppression du fond fixe, des
  `backdrop-filter` sur mobile, du blend-mode, pause des animations décoratives).
- ✅ **Numéro de version + panneau « Notes de version » admin** (v courante dans
  [`web/src/lib/patchNotes.ts`](web/src/lib/patchNotes.ts)).
- ✅ **Compteurs de notif admin** : badges (N) sur les onglets (Agenda = RDV non
  traités, Livraison = RDV à effectuer, Hall = lots à remettre).
- ✅ **3.1 Rappels d'inactivité** : relance e-mail (+ push) après ~8 semaines
  sans RDV, max 1/mois (`src/services/inactivityReminderScheduler.js`).
- ✅ **3.5 Bannière d'activation des notifications** sur l'accueil client.
- ✅ **4.4 Bouton « Ajouter à mon agenda »** (.ics + Google) sur les RDV
  (client + admin).

---

## 3. Engagement & rétention (validé : tout)

- ✅ **3.1 Rappels intelligents** — relance à 8 semaines sans RDV effectué,
  max 1 / 30 j, push + mail. *(Seuils ajustables dans le scheduler.)*
- ⏳ **3.2 Relances saisonnières** par véhicule (pollen, sel d'hiver…).
- ✅ **3.3 Récap annuel** « Mon année Bryan Cars » : modale client (prestations,
  crédits, BC, véhicules, avis, photos) + envoi e-mail déclenchable par l'admin
  (`src/db/recap.js`).
- ⏳ **3.4 Notif météo** (« beau temps ce week-end, créneau libre ? »).
  *(Bloqué : nécessite une clé d'API météo.)*
- ✅ **3.5 Activation des notifs plus visible** (bandeau si désactivées).

## 4. Réservation & planning

- ✅ **4.3 Liste d'attente** : sur un créneau pris, le client s'inscrit ; à
  l'annulation (client OU admin), **tous** les inscrits sont prévenus (mail +
  push). La liste n'est **pas** vidée : à chaque re-libération on re-prévient les
  mêmes + les nouveaux ; l'inscription part quand le client réserve, et les dates
  passées sont purgées. `src/db/waitlist.js` + `src/services/waitlistNotifier.js`.
- ✅ **4.4 Bouton « Ajouter à mon agenda »** (client + admin) — `.ics` + lien
  Google Calendar par RDV (`web/src/lib/calendar.ts`). *(Sync OAuth = plus tard.)*

## 5. Paiement & monétisation

- ✅ **5.1 Apple Pay / Google Pay** — géré par la page hébergée SumUp (à activer
  dans le dashboard SumUp, pas de dev). *Vérifié.*
- ✅ **5.5 Factures** : le client retrouve ses factures (paiements réglés) dans
  Suivi → facture imprimable / PDF (`web/src/pages/InvoicePage.tsx`). Mentions
  société éditables dans l'admin (`src/db/settings.js`). *(N° = `BC-AAAA-NNNNN` ;
  numérotation strictement séquentielle = à durcir si besoin légal.)*

## 6. Communication client

- ✅ **6.3 Photos avant/après** : tag optionnel « Avant »/« Après » par photo côté
  admin (Livraison) ; affichage groupé en sections Avant/Après côté client (sinon
  galerie normale). Pas de slider (angles non garantis) — dégrade proprement.
- ✅ **Chatbot d'assistance (guidé / scripté)** : bulle portail client, menus +
  boutons d'action (ouvrir un RDV, valider un tarif, prendre un RDV, box, FAQ,
  contact). `renderAssistant()` dans ClientCardPage. *(FAQ par défaut à valider.)*

## 7. Avis & réputation

- ✅ **7.1 Demande d'avis automatisée** : **72h** après une presta effectuée
  (sans avis), e-mail + push qui ouvrent la fiche RDV sur la section avis
  (`?review=1`). 1 seul rappel. `src/services/reviewRequestScheduler.js`.
- ✅ **7.2 Mur d'avis** : avis publics 4-5★ avec commentaire sur la landing
  (`GET /api/client/public/reviews`).

## 8. Admin & opérations

- ✅ **8.1 Dashboard stats** : panneau Statistiques par mois (CA encaissé, RDV
  par statut, crédits consommés, BC distribués, nouveaux clients, totaux) avec
  navigation mois. `src/db/stats.js`. *(taux de remplissage/no-show = à affiner.)*

## 10. Data & analytics

- ✅ **10.1 Funnel d'inscription** (codes utilisés / demandés → taux de conversion).
- ✅ **10.2 Cohortes de rétention** (BBX vs Fondateurs : déjà venus / actifs 90j / fidèles 2+).
- ✅ **10.4 Heatmap des créneaux** (jour × matin/après-midi, 180 j). `src/db/stats.js` → `getAdminAnalytics`.

## 11. Contenu & marketing

- ✅ **11.2 Emails groupés** : composer admin (titre + message + bouton) avec
  ciblage par segment (tous / BBX / fondateurs / pro / actifs récents) + annonce
  auto au lancement/fin d'événement (audience, **jamais Pro**). `POST /broadcast`.
- ⏳ **11.4 Events saisonniers** automatiques (préparation hiver/été…).

## 12. Technique / qualité

- ⏳ **12.1 Mode hors-ligne PWA** (cache fiche client/RDV) — *priorité basse*.
- ⏳ **12.2 Skeletons** au chargement (perçu plus rapide) — *priorité basse*.
- ⏳ **12.3 Virtualisation** des longues listes — *priorité basse*.
- ⏳ **12.6 Sauvegarde base** : snapshot du fichier `.db` vers stockage externe.
  *(Un export de données hebdo par mail existe déjà ; ceci est un vrai backup.)*

## 13. Accessibilité & i18n

- ✅ **13 Pass accents (1re passe)** : accents auto sur le texte affiché (JSX +
  chaînes avec espace ; identifiants/clés jamais touchés). Quelques formes
  ambiguës (réserve/réservé, « a »→« à », participes hors dictionnaire) à
  affiner dans une 2e passe.

## 15. Communauté

- ✅ **15.1 Classement BC'Coins** : opt-in fondateurs, top 10 + ta position
  (prénom + initiale), accessible depuis l'accueil fondateur.
- ⏳ **15.4 Mascotte / personnalité de marque** — *à travailler ensemble plus tard*.

---

## Décisions actées

- Chatbot : **assistant guidé (scripté)**, pas d'IA.
- Google Agenda : **bouton « Ajouter à l'agenda » (.ics / lien)**.
- Emails groupés : **ciblage par segments flexibles** (events = jamais Pro).
- Priorité : libre (au choix de l'implémentation), roadmap tenue à jour ici.
