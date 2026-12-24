// Les echeances suivent le calendrier francais, quel que soit le fuseau du
// serveur (Render tourne en UTC).
const PARIS_TIMEZONE = "Europe/Paris";

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: PARIS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function parisParts(date = new Date()) {
  return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
}

function parisToday(date = new Date()) {
  const { year, month, day } = parisParts(date);
  return `${year}-${month}-${day}`;
}

function parisHour(date = new Date()) {
  return Number(parisParts(date).hour);
}

function toUtc(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(dateKey, days) {
  const date = toUtc(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Un abonnement pris le 31 est preleve le dernier jour des mois plus courts.
function addMonths(dateKey, months) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

function weekday(dateKey) {
  return toUtc(dateKey).getUTCDay();
}

module.exports = { addDays, addMonths, parisHour, parisToday, weekday };
