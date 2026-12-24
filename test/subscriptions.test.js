const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { after, before, beforeEach, test } = require("node:test");

const { createMockSumup } = require("./mock-sumup");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "bbx-test-"));
process.env.DATA_DIR = dataDir;
process.env.SUMUP_API_KEY = "test";
process.env.SUMUP_MERCHANT_CODE = "TEST";
for (const key of ["BREVO_API_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "DB_FILE", "UPLOADS_DIR"]) {
  delete process.env[key];
}

const mock = createMockSumup();
let db;
let subs;
let billing;
let clients;
let appointments;
let dates;
let today;

before(async () => {
  await new Promise((resolve) => mock.server.listen(0, resolve));
  process.env.SUMUP_API_BASE_URL = `http://127.0.0.1:${mock.server.address().port}`;
  ({ db } = require("../src/db"));
  subs = require("../src/db/subscriptions");
  billing = require("../src/services/subscriptionBilling");
  clients = require("../src/db/clients");
  appointments = require("../src/db/appointments");
  dates = require("../src/services/parisDate");
  today = dates.parisToday();
});

after(() => {
  mock.server.close();
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

beforeEach(() => {
  Object.assign(mock.state, { decline: false, dropAfterCharge: false, charges: [], processed: 0 });
});

let counter = 0;
async function subscribe(planKey = "privilege", surchargeCents = 0) {
  counter += 1;
  const client = clients.createClient({
    firstName: "Test",
    lastName: `Client ${counter}`,
    clientType: "bbx",
    vehicleModel: "Golf",
    vehiclePlate: `AA-${counter}-AA`,
  });
  const vehicle = require("../src/db/vehicles").listVehiclesByClient(client.id)[0];
  const subscription = subs.createIncompleteSubscription({
    clientId: client.id,
    vehicle,
    vehicleSize: surchargeCents ? "large" : "standard",
    plan: require("../src/config/subscriptionPlans").getSubscriptionPlan(planKey),
    surchargeCents,
    consentText: "ok",
    conditionScore: 8,
  });
  await billing.startCardSetup(subscription);
  return { client, vehicle, id: subscription.id };
}

const payments = (id) =>
  db.prepare(`SELECT * FROM subscription_payments WHERE subscription_id = ? ORDER BY period_index`).all(id);

// Recule toute la vie de l'abonnement pour simuler le temps qui passe.
function shiftPast(id, months) {
  const back = (day) => (day ? dates.addMonths(day, -months) : day);
  const sub = subs.getSubscriptionById(id);
  subs.updateSubscription(id, {
    anchor_on: back(sub.anchor_on),
    started_on: back(sub.started_on),
    commitment_end: back(sub.commitment_end),
  });
}

test("addMonths garde le dernier jour du mois", () => {
  assert.equal(dates.addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(dates.addMonths("2026-12-12", 2), "2027-02-12");
});

test("l'inscription debite une fois, active, cree le soin et le statut Fondateur", async () => {
  const { client, id } = await subscribe();
  const results = await Promise.all([billing.confirmCardSetup(id), billing.confirmCardSetup(id)]);
  assert.ok(results.some((result) => result.ok));
  assert.deepEqual(mock.state.charges.map((charge) => charge.amount), [109]);
  const sub = subs.getSubscriptionById(id);
  assert.equal(sub.status, "active");
  assert.equal(sub.commitment_end, dates.addDays(dates.addMonths(today, 12), -1));
  assert.equal(subs.listUsableWashes(client.id, today).length, 1);
  assert.equal(clients.getClientById(client.id).is_founder, 1);
  assert.equal(clients.getClientById(client.id).bc_points, 218);
});

test("carte refusee a l'inscription : rien d'actif, puis nouvelle carte acceptee", async () => {
  const { client, id } = await subscribe();
  mock.state.decline = true;
  assert.equal((await billing.confirmCardSetup(id)).error, "payment_refused");
  assert.equal(subs.getSubscriptionById(id).status, "incomplete");
  assert.equal(clients.getClientById(client.id).is_founder, 0);
  mock.state.decline = false;
  await billing.startCardSetup(subs.getSubscriptionById(id));
  assert.equal((await billing.confirmCardSetup(id)).ok, true);
  assert.equal(payments(id).length, 1);
  assert.equal(mock.state.charges.length, 1);
});

test("coupure reseau pendant le debit : jamais de second debit", async () => {
  const { id } = await subscribe();
  mock.state.dropAfterCharge = true;
  mock.state.outageAfterCharge = true;
  assert.equal((await billing.confirmCardSetup(id)).error, "payment_pending");
  assert.equal(payments(id)[0].status, "processing");
  Object.assign(mock.state, { dropAfterCharge: false, outageAfterCharge: false, outage: false });
  assert.equal((await billing.chargeCurrentPeriod(id)).error, "payment_pending");
  db.prepare(`UPDATE subscription_payments SET processing_at = 0 WHERE subscription_id = ?`).run(id);
  await billing.runSubscriptionTasks({ hour: 9 });
  await billing.chargeCurrentPeriod(id);
  assert.equal(mock.state.charges.length, 1);
  assert.equal(subs.getSubscriptionById(id).status, "active");
});

test("echeance suivante debitee le bon jour, une seule fois, jamais avant 8 h", async () => {
  const { client, id } = await subscribe();
  await billing.confirmCardSetup(id);
  const due = dates.addMonths(today, 1);
  await billing.runSubscriptionTasks({ today: dates.addDays(due, -1), hour: 9 });
  assert.equal(payments(id).length, 1);
  shiftPast(id, 1);
  await billing.runSubscriptionTasks({ hour: 7 });
  assert.equal(payments(id).length, 1);
  await billing.runSubscriptionTasks({ hour: 9 });
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(payments(id).length, 2);
  assert.equal(payments(id)[1].period_start, today);
  assert.equal(subs.listUsableWashes(client.id, today).length, 2);
});

test("impaye : quatre tentatives, soins bloques, puis reprise sans rattrapage", async () => {
  const { client, id } = await subscribe();
  await billing.confirmCardSetup(id);
  shiftPast(id, 1);
  mock.state.decline = true;
  for (const offset of [0, 1, 2, 3, 5, 6, 9, 10, 20]) {
    await billing.runSubscriptionTasks({ today: dates.addDays(today, offset), hour: 9 });
  }
  assert.equal(payments(id)[1].attempts, 4);
  assert.equal(payments(id)[1].next_attempt_on, null);
  assert.equal(subs.getSubscriptionById(id).status, "past_due");
  assert.equal(subs.listUsableWashes(client.id, today).length, 0);

  shiftPast(id, 3);
  mock.state.decline = false;
  assert.equal((await billing.chargeCurrentPeriod(id)).ok, true);
  assert.equal(payments(id).length, 2);
  assert.equal(payments(id)[1].period_start, today);
  assert.equal(subs.nextPeriodIndex(subs.getSubscriptionById(id)), 2);
  assert.equal(subs.periodStart(subs.getSubscriptionById(id), 2), dates.addMonths(today, 1));
});

test("remise de renouvellement : deuxieme annee, hors supplement", async () => {
  const { id } = await subscribe("black", 3900);
  await billing.confirmCardSetup(id);
  for (let month = 1; month <= 12; month += 1) {
    shiftPast(id, 1);
    await billing.runSubscriptionTasks({ hour: 9 });
  }
  const rows = payments(id);
  assert.equal(rows.length, 13);
  assert.equal(rows[11].amount_cents, 14900 + 3900);
  assert.equal(rows[12].amount_cents, 12665 + 3900);
  assert.equal(rows[12].discount_percent, 15);
  assert.ok(subs.getSubscriptionById(id).commitment_end > dates.addMonths(today, 11));
});

test("resiliation a l'echeance : plus aucun debit ensuite", async () => {
  const { client, id } = await subscribe("essential");
  await billing.confirmCardSetup(id);
  subs.requestCancellation(id, { reason: "vehicle_sold" });
  shiftPast(id, 3);
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(payments(id).length, 1);
  db.prepare(`UPDATE subscription_payments SET period_end = ? WHERE subscription_id = ?`).run(
    dates.addDays(today, -1),
    id,
  );
  subs.resolveCancellation(id, true);
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(subs.getSubscriptionById(id).status, "ended");
  assert.equal(subs.getSubscriptionById(id).card_token, null);
  assert.equal(clients.getClientById(client.id).is_founder, 0);
  assert.equal(mock.state.charges.length, 1);
});

test("soin inclus : reserve, annule, rendu, puis utilise ; retractation remboursee", async () => {
  const { client, vehicle, id } = await subscribe();
  await billing.confirmCardSetup(id);
  const day = dates.addDays(today, 3);
  const wash = subs.listUsableWashes(client.id, day)[0];
  const book = () => {
    const created = appointments.createRequestedAppointmentForSlot({
      clientId: client.id,
      vehicleId: vehicle.id,
      dateStr: day,
      slot: "morning",
      time: "09:00",
      location: "atelier",
      status: "confirmed",
      priceStatus: "approved",
    });
    appointments.finalizeIncludedAppointment(created);
    assert.equal(subs.bookWash(wash.id, created), 1);
    return created;
  };
  const first = book();
  assert.equal(appointments.getAppointmentById(first).approved_price_cents, 0);
  assert.equal(subs.listUsableWashes(client.id, day).length, 0);
  assert.equal(subs.bookWash(wash.id, first), 0);
  appointments.cancelAppointmentAndRefund(first);
  assert.equal(subs.listUsableWashes(client.id, day).length, 1);

  const second = book();
  const result = subs.withdrawSubscription(id);
  assert.equal(result.refundCents, 10900);
  assert.deepEqual(result.appointmentIds, [second]);
  assert.equal(subs.getSubscriptionById(id).refund_due_cents, 10900);
  assert.equal(clients.getClientById(client.id).bc_points, 0);
  subs.markRefundDone(id);
  assert.equal(payments(id)[0].status, "refunded");
});

test("un Fondateur a vie le reste sans abonnement", () => {
  const client = clients.createClient({ firstName: "A", lastName: "Vie", clientType: "bbx", isFounder: true });
  clients.refreshFounderStatus(client.id);
  clients.expireTemporaryFounders();
  assert.equal(clients.getClientById(client.id).is_founder, 1);
});

const outage = (on) =>
  Object.assign(mock.state, on
    ? { dropAfterCharge: true, outageAfterCharge: true }
    : { dropAfterCharge: false, outageAfterCharge: false, outage: false });
const makeStuck = (id, processingAt = 0) =>
  db
    .prepare(`UPDATE subscription_payments SET processing_at = ? WHERE subscription_id = ? AND status = 'processing'`)
    .run(processingAt, id);

test("deuxieme inscription pendant un debit incertain : un seul debit", async () => {
  const { client, vehicle, id } = await subscribe();
  const second = subs.createIncompleteSubscription({
    clientId: client.id,
    vehicle: { ...vehicle, id: vehicle.id },
    vehicleSize: "standard",
    plan: require("../src/config/subscriptionPlans").getSubscriptionPlan("privilege"),
    surchargeCents: 0,
    consentText: "ok",
    conditionScore: 8,
  });
  // La creation a remplace la premiere tentative, restee sans paiement.
  assert.equal(subs.getSubscriptionById(id), null);
  await billing.startCardSetup(second);
  outage(true);
  assert.equal((await billing.confirmCardSetup(second.id)).error, "payment_pending");
  outage(false);
  assert.equal(subs.vehicleBlocker(vehicle.id), "payment_pending");

  const third = subs.createIncompleteSubscription({
    clientId: client.id,
    vehicle,
    vehicleSize: "standard",
    plan: require("../src/config/subscriptionPlans").getSubscriptionPlan("privilege"),
    surchargeCents: 0,
    consentText: "ok",
    conditionScore: 8,
  });
  await billing.startCardSetup(third);
  assert.equal((await billing.confirmCardSetup(third.id)).error, "payment_pending");
  makeStuck(second.id);
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(subs.getSubscriptionById(second.id).status, "active");
  assert.equal((await billing.chargeCurrentPeriod(third.id)).error, "vehicle_already_subscribed");
  assert.equal(mock.state.charges.length, 1);
});

test("resiliation demandee pendant un debit en attente : le debit est suspendu", async () => {
  const { id } = await subscribe();
  await billing.confirmCardSetup(id);
  shiftPast(id, 1);
  const payment = subs.claimPaymentForCharge(subs.ensurePaymentForPeriod(id).id);
  assert.equal(payment.status, "processing");
  subs.requestCancellation(id, { reason: "moving" });
  makeStuck(id);
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(payments(id)[1].status, "pending");
  assert.equal((await billing.chargeCurrentPeriod(id)).error, "charge_paused");
  await billing.startCardSetup(subs.getSubscriptionById(id));
  assert.equal((await billing.confirmCardSetup(id)).error, "charge_paused");
  assert.equal(mock.state.charges.length, 1);

  subs.resolveCancellation(id, false);
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(mock.state.charges.length, 2);
  assert.equal(payments(id)[1].status, "paid");
});

test("resiliation acceptee avec un impaye : l'impaye n'est plus debite", async () => {
  const { id } = await subscribe();
  await billing.confirmCardSetup(id);
  shiftPast(id, 1);
  db.prepare(`UPDATE subscription_payments SET period_end = ? WHERE subscription_id = ?`).run(
    dates.addDays(today, -1),
    id,
  );
  mock.state.decline = true;
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(subs.getSubscriptionById(id).status, "past_due");
  mock.state.decline = false;
  subs.requestCancellation(id, { reason: "moving" });
  subs.resolveCancellation(id, true);
  assert.equal((await billing.chargeCurrentPeriod(id)).error, "charge_paused");
  assert.equal(mock.state.charges.length, 1);
});

test("paiement jamais tranche par SumUp : une seule alerte, aucun nouveau debit", async () => {
  const { id } = await subscribe();
  await billing.confirmCardSetup(id);
  shiftPast(id, 1);
  const mails = require("../src/services/subscriptionMails");
  const send = mails.sendPaymentStuck;
  let sent = 0;
  mails.sendPaymentStuck = async (input) => {
    await send(input);
    sent += 1;
  };
  const { id: paymentId } = subs.claimPaymentForCharge(subs.ensurePaymentForPeriod(id).id);
  subs.updateSubscription(id, { card_token: null });
  makeStuck(id);
  await billing.runSubscriptionTasks({ hour: 9 });
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(subs.getSubscriptionPaymentById(paymentId).status, "processing");
  mails.sendPaymentStuck = send;
  assert.equal(sent, 1);
  assert.equal(mock.state.charges.length, 1);
});

test("la remise de deuxieme annee reste due apres un impaye regle", async () => {
  const { id } = await subscribe();
  await billing.confirmCardSetup(id);
  db.prepare(`UPDATE subscription_payments SET attempts = 4 WHERE subscription_id = ?`).run(id);
  shiftPast(id, 12);
  const next = subs.ensurePaymentForPeriod(id);
  assert.equal(next.period_start, today);
  assert.equal(next.discount_percent, 10);
  assert.equal(next.amount_cents, 9810);
});

test("avis de reconduction : note seulement quand l'e-mail est parti", async () => {
  const { id } = await subscribe();
  await billing.confirmCardSetup(id);
  subs.updateSubscription(id, { commitment_end: dates.addDays(today, 30) });
  await billing.runSubscriptionTasks({ hour: 9 });
  assert.equal(subs.getSubscriptionById(id).renewal_notice_for, null);
});

test("soin deja commence : ni annulable, ni rembourse a la retractation", async () => {
  const { client, vehicle, id } = await subscribe();
  await billing.confirmCardSetup(id);
  const yesterday = dates.addDays(today, -1);
  assert.equal(subs.careHasStarted({ date: yesterday, time: "14:00" }), true);
  assert.equal(subs.careHasStarted({ date: dates.addDays(today, 1), time: "09:00" }), false);
  const appointmentId = appointments.createRequestedAppointmentForSlot({
    clientId: client.id,
    vehicleId: vehicle.id,
    dateStr: yesterday,
    slot: "morning",
    time: "09:00",
    location: "atelier",
    status: "confirmed",
    priceStatus: "approved",
  });
  assert.equal(subs.bookWash(subs.listUsableWashes(client.id, today)[0].id, appointmentId), 1);
  const result = subs.withdrawSubscription(id);
  assert.equal(result.refundCents, 0);
  assert.deepEqual(result.appointmentIds, []);
});
