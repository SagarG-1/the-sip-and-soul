thé Sip & Soul – Kitchen CRM v2
================================
1. Put this "crm-v2" folder next to your existing "crm" folder (inside sip-and-soul).
2. Copy logo-emerald.png and favicon-32.png from crm\assets into crm-v2\assets.
3. From the sip-and-soul folder run:  python -m http.server 8000
4. Open http://localhost:8000/crm-v2/

Left menu: Live Orders · Menu & Stock · Customers & Loyalty · Automations & Alerts · Analytics & Settings
(Analytics, Invoices, Settings). Orange button at the top: + Quick Phone / WA Order.

DEMO MODE: sample orders and customers using your menu, saved in this browser only
(Analytics & Settings > Settings > Reset demo data). Items marked "price to confirm" use sample prices.
It does not yet read or write your Supabase tables. Your existing /crm keeps working live.
