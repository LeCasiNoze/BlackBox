const express = require("express");

const { closeClientSession, openClientSession } = require("../auth/clientSession");
const { callerIp, limited } = require("../auth/rateLimit");
const { getClientByEmail } = require("../db/clients");
const { consumeSignupCode, createSignupCode } = require("../db/signup_codes");
const { sendAccessCode } = require("../services/subscriptionMails");

const router = express.Router();

const clientFromEmail = (body) => {
  const email = String(body?.email || "").trim().toLowerCase();
  return email ? getClientByEmail(email) : null;
};

// La reponse est la meme, et aussi rapide, que le compte existe ou non.
router.post("/request", (req, res) => {
  if (limited(`login:${callerIp(req)}`, 8)) {
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }
  const client = clientFromEmail(req.body);
  if (client && !limited(`login-mail:${client.id}`, 5)) {
    const { code } = createSignupCode({
      email: client.email,
      payload: { purpose: "portal", clientId: client.id },
      ttlMinutes: 15,
    });
    sendAccessCode({ client, code, purpose: "portal" })
      .then((sent) => {
        if (!sent) console.error(`[PORTAIL] code non envoye au client ${client.id}`);
      })
      .catch((error) => console.error("[PORTAIL] code de connexion:", error));
  }
  return res.json({ ok: true });
});

router.post("/verify", (req, res) => {
  const client = clientFromEmail(req.body);
  if (
    limited(`login-code:${callerIp(req)}`, 10) ||
    (client && limited(`login-code:client:${client.id}`, 10))
  ) {
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }
  const payload = client ? consumeSignupCode(client.email, String(req.body?.code || "")) : null;
  if (payload?.purpose !== "portal" || payload.clientId !== client.id) {
    return res.status(400).json({ ok: false, error: "invalid_or_expired_code" });
  }
  openClientSession(req, res, client);
  return res.json({ ok: true, portalUrl: `/card/${encodeURIComponent(client.slug)}` });
});

router.post("/close", (req, res) => {
  closeClientSession(req, res);
  return res.json({ ok: true });
});

module.exports = router;
