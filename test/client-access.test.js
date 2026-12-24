const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { after, before, test } = require("node:test");

const express = require("express");

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "bbx-access-"));
process.env.DATA_DIR = dataDir;
process.env.ADMIN_PASSWORD = "test-admin";
process.env.ADMIN_SESSION_SECRET = "test-secret";
for (const key of ["BREVO_API_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "DB_FILE", "UPLOADS_DIR"]) {
  delete process.env[key];
}

let db;
let clients;
let server;
let base;
let alice;
let bob;
let ip = 0;

before(async () => {
  ({ db } = require("../src/db"));
  clients = require("../src/db/clients");
  const app = express();
  app.use(express.json());
  app.use("/api/client/session", require("../src/routes/clientSession"));
  app.use("/api/client", require("../src/routes/clientApi"));
  app.use("/api/subscriptions", require("../src/routes/subscriptions"));
  app.use("/", express.urlencoded({ extended: true }), require("../src/routes/auth"));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  alice = clients.createClient({ firstName: "Alice", email: "Alice@Example.test", vehicleModel: "Golf", vehiclePlate: "AA-111-AA" });
  bob = clients.createClient({ firstName: "Bob", email: "bob@example.test", phone: "0600000000" });
});

after(() => {
  server.close();
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

async function call(method, url, { body, cookie, from } = {}) {
  const form = body instanceof FormData;
  const response = await fetch(base + url, {
    method,
    redirect: "manual",
    headers: {
      ...(body && !form ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      "cf-connecting-ip": from || `10.0.0.${(ip += 1)}`,
    },
    body: form ? body : body && JSON.stringify(body),
  });
  const text = await response.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    // Page HTML.
  }
  return { status: response.status, json, text, cookie: (response.headers.get("set-cookie") || "").split(";")[0], raw: response.headers.get("set-cookie") || "" };
}

const lastCode = (email) =>
  db.prepare("SELECT code FROM signup_codes WHERE lower(email) = lower(?) ORDER BY id DESC LIMIT 1").get(email)?.code;

async function login(email) {
  await call("POST", "/api/client/session/request", { body: { email } });
  return call("POST", "/api/client/session/verify", { body: { email, code: lastCode(email) } });
}

test("toutes les routes avec un numero de client refusent un visiteur", async () => {
  const routes = [];
  for (const [prefix, file, param] of [
    ["/api/client", "clientApi", ":idOrSlug"],
    ["/api/subscriptions", "subscriptions", ":card"],
  ]) {
    for (const layer of require(`../src/routes/${file}`).stack) {
      for (const route of [layer.route?.path].flat().filter((item) => item?.includes(param))) {
        for (const method of Object.keys(layer.route.methods)) {
          routes.push([method.toUpperCase(), prefix + route.replace(param, bob.slug).replace(/:\w+/g, "1")]);
        }
      }
    }
  }
  assert.ok(routes.length > 35, `seulement ${routes.length} routes`);
  for (const [method, url] of routes) {
    const result = await call(method, url);
    assert.equal(result.status, 401, `${method} ${url} repond ${result.status}`);
    assert.equal(result.json.error, "login_required");
  }
});

test("un numero inconnu repond comme un vrai", async () => {
  const known = await call("GET", `/api/client/${bob.slug}`);
  const unknown = await call("GET", "/api/client/bbx-999");
  assert.deepEqual([unknown.status, unknown.json], [known.status, known.json]);
});

test("le code ouvre son propre espace et pas celui d'un autre", async () => {
  const opened = await login("alice@example.test");
  assert.equal(opened.json.portalUrl, `/card/${alice.slug}`);
  assert.match(opened.raw, /HttpOnly; SameSite=Lax/);
  assert.equal((await call("GET", `/api/client/${alice.slug}`, { cookie: opened.cookie })).status, 200);
  assert.equal((await call("GET", `/api/client/${alice.card_code}`, { cookie: opened.cookie })).status, 200);
  assert.equal((await call("GET", `/api/client/${bob.slug}`, { cookie: opened.cookie })).status, 401);
  const forged = opened.cookie.replace(/=\d+\./, `=${bob.id}.`);
  assert.equal((await call("GET", `/api/client/${bob.slug}`, { cookie: forged })).status, 401);
});

test("changer l'e-mail d'une fiche deconnecte les anciens appareils", async () => {
  const client = clients.createClient({ firstName: "Eve", email: "eve@example.test" });
  const { cookie } = await login("eve@example.test");
  assert.equal((await call("GET", `/api/client/${client.slug}`, { cookie })).status, 200);
  db.prepare("UPDATE clients SET email = 'nouvelle@example.test' WHERE id = ?").run(client.id);
  assert.equal((await call("GET", `/api/client/${client.slug}`, { cookie })).status, 401);
});

test("une adresse inconnue recoit la meme reponse, sans code", async () => {
  const result = await call("POST", "/api/client/session/request", { body: { email: "inconnu@example.test" } });
  assert.deepEqual([result.status, result.json], [200, { ok: true }]);
  assert.equal(lastCode("inconnu@example.test"), undefined);
});

test("les codes ne servent qu'a leur usage et une seule fois", async () => {
  await call("POST", "/api/client/session/request", { body: { email: "bob@example.test" } });
  const code = lastCode("bob@example.test");
  const wrongDoor = await call("POST", "/api/subscriptions/access/verify", { body: { email: "bob@example.test", code } });
  assert.equal(wrongDoor.status, 400);
  assert.equal((await call("POST", "/api/client/session/verify", { body: { email: "bob@example.test", code } })).status, 400);
});

test("les essais de code sont limites, y compris a l'inscription", async () => {
  for (const url of ["/api/client/session/verify", "/api/client/signup/verify"]) {
    const statuses = [];
    // Adresses IP differentes : la limite tient aussi au compte vise.
    for (let i = 0; i < 12; i += 1) {
      statuses.push((await call("POST", url, { body: { email: "alice@example.test", code: "000000" } })).status);
    }
    assert.equal(statuses.at(-1), 429, url);
  }
});

test("un client connu qui se reinscrit retrouve son compte", async () => {
  const known = clients.createClient({ firstName: "Zoe", email: "zoe@example.test" });
  const count = () => db.prepare("SELECT count(*) AS n FROM clients").get().n;
  const total = count();
  const body = new FormData();
  body.append("firstName", "Zoé");
  body.append("email", "ZOE@example.test");
  assert.equal((await call("POST", "/api/client/signup/request-code", { body })).status, 200);
  const result = await call("POST", "/api/client/signup/verify", { body: { email: "zoe@example.test", code: lastCode("zoe@example.test") } });
  assert.equal(result.json.portalUrl, `/card/${known.slug}`);
  assert.equal(count(), total);
  assert.equal((await call("GET", `/api/client/${known.slug}`, { cookie: result.cookie })).status, 200);
});

test("une inscription ouvre directement le nouvel espace", async () => {
  const body = new FormData();
  body.append("firstName", "Neuf");
  body.append("email", "neuf@example.test");
  await call("POST", "/api/client/signup/request-code", { body });
  const result = await call("POST", "/api/client/signup/verify", { body: { email: "neuf@example.test", code: lastCode("neuf@example.test") } });
  assert.equal((await call("GET", `/api/client/${result.json.client.slug}`, { cookie: result.cookie })).status, 200);
});

test("l'admin ouvre les fiches et les pages publiques restent ouvertes", async () => {
  const admin = await fetch(`${base}/login`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "username=admin&password=test-admin",
  });
  const cookie = admin.headers.get("set-cookie").split(";")[0];
  assert.equal((await call("GET", `/api/client/${bob.slug}`, { cookie })).status, 200);
  for (const url of ["/api/client/public/reviews", "/api/client/public/services", "/api/subscriptions/plans"]) {
    assert.equal((await call("GET", url)).status, 200, url);
  }
});
