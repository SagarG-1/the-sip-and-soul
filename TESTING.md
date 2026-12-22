# Go live checklist

Run these on the deployed site with your phone and a laptop. Tick each one.

## Menu control
- [ ] Change a price in CRM → Menu. Reload the website menu within a minute: new price shows.
- [ ] Mark an item **Out of stock** with the quick toggle: website shows the label and a disabled button.
- [ ] Add a new product with an image: it appears in its category on the website.
- [ ] Deactivate a category: it disappears from the website.
- [ ] Turn on stock tracking with quantity 1, order 2 of it: checkout is refused with a clear message.

## Pickup order
- [ ] Order for pickup, pay by cash, choose a time. Confirmation shows order number, tracking link, invoice, 2 welcome stamps.
- [ ] Invoice PDF opens and shows logo, items, totals, payment, loyalty card.
- [ ] Order appears in CRM within seconds with a chime.
- [ ] Confirm → Start preparing → Ready for pickup → Mark picked up. Each step: customer message created, tracking page updates.
- [ ] After pickup: tracking link shows the thank you page only; customer has 3 stamps.

## Delivery order
- [ ] Order for delivery with UPI. Address, landmark and instructions appear in CRM. Open in Maps works.
- [ ] Mark payment Paid with a UTR reference.
- [ ] Packed → Out for delivery → Delivered; the delivered confirm dialog appears.
- [ ] Try a pincode outside your list (if set): checkout explains it.

## Loyalty
- [ ] Use CRM → Customer → Adjust to reach 7 stamps: reward appears, card resets, message queued.
- [ ] Apply the reward to an open order: drink becomes free, invoice reissued, reward cannot be used twice.
- [ ] Cancel that order: reward returns to available.
- [ ] Refund a delivered order: stamp reversed in the ledger.

## Safety
- [ ] Log out of the CRM and open admin.thesipandsoul.com: login required.
- [ ] In a private window, call `https://<ref>.supabase.co/rest/v1/orders` with the anon key: returns `[]` (RLS).
- [ ] Place 9 orders quickly from one network: the 9th is rate limited.
- [ ] Forgot password email arrives and the reset works.
- [ ] Old tracking link of a delivered order shows no personal details.

## Devices
- [ ] Website at 390 px wide: no sideways scroll, checkout usable one handed.
- [ ] CRM on an Android phone and an iPad: bottom tabs, full screen order view, install to home screen.

## Customer account
- [ ] Sign up with email confirmation enabled, follow the email link, sign in, and finish the profile without registering the same email twice.
- [ ] Sign out and sign back in: the account dashboard shows only that account's orders and loyalty data.
- [ ] A phone number already used for guest orders is not auto-linked; the user gets the staff-verification message.
- [ ] Password reset returns to `/account/index.html` and lets the customer set a new password.
