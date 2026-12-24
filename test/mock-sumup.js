// Faux SumUp en memoire pour les tests et les demonstrations locales.
const http = require("http");
const crypto = require("crypto");

function createMockSumup() {
  const checkouts = new Map();
  const instruments = new Map();
  const customers = new Set();
  const state = { decline: false, dropAfterCharge: false, autoSetup: true, charges: [], processed: 0 };
  let sequence = 0;

  const saveCard = (checkout) => {
    const token = crypto.randomUUID();
    const list = instruments.get(checkout.customer_id) || [];
    list.push({
      token,
      active: true,
      type: "card",
      card: { last_4_digits: "4242", type: "VISA" },
      created_at: new Date(Date.now() + (sequence += 1)).toISOString(),
    });
    instruments.set(checkout.customer_id, list);
    checkout.status = "PAID";
  };

  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (state.outage) return req.socket.destroy();
      const body = raw ? JSON.parse(raw) : {};
      const url = new URL(req.url, "http://mock");
      const send = (status, value) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(value === undefined ? "" : JSON.stringify(value));
      };
      const [, , resource, id, sub, token] = url.pathname.split("/");

      if (resource === "customers" && req.method === "POST") {
        if (customers.has(body.customer_id)) return send(409, { error_code: "CUSTOMER_ALREADY_EXISTS" });
        customers.add(body.customer_id);
        return send(201, body);
      }
      if (resource === "customers" && sub === "payment-instruments") {
        const list = instruments.get(id) || [];
        if (req.method === "DELETE") {
          for (const item of list) if (item.token === token) item.active = false;
          res.writeHead(204);
          return res.end();
        }
        return send(200, list);
      }
      if (resource === "checkouts" && req.method === "POST") {
        if ([...checkouts.values()].some((c) => c.checkout_reference === body.checkout_reference)) {
          return send(409, { error_code: "DUPLICATED_CHECKOUT" });
        }
        const checkout = { ...body, id: crypto.randomUUID(), status: "PENDING", transactions: [] };
        if (body.hosted_checkout) checkout.hosted_checkout_url = `${body.redirect_url}`;
        checkouts.set(checkout.id, checkout);
        return send(201, checkout);
      }
      if (resource === "checkouts" && !id) {
        const reference = url.searchParams.get("checkout_reference");
        return send(200, [...checkouts.values()].filter((c) => c.checkout_reference === reference));
      }
      const checkout = checkouts.get(id);
      if (!checkout) return send(404, { error_code: "NOT_FOUND" });
      if (req.method === "PUT") {
        state.processed += 1;
        const card = (instruments.get(body.customer_id) || []).find(
          (item) => item.token === body.token && item.active,
        );
        if (!card || body.credentials_on_file?.initiator !== "merchant") {
          return send(400, { error_code: "INVALID" });
        }
        checkout.status = state.decline ? "FAILED" : "PAID";
        if (checkout.status === "PAID") {
          state.charges.push({ reference: checkout.checkout_reference, amount: checkout.amount });
          checkout.transactions = [{ status: "SUCCESSFUL", timestamp: new Date().toISOString() }];
        }
        if (state.outageAfterCharge) state.outage = true;
        if (state.dropAfterCharge) return req.socket.destroy();
        return send(200, checkout);
      }
      if (state.autoSetup && checkout.status === "PENDING") {
        if (checkout.purpose === "SETUP_RECURRING_PAYMENT") saveCard(checkout);
        else if (checkout.hosted_checkout) {
          checkout.status = "PAID";
          checkout.transactions = [{ status: "SUCCESSFUL", timestamp: new Date().toISOString() }];
        }
      }
      return send(200, checkout);
    });
  });
  return { server, state, checkouts, instruments };
}

module.exports = { createMockSumup };
