# thé Sip & Soul: End-to-End Setup Guide

This setup is done entirely in the Supabase website, with no Command Prompt except to run the site on your laptop.

## Before you start
- **Folder:** `C:\Users\sghanta004\OneDrive - PwC\Documents\theSip&Soul\sip-and-soul`, containing `website`, `crm`, and `supabase`
- **Browser:** Chrome or Edge
- **Testing device:** a personal laptop or your phone on mobile data. Your PwC laptop's network blocked Supabase earlier, which caused the 503 and CORS errors.

---

## Step 1: Create the project
1. Go to **supabase.com** and sign in with `chiper072@gmail.com`.
2. Click **New project**.
3. Fill in the details:
   - **Organization:** thé Sip & Soul
   - **Name:** thé Sip & Soul
   - **Database password:** create one and save it
   - **Region:** South Asia (Mumbai)
4. Click **Create new project** and wait about 2 minutes.

If the project already exists, skip this step.

## Step 2: Create the database
1. In the left menu, open **SQL Editor**.
2. Click **+ New query**.
3. On your laptop, open `supabase\migrations`. Open the **first** file in Notepad, copy all of it, paste it, and click **Run**.
4. Check you see **"Success. No rows returned"**.
5. Repeat for the remaining migration files, **one at a time, in number order**, including the two `20261222...customer_accounts...` files. Those add the customer account tables, access policies and account-linking functions.
6. To check, open **Table Editor**. You should see tables such as orders, products, customers, and staff_profiles.

## Step 3: Create your CRM login
1. Go to **Authentication → Users → Add user → Create new user**.
2. Fill in the details:
   - **Email:** `chiper072@gmail.com`
   - **Password:** your CRM password
   - Tick **Auto Confirm User**
3. Click **Create user**.
4. Go to **SQL Editor → + New query**, paste the **staff access command** from `README.md`, and click **Run**.
5. To check, go to **Table Editor → staff_profiles**. Your email should be listed there.

## Step 4: Copy your project keys
1. Go to **Project Settings** (gear icon) **→ API Keys**.
2. Copy and save two values:
   - **Project URL:** `https://lvmbnmsfcdazvdfeihsh.supabase.co`
   - **anon / publishable key**

Never use the **service_role** or **secret** key in the website or CRM files.

## Step 5: Connect the website and CRM files
1. Open `website\assets\config.js` in Notepad, paste the URL and anon key between the quotes, and save.
2. Open `crm\config.js` and paste the same two values.
3. In the same file, set the website URL to `http://localhost:8000/website/` for now, and save.

The URL must not end with a slash.

## Step 6: Put the website online (Netlify, free)
The invoice needs a live website for its logo and fonts.
1. Go to **app.netlify.com/drop** and sign up for free.
2. Drag in the **`website`** folder and copy the address it gives you, for example `https://thesipandsoul.netlify.app`.
3. Drag in the **`crm`** folder as a separate site and copy that address too, for example `https://thesipandsoul-crm.netlify.app`.
4. Optionally rename the sites under **Site configuration → Change site name**.

## Step 7: Add the secrets
1. Go to **Edge Functions → Secrets**.
2. Add each of these and click **Save**:

| Name | Value |
|---|---|
| `ALLOWED_ORIGINS` | `http://localhost:8000,https://thesipandsoul.netlify.app,https://thesipandsoul-crm.netlify.app` |
| `ASSET_BASE_URL` | `https://thesipandsoul.netlify.app` |
| `CRON_SECRET` | any long random text, e.g. `SipSoul-8f3k29dk4m7x` |

- Separate the addresses with commas and **no spaces**.
- Don't put a slash at the end of any address.
- Use your real Netlify addresses.
- Add the WhatsApp secrets later, in Step 13.

## Step 8: Deploy the three functions
How the files fit together:
- Each function = **its own `index.ts`** + the `_shared` files it imports.
- In every file, change `"../_shared/xxx.ts"` to `"./xxx.ts"`.
- Name each file exactly after its original, for example `common.ts`. Never leave it as `file2.ts`.
- Paste each file's **own code** into it.

### 8A. `place-order`
1. Go to **Edge Functions → Functions → Deploy a new function → Via Editor**.
2. Replace the sample `index.ts` code with `supabase\functions\place-order\index.ts`.
3. For each file below, click **+ Add File**, give it this exact name, and paste in the matching file from `_shared`:
   - `common.ts`
   - `issue-invoice.ts`
   - `notify.ts`
   - `invoice.js`
4. In every file, change `../_shared/` to `./` in the import lines.
5. Set **Function name** to `place-order` and click **Deploy function**.

### 8B. `order-invoice`
1. Go to **Deploy a new function → Via Editor**.
2. Paste in `supabase\functions\order-invoice\index.ts`.
3. Read its import lines (lines 1–10) and add **only** the `_shared` files listed there.
4. Fix the imports, set **Function name** to `order-invoice`, and click **Deploy**.

