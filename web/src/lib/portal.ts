export type DayStatus = "free" | "mine" | "busy" | "done" | "closed" | "later";
export type AppointmentSlot = "morning" | "afternoon";
export type AppointmentLocation = "atelier" | "domicile";
export type AppointmentStatus =
  | "requested"
  | "confirmed"
  | "done"
  | "cancelled";

type DatedAppointment = {
  date: string;
  time: string | null;
  slot?: AppointmentSlot | null;
};

type DateLabelOptions = {
  weekday?: "long" | "short" | "narrow";
  day?: "numeric" | "2-digit";
  month?: "numeric" | "2-digit" | "long" | "short" | "narrow";
  year?: "numeric" | "2-digit";
};

const SLOT_DEFAULT_TIMES: Record<AppointmentSlot, string> = {
  morning: "09:00",
  afternoon: "14:00",
};

const SLOT_END_TIMES: Record<AppointmentSlot, string> = {
  morning: "12:00",
  afternoon: "18:00",
};

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function addMonthsIso(iso: string, delta: number) {
  const [yearValue, monthValue] = iso.split("-").map(Number);
  if (!yearValue || !monthValue) return iso;
  const next = new Date(yearValue, monthValue - 1 + delta, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
}

export function isPastDay(dateStr: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return target < today;
}

export function canChangeDay(dateStr: string) {
  const dayStart = new Date(`${dateStr}T00:00:00`);
  const limit = new Date(dayStart.getTime() - 24 * 60 * 60 * 1000);
  return Date.now() < limit.getTime();
}

// Pastille date (jour + mois court) : formatDateFR garde toujours mois/annee
// par defaut, donc on expose les deux morceaux separement.
export function dateBlockParts(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00`);
  if (!dateStr || Number.isNaN(date.getTime())) {
    return { day: "--", month: "" };
  }
  return {
    day: String(date.getDate()),
    month: date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""),
  };
}

export function formatDateFR(dateStr: string, options: DateLabelOptions = {}) {
  if (!dateStr) return "--";

  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;

  return date.toLocaleDateString("fr-FR", {
    day: options.day ?? "2-digit",
    month: options.month ?? "long",
    year: options.year ?? "numeric",
    weekday: options.weekday,
  });
}

/** Date sans l'année imposée par formatDateFR. */
export function frDate(dateStr: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("fr-FR", options);
}

export function formatUnixDateFR(
  timestamp: number | null | undefined,
  options: DateLabelOptions = {},
) {
  if (!timestamp) return "--";

  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("fr-FR", {
    day: options.day ?? "2-digit",
    month: options.month ?? "long",
    year: options.year ?? "numeric",
    weekday: options.weekday,
  });
}

export function formatUnixDateTimeFR(timestamp: number | null | undefined) {
  if (!timestamp) return "--";

  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function unixToDateInputValue(timestamp: number | null | undefined) {
  if (!timestamp) return "";

  const date = new Date(timestamp * 1000);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatTimeHHMM(time: string | null) {
  if (!time) return "--";
  return time.slice(0, 5);
}

export function normalizeAppointmentSlot(
  slot: AppointmentSlot | null | undefined,
  time?: string | null,
): AppointmentSlot {
  if (slot === "morning" || slot === "afternoon") {
    return slot;
  }

  if (time) {
    const hour = Number(time.slice(0, 2));
    if (Number.isFinite(hour) && hour >= 14) {
      return "afternoon";
    }
  }

  return "morning";
}

export function defaultTimeForSlot(slot: AppointmentSlot) {
  return SLOT_DEFAULT_TIMES[normalizeAppointmentSlot(slot)];
}

export function slotWindowLabel(slot: AppointmentSlot) {
  return normalizeAppointmentSlot(slot) === "afternoon"
    ? "14h-18h"
    : "9h-12h";
}

export function slotLabel(slot: AppointmentSlot) {
  return normalizeAppointmentSlot(slot) === "afternoon"
    ? "Après-midi"
    : "Matin";
}

export function slotShortLabel(slot: AppointmentSlot) {
  return normalizeAppointmentSlot(slot) === "afternoon" ? "AP" : "AM";
}

export function slotIsPast(dateStr: string, slot: AppointmentSlot) {
  const endTime = SLOT_END_TIMES[normalizeAppointmentSlot(slot)];
  return Date.now() > new Date(`${dateStr}T${endTime}:00`).getTime();
}

export function appointmentDateTime(appointment: DatedAppointment) {
  const slot = normalizeAppointmentSlot(appointment.slot, appointment.time);
  const time = appointment.time ?? defaultTimeForSlot(slot);
  return new Date(`${appointment.date}T${time}:00`);
}

export function appointmentIsPast(appointment: DatedAppointment) {
  const slot = normalizeAppointmentSlot(appointment.slot, appointment.time);
  return slotIsPast(appointment.date, slot);
}

export function appointmentStatusLabel(status: AppointmentStatus) {
  switch (status) {
    case "requested":
      return "En attente";
    case "confirmed":
      return "Confirmé";
    case "done":
      return "Effectué";
    case "cancelled":
      return "Annulé";
    default:
      return status;
  }
}

export function appointmentStatusClasses(status: AppointmentStatus) {
  switch (status) {
    case "requested":
      return "border-amber-400/35 bg-amber-300/10 text-amber-100";
    case "confirmed":
      return "border-sky-400/35 bg-sky-300/10 text-sky-100";
    case "done":
      return "border-emerald-400/35 bg-emerald-300/10 text-emerald-100";
    case "cancelled":
      return "border-rose-400/35 bg-rose-300/10 text-rose-100";
    default:
      return "border-white/10 bg-white/5 text-white";
  }
}

export function locationLabel(location: AppointmentLocation | null | undefined) {
  switch (location) {
    case "atelier":
      return "À l'atelier";
    case "domicile":
      return "À domicile";
    default:
      return "Lieu à confirmer";
  }
}

export function locationClasses(
  location: AppointmentLocation | null | undefined,
) {
  switch (location) {
    case "atelier":
      return "border-sky-400/35 bg-sky-300/10 text-sky-100";
    case "domicile":
      return "border-fuchsia-400/35 bg-fuchsia-300/10 text-fuchsia-100";
    default:
      return "border-white/10 bg-white/5 text-white/70";
  }
}

export function weekdayLabel(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00`);
  const map = ["D", "LU", "MA", "ME", "JE", "VE", "SA"];
  return map[date.getDay()] ?? "";
}

export function normalizePhoneForTel(phone: string) {
  return phone.replace(/\s+/g, "");
}

export function clampNumber(value: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return Math.min(Math.max(value, min), max);
}
