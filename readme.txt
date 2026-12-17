=== Vouchermat ===
Contributors: vouchermat
Tags: gift voucher, gift card, voucher, order form, qr payment
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.1.8
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Sell gift vouchers on your website: the Vouchermat order form as a block or shortcode, with QR or card payment right on the page.

== Description ==

[Vouchermat](https://vouchermat.com/) is an online system for selling gift vouchers – hair salons, restaurants, wellness, shops. Customers order a voucher, pay by bank transfer (with a QR code) or by card, and receive a printable voucher by e-mail.

This plugin puts your Vouchermat order form straight into your WordPress pages – no iframe, no redirect:

* **Block "Vouchermat form"** for the block editor and the **[vouchermat]** shortcode for the classic editor and page builders.
* The form takes your **brand colour, language, header image and texts** from your Vouchermat settings. Nothing else to set up in WordPress.
* After ordering, the customer sees the **payment details and a QR payment** on the same page (and gets them by e-mail).
* With **card payments** (Vouchermat Plus) turned on in Vouchermat, the customer can pay by card straight away (through your Stripe or Comgate account) and gets the voucher right after paying.
* **Payment at the branch and by invoice:** when you offer it in Vouchermat, a customer who picks the voucher up in person can pay at your reception, and a company (e.g. paying from an employee benefit fund) can order on an invoice with a due date and gets the voucher once it is paid.
* **Conversion tracking (Vouchermat Plus):** after a purchase the form reports it to the tools you already have on your website – a GA4 e-commerce `purchase` event for Google Tag Manager, `gtag()` for Google Analytics 4 / Google Ads and `fbq()` for Meta Pixel. You choose the tools in the Vouchermat settings; the plugin itself loads no tracking code and sets no cookies. With the **Meta Conversions API** turned on, Vouchermat also reports the purchase to Meta from its server, optionally only once the order is paid.
* **Custom amounts and quantity discounts:** customers can type their own voucher amount within a range you set, and – while you run a sales promotion in Vouchermat – buy several vouchers of one service at once with a discount (e.g. 15 % off from 3 vouchers), each for a different recipient, in one payment.
* Customers can also **check a voucher's validity** and remaining value inside the form. When you set your booking page (Termino, Reservio, Bookio, Calendly…) in Vouchermat, a valid voucher gets a **"Book an appointment"** button.
* The form is isolated from your theme's styles (Shadow DOM), so it looks right in any theme and does not change your website's look.
* Works in Czech, Slovak and English. A multilingual form (Vouchermat Plus) follows your website's language automatically.
* **WooCommerce (optional):** paid vouchers can be redeemed in your WooCommerce cart – the voucher code works as a coupon worth the remaining value and each redemption is recorded in Vouchermat. You can also sell vouchers as WooCommerce products; Vouchermat issues and e-mails the voucher once the order is paid.

You need a Vouchermat account (the Free plan costs nothing). Services, prices, orders and vouchers are managed in the Vouchermat admin.

= External service =

This plugin connects to **Vouchermat** (https://vouchermat.com), the service that runs your voucher sales. It is required: the order form, its services and prices come from Vouchermat, and orders are created there.

* When a page with the form is shown, the visitor's browser loads the form settings (services, prices, texts, colour) from `https://vouchermat.com/api/v1/public/form/…`.
* When a customer orders, the data they enter in the form (name, e-mail, optionally phone, recipient's name, dedication, delivery address and, when buying on a company, the company details and a note for the invoice) is sent to `https://vouchermat.com/api/v1/public/order` to create the order. The payment details are then loaded from the same address.
* When a customer types a delivery address, the text is sent to `https://vouchermat.com/api/v1/public/address` for address suggestions.
* When a customer chooses to pay by card (only if you have turned on card payments in Vouchermat), the browser is sent to **Stripe Checkout** (`https://checkout.stripe.com`), where the customer enters the card details and pays; Stripe then sends them back to your page. Card details go only to Stripe, never to your website or to Vouchermat. Stripe terms of service: https://stripe.com/legal/ssa, privacy policy: https://stripe.com/privacy
* If you connected **Comgate** instead of Stripe, the browser is sent to the Comgate payment page (on `comgate.cz`, e.g. `https://pay1.comgate.cz`), where the customer pays by card, Apple Pay, Google Pay or bank transfer; Comgate then sends them back to your page. Payment details go only to Comgate, never to your website or to Vouchermat. Comgate terms of service and personal data information: https://www.comgate.eu/cs/smluvni-dokumenty
* If you connected **GoPay**, the customer picks a payment method offered by your GoPay account (card, bank transfer, Apple Pay, Google Pay and others) and the browser is sent to the GoPay payment gateway (`https://gate.gopay.cz`; for a test account `https://gw.sandbox.gopay.com`), where the customer pays; GoPay then sends them back to your page. If you chose the Inline mode in Vouchermat, the page loads GoPay's script `https://gate.gopay.cz/gp-gw/js/embed.js` and the gateway opens in a window over your page instead (on mobile, without HTTPS or when the script cannot load, the customer is sent to the gateway as above). The logos of the payment methods shown in the form are loaded from `https://gate.gopay.cz/images/`. Payment details go only to GoPay, never to your website or to Vouchermat. GoPay terms and conditions: https://help.gopay.com/en/collections/19742569-current-terms-conditions, privacy policy: https://help.gopay.com/en/collections/19742573-privacy-policy
* When a customer checks a voucher, the code is sent to `https://vouchermat.com/api/v1/public/check/…`.
* When the merchant lets customers buy on a company and the customer types a company ID (IČO), the ID is sent to `https://vouchermat.com/api/v1/public/company` and Vouchermat looks the company's name and address up in the public business register (ARES in the Czech Republic, the Slovak register of legal entities RPO in Slovakia).
* When a customer withdraws from the contract in the form, their name, e-mail and the order number or voucher code are sent to `https://vouchermat.com/api/v1/public/withdraw/…`; Vouchermat confirms the withdrawal to the customer and the merchant by e-mail.
* The "Check" button in Settings → Vouchermat asks `https://vouchermat.com/api/v1/public/form/…` from your server whether the form exists.
* WooCommerce only, and only after you click "Connect WooCommerce" and approve the access on WooCommerce's own authorization page: WooCommerce sends the API key it creates to `https://vouchermat.com/woocommerce/callback`. Vouchermat then uses the WooCommerce REST API of your site to create, change and delete coupons with voucher codes, read your products and orders, and register order webhooks, which send new and changed orders to `https://vouchermat.com/woocommerce/webhook`. You can stop this at any time by disconnecting in the Vouchermat settings or revoking the key under WooCommerce → Settings → Advanced → REST API.

Conversion tracking in the browser sends nothing to Vouchermat or anyone else: when you turn it on in Vouchermat, the form only passes the purchase (order number, amount, currency, voucher name) to the Google Tag Manager, Google Analytics or Meta Pixel code that is already on your page, and those tools then work under your own cookie consent.

Meta Conversions API (Vouchermat Plus, only when you enter your Pixel ID and access token in Vouchermat): with the order, the form also sends to `https://vouchermat.com/api/v1/public/order` the `_fbp` and `_fbc` cookies that your own Meta Pixel set on your page (the plugin sets no cookies; without your Pixel and the visitor's consent there are none). When the order is placed or paid, Vouchermat's server sends the Purchase event to Meta (`https://graph.facebook.com`) with the order number, amount, currency, these cookies and the customer's e-mail, phone and name hashed with SHA-256. Meta Business Tools terms: https://www.facebook.com/legal/terms/businesstools, Meta privacy policy: https://www.facebook.com/privacy/policy/

No data is sent before a page with the form (or the plugin settings) is opened, and no order data before WooCommerce is connected. The plugin itself stores only the form address in your WordPress database.

Vouchermat terms of service: https://vouchermat.com/obchodni-podminky

== Installation ==

1. Install and activate the plugin (Plugins → Add New → search for "Vouchermat").
2. In the Vouchermat admin open **Forms & services → Embed code → Link** and copy your form address (e.g. `https://vouchermat.com/your-project`).
3. In WordPress go to **Settings → Vouchermat**, paste the address and click **Check**, then **Save**.
4. Add the **Vouchermat form** block to a page, or insert the `[vouchermat]` shortcode.

To show a different form on one page: `[vouchermat form="other-project"]`, or set the address in the block's sidebar.

== Frequently Asked Questions ==

= Do I need a Vouchermat account? =

Yes. The plugin shows your Vouchermat order form; orders, payments and vouchers are handled by Vouchermat. Sign up at https://vouchermat.com/ – the Free plan costs nothing.

= Where do I change the services, prices or colour of the form? =

In the Vouchermat admin. Changes show up on your website straight away.

= Can I hide "Created with Vouchermat" under the form? =

Yes, with the Vouchermat Plus plan (Settings → Content & texts in the Vouchermat admin).

= Can the form be in several languages? =

Yes, with the Vouchermat Plus plan. Turn on more form languages in Settings → Content & texts and translate your services in Forms & services → Translations. The plugin passes your WordPress language to the form, so a Slovak or English page shows the Slovak or English form; the customer then gets the e-mails and the voucher in that language.

= Does it work with caching plugins? =

Yes. The page only contains a placeholder; the form loads its current data from Vouchermat in the visitor's browser.

= I already have the iframe code on my website. =

It keeps working. Replace it with the block or shortcode for the new look without the frame.

== Screenshots ==

1. The order form on a WordPress page.
2. Payment details with the QR code right after ordering.
3. Settings → Vouchermat.
4. The "Vouchermat form" block in the editor.

== Changelog ==

= 1.1.8 =
* GoPay payment gateway: when the merchant connects GoPay in Vouchermat, the form offers every payment method enabled in the merchant's GoPay account (card first) and opens the gateway with the chosen method; with the Inline mode the gateway opens in a window over the page.
* While a GoPay bank transfer is on its way, the thank-you part says the payment is being processed instead of offering another payment.

= 1.1.7 =
* Payment at the branch: when the merchant offers it in Vouchermat and the customer picks the voucher up in person, the customer orders now and pays at the reception.
* Payment by invoice for companies (e.g. from an employee benefit fund): a customer buying on a company gets a tax invoice with a due date, the bank account and a QR code by e-mail right away, can add their own note for the invoice and receives the voucher once the invoice is paid.
* Fix: in block themes (e.g. Twenty Twenty-Five) the whole form no longer gets a dark outline when the customer clicks into a field.

= 1.1.6 =
* Withdrawal from the contract opens right inside the form, like the voucher check: the customer fills in their name, e-mail and order number or voucher code and gets a confirmation by e-mail.
* Purchase on a company: when the merchant issues documents to buyers in Vouchermat, the customer can buy on a company – the company ID (IČO) fills in the name and address from the business register.
* The merchant sets how long the dedication may be (10–300 characters); the character counter and the field follow the limit.

= 1.1.5 =
* Meta Conversions API (Vouchermat Plus): the form passes the Meta Pixel cookies of your page with the order, so the Purchase that Vouchermat sends from its server pairs with your ads. You can count transfer purchases only once they are paid (the browser then reports InitiateCheckout).
* Site builders that run the code in a frame (Framer Embed): the form moves out of the frame into the page, spans the full width, takes the height of its content and sees the Pixel and Google Analytics of the page.

= 1.1.4 =
* Withdrawal from the contract online: the form footer has a "Withdraw from the contract here" link to the merchant's withdrawal page in Vouchermat (required for online sales in the Czech Republic and Slovakia).
* The buyer sees who the seller is before ordering (seller line in the form footer); the consent checkbox is shown only when the merchant has terms of sale.
* Delivery by post: the postage set by the merchant is shown in the order summary and added to the amount to pay.

= 1.1.3 =
* Online booking: when the merchant sets a booking page in Vouchermat, the voucher check shows a "Book an appointment" button for a valid voucher. It opens a page with the voucher code to copy and then the merchant's booking system.

= 1.1.2 =
* Services with a custom value: the customer types the voucher amount within the range set in Vouchermat or picks one of three suggested amounts.
* Quantity discount: while a sales promotion runs in Vouchermat, the customer can buy several vouchers of one service at once with a discount, each for a different recipient, and pays for all of them in one payment.

= 1.1.1 =
* Order form: example placeholders in the customer fields, voucher validity shown in months or weeks, a note that the value can be used gradually.
* Order form: a short personal data notice under the terms consent, with a link to the merchant's privacy policy when set in Vouchermat.
* Dedication: the form says the text is printed on the voucher only when the voucher design contains it.

= 1.1.0 =
* Conversion tracking (Vouchermat Plus): purchases are reported to Google Tag Manager, Google Analytics 4 / Google Ads and Meta Pixel on your page.
* WooCommerce: connect the store to Vouchermat – vouchers as coupons in the cart (remaining value, redemptions recorded in Vouchermat) and selling vouchers as WooCommerce products.

= 1.0.2 =
* Translations are delivered by translate.wordpress.org instead of being bundled.

= 1.0.1 =
* The form follows your website's language (multilingual forms with Vouchermat Plus).

= 1.0.0 =
* First version: block, shortcode, settings with form check, Czech and Slovak translations.

== Upgrade Notice ==

= 1.1.8 =
GoPay payment gateway with all payment methods of the merchant's GoPay account.

= 1.1.7 =
Payment at the branch and payment by invoice for companies.

= 1.1.6 =
Withdrawal inside the form, purchase on a company, dedication length set by the merchant.

= 1.1.5 =
Meta Conversions API support, forms in Framer embeds span the full width.

= 1.1.4 =
Withdrawal link in the form footer, seller shown before ordering, postage for delivery by post.

= 1.1.3 =
"Book an appointment" button after checking a valid voucher.

= 1.1.2 =
Custom voucher amounts and quantity discounts (several vouchers in one order).

= 1.1.1 =
Clearer order form: field placeholders, validity in months, personal data notice.

= 1.1.0 =
Conversion tracking for Google Analytics, Google Ads and Meta Pixel; WooCommerce: vouchers redeemable in the cart and sold as products.

= 1.0.2 =
Translations now come from translate.wordpress.org.

= 1.0.1 =
Multilingual forms: the form shows in your website's language when your Vouchermat form has it.

= 1.0.0 =
First version.

== Credits ==

The form uses the Geist and Geist Mono fonts by Vercel, licensed under the SIL Open Font License 1.1.
