const express = require("express");

const {
  ADMIN_PASSWORD,
  ADMIN_USERNAME,
  clearAdminSession,
  isAdminAuthenticated,
  resolveNextUrl,
  setAdminSession,
} = require("../auth/adminSession");

const router = express.Router();

function renderLoginPage({ error = null, next = "/admin" } = {}) {
  const safeNext = typeof next === "string" ? next : "/admin";

  return `
    <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow, noarchive" />
        <title>Bryan Cars - Connexion admin</title>
        <style>
          :root { color-scheme: dark; }
          * { box-sizing: border-box; }
          body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #0b0a09; color: #f6f1e9; font: 16px/1.55 "Archivo Variable", "Segoe UI", system-ui, sans-serif; }
          .card { width: min(100%, 400px); }
          .card img { display: block; width: 72px; height: 72px; border-radius: 50%; }
          h1 { margin: 28px 0 0; font-size: 34px; font-weight: 680; line-height: 1.05; letter-spacing: -.03em; }
          form { margin-top: 32px; display: grid; gap: 20px; }
          label { display: grid; gap: 8px; font-size: 15px; font-weight: 560; }
          input { width: 100%; min-height: 50px; padding: 12px 16px; border: 1px solid #ffffff2b; border-radius: 12px; background: #141210; color: inherit; font: inherit; }
          button { min-height: 50px; border: 0; border-radius: 999px; background: #e8c98a; color: #1a1206; font: inherit; font-weight: 640; cursor: pointer; }
          button:hover { background: #f4dca0; }
          :is(input, button, a):focus-visible { outline: 2px solid #e8c98a; outline-offset: 3px; }
          .error { margin-top: 24px; padding: 14px 16px; border-radius: 12px; background: #3a1a1c; color: #ffd4da; }
          .footer { margin-top: 28px; }
          .footer a { color: #b9b0a3; text-underline-offset: 4px; }
        </style>
      </head>
      <body>
        <div class="card">
          <img alt="" height="72" src="/brand/bc-mark.webp" width="72" />
          <h1>Espace de Bryan Cars</h1>
          ${
            error
              ? `<div class="error" role="alert">${error}</div>`
              : ""
          }
          <form id="admin-login-form" method="POST" action="/login">
            <input name="next" type="hidden" value="${safeNext}" />
            <label>
              <span>Nom d'utilisateur</span>
              <input id="admin-username" name="username" type="text" value="${ADMIN_USERNAME}" autocomplete="username" />
            </label>
            <label>
              <span>Mot de passe</span>
              <input id="admin-password" name="password" type="password" autocomplete="current-password" autofocus />
            </label>
            <button type="submit">Se connecter</button>
          </form>
          <script>
            (() => {
              const form = document.getElementById("admin-login-form");
              const username = document.getElementById("admin-username");
              const password = document.getElementById("admin-password");
              let submitted = false;
              let timer = null;

              function ready() {
                return username && password && username.value.trim() && password.value.length >= 6;
              }

              function submitSoon() {
                if (submitted || !ready()) return;
                clearTimeout(timer);
                timer = setTimeout(() => {
                  if (submitted || !ready()) return;
                  submitted = true;
                  form.requestSubmit();
                }, 260);
              }

              password?.addEventListener("input", submitSoon);
              password?.addEventListener("change", submitSoon);
              window.addEventListener("pageshow", () => {
                const poll = setInterval(() => {
                  submitSoon();
                  if (submitted || ready()) clearInterval(poll);
                }, 180);
                setTimeout(() => clearInterval(poll), 1800);
              });
            })();
          </script>
          <div class="footer">
            <a href="/">Retour au site</a>
          </div>
        </div>
      </body>
    </html>
  `;
}

router.get("/login", (req, res) => {
  const next = resolveNextUrl(req);

  if (isAdminAuthenticated(req)) {
    return res.redirect(next);
  }

  return res.send(renderLoginPage({ next }));
});

router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  const next = resolveNextUrl(req);

  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    setAdminSession(res);
    return res.redirect(next);
  }

  return res.status(401).send(
    renderLoginPage({
      error: "Les identifiants fournis ne correspondent pas.",
      next,
    }),
  );
});

router.get("/logout", (req, res) => {
  clearAdminSession(res);
  return res.redirect("/login");
});

module.exports = router;
