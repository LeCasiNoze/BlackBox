import * as React from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

import { euros, postJson, requestJson } from "../site/api";
import { cn, frDate, slotIsPast, slotLabel } from "../lib/portal";
import type { AppointmentSlot, DayStatus } from "../lib/portal";

export type BookingDay = {
  date: string;
  day: number;
  slots: Record<AppointmentSlot, { status: DayStatus; time: string | null; appointmentId: number | null }>;
};
export type BookingMonth = { iso: string; label: string; days: BookingDay[] };

/** Ce que le client est en droit de réserver. */
export type BookingRight =
  | { kind: "included"; key: string; title: string; vehicleId: number | null; vehicleLabel: string; from: string; until: string }
  | { kind: "quote"; key: string; title: string; quoteId: number; vehicleLabel: string; paidCents: number }
  | { kind: "pro"; key: string; title: string };

const SLOTS: AppointmentSlot[] = ["morning", "afternoon"];
const TIMES: Record<AppointmentSlot, string[]> = {
  morning: ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00"],
  afternoon: ["14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00"],
};
const WEEKDAYS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const STATUS_LABELS: Record<DayStatus, string> = {
  free: "Libre",
  mine: "Votre rendez-vous",
  busy: "Complet",
  done: "Passé",
  closed: "Fermé",
  later: "Pas encore ouvert",
};
const ERRORS: Record<string, string> = {
  slot_taken: "Ce créneau vient d'être pris. Choisissez-en un autre.",
  no_included_care: "Aucun soin compris n'est disponible à cette date.",
  closed_day: "L'atelier est fermé ce jour-là.",
  too_far_ahead: "Le planning n'est pas encore ouvert à cette date.",
  slot_already_passed: "Ce créneau est déjà passé.",
  vehicle_text_required: "Indiquez le véhicule concerné.",
  invalid_quote: "Ce devis doit être payé avant de choisir un créneau.",
};

const shiftMonth = (iso: string, delta: number) => {
  const [year, month] = iso.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};
const fullDay = (iso: string) => frDate(iso, { weekday: "long", day: "numeric", month: "long" });

type Props = {
  card: string;
  month: BookingMonth;
  lastBookableDate: string;
  rights: BookingRight[];
  waitlist: Array<{ date: string; slot: AppointmentSlot }>;
  onMonth: (iso: string) => void;
  onOpenAppointment: (id: number) => void;
  onBooked: () => void;
};

