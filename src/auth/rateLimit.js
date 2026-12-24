const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;

// Render est derriere Cloudflare, qui ecrase toujours cf-connecting-ip : un
// visiteur ne peut pas le falsifier, contrairement au debut de x-forwarded-for.
function callerIp(req) {
  return (
    String(req.get("cf-connecting-ip") || "").trim() ||
    String(req.get("x-forwarded-for") || "").split(",").pop().trim() ||
    req.ip
  );
}

function limited(key, max) {
  const now = Date.now();
  for (const [stored, value] of attempts) if (value.resetAt <= now) attempts.delete(stored);
  const entry = attempts.get(key) || { count: 0, resetAt: now + WINDOW_MS };
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count > max;
}

module.exports = { callerIp, limited };
