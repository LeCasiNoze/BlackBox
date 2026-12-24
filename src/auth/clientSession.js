const crypto = require("crypto");

const { isAdminAuthenticated } = require("./adminSession");
const { getClientById, getClientBySlugOrCardCode } = require("../db/clients");
const { getSetting, setSetting } = require("../db/settings");

const COOKIE = "bbx_client";
const SESSION_SECONDS = 180 * 24 * 60 * 60;

function sessionSecret() {
  let secret = getSetting("client_session_secret");
  if (!secret) {
    secret = crypto.randomBytes(32).toString("hex");
    setSetting("client_session_secret", secret);
  }
  return secret;
}

// L'e-mail fait partie de la signature : si l'atelier le change, les appareils
// connectes avec l'ancien sont deconnectes.
const sign = (client, expires) =>
  crypto
    .createHmac("sha256", sessionSecret())
    .update(`${client.id}.${expires}.${String(client.email || "").toLowerCase()}`)
    .digest("hex");

function writeCookie(req, res, value, maxAge) {
  const secure = req.get("x-forwarded-proto") === "https" || req.secure ? "; Secure" : "";
  // Lax et non Strict : le retour de SumUp et les liens des e-mails doivent
  // arriver connectes.
  res.append(
    "Set-Cookie",
    `${COOKIE}=${value}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Lax${secure}`,
  );
}

function openClientSession(req, res, client) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  writeCookie(req, res, `${client.id}.${expires}.${sign(client, expires)}`, SESSION_SECONDS);
}

const closeClientSession = (req, res) => writeCookie(req, res, "", 0);

function readClientSession(req) {
  const match = /(?:^|;\s*)bbx_client=(\d+)\.(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(
    req.headers.cookie || "",
  );
  if (!match || Number(match[2]) < Date.now() / 1000) return null;
  const client = getClientById(Number(match[1]));
  if (!client) return null;
  const expected = sign(client, match[2]);
  if (!crypto.timingSafeEqual(Buffer.from(match[3]), Buffer.from(expected))) return null;
  return { client, expires: Number(match[2]) };
}

// A brancher avec router.param : s'execute avant toute route (et tout envoi de
// fichier) dont l'adresse contient un numero de client. La reponse est la meme
// que le compte existe ou non.
function guardClientParam(req, res, next, slugOrCode) {
  if (isAdminAuthenticated(req)) return next();
  const session = readClientSession(req);
  const target = session && getClientBySlugOrCardCode(slugOrCode);
  if (!target || target.id !== session.client.id) {
    return res.status(401).json({ ok: false, error: "login_required" });
  }
  if (session.expires - Date.now() / 1000 < SESSION_SECONDS / 2) {
    openClientSession(req, res, session.client);
  }
  return next();
}

module.exports = {
  closeClientSession,
  guardClientParam,
  openClientSession,
};