export function Booking({ card, month, lastBookableDate, rights, waitlist, onMonth, onOpenAppointment, onBooked }: Props) {
  const [rightKey, setRightKey] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<{ date: string; slot: AppointmentSlot } | null>(null);
  const [openDate, setOpenDate] = React.useState<string | null>(null);
  const [time, setTime] = React.useState("09:00");
  const [eve, setEve] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [vehicleText, setVehicleText] = React.useState("");
  const [waiting, setWaiting] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const panel = React.useRef<HTMLDivElement>(null);

  const right = rights.find((item) => item.key === rightKey) ?? rights[0];
  const pro = right.kind === "pro";
  const inRange = (date: string) => right.kind !== "included" || (date >= right.from && date <= right.until);
  const bookable = (day: BookingDay, slot: AppointmentSlot) =>
    inRange(day.date) && !slotIsPast(day.date, slot) &&
    (day.slots[slot].status === "free" || (pro && day.slots[slot].status === "mine"));
  const day = month.days.find((item) => item.date === openDate) ?? null;
  const pickedDay = picked && month.days.find((item) => item.date === picked.date);
  const offset = month.days.length ? (new Date(`${month.days[0].date}T12:00:00`).getDay() + 6) % 7 : 0;
  const currentMonth = new Date().toLocaleDateString("fr-CA").slice(0, 7);
  const anyFree = month.days.some((item) => SLOTS.some((slot) => bookable(item, slot)));

  function openDay(date: string) {
    setOpenDate(date);
    setPicked(null);
    setError(null);
    if (window.innerWidth < 900) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }

  function pick(item: BookingDay, slot: AppointmentSlot) {
    setPicked({ date: item.date, slot });
    setEve(false);
    setTime(item.slots[slot].time ?? TIMES[slot][0]);
    setError(null);
  }

  async function book() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("date", picked.date);
    body.set("slot", picked.slot);
    body.set("time", time);
    if (eve) body.set("eveDropOff", "true");
    if (note.trim()) body.set("clientNote", note.trim());
    if (right.kind === "pro") body.set("vehicleText", vehicleText.trim());
    if (right.kind === "quote") body.set("quoteId", String(right.quoteId));
    if (right.kind === "included") {
      body.set("included", "true");
      if (right.vehicleId) body.set("vehicleId", String(right.vehicleId));
    }
    try {
      await requestJson(`/api/client/${encodeURIComponent(card)}/book`, { method: "POST", body });
      onBooked();
    } catch (failure) {
      setError(ERRORS[failure instanceof Error ? failure.message : ""] || "Le rendez-vous n'a pas pu être enregistré. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  async function wait(date: string, slot: AppointmentSlot) {
    try {
      await postJson(`/api/client/${encodeURIComponent(card)}/waitlist`, { date, slot });
      setWaiting((current) => [...current, `${date}:${slot}`]);
    } catch {
      setError("L'inscription sur la liste d'attente n'a pas abouti.");
    }
  }
  const isWaiting = (date: string, slot: AppointmentSlot) =>
    waiting.includes(`${date}:${slot}`) || waitlist.some((item) => item.date === date && item.slot === slot);

  return (
    <div className="booking">
      {rights.length > 1 && (
        <div className="booking-rights" role="group" aria-label="Ce que je réserve">
          {rights.map((item) => (
            <button aria-pressed={item.key === right.key} key={item.key} onClick={() => { setRightKey(item.key); setPicked(null); }} type="button">
              <strong>{item.title}</strong>
              {item.kind !== "pro" && <span className="muted">{item.vehicleLabel}</span>}
            </button>
          ))}
        </div>
      )}

      <div className="booking-grid">
        <div className="pane">
          <div className="calendar-head">
            <button aria-label="Mois précédent" className="icon-btn" disabled={month.iso <= currentMonth} onClick={() => onMonth(shiftMonth(month.iso, -1))} type="button"><ArrowLeft /></button>
            <h2>{month.label}</h2>
            <button aria-label="Mois suivant" className="icon-btn" disabled={shiftMonth(month.iso, 1) > lastBookableDate.slice(0, 7)} onClick={() => onMonth(shiftMonth(month.iso, 1))} type="button"><ArrowRight /></button>
          </div>
          <div aria-hidden="true" className="calendar calendar-week">{WEEKDAYS.map((name) => <span key={name}>{name}</span>)}</div>
          <div className="calendar">
            {month.days.map((item, index) => {
              const free = SLOTS.filter((slot) => bookable(item, slot));
              const mine = SLOTS.some((slot) => item.slots[slot].status === "mine");
              const full = !free.length && inRange(item.date) && SLOTS.some((slot) => item.slots[slot].status === "busy");
              return (
                <button
                  aria-label={`${fullDay(item.date)}, ${mine ? "votre rendez-vous" : free.length ? `${free.length} créneau${free.length > 1 ? "x" : ""} libre${free.length > 1 ? "s" : ""}` : full ? "complet" : "indisponible"}`}
                  aria-pressed={openDate === item.date}
                  className={cn("calendar-day", mine && "is-mine")}
                  disabled={!free.length && !mine && !full}
                  key={item.date}
                  onClick={() => openDay(item.date)}
                  style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
                  type="button"
                >
                  {item.day}
                  <span aria-hidden="true">{SLOTS.map((slot) => <i data-lit={bookable(item, slot) || undefined} data-mine={item.slots[slot].status === "mine" || undefined} key={slot} />)}</span>
                </button>
              );
            })}
          </div>
          <p className="muted calendar-key"><i data-lit /> libre le matin ou l'après-midi</p>
          {!anyFree && <p className="notice">Aucun créneau libre ce mois-ci. Regardez le mois suivant.</p>}
        </div>

        <div className="pane booking-panel" ref={panel}>
          {!day && (
            <>
              <h2>{right.title}</h2>
              {right.kind === "included" && <p className="muted">Compris dans votre abonnement, à utiliser avant le {frDate(right.until, { day: "numeric", month: "long", year: "numeric" })}.</p>}
              {right.kind === "quote" && <p className="muted">Devis payé, {euros(right.paidCents)}.</p>}
              <p>Choisissez un jour allumé dans le calendrier.</p>
            </>
          )}
          {day && (
            <>
              <h2>{fullDay(day.date)}</h2>
              <div className="slot-list">
                {SLOTS.map((slot) => {
                  const info = day.slots[slot];
                  const free = bookable(day, slot);
                  return (
                    <div key={slot}>
                      <button aria-pressed={picked?.slot === slot && picked.date === day.date} className="slot" disabled={!free} onClick={() => pick(day, slot)} type="button">
                        <strong>{slotLabel(slot)}</strong>
                        <span>{!free && info.status === "free" ? "Hors de votre période" : STATUS_LABELS[info.status]}</span>
                      </button>
                      {info.status === "mine" && info.appointmentId && <button className="link" onClick={() => onOpenAppointment(info.appointmentId!)} type="button">Voir le rendez-vous</button>}
                      {info.status === "busy" && (isWaiting(day.date, slot)
                        ? <p className="muted">Vous serez prévenu s'il se libère.</p>
                        : <button className="link" onClick={() => void wait(day.date, slot)} type="button">Me prévenir s'il se libère</button>)}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {picked && pickedDay && (
            <form onSubmit={(event) => { event.preventDefault(); void book(); }}>
              {pro && <label>Véhicule<input maxLength={120} onChange={(event) => setVehicleText(event.target.value)} placeholder="8008 rouge" required value={vehicleText} /></label>}
              {picked.slot === "morning" && (
                <label className="check">
                  <input checked={eve} onChange={(event) => setEve(event.target.checked)} type="checkbox" />
                  <span>Je préfère déposer la voiture la veille au soir</span>
                </label>
              )}
              {!eve && (
                <fieldset>
                  <legend>Heure d'arrivée</legend>
                  <div className="times">
                    {TIMES[picked.slot].map((value) => (
                      <button aria-pressed={time === value} key={value} onClick={() => setTime(value)} type="button">{value.replace(":", " h ")}</button>
                    ))}
                  </div>
                </fieldset>
              )}
              {!pro && <label>Une précision <small>facultatif</small><textarea maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder="Une tache à surveiller, un objet fragile" rows={2} value={note} /></label>}
              <dl className="facts">
                {right.kind !== "pro" && <div><dt>Voiture</dt><dd>{right.vehicleLabel}</dd></div>}
                <div><dt>Lieu</dt><dd>Atelier Bryan Cars, Louhans</dd></div>
                {right.kind === "included" && <div><dt>À payer</dt><dd><strong>0 €</strong>, compris dans votre abonnement</dd></div>}
                {right.kind === "quote" && <div><dt>À payer</dt><dd>Rien, devis déjà réglé</dd></div>}
              </dl>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="btn btn-gold" disabled={busy || (pro && !vehicleText.trim())} type="submit">
                {busy && <Loader2 className="spin" />}Confirmer le rendez-vous
              </button>
            </form>
          )}
          {error && !picked && <p className="form-error" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}
