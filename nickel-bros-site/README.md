# Nickel Bros Detailing: going live on Cloudflare

1. Domain: Cloudflare dashboard > Domain Registration > Register domains. (Already own one? Add it as a site in Cloudflare and switch its nameservers.)
2. GitHub: make a new repository and upload everything inside this folder, keeping the api, functions, fonts and img folders.
3. Cloudflare: Workers & Pages > Create application > continue to Pages > Import an existing Git repository. Pick the repository. Framework: None. Build command: blank. Save and Deploy.
4. In the Pages project: Settings > Variables and Secrets > Add. Name: STRIPE_SECRET_KEY. Value: your Stripe TEST key (sk_test_). Select Encrypt, then Save. Go to Deployments and retry the latest one so it picks up the key.
5. Custom domains > Set up a custom domain > type your domain. Repeat for www.
6. Book a test appointment on your domain with card 4242 4242 4242 4242, any future date, any CVC.
7. When it works, replace the key with the live one (sk_live_) and retry the deployment again.

Never paste the secret key into a chat, an email or any file in this folder.
The folder also runs on Vercel (framework preset Other, same STRIPE_SECRET_KEY name).

- Bookings show up in Stripe under Payments, with the service, time, name, phone and car on each one.
- Fully refunding a deposit opens that time slot again.
- To move a booking (rain or a reschedule): open the payment in Stripe, edit its metadata, and change "day" (like 2027-01-06) and "start" (24-hour clock, so 13 is 1 PM). The site follows. The "when" line is only a label.
- To free a slot but keep the deposit (late cancellation): delete "day" from that metadata.
- An unfinished checkout holds its slot for about 31 minutes.
- Hours, prices, deposit, job lengths and the booking phone number are in rules.js. If the phone number, prices or hours change, also update the matching text in index.html.

## Photos
svc-exterior.jpg and svc-interior.jpg are stock photos under the Unsplash License (Zac Nielson, Willian Cittadin, Luay Barani). Swap in your own job photos using the same file names. The before and after photos, svc-full.jpg and duo.webp of Chris and Seth are yours.

## Link preview

preview.jpg is the picture shown when the link is texted or posted. When the site moves to its own address, change the two https://jasongoodermote.github.io/nickel-bros/ addresses near the top of index.html (og:url and og:image) to the new one.
