// Takes the $25 deposit through Stripe Checkout and keeps two people out of the same slot.
// Stripe itself holds the bookings, so there is no database to run.
// Needs one environment variable: STRIPE_SECRET_KEY
import { DEPOSIT, POLICY, SERVICES, days, starts, longDay, clock } from "../rules.js";

// Cloudflare hands the key over per request (see functions/api/booking.js); Vercel puts it in process.env.
const key = () => globalThis.STRIPE_SECRET_KEY || globalThis.process?.env?.STRIPE_SECRET_KEY;

const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
// Pinned so a future Stripe update cannot change how checkout behaves.
const STRIPE_VERSION = "2026-09-30.endive";
const SHORT_POLICY = "Cancel or reschedule free with at least 24 hours' notice. With less notice, or a no-show, the deposit is forfeited. Rain reschedules are always free.";
const okId = id => typeof id === "string" && /^cs_(test|live)_[A-Za-z0-9]+$/.test(id);

async function stripe(method, path, params = {}) {
  const q = new URLSearchParams(params).toString();
  const r = await fetch("https://api.stripe.com/v1/" + path + (method === "GET" && q ? "?" + q : ""), {
    method,
    headers: { Authorization: "Bearer " + key(), "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": STRIPE_VERSION },
    body: method === "GET" ? undefined : q,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(`Stripe ${r.status}: ${data.error?.message}`);
  return data;
}

// The owners can move a paid booking by editing "day" and "start" on the payment in Stripe,
// or free its slot by deleting "day". Paid bookings, plus checkouts still in progress. A fully refunded deposit frees its slot.
async function taken() {
  const out = [], since = Math.floor(Date.now() / 1000) - 90 * 86400;
  let after;
  do {
    const page = await stripe("GET", "checkout/sessions", {
      limit: 100, "created[gte]": since, "expand[]": "data.payment_intent.latest_charge", ...(after && { starting_after: after }),
    });
    for (const s of page.data) {
      const m = (s.payment_status === "paid" && s.payment_intent?.metadata) || s.metadata || {};
      if (!m.day || s.status === "expired" || s.payment_intent?.latest_charge?.refunded) continue;
      out.push({ id: s.id, created: s.created, day: m.day, start: +m.start, hours: +m.hours });
    }
    after = page.has_more ? page.data.at(-1).id : null;
  } while (after);
  return out;
}

export async function GET(request) {
  if (!key()) return json({ error: "not_connected" }, 503);
  const id = new URL(request.url).searchParams.get("session");
  try {
    if (id) {
      if (!okId(id)) return json({ error: "not_found" }, 404);
      const s = await stripe("GET", "checkout/sessions/" + id), m = s.metadata || {};
      return json({ paid: s.payment_status === "paid", service: m.service_id, day: m.day, start: +m.start });
    }
    return json({ taken: (await taken()).map(({ day, start, hours }) => ({ day, start, hours })) });
  } catch (e) { console.error(e); return json({ error: "stripe" }, 502); }
}

export async function POST(request) {
  if (!key()) return json({ error: "not_connected" }, 503);
  let b;
  try { b = await request.json(); } catch { return json({ error: "invalid" }, 400); }
  const text = (v, n) => String(v ?? "").trim().slice(0, n);
  const name = text(b?.name, 80), phone = text(b?.phone, 30), car = text(b?.car, 100), address = text(b?.address, 200), notes = text(b?.notes, 450);
  const service = Object.hasOwn(SERVICES, b?.service) ? SERVICES[b.service] : null, start = Number(b?.start);
  if (b?.website || !service || !name || !car || !address || b.agreed !== true || phone.replace(/\D/g, "").length < 10 || !days().includes(b.day)) return json({ error: "invalid" }, 400);
  if (!starts(b.service, b.day).some(s => s.h === start)) return json({ error: "invalid" }, 400);

  try {
    // Someone who backed out of checkout lets go of the slot they were holding.
    if (okId(b.previous)) await stripe("POST", `checkout/sessions/${b.previous}/expire`).catch(() => {});
    if (!starts(b.service, b.day, await taken()).find(s => s.h === start).free) return json({ error: "taken" }, 409);

    const when = `${longDay(b.day)}, ${clock(start)}`, site = new URL(request.url).origin, rest = service.price - DEPOSIT;
    const meta = { service_id: b.service, service: service.name, when, day: b.day, start, hours: service.hours, name, phone, car, address, notes, policy: "Agreed to 24-hour cancellation policy", total: "$" + service.price, still_owed: "$" + rest };
    const p = {
      mode: "payment", "allowed_payment_method_types[0]": "card",
      "line_items[0][quantity]": 1,
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": DEPOSIT * 100,
      "line_items[0][price_data][product_data][name]": service.name + " deposit",
      "line_items[0][price_data][product_data][description]": `${when}. Comes off your $${service.price} total, leaving $${rest}.`,
      "payment_intent_data[description]": `${service.name}, ${when}, ${name}, ${car}`,
      "custom_text[submit][message]": POLICY,
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: site + "/?booked={CHECKOUT_SESSION_ID}",
      cancel_url: site + "/?back=1",
    };
    for (const [k, v] of Object.entries(meta)) if (v !== "") { p[`metadata[${k}]`] = v; p[`payment_intent_data[metadata][${k}]`] = v; }
    // Dresses the Stripe page to match the site. If Stripe ever rejects any of it, fall back to the plain page so the booking still goes through.
    const look = {
      submit_type: "book",
      "custom_text[submit][message]": SHORT_POLICY,
      "branding_settings[display_name]": "Nickel Bros Detailing",
      "branding_settings[logo][type]": "url",
      "branding_settings[logo][url]": site + "/api/checkout-name.png",
      "branding_settings[icon][type]": "url",
      "branding_settings[icon][url]": site + "/icon-192.png",
      "branding_settings[background_color]": "#10274b",
      "branding_settings[button_color]": "#d0201b",
      "branding_settings[border_style]": "rounded",
      "branding_settings[font_family]": "titillium_web",
      "line_items[0][price_data][product_data][images][0]": site + "/api/checkout-badge.jpg",
      "wallet_options[link][display]": "never",
    };
    const s = await stripe("POST", "checkout/sessions", { ...p, ...look }).catch(e => { console.error("Plain checkout used.", e); return stripe("POST", "checkout/sessions", p); });

    // If two people hit the button at the same moment, the earlier one keeps the slot.
    const rivals = (await taken()).filter(t => t.id !== s.id && (t.created < s.created || (t.created === s.created && t.id < s.id)));
    if (!starts(b.service, b.day, rivals).find(x => x.h === start).free) {
      await stripe("POST", `checkout/sessions/${s.id}/expire`);
      return json({ error: "taken" }, 409);
    }
    return json({ url: s.url, id: s.id });
  } catch (e) { console.error(e); return json({ error: "stripe" }, 502); }
}
