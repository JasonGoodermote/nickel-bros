// Runs the same booking code on Cloudflare Pages.
import { GET, POST } from "../../api/booking.js";
const run = handler => ({ request, env }) => { globalThis.STRIPE_SECRET_KEY = env.STRIPE_SECRET_KEY; return handler(request); };
export const onRequestGet = run(GET), onRequestPost = run(POST);
