// Sends booking requests to the booking code. Everything else is the website itself.
// Needs one secret in Cloudflare: STRIPE_SECRET_KEY
import { GET, POST } from "./nickel-bros-site/api/booking.js";

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/booking") return env.ASSETS.fetch(request);
    globalThis.STRIPE_SECRET_KEY = env.STRIPE_SECRET_KEY;
    if (request.method === "GET") return GET(request);
    if (request.method === "POST") return POST(request);
    return new Response("Method not allowed", { status: 405 });
  },
};
