# thé Sip & Soul: website, CRM and Supabase backend

One system: the customer website takes pickup and delivery orders, the CRM runs the kitchen, and Supabase (PostgreSQL + Edge Functions) holds the menu, orders, customers, loyalty stamps and invoices.

```
sip-and-soul/
├─ website/          Customer site (index, menu, track, privacy, terms, 404). Static HTML, no build step.
│  ├─ assets/config.js      ← paste Supabase URL + anon key here
│  └─ account/              Customer sign-in, profile claims and order dashboard
├─ crm/              Staff CRM (dashboard, orders, menu, customers, loyalty, invoices, reports, settings). Installable PWA.
│  └─ config.js             ← paste the same URL + anon key here
├─ supabase/
│  ├─ migrations/    001 schema · 002 business logic/RLS · 003 menu seed · 004 customer accounts · 005 account RPCs
│  ├─ functions/     place-order · order-invoice · notify · claim-customer-account · customer-dashboard
│  │                 (+ _shared: invoice PDF, WhatsApp/email sender and shared CORS)
│  └─ config.toml
├─ .env.example      Edge Function secrets
├─ TESTING.md        Go live checklist
└─ docs/sample-invoice.pdf
```

## How an order flows (fully automatic)

| Step | What happens | Where |
|---|---|---|
| Customer places order | Prices, stock, add ons, pincode and hours are re checked on the server. Customer is created or matched by mobile number. Order number + private tracking token created. | `place-order` → `create_order()` |
| Instantly after | Invoice PDF generated and stored privately. Thank you message queued and sent. Confirmation screen shows order number, tracking link, invoice download and loyalty status. | `issueInvoice()`, `notify` |
| Staff moves the order | CRM buttons or drag and drop on the board: Confirm → Preparing → Packed / Ready for pickup → Out for delivery → Delivered / Picked up. Invalid jumps are blocked. Every change is logged with who and when. | `set_order_status()` |
| Each status change | Customer message queued (confirmed, preparing, ready or packed, out for delivery, delivered thank you, cancelled) and sent. Tracking page updates within 15 seconds; signed-in customers see their own order dashboard. | `enqueue_order_notification()`, `customer-dashboard` |
| Delivered / picked up | 1 loyalty stamp added (once only), reward created at 7, tracking link stops showing private details and shows the thank you page. | `award_order_stamp()` |
| Cancelled | Stock restored, any applied reward returned, cancellation message sent. | `set_order_status()` |

### Loyalty, exactly
- **First order:** the customer record is created from the mobile number and **2 welcome stamps** are added immediately (once per customer, enforced by a unique index).
- **Every delivered or collected order:** **+1 stamp**, added automatically when staff marks it Delivered / Picked up. Repeated clicks or updates cannot add a second stamp for the same order.
- **At 7 stamps:** a reward ("One free beverage of your choice") is created, the card resets to 0 and the customer is messaged. Extra stamps carry over, so cycles repeat forever.
- **Redeeming:** in the CRM, open the customer's next order and tap *Apply to this order* (the highest priced drink becomes free, add ons still charged, invoice reissued), or redeem it for a walk in from the customer or Loyalty page. A reward can only be used once.
- **Cancelled orders** earn nothing; **refunds** reverse the stamp. All movements are in a ledger you can see per customer. Rules are editable in CRM → Settings → Loyalty.

## Set up (about 45 minutes)

### 1. Create the Supabase project
1. Sign in at supabase.com with **chiper072@gmail.com**. Create an organisation and a project, both named **thesipandsoul**. Region: **Mumbai (ap-south-1)**. Choose a strong database password and keep it in a password manager.
2. Wait for the project to finish provisioning.

### 2. Create the database
**SQL Editor → New query**, then paste and run each file in order:
1. `supabase/migrations/20261221000001_schema.sql`
2. `supabase/migrations/20261221000002_logic.sql`
3. `supabase/migrations/20261221000003_seed.sql` (your current 31 items, add ons and business details)

(With the Supabase CLI you can instead run `supabase link --project-ref <ref>` then `supabase db push`.)

### 3. Create the CRM login
1. **Authentication → Users → Add user → Create new user**: email `chiper072@gmail.com`, set the password, tick *Auto confirm user*.
2. Run this in the SQL editor to give that login CRM access:
   ```sql
   insert into staff_profiles(user_id, email, full_name)
   select id, email, 'Owner' from auth.users where lower(email) = 'chiper072@gmail.com'
   on conflict (user_id) do nothing;
   ```
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up". (Even if someone signs up, they see no data unless listed in `staff_profiles`.)
4. **Authentication → URL Configuration**: keep the Site URL on your primary site and add the CRM and `/account/index.html` URLs to Redirect URLs (used by email confirmation and password reset).

