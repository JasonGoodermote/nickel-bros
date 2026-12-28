// The business rules. The page and the Stripe checkout both read this file,
// so changing something here changes it everywhere.

export const PHONE = "7177580156";  // the owners' number
export const DEPOSIT = 25;          // dollars, taken through Stripe on every booking
export const ZONE = "America/New_York";
export const DAYS_AHEAD = 28;       // how far out people can book

// hours = how long the job ties up the schedule. One car at a time.
export const SERVICES = {
  exterior: { name: "Exterior clean", price: 100, hours: 1 },
  interior: { name: "Interior clean", price: 150, hours: 1 },
  full:     { name: "Full detail",    price: 225, hours: 1 },
};

// 0 = Sunday ... 6 = Saturday, on a 24-hour clock.
// A day that isn't listed is arranged with the owners directly.
export const HOURS = { 1: [6, 13], 2: [6, 13], 3: [6, 16], 4: [6, 16] };

export const POLICY = "A $25 deposit is required to lock in your appointment date and time (applied directly toward your final balance). You may reschedule or cancel free of charge with at least 24 hours' notice. Cancellations made with less than 24 hours' notice, or no-shows upon arrival, forfeit the deposit. Weather-related reschedules are always free—your deposit simply moves to your new appointment date.";

const at = day => new Date(day + "T12:00:00Z");
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date());
export const weekday = day => at(day).getUTCDay();
export const label = (day, o) => at(day).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
export const longDay = day => label(day, { weekday: "long", month: "long", day: "numeric" });
export const clock = h => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

export const phoneText = `(${PHONE.slice(0, 3)}) ${PHONE.slice(3, 6)}-${PHONE.slice(6)}`;

// True when the free-cancellation window has already passed for this start time.
export function insideDay(day, h) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return Date.parse(`${day}T${String(h).padStart(2, "0")}:00Z`) - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}Z`) < 864e5;
}

export function days() {
  const d = at(today()), out = [];
  for (let i = 0; i < DAYS_AHEAD; i++) { d.setUTCDate(d.getUTCDate() + 1); out.push(d.toISOString().slice(0, 10)); }
  return out;
}

// Start times that fit inside opening hours. free is false when another job overlaps.
export function starts(service, day, taken = []) {
  const open = HOURS[weekday(day)], len = SERVICES[service].hours, out = [];
  if (!open) return out;
  for (let h = open[0]; h + len <= open[1]; h++)
    out.push({ h, free: !taken.some(t => t.day === day && h < t.start + t.hours && t.start < h + len) });
  return out;
}
