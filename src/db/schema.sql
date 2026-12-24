-- ============================
-- TABLE clients
-- ============================
CREATE TABLE IF NOT EXISTS clients (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  slug              TEXT NOT NULL UNIQUE,
  card_code         TEXT UNIQUE,

  first_name        TEXT,
  last_name         TEXT,
  full_name         TEXT,

  email             TEXT,
  phone             TEXT,
  company           TEXT,
  client_type       TEXT NOT NULL DEFAULT 'bbx'
                    CHECK (client_type IN ('bbx', 'data', 'pro')),
  is_founder        INTEGER NOT NULL DEFAULT 0
                    CHECK (is_founder IN (0, 1)),
  -- Statut Fondateur acquis a vie, independant d'un abonnement.
  founder_lifetime  INTEGER NOT NULL DEFAULT 0,
  founder_media_url TEXT,

  address_line1     TEXT,
  address_line2     TEXT,
  postal_code       TEXT,
  city              TEXT,

  vehicle_model     TEXT,
  vehicle_plate     TEXT,

  formula_name      TEXT,
  formula_total     INTEGER NOT NULL DEFAULT 0,
  formula_remaining INTEGER NOT NULL DEFAULT 0,
  formula_purchased_at INTEGER,
  formula_expires_at INTEGER,
  terms_accepted_at INTEGER,
  formula_recap_sent_at INTEGER,
  welcome_email_sent_at INTEGER,
  bc_points         INTEGER NOT NULL DEFAULT 0,
  bc_pending        INTEGER NOT NULL DEFAULT 0,
  partner_public_token TEXT UNIQUE,
  referral_code     TEXT UNIQUE,

  notes             TEXT,

  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clients_card_code ON clients(card_code);
CREATE INDEX IF NOT EXISTS idx_clients_type ON clients(client_type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_partner_public_token
  ON clients(partner_public_token);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_referral_code
  ON clients(referral_code);

-- ============================
-- TABLE vehicles
-- ============================
CREATE TABLE IF NOT EXISTS vehicles (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  label             TEXT,
  model             TEXT,
  plate             TEXT,
  image_url         TEXT,
  is_primary        INTEGER NOT NULL DEFAULT 0
                    CHECK (is_primary IN (0, 1)),
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vehicles_client ON vehicles(client_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_plate ON vehicles(plate);
CREATE INDEX IF NOT EXISTS idx_vehicles_model ON vehicles(model);

-- ============================
-- TABLE appointments
-- ============================
CREATE TABLE IF NOT EXISTS appointments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  vehicle_id  INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  vehicle_text TEXT,

  date        TEXT NOT NULL,
  slot        TEXT NOT NULL DEFAULT 'morning'
              CHECK (slot IN ('morning', 'afternoon')),
  time        TEXT,

  status      TEXT NOT NULL DEFAULT 'requested'
              CHECK (status IN ('requested', 'confirmed', 'done', 'cancelled')),

  client_note TEXT,
  admin_note  TEXT,
  user_rating INTEGER,
  user_review TEXT,
  cleanliness_rating TEXT
                    CHECK (cleanliness_rating IN (
                      'very_clean',
                      'correct',
                      'dirty',
                      'very_dirty',
                      'reset_recommended'
                    )),
  cleanliness_penalty_applied INTEGER NOT NULL DEFAULT 0,
  client_cleanliness_estimate TEXT
                    CHECK (client_cleanliness_estimate IN ('clean', 'correct', 'dirty')),
  admin_cleanliness_estimate TEXT
                    CHECK (admin_cleanliness_estimate IN ('clean', 'correct', 'dirty')),
  requested_credits INTEGER NOT NULL DEFAULT 1,
  approved_credits INTEGER,
  credits_charged INTEGER NOT NULL DEFAULT 0,
  credits_charged_at INTEGER,
  price_status TEXT NOT NULL DEFAULT 'pending_admin'
                    CHECK (price_status IN (
                      'pending_admin',
                      'waiting_photos',
                      'waiting_client_approval',
                      'waiting_payment',
                      'approved',
                      'not_required',
                      'declined'
                    )),
  photos_requested_at INTEGER,
  photos_request_message TEXT,
  price_comment TEXT,
  client_price_approved_at INTEGER,
  service_key TEXT,
  service_label TEXT,
  service_items_json TEXT,
  standard_price_cents INTEGER,
  approved_price_cents INTEGER,
  amount_paid_cents INTEGER NOT NULL DEFAULT 0,
  paid_at INTEGER,
  quote_expires_at INTEGER,
  bc_points_awarded INTEGER NOT NULL DEFAULT 0
                    CHECK (bc_points_awarded IN (0, 1)),
  bc_points_granted INTEGER NOT NULL DEFAULT 0,
  admin_reminder_24h_sent_at INTEGER,
  client_reminder_24h_sent_at INTEGER,
  is_public   INTEGER NOT NULL DEFAULT 0
              CHECK (is_public IN (0, 1)),
  location    TEXT
              CHECK(location IN ('atelier', 'domicile')) DEFAULT 'atelier',
  -- Vehicule depose la veille au soir.
  eve_drop_off INTEGER NOT NULL DEFAULT 0,

  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointments_client_date_slot
  ON appointments(client_id, date, slot);

CREATE INDEX IF NOT EXISTS idx_appointments_date_slot
  ON appointments(date, slot);

CREATE INDEX IF NOT EXISTS idx_appointments_vehicle
  ON appointments(vehicle_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_active_slot
  ON appointments(date, slot)
  WHERE status IN ('requested', 'confirmed', 'done');

-- Paiements SumUp des rendez-vous. Ils sont separes des recharges de credits :
-- un paiement confirme directement le rendez-vous, sans modifier une formule.
CREATE TABLE IF NOT EXISTS appointment_payment_orders (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id      INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  client_id           INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  amount_cents        INTEGER NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'EUR',
  checkout_reference  TEXT NOT NULL UNIQUE,
  checkout_id         TEXT UNIQUE,
  hosted_checkout_url TEXT,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'processed')),
  sumup_status        TEXT,
  paid_at             INTEGER,
  processed_at        INTEGER,
  sumup_payload       TEXT,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appointment_payment_orders_appointment
  ON appointment_payment_orders(appointment_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_appointment_payment_orders_checkout
  ON appointment_payment_orders(checkout_id);

-- ============================
-- TABLE appointment_photos
-- ============================
CREATE TABLE IF NOT EXISTS appointment_photos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,

  url            TEXT NOT NULL,
  is_cover       INTEGER NOT NULL DEFAULT 0
                  CHECK (is_cover IN (0, 1)),
  is_public      INTEGER NOT NULL DEFAULT 0
                  CHECK (is_public IN (0, 1)),

  caption        TEXT,
  category       TEXT,
  created_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_photos_appointment
  ON appointment_photos(appointment_id);

-- ============================
-- TABLE quote_requests (devis)
-- Demande d'estimation client (photos + description). L'admin repond avec un
-- montant personnalise en euros. estimated_credits reste pour l'historique.
-- ============================
CREATE TABLE IF NOT EXISTS quote_requests (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  description       TEXT,
  status            TEXT NOT NULL DEFAULT 'pending',
  estimated_price_cents INTEGER,
  estimated_credits INTEGER,
  admin_comment     TEXT,
  service_items_json TEXT,
  vehicle_id        INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  vehicle_label     TEXT,
  vehicle_model     TEXT,
  vehicle_plate     TEXT,
  vehicle_condition_score INTEGER CHECK (vehicle_condition_score BETWEEN 0 AND 10),
  payment_status    TEXT NOT NULL DEFAULT 'unpaid',
  checkout_reference TEXT UNIQUE,
  checkout_id       TEXT UNIQUE,
  hosted_checkout_url TEXT,
  sumup_status      TEXT,
  sumup_payload     TEXT,
  paid_at           INTEGER,
  appointment_id    INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
  converted_at      INTEGER,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  answered_at       INTEGER,
  accepted_at       INTEGER,
  refused_at        INTEGER,
  refusal_reason    TEXT,
  refusal_comment   TEXT,
  reminder_sent_at  INTEGER,
  second_reminder_sent_at INTEGER,
  discount_percent  INTEGER NOT NULL DEFAULT 0,
  discount_cents    INTEGER NOT NULL DEFAULT 0,
  amount_due_cents  INTEGER,
  discount_source   TEXT,
  referral_id       INTEGER REFERENCES referrals(id) ON DELETE SET NULL,
  referral_reward_id INTEGER REFERENCES referral_rewards(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_quote_requests_client
  ON quote_requests(client_id);
CREATE INDEX IF NOT EXISTS idx_quote_requests_status
  ON quote_requests(status);
CREATE INDEX IF NOT EXISTS idx_quote_requests_checkout
  ON quote_requests(checkout_id);

CREATE TABLE IF NOT EXISTS quote_request_photos (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_request_id INTEGER NOT NULL REFERENCES quote_requests(id) ON DELETE CASCADE,
  url              TEXT NOT NULL,
  created_at       INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quote_photos_request
  ON quote_request_photos(quote_request_id);

-- ============================
-- Parrainage
-- Le filleul recoit 10 % sur son premier devis paye. Le parrain debloque
-- ensuite une remise de 10 % utilisable une seule fois sur son prochain devis.
-- ============================
CREATE TABLE IF NOT EXISTS referrals (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  referred_client_id    INTEGER NOT NULL UNIQUE REFERENCES clients(id) ON DELETE CASCADE,
  referral_code         TEXT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'qualified', 'cancelled')),
  qualifying_quote_id   INTEGER UNIQUE REFERENCES quote_requests(id) ON DELETE SET NULL,
  referred_discount_percent INTEGER NOT NULL DEFAULT 10,
  referred_discount_cents INTEGER NOT NULL DEFAULT 0,
  qualified_at          INTEGER,
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer
  ON referrals(referrer_client_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS referral_rewards (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  referral_id       INTEGER NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE CASCADE,
  discount_percent  INTEGER NOT NULL DEFAULT 10,
  status            TEXT NOT NULL DEFAULT 'available'
                    CHECK (status IN ('available', 'reserved', 'redeemed', 'cancelled')),
  applied_quote_id  INTEGER UNIQUE REFERENCES quote_requests(id) ON DELETE SET NULL,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  redeemed_at       INTEGER
);

CREATE INDEX IF NOT EXISTS idx_referral_rewards_client
  ON referral_rewards(client_id, status, created_at ASC);

-- ============================
-- TABLE reward_redemptions
-- ============================
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  reward_key        TEXT NOT NULL,
  reward_label      TEXT NOT NULL,
  points_cost       INTEGER NOT NULL,
  status            TEXT NOT NULL DEFAULT 'requested'
                    CHECK (status IN ('requested', 'processed', 'cancelled')),
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reward_redemptions_client
  ON reward_redemptions(client_id, created_at DESC);

-- ============================
-- TABLE topup_orders
-- ============================
CREATE TABLE IF NOT EXISTS topup_orders (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  provider          TEXT NOT NULL DEFAULT 'sumup'
                    CHECK (provider IN ('sumup')),
  offer_key         TEXT NOT NULL,
  offer_label       TEXT NOT NULL,
  formula_name      TEXT,
  apply_mode        TEXT NOT NULL DEFAULT 'add'
                    CHECK (apply_mode IN ('add', 'replace')),
  credits           INTEGER NOT NULL DEFAULT 0,
  duration_days     INTEGER,
  amount_cents      INTEGER NOT NULL,
  currency          TEXT NOT NULL DEFAULT 'EUR',
  checkout_reference TEXT NOT NULL UNIQUE,
  checkout_id       TEXT UNIQUE,
  hosted_checkout_url TEXT,
  redirect_url      TEXT,
  return_url        TEXT,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'processed')),
  sumup_status      TEXT,
  paid_at           INTEGER,
  processed_at      INTEGER,
  sumup_payload     TEXT,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_topup_orders_client
  ON topup_orders(client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_topup_orders_checkout_id
  ON topup_orders(checkout_id);

-- ============================
-- TABLE partner_orders (forfaits esthetiques publics et partenaires)
-- ============================
-- Prestations ponctuelles payees par le client final via un lien SumUp genere
-- par Bryan Cars ou un compte pro. Aucun lien avec les credits/formules ni les BC'Coins.
CREATE TABLE IF NOT EXISTS partner_orders (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_client_id   INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  partner_label       TEXT,
  forfait_key         TEXT NOT NULL,
  forfait_label       TEXT NOT NULL,
  amount_cents        INTEGER NOT NULL,
  currency            TEXT NOT NULL DEFAULT 'EUR',
  checkout_reference  TEXT NOT NULL UNIQUE,
  checkout_id         TEXT UNIQUE,
  hosted_checkout_url TEXT,
  redirect_url        TEXT,
  return_url          TEXT,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded')),
  sumup_status        TEXT,
  customer_name       TEXT,
  customer_email      TEXT,
  customer_phone      TEXT,
  vehicle_model       TEXT,
  vehicle_plate       TEXT,
  vehicle_details     TEXT,
  paid_at             INTEGER,
  sumup_payload       TEXT,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS partner_order_photos (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_order_id  INTEGER NOT NULL REFERENCES partner_orders(id) ON DELETE CASCADE,
  url               TEXT NOT NULL,
  created_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_partner_order_photos_order
  ON partner_order_photos(partner_order_id);

CREATE INDEX IF NOT EXISTS idx_partner_orders_partner
  ON partner_orders(partner_client_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_partner_orders_checkout_id
  ON partner_orders(checkout_id);

CREATE INDEX IF NOT EXISTS idx_partner_orders_reference
  ON partner_orders(checkout_reference);

-- ============================
-- TABLE signup_codes
-- ============================
CREATE TABLE IF NOT EXISTS signup_codes (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  email             TEXT NOT NULL,
  code              TEXT NOT NULL,
  payload_json      TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'used', 'expired')),
  expires_at        INTEGER NOT NULL,
  created_at        INTEGER NOT NULL,
  used_at           INTEGER
);

CREATE INDEX IF NOT EXISTS idx_signup_codes_email_status
  ON signup_codes(email, status, created_at DESC);

-- ============================
-- TABLE push_subscriptions (Web Push)
-- ============================
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  role              TEXT NOT NULL DEFAULT 'admin'
                    CHECK (role IN ('admin', 'client')),
  client_id         INTEGER REFERENCES clients(id) ON DELETE CASCADE,
  endpoint          TEXT NOT NULL UNIQUE,
  p256dh            TEXT NOT NULL,
  auth              TEXT NOT NULL,
  user_agent        TEXT,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_role
  ON push_subscriptions(role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_client
  ON push_subscriptions(client_id);

-- ============================
-- TABLE case_openings (BC'Coins - cases style CS:GO, fondateurs)
-- ============================
CREATE TABLE IF NOT EXISTS case_openings (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id         INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  credits           INTEGER NOT NULL DEFAULT 1,
  source            TEXT NOT NULL DEFAULT 'credit_purchase',
  order_id          INTEGER,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'opened')),
  reward_tier       TEXT,
  reward_bc         INTEGER,
  created_at        INTEGER NOT NULL,
  opened_at         INTEGER
);

CREATE INDEX IF NOT EXISTS idx_case_openings_client
  ON case_openings(client_id, status, created_at DESC);

-- ============================
-- TABLE events (jeux concours)
-- ============================
CREATE TABLE IF NOT EXISTS events (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  title               TEXT NOT NULL,
  description         TEXT,
  audience            TEXT NOT NULL DEFAULT 'global'
                      CHECK (audience IN ('global', 'founder', 'bbx')),
  starts_at           INTEGER,
  ends_at             INTEGER,
  is_active           INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  require_instagram   INTEGER NOT NULL DEFAULT 1,
  require_tiktok      INTEGER NOT NULL DEFAULT 1,
  require_facebook    INTEGER NOT NULL DEFAULT 1,
  require_review      INTEGER NOT NULL DEFAULT 1,
  conditions_text     TEXT,
  conditions_link     TEXT,
  prize_kind          TEXT NOT NULL DEFAULT 'text'
                      CHECK (prize_kind IN ('text', 'inapp')),
  prize_text          TEXT,
  prize_inapp_type    TEXT,
  prize_inapp_amount  INTEGER,
  consolation_enabled INTEGER NOT NULL DEFAULT 1 CHECK (consolation_enabled IN (0, 1)),
  winner_client_id    INTEGER,
  drawn_at            INTEGER,
  draw_names          TEXT,
  draw_history        TEXT,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS event_participations (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id            INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  client_id           INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  consolation_reward  TEXT,
  tickets             INTEGER NOT NULL DEFAULT 1,
  created_at          INTEGER NOT NULL,
  UNIQUE (event_id, client_id)
);

CREATE INDEX IF NOT EXISTS idx_event_participations_event
  ON event_participations(event_id, created_at DESC);

-- ============================
-- TABLE goodie_wins (lots a remettre)
-- ============================
CREATE TABLE IF NOT EXISTS goodie_wins (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  appointment_id INTEGER,
  source        TEXT NOT NULL DEFAULT 'review_box',
  reward_key    TEXT NOT NULL,
  reward_label  TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'honored')),
  created_at    INTEGER NOT NULL,
  honored_at    INTEGER
);

CREATE INDEX IF NOT EXISTS idx_goodie_wins_status
  ON goodie_wins(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_goodie_wins_appointment
  ON goodie_wins(appointment_id, status);

-- ============================
-- TABLE appointment_waitlist (liste d'attente sur un creneau pris)
-- ============================
CREATE TABLE IF NOT EXISTS appointment_waitlist (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  slot        TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  notified_at INTEGER,
  UNIQUE (client_id, date, slot)
);

CREATE INDEX IF NOT EXISTS idx_waitlist_slot
  ON appointment_waitlist(date, slot);

-- ============================
-- TABLE app_settings (reglages editables: infos societe pour factures, etc.)
-- ============================
CREATE TABLE IF NOT EXISTS app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at INTEGER
);

-- ============================
-- TABLE export_jobs
-- ============================
CREATE TABLE IF NOT EXISTS export_jobs (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  trigger_type      TEXT NOT NULL DEFAULT 'manual'
                    CHECK (trigger_type IN ('manual', 'weekly')),
  file_name         TEXT NOT NULL,
  file_path         TEXT NOT NULL,
  email_sent        INTEGER NOT NULL DEFAULT 0
                    CHECK (email_sent IN (0, 1)),
  created_at        INTEGER NOT NULL
);

-- ============================
-- TABLE landing_events (statistiques de fréquentation & interactions landing page)
-- ============================
CREATE TABLE IF NOT EXISTS landing_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type   TEXT NOT NULL,
  visitor_id   TEXT NOT NULL,
  user_agent   TEXT,
  referrer     TEXT,
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_landing_events_type ON landing_events(event_type);
CREATE INDEX IF NOT EXISTS idx_landing_events_created ON landing_events(created_at);
CREATE INDEX IF NOT EXISTS idx_landing_events_visitor ON landing_events(visitor_id);

-- ============================
-- ABONNEMENTS (SumUp, carte enregistree, prelevement par notre serveur)
-- ============================
CREATE TABLE IF NOT EXISTS subscriptions (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id           INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  vehicle_id          INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  vehicle_label       TEXT,
  vehicle_size        TEXT NOT NULL DEFAULT 'standard'
                      CHECK (vehicle_size IN ('standard', 'large')),
  plan_key            TEXT NOT NULL,
  base_price_cents    INTEGER NOT NULL,
  surcharge_cents     INTEGER NOT NULL DEFAULT 0,
  interval_months     INTEGER NOT NULL,
  -- incomplete : carte pas encore enregistree ou premier paiement refuse.
  status              TEXT NOT NULL DEFAULT 'incomplete'
                      CHECK (status IN ('incomplete', 'active', 'past_due', 'ended')),
  started_on          TEXT,
  commitment_end      TEXT,
  -- La periode n commence a anchor_on + (n - anchor_period) * interval_months.
  anchor_on           TEXT,
  anchor_period       INTEGER NOT NULL DEFAULT 0,
  sumup_customer_id   TEXT NOT NULL UNIQUE,
  setup_checkout_id   TEXT,
  card_token          TEXT,
  card_label          TEXT,
  consent_text        TEXT,
  consent_at          INTEGER,
  condition_score     INTEGER,
  -- requested : motif legitime en attente de Bryan (prelevements suspendus).
  cancel_status       TEXT CHECK (cancel_status IN ('requested', 'scheduled')),
  cancel_reason       TEXT,
  cancel_comment      TEXT,
  cancel_requested_at INTEGER,
  end_on              TEXT,
  end_reason          TEXT,
  refund_due_cents    INTEGER NOT NULL DEFAULT 0,
  renewal_notice_for  TEXT,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_client ON subscriptions(client_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_one_per_vehicle
  ON subscriptions(vehicle_id) WHERE status IN ('active', 'past_due');

-- Une ligne par periode : la contrainte UNIQUE interdit de facturer deux fois
-- la meme periode.
CREATE TABLE IF NOT EXISTS subscription_payments (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  subscription_id     INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  client_id           INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  period_index        INTEGER NOT NULL,
  period_start        TEXT NOT NULL,
  period_end          TEXT NOT NULL,
  amount_cents        INTEGER NOT NULL,
  discount_percent    INTEGER NOT NULL DEFAULT 0,
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'refunded')),
  attempts            INTEGER NOT NULL DEFAULT 0,
  next_attempt_on     TEXT,
  checkout_reference  TEXT UNIQUE,
  checkout_id         TEXT UNIQUE,
  last_error          TEXT,
  bc_points_granted   INTEGER NOT NULL DEFAULT 0,
  processing_at       INTEGER,
  paid_at             INTEGER,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL,
  UNIQUE (subscription_id, period_index)
);

CREATE INDEX IF NOT EXISTS idx_subscription_payments_client
  ON subscription_payments(client_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_status
  ON subscription_payments(status);

CREATE TABLE IF NOT EXISTS subscription_washes (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  subscription_id     INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  client_id           INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  payment_id          INTEGER NOT NULL UNIQUE REFERENCES subscription_payments(id) ON DELETE CASCADE,
  available_from      TEXT NOT NULL,
  -- Dernier jour utilisable : la fin de la periode suivante (report unique).
  expires_on          TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'available'
                      CHECK (status IN ('available', 'booked', 'used', 'expired')),
  appointment_id      INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
  reminder_sent_at    INTEGER,
  expiry_reminder_sent_at INTEGER,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscription_washes_client
  ON subscription_washes(client_id, status);
CREATE INDEX IF NOT EXISTS idx_subscription_washes_appointment
  ON subscription_washes(appointment_id);

CREATE TABLE IF NOT EXISTS subscription_benefit_uses (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  subscription_id     INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  benefit_key         TEXT NOT NULL,
  used_on             TEXT NOT NULL,
  created_at          INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscription_photos (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  subscription_id     INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  url                 TEXT NOT NULL,
  created_at          INTEGER NOT NULL
);

-- Journal : sert de preuve en cas de contestation d'un prelevement.
CREATE TABLE IF NOT EXISTS subscription_events (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  subscription_id     INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  type                TEXT NOT NULL,
  detail              TEXT,
  created_at          INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscription_events_subscription
  ON subscription_events(subscription_id, created_at);