### 4. Connect the website and CRM
**Project Settings → API**: copy the **Project URL** and the **anon public** key into both:
- `website/assets/config.js`
- `crm/config.js` (also set `websiteUrl`)

Never paste the `service_role` key into either file.

### 5. Deploy the Edge Functions
```bash
npm i -g supabase            # or: brew install supabase/tap/supabase
supabase login
supabase link --project-ref <your-project-ref>
cp .env.example .env         # fill in ALLOWED_ORIGINS, ASSET_BASE_URL, CRON_SECRET (+ WhatsApp later)
supabase secrets set --env-file .env
supabase functions deploy place-order order-invoice notify claim-customer-account customer-dashboard
```
The invoice uses the fonts and logo from `website/assets/`, so deploy the website (step 7) before the first order.

### 6. Make messages send by themselves
Messages are queued for every order event. To push them out even when nobody has the CRM open, run this once in the SQL editor (enable the **pg_cron** and **pg_net** extensions first under Database → Extensions):
```sql
select cron.schedule('sipsoul-notify', '* * * * *', $$
  select net.http_post(
    url := 'https://<your-project-ref>.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<same CRON_SECRET as .env>'),
    body := '{}'::jsonb);
$$);
```
The CRM also triggers sending right after each status change, and `place-order` sends the thank you message immediately.

**WhatsApp delivery (optional but recommended):** connect the official **WhatsApp Business Cloud API** (Meta Business account, a dedicated business number, a permanent access token). Create and get approval for a utility template, e.g. `order_update` with body `{{1}}`, then set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE` and redeploy secrets. Meta charges per conversation; check current rates. Until it is connected, every message shows a **Send** button in the order screen that opens WhatsApp with the text ready, and the tracking page always shows live status. Email updates work too if you add a Resend key and the customer gives an email.

### 7. Host it
Any static host works (Netlify, Cloudflare Pages, Vercel). Create two sites:
| Folder | Domain |
|---|---|
| `website/` | `www.thesipandsoul.com` (and root) |
| `crm/` | `admin.thesipandsoul.com` |

DNS: add the CNAME records your host gives you. Then set **CRM → Settings → Website address**, and update the domain in `ALLOWED_ORIGINS`.

### 8. Fill in before launch (CRM → Settings)
- **Phone and WhatsApp:** the number supplied (799530978) has 9 digits. Correct it here and in the website footer/contact text.
- **UPI ID** and upload your **UPI QR** (UPI stays hidden at checkout until an ID is saved).
- **Delivery charge**, free delivery threshold, minimum order and delivery **pincodes** (blank = any).
- **Kitchen pincode.** GST/FSSAI only if registered (left blank on purpose; nothing is invented).
- Replace the sample reviews on the home page with real ones.

## Running costs (check current pricing)
- **Supabase:** the free plan works for testing but free projects pause after a period of inactivity. For a live business use the Pro plan.
- **Hosting:** Netlify / Cloudflare Pages free tiers are enough for both sites.
- **WhatsApp Cloud API:** per conversation charges from Meta. Email via Resend has a free tier.

## Architecture decisions
- **No framework rewrite.** The website stays plain HTML/CSS/JS; the CRM uses native ES modules + supabase-js from a CDN. No build step, cheap hosting, easy edits.
- **The database is the single source of truth.** The menu, prices, availability and settings load live from `get_menu()`. If Supabase is unreachable the site falls back to the bundled menu and WhatsApp ordering, so you never lose a sale.
- **The browser is never trusted with money.** `create_order()` recalculates everything, locks stock rows, snapshots item prices, and is idempotent (retries never create duplicates).
- **Security:** Row Level Security on every table; staff can access CRM data and signed-in customers can read only their own explicitly linked account records. Public access is limited to the menu and a sanitised tracking view by a 256 bit random token. Invoices live in a private bucket served by short lived signed links. Rate limits, a honeypot and optional Cloudflare Turnstile protect checkout. Status and payment changes can only happen through audited functions.
- **No external automation required.** Invoices, stamps, rewards and message queueing run inside Supabase. n8n can be added later by reading `notification_queue`.

## Security note
The CRM password was shared in a chat. Change it after first sign in (CRM → Settings → Account), and turn on Supabase MFA for the account that owns the project.