### 8C. `notify`
1. Do the same as 8B, using `supabase\functions\notify\index.ts`.
2. Set **Function name** to `notify` and click **Deploy**.

### 8D. `claim-customer-account` and `customer-dashboard`
1. Deploy each function from its matching `supabase\functions\<function-name>\index.ts` file.
2. Both import `../_shared/common.ts`. When using the dashboard editor, add `_shared/common.ts` as `common.ts` and change that import to `./common.ts`.
3. Keep the function names exactly `claim-customer-account` and `customer-dashboard`.

To check: **Edge Functions → Functions** should list `place-order`, `order-invoice`, `notify`, `claim-customer-account`, and `customer-dashboard`. Do not deploy `_shared/common.ts` as a function.

## Step 9: Turn off JWT verification for the public functions
For each function, go to **Edge Functions → [function] → Settings → Enforce JWT verification**, set it as below, and click **Save**:

| Function | JWT verification |
|---|---|
| `place-order` | **OFF** |
| `order-invoice` | **OFF** |
| `notify` | **ON** |
| `claim-customer-account` | **ON** |
| `customer-dashboard` | **ON** |

## Step 10: Set the login addresses
1. Go to **Authentication → URL Configuration**.
2. Set **Site URL** to `https://thesipandsoul-crm.netlify.app`.
3. Under **Redirect URLs**, click **Add URL** and add both:
   - `http://localhost:8000/*`
   - `https://thesipandsoul-crm.netlify.app/*`
   - `https://thesipandsoul.netlify.app/account/index.html`
   - `https://www.thesipandsoul.com/account/index.html` (if using the custom website domain)
4. Click **Save**.

## Step 11: Re-upload the CRM with its final settings
1. In `crm\config.js`, change the website URL to your Netlify website address and save.
2. In Netlify, open your **CRM site → Deploys**, then drag the `crm` folder in again.
3. If you changed `website\assets\config.js`, re-upload the `website` folder to the website site the same way.

## Step 12: Test end to end
Use your phone on mobile data, or a personal laptop.

1. Open your website and add 2 drinks.
2. Click **Order now**, fill in a pickup order with your real 10-digit number, and click **Place order**. You should get an order number, a tracking link, and an invoice.
3. Open the CRM site and log in. The new order should appear on the **Dashboard** and in **Orders**.
4. In **Orders**, change the status to **Preparing**, then **Ready / Out for delivery**, then **Delivered**. The tracking page should update each time.
5. Open **Customers** and check the customer shows **3 stamps**: 2 welcome stamps plus 1 for the completed order.
6. Repeat with a **Delivery** order using a real address and pincode.
7. To check for errors, open **Supabase → Edge Functions → place-order → Logs**. There should be no red entries.

## Step 13: Turn on automatic WhatsApp messages (later)
Until this is set up, use the **WhatsApp button** on each order in the CRM.

1. Download the **WhatsApp Business** app and register your business number. Use it for at least 7 days.
2. Create a **Meta Business** portfolio and a **Facebook Page** for thé Sip & Soul.
3. Sign up with a Meta partner, such as **Wati** or **UpScaleUp**, and choose **"Connect existing WhatsApp Business app number"**. This is called Coexistence.
4. Get message templates approved: order placed, preparing, out for delivery, and delivered.
5. Add the WhatsApp secrets listed in `.env.example` (access token, phone number ID, and so on) in **Edge Functions → Secrets**.
6. Redeploy `notify` and `place-order` by opening each one, going to **Code**, and clicking **Deploy**.

---

## If something goes wrong

| Problem | Fix |
|---|---|
| CRM stuck on loading | Open it via `localhost:8000` or Netlify, not by double-clicking the file |
| "Module not found ... `_shared/`" | Add the missing file with its exact name and change the import to `./` |
| "Module not found" in `common.ts` | `common.ts` contains the `index.ts` code; paste in the real `_shared\common.ts` |
| "Network problem" / CORS / 503 | Test off the office network; turn JWT off (Step 9); check `ALLOWED_ORIGINS` (Step 7) |
| Can't log in to CRM | Check Step 3 (staff_profiles) and Step 10 (URLs) |
| Customer account stays on profile setup | Verify the email, sign in, then finish the separate customer profile form. Existing guest orders require staff verification before linking. |
| Customer account says "Failed to fetch" | Deploy both account functions, allow the website account callback in Step 10, and check `ALLOWED_ORIGINS` contains the exact website origin. |
| Invoice has no logo or fonts | `ASSET_BASE_URL` must be your live Netlify website address |
| Changes not showing | Press Ctrl + Shift + R, or re-upload the folder to Netlify |

## Still to confirm
- [ ] Your business phone number: is it `7997530978`?
- [ ] UPI ID or QR code
- [ ] Delivery charges and the pincodes you deliver to
- [ ] GST and FSSAI numbers, if applicable
- [ ] Real customer reviews to replace the sample ones

Note: the migration and helper file names in this guide could not be re-checked against your folder. If one doesn't match, go by what's in your folder.
