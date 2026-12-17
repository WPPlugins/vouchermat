/*! Vouchermat order form widget — renders the voucher order form directly on the merchant's page (no iframe).
 *
 *   <div data-vouchermat="your-project"></div>
 *   <script src="https://vouchermat.com/widget.js" async></script>
 *
 * Optional attributes on the div: data-api (API base, default: origin of this script),
 * data-css (form stylesheet, default: <origin>/css/order-form.css).
 * The form lives in a Shadow DOM, so the site's styles do not touch it and its styles do not leak out.
 * It talks to the public API (api/v1/public/*): form config, order, payment details, address suggestions.
 * No dependencies. Also bundled in the Vouchermat WordPress plugin.
 */
(function () {
    'use strict';

    var VERSION = '1.1.7';
    var script = document.currentScript;
    var ORIGIN = script && script.src ? new URL(script.src, location.href).origin : 'https://vouchermat.com';
    var STORE = 'vouchermat-order-';

    // ------------------------------------------------------------------ helpers

    // dedication length set by the business (LAYA L18); an older API sends none = the original 100
    function dedMax(fields) {
        var n = fields && parseInt(fields.dedicationMax, 10);
        return n > 0 ? n : 100;
    }

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function fill(text, params) {
        return String(text || '').replace(/%(\w+)%/g, function (m, k) { return params && k in params ? params[k] : m; });
    }
    // "poukaz|poukazy|poukazů" (cs, sk) / "voucher|vouchers" (en)
    function plural(forms, n) {
        var f = String(forms || '').split('|');
        if (f.length < 3) return n === 1 ? f[0] : f[f.length - 1];
        return n === 1 ? f[0] : (n >= 2 && n <= 4 ? f[1] : f[2]);
    }
    // a translated text with <b>…</b> kept as bold, everything else escaped
    function bold(text) { return esc(text).replace(/&lt;(\/?)b&gt;/g, '<$1b>'); }
    function icon(d, style) {
        return '<svg class="of-i" viewBox="0 0 24 24" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') + '><path d="' + d + '"/></svg>';
    }
    var IC = {
        err: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 8v4M12 16h.01',
        back: 'M15 18l-6-6 6-6',
        check: 'M20 6 9 17l-5-5',
        calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2',
        tag: 'M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41ZM7 7h.01',
        cal: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM16 2v4M8 2v4M3 10h18',
        search: 'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16M21 21l-4.3-4.3',
        copy: 'M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2',
        download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
        gift: 'M3 8h18v4H3zM12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7',
        phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2',
        mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM22 7l-10 6L2 7',
        personal: 'M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6',
        address: 'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14M7 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4M17 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
        email: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM22 7l-10 6L2 7',
        card: 'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM1 10h22M5 15h4',
        onsite: 'M3 9l1.5-5h15L21 9M3 9h18v11H3zM9 20v-6h6v6',
        invoice: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
        transfer: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3',
        clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2'
    };
    var CARD_PARAM = 'vm_card'; // Stripe sends the customer back with ?vm_card=return|cancel

    // this page without ?vm_card — where Stripe Checkout returns the customer
    function pageUrl() {
        var u = new URL(location.href);
        u.searchParams.delete(CARD_PARAM);
        u.hash = '';
        return u.href;
    }
    /**
     * Inside a frame (Wix "Embed HTML" = a sandboxed iframe on *.filesusr.com, other builders' code blocks): the card
     * gateway refuses to load in a frame and the frame may not move the whole page (no allow-top-navigation), so the
     * payment opens in a new window and the gateway returns to the form's thank-you page on Vouchermat.
     */
    function framed() {
        try { return window.top !== window.self; } catch (e) { return true; }
    }
    /** A window opened right on the customer's click (opened later it would be blocked); sent to the gateway once the order exists. */
    function payWindow(text) {
        var w = null;
        try { w = window.open('', '_blank'); } catch (e) { return null; }
        if (!w) return null;
        try { // the opener stays: a sandboxed frame may navigate only the windows it opened
            w.document.title = text;
            w.document.body.innerHTML = '<p style="font:16px/1.5 system-ui,sans-serif;color:#555;text-align:center;padding:48px 16px">' + esc(text) + '</p>';
        } catch (e) { /* ignore */ }
        return w;
    }
    function storage(fn) { try { return fn(window.sessionStorage); } catch (e) { return null; } }
    /** A cookie of the merchant's page (the widget sets none); '' when missing or blocked */
    function cookie(name) {
        try {
            var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
            return m ? decodeURIComponent(m[1]) : '';
        } catch (e) { return ''; }
    }
    /**
     * Meta Conversions API (Plus): the click and browser ids the merchant's own Pixel stored (_fbc, _fbp), so the
     * server Purchase pairs with the ad. Only what the Pixel set under the page's cookie consent; with an ad
     * click but no _fbc yet, the fbclid of the URL in Meta's format.
     */
    function metaIds() {
        var fbc = cookie('_fbc');
        if (!fbc) {
            try {
                var id = new URL(location.href).searchParams.get('fbclid');
                if (id && cookie('_fbp')) fbc = 'fb.1.' + Date.now() + '.' + id;
            } catch (e) { /* old browsers */ }
        }
        return { fbp: cookie('_fbp'), fbc: fbc };
    }

    // Fonts must be declared in the page itself (@font-face inside a shadow root is ignored by browsers).
    // They sit next to the stylesheet (../fonts/geist/), on vouchermat.com as well as in the WordPress plugin.
    function loadFonts(cssUrl) {
        var base = new URL('../fonts/geist/', new URL(cssUrl, location.href)).href;
        if (document.getElementById('vouchermat-fonts')) return;
        var css = '';
        [['Geist', 'geist'], ['Geist Mono', 'geist-mono']].forEach(function (f) {
            css += '@font-face{font-family:"' + f[0] + '";font-style:normal;font-weight:100 900;font-display:swap;src:url(' + base + f[1] + '-latin-wght-normal.woff2) format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}';
            css += '@font-face{font-family:"' + f[0] + '";font-style:normal;font-weight:100 900;font-display:swap;src:url(' + base + f[1] + '-latin-ext-wght-normal.woff2) format("woff2-variations");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1EFF,U+20A0-20AB,U+20AD-20C0}';
        });
        var st = document.createElement('style');
        st.id = 'vouchermat-fonts';
        st.textContent = css;
        document.head.appendChild(st);
    }

    // ------------------------------------------------------------------ widget

    function Widget(host) {
        this.host = host;
        this.slug = (host.getAttribute('data-vouchermat') || '').replace(/^\/+|\/+$/g, '');
        this.api = (host.getAttribute('data-api') || ORIGIN).replace(/\/+$/, '') + '/api/v1/public/';
        this.css = host.getAttribute('data-css') || ORIGIN + '/css/order-form.css?v=' + VERSION;
        this.root = host.shadowRoot || host.attachShadow({ mode: 'open' });
        this.cfg = null;
        this.T = {};
        var self = this;
        // "Ověřit platnost poukazu" and "Odstoupit od smlouvy zde" open inside the widget (the links stay as a fallback for new tab)
        this.root.addEventListener('click', function (e) {
            if (!e.target.closest || e.ctrlKey || e.metaKey || e.shiftKey) return;
            if (e.target.closest('[data-verify]')) { e.preventDefault(); self.renderCheck(); }
            else if (e.target.closest('[data-withdraw]') && self.t('withdraw.title') !== 'withdraw.title') { e.preventDefault(); self.renderWithdraw(); }
        });
    }

    Widget.prototype.t = function (path, params) {
        var v = path.split('.').reduce(function (o, k) { return o && o[k]; }, this.T);
        return fill(typeof v === 'string' ? v : path, params);
    };

    Widget.prototype.request = function (method, path, body) {
        return fetch(this.api + path, {
            method: method,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
            credentials: 'omit'
        }).then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (data) { return { status: r.status, data: data }; });
        });
    };

    Widget.prototype.mount = function (html) {
        var vars = this.cfg && this.cfg.theme && this.cfg.theme.vars || {};
        var style = Object.keys(vars).map(function (k) { return k + ':' + vars[k]; }).join(';');
        this.root.innerHTML =
            '<link rel="stylesheet" href="' + esc(this.css) + '">' +
            // the host counts as :focus while a field inside is focused: block themes (:where(.wp-site-blocks :focus)) would outline the whole form
            '<style>:host{display:block;outline:none!important}.of{padding:2px}.of-card{max-width:560px}</style>' +
            '<div class="of" style="' + esc(style) + '">' + html + '</div>';
        this.$ = this.root.querySelector('.of');
    };

    Widget.prototype.q = function (sel) { return this.$.querySelector(sel); };
    Widget.prototype.qa = function (sel, root) { return Array.prototype.slice.call((root || this.$).querySelectorAll(sel)); };

    Widget.prototype.start = function () {
        var self = this;
        loadFonts(this.css);
        if (!this.slug) { this.renderError('missing'); return; }
        // language: data-lang, else the page's <html lang> — used when the form has that language (Plus), else its main one
        var want = (this.host.getAttribute('data-lang') || document.documentElement.lang || '').slice(0, 2).toLowerCase();
        this.request('GET', 'form/' + encodeURIComponent(this.slug) + (want ? '?lang=' + encodeURIComponent(want) : '')).then(function (res) {
            if (res.status !== 200) { self.renderError(res.status === 404 ? 'notFound' : 'load'); return; }
            self.cfg = res.data;
            self.T = res.data.texts || {};
            var token = storage(function (s) { return s.getItem(STORE + self.slug); });
            var card = new URL(location.href).searchParams.get(CARD_PARAM);
            if (card) { try { history.replaceState(history.state, '', pageUrl()); } catch (e) { /* ignore */ } }
            if (token) {
                self.request('GET', 'order/' + encodeURIComponent(token) + (card === 'return' ? '?card=return' : '')).then(function (r) {
                    if (r.status === 200) self.renderThanks(r.data, card);
                    else { storage(function (s) { s.removeItem(STORE + self.slug); }); self.renderStart(); }
                });
            } else {
                self.renderStart();
            }
        }).catch(function () { self.renderError('load'); });
    };

    // Before the form texts arrive (unknown address, network error): own short texts in the page language
    var LOAD_ERR = {
        cs: { missing: 'Chybí adresa formuláře.', notFound: 'Formulář „%s“ neexistuje. Zkontrolujte adresu formuláře v nastavení.', load: 'Formulář se nepodařilo načíst.', retry: 'Zkusit znovu' },
        sk: { missing: 'Chýba adresa formulára.', notFound: 'Formulár „%s“ neexistuje. Skontrolujte adresu formulára v nastavení.', load: 'Formulár sa nepodarilo načítať.', retry: 'Skúsiť znova' },
        en: { missing: 'The form address is missing.', notFound: 'Form "%s" does not exist. Check the form address in the settings.', load: 'The form could not be loaded.', retry: 'Try again' }
    };

    Widget.prototype.renderError = function (kind) {
        var self = this;
        var lang = (this.host.getAttribute('data-lang') || document.documentElement.lang || 'cs').slice(0, 2).toLowerCase();
        var tx = LOAD_ERR[lang] || LOAD_ERR.cs;
        var msg = tx[kind].replace('%s', this.slug);
        if (window.console) console.error('Vouchermat: ' + LOAD_ERR.en[kind].replace('%s', this.slug) + (kind === 'load' ? ' (' + this.api + ')' : ''));
        this.mount('<div class="of-alert err" role="alert">' + icon(IC.err) +
            '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start"><span>' + esc(msg) + '</span>' +
            (kind === 'load' ? '<button type="button" class="of-a" style="background:none;border:0;padding:0;font:inherit;cursor:pointer" data-retry>' + esc(tx.retry) + '</button>' : '') + '</div></div>');
        var btn = this.q('[data-retry]');
        if (btn) btn.addEventListener('click', function () { self.start(); });
    };

    Widget.prototype.renderStart = function () {
        if (this.cfg.available) this.renderForm(); else this.renderUnavailable();
    };

    // ------------------------------------------------------------------ pieces shared by the pages

    Widget.prototype.headerHtml = function () {
        var c = this.cfg, h = c.header || {}, name = esc(c.project.name), out = '';
        if (h.banner) out += '<img class="of-banner" src="' + esc(h.banner.url) + '" alt="' + esc(h.banner.alt) + '" width="1200" height="500">';
        if (h.logo && h.logo.square) out += '<div class="of-logo sq"><img src="' + esc(h.logo.url) + '" alt=""><b style="font-size:16px;line-height:20px">' + name + '</b></div>';
        else if (h.logo) out += '<div class="of-logo"><img src="' + esc(h.logo.url) + '" alt="' + name + '"></div>';
        else out += '<span style="font-size:14px;line-height:20px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)">' + name + '</span>';
        return out;
    };

    Widget.prototype.footHtml = function () {
        return this.cfg.hideBrand ? '' : '<p class="of-foot">' + icon(IC.gift, 'width:14px;height:14px') +
            '<a href="' + esc(this.cfg.brandUrl) + '" target="_blank" rel="noopener">' + esc(this.t('form.brand')) + '</a></p>';
    };

    Widget.prototype.verifyHtml = function () {
        return '<a class="of-a" href="' + esc(this.cfg.checkUrl) + '" target="_blank" rel="noopener" data-verify style="align-self:center;font-size:15px;min-height:44px;display:inline-flex;align-items:center">' + esc(this.t('form.verify')) + '</a>';
    };

    // ------------------------------------------------------------------ voucher check (Project/check.latte)

    Widget.prototype.renderCheck = function () {
        var self = this, t = this.t.bind(this);
        this.mount('<main class="of-card" style="gap:24px">' +
            ('<nav aria-label="breadcrumb"><a class="of-a" href="#" data-back style="display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-12px 0 -12px -4px;font-size:15px;text-decoration:none">' +
                icon(IC.back, 'width:18px;height:18px') + esc(t('check.back')) + '</a></nav>') +
            '<header class="of-head"><span style="font-size:14px;line-height:20px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)">' + esc(this.cfg.project.name) + '</span>' +
            '<h2 class="of-h1" tabindex="-1" data-top style="outline:none">' + esc(t('check.title')) + '</h2><p class="of-lead">' + esc(t('check.lead')) + '</p></header>' +
            '<form class="of-f" role="search" style="gap:10px" novalidate><div class="of-f of-err-host" data-field="code" style="gap:10px">' +
            '<label class="of-lab" for="vm-code">' + esc(t('check.code')) + '</label>' +
            '<input class="of-in" id="vm-code" name="code" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="40" aria-describedby="vm-code-h" required style="font-family:\'Geist Mono\',ui-monospace,monospace;font-size:20px;letter-spacing:.08em;text-transform:uppercase">' +
            '<span class="of-hint" id="vm-code-h" data-hint>' + esc(t('check.codeHint')) + '</span></div>' +
            '<button type="submit" class="of-btn">' + esc(t('check.submit')) + '</button></form>' +
            '<div data-result role="status" aria-live="polite" hidden></div>' +
            this.footHtml() + '</main>');
        var form = this.q('form'), input = form.elements.code, host = this.q('[data-field="code"]'), out = this.q('[data-result]'), btn = form.querySelector('button');
        var back = this.q('[data-back]');
        if (back) back.addEventListener('click', function (e) { e.preventDefault(); self.start(); });
        input.addEventListener('input', function () { self.clearError(host); });
        this.q('[data-top]').focus({ preventScroll: true });
        this.host.scrollIntoView({ block: 'start', behavior: 'smooth' });
        input.focus({ preventScroll: true });
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            self.clearError(host);
            if (!input.value.trim()) { self.setError('code', t('check.codeRequired')); input.focus(); return; }
            btn.disabled = true;
            self.request('GET', 'check/' + encodeURIComponent(self.slug) + '?lang=' + encodeURIComponent(self.cfg.lang || '') + '&code=' + encodeURIComponent(input.value)).then(function (r) {
                btn.disabled = false;
                if (r.status === 200) { input.value = r.data.code; out.innerHTML = self.checkResultHtml(r.data.result); out.hidden = false; return; }
                self.setError('code', r.status === 422 && r.data.fields ? r.data.fields.code : (r.data.error || t('err.network')));
            }).catch(function () { btn.disabled = false; self.setError('code', t('err.network')); });
        });
    };

    // ------------------------------------------------------------------ withdrawal (Project/withdraw.latte)

    Widget.prototype.renderWithdraw = function () {
        var self = this, t = this.t.bind(this);
        var field = function (name, label, attrs, hint) {
            return '<div class="of-f of-err-host" data-field="' + name + '" style="gap:10px">' +
                '<label class="of-lab" for="vm-wd-' + name + '">' + esc(label) + '</label>' +
                '<input class="of-in" id="vm-wd-' + name + '" name="' + name + '" ' + attrs + (hint ? ' aria-describedby="vm-wd-' + name + '-h"' : '') + ' required>' +
                (hint ? '<span class="of-hint" id="vm-wd-' + name + '-h" data-hint>' + esc(hint) + '</span>' : '') + '</div>';
        };
        this.mount('<main class="of-card" style="gap:24px">' +
            ('<nav aria-label="breadcrumb"><a class="of-a" href="#" data-back style="display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-12px 0 -12px -4px;font-size:15px;text-decoration:none">' +
                icon(IC.back, 'width:18px;height:18px') + esc(t('withdraw.back')) + '</a></nav>') +
            '<header class="of-head"><span style="font-size:14px;line-height:20px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--t3)">' + esc(this.cfg.project.name) + '</span>' +
            '<h2 class="of-h1" tabindex="-1" data-top style="outline:none">' + esc(t('withdraw.title')) + '</h2><p class="of-lead" data-lead>' + esc(t('withdraw.lead')) + '</p></header>' +
            '<div data-done role="status" aria-live="polite" hidden></div>' +
            '<form class="of-f" style="gap:10px" novalidate>' +
            '<div class="of-res err" role="alert" data-form-err hidden><p style="font-size:15px;line-height:22px;color:var(--t)"></p></div>' +
            '<p class="of-hint" style="margin:0 0 6px">' + esc(t('withdraw.statement')) + '</p>' +
            field('name', t('withdraw.name'), 'autocomplete="name" maxlength="200"') +
            field('reference', t('withdraw.reference'), 'autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="100"', t('withdraw.referenceHint')) +
            field('email', t('withdraw.email'), 'type="email" autocomplete="email" inputmode="email" maxlength="200"') +
            '<div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
            '<button type="submit" class="of-btn" style="margin-top:8px">' + esc(t('withdraw.submit')) + '</button></form>' +
            this.footHtml() + '</main>');
        var form = this.q('form'), btn = form.querySelector('button'), formErr = this.q('[data-form-err]');
        var back = this.q('[data-back]');
        if (back) back.addEventListener('click', function (e) { e.preventDefault(); self.start(); });
        ['name', 'reference', 'email'].forEach(function (n) {
            form.elements[n].addEventListener('input', function () { self.clearError(self.q('[data-field="' + n + '"]')); });
        });
        this.q('[data-top]').focus({ preventScroll: true });
        this.host.scrollIntoView({ block: 'start', behavior: 'smooth' });
        form.elements.name.focus({ preventScroll: true });
        var showFormError = function (msg) { formErr.querySelector('p').textContent = msg; formErr.hidden = false; };
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            formErr.hidden = true;
            var v = { name: form.elements.name.value.trim(), reference: form.elements.reference.value.trim(), email: form.elements.email.value.trim() };
            ['name', 'reference', 'email'].forEach(function (n) { self.clearError(self.q('[data-field="' + n + '"]')); });
            var errors = {};
            if (!v.name) errors.name = t('withdraw.nameRequired');
            if (!v.reference) errors.reference = t('withdraw.referenceRequired');
            if (!v.email) errors.email = t('withdraw.emailRequired');
            else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = t('withdraw.emailInvalid');
            var first = Object.keys(errors)[0];
            if (first) { Object.keys(errors).forEach(function (n) { self.setError(n, errors[n]); }); form.elements[first].focus(); return; }
            btn.disabled = true;
            self.request('POST', 'withdraw/' + encodeURIComponent(self.slug), {
                name: v.name, reference: v.reference, email: v.email, lang: self.cfg.lang || '', website: form.elements.website.value
            }).then(function (r) {
                btn.disabled = false;
                if (r.status === 200) { self.withdrawDone(r.data); return; }
                if (r.status === 422 && r.data.fields) { Object.keys(r.data.fields).forEach(function (n) { self.setError(n, r.data.fields[n]); }); return; }
                showFormError(r.data.error && r.data.error !== 'spam' ? r.data.error : t('err.network'));
            }).catch(function () { btn.disabled = false; showFormError(t('err.network')); });
        });
    };

    /** the confirmation of the statement just sent, in place of the form (Project/withdraw.latte ?done=1) */
    Widget.prototype.withdrawDone = function (d) {
        var t = this.t.bind(this), top = this.q('[data-top]'), out = this.q('[data-done]');
        top.textContent = t('withdraw.doneTitle');
        this.q('[data-lead]').hidden = true;
        this.q('form').remove();
        out.innerHTML = '<section class="of-res ok"><p style="font-size:15px;line-height:22px;color:var(--t)">' + esc(d.text) + '</p>' +
            '<div style="display:flex;flex-direction:column;gap:6px;padding-top:10px;border-top:1px solid rgba(0,0,0,.08)">' +
            '<div class="of-row"><span class="k">' + esc(t('withdraw.name')) + '</span><span class="v">' + esc(d.name) + '</span></div>' +
            '<div class="of-row"><span class="k">' + esc(t('withdraw.reference')) + '</span><span class="v of-mono">' + esc(d.reference) + '</span></div></div></section>';
        out.hidden = false;
        top.focus({ preventScroll: true });
        this.host.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };

    Widget.prototype.checkResultHtml = function (res) {
        var h = '<section class="of-res ' + esc(res.tone) + '">' +
            '<span class="of-badge" style="background:rgba(255,255,255,.7);align-self:flex-start;color:var(--' + esc(res.tone) + ')">' +
            icon(esc(res.icon), 'width:16px;height:16px;stroke-width:2.4') + esc(res.label) + '</span>';
        if (res.amount !== null) {
            h += '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><span style="font-size:32px;line-height:38px;font-weight:700;font-variant-numeric:tabular-nums">' + esc(res.amount) + '</span><span style="color:var(--t2)">' + esc(res.note) + '</span></div>';
            if (res.pct !== null && res.pct !== undefined) {
                h += '<div style="height:8px;border-radius:999px;background:rgba(0,0,0,.08);overflow:hidden" role="img" aria-label="' + esc(this.t('check.left', { pct: res.pct })) + '"><span style="display:block;height:100%;width:' + Number(res.pct) + '%;background:var(--ok);border-radius:999px"></span></div>';
            }
        }
        h += '<p style="font-size:15px;line-height:22px;color:var(--t)">' + esc(res.text) + '</p>';
        // code not found: "a paper or older voucher? contact the branch" + its contact in the rows
        if (res.contact) h += '<p style="font-size:15px;line-height:22px;color:var(--t);font-weight:600">' + esc(res.contact) + '</p>';
        if (res.rows && res.rows.length) {
            h += '<div style="display:flex;flex-direction:column;gap:6px;padding-top:10px;border-top:1px solid rgba(0,0,0,.08)">' + res.rows.map(function (r) {
                return '<div class="of-row"><span class="k">' + esc(r[0]) + '</span><span class="v' + (r[2] ? ' of-mono' : '') + '">' + esc(r[1]) + '</span></div>';
            }).join('') + '</div>';
        }
        // online booking: our booking page (checks the voucher, shows the code) in a new tab — the widget stays
        if (res.booking && res.booking.url) {
            h += '<a class="of-btn" href="' + esc(res.booking.url) + '" target="_blank" rel="noopener" style="margin-top:6px">' + icon(IC.calendar) + esc(res.booking.label) + '</a>';
        }
        return h + '</section>';
    };

    // ------------------------------------------------------------------ unavailable

    Widget.prototype.renderUnavailable = function () {
        var c = this.cfg, ct = c.contacts || {}, t = this.t.bind(this);
        var contacts = '';
        if (ct.phone) contacts += '<a class="of-btn2" href="tel:' + esc(ct.phone.replace(/\s+/g, '')) + '" style="width:100%">' + icon(IC.phone) + esc(t('unavailable.call', { phone: ct.phone })) + '</a>';
        if (ct.email) contacts += '<a class="of-btn2" href="mailto:' + esc(ct.email) + '" style="width:100%">' + icon(IC.mail) + esc(t('unavailable.email', { email: ct.email })) + '</a>';
        this.mount('<main class="of-card" style="gap:20px;align-items:center;text-align:center;padding-top:40px;padding-bottom:32px">' +
            '<span style="width:64px;height:64px;border-radius:999px;background:var(--bg2);color:var(--t2);display:grid;place-items:center" aria-hidden="true">' + icon(IC.gift, 'width:30px;height:30px') + '</span>' +
            '<h2 class="of-h1">' + esc(t('unavailable.title')) + '</h2>' +
            '<p class="of-lead">' + esc(t('unavailable.text', { name: c.project.name })) + '</p>' +
            (contacts ? '<div style="display:flex;flex-direction:column;gap:8px;width:100%">' + contacts + '</div>' : '') +
            '<div style="width:100%;padding-top:16px;border-top:1px solid var(--bd);display:flex;flex-direction:column;gap:4px;align-items:center">' +
            '<span class="of-hint">' + esc(t('unavailable.haveVoucher')) + '</span>' + this.verifyHtml() + '</div>' +
            this.footHtml() + '</main>');
    };

    // ------------------------------------------------------------------ order form

    Widget.prototype.renderForm = function () {
        var self = this, c = this.cfg, f = c.fields, p = c.picker, t = this.t.bind(this);
        var step = 0;
        var leg = function (text) { step++; return '<legend class="of-leg"><span class="n">' + step + '</span>' + esc(text) + '</legend>'; };
        var opt = ' <span class="opt">' + esc(t('form.optional')) + '</span>';
        var deliv = {
            personal: [t('form.delivery.personal'), f.pickupAddress ? t('form.delivery.personalAt', { address: f.pickupAddress }) : t('form.delivery.personalDesc')],
            address: [t('form.delivery.address'), t('form.delivery.addressDesc')],
            email: [t('form.delivery.email'), t('form.delivery.emailDesc')]
        };
        var single = p.count === 1;
        var h = '<form class="of-card" novalidate>';

        // the page around the widget may have its own heading: Form settings → "hide the header", or data-header="off"
        var noHead = c.hideHeader || this.host.getAttribute('data-header') === 'off';
        if (!noHead) h += '<header class="of-head">' + this.headerHtml() +
            '<h2 class="of-h1">' + esc(c.header.title || t('form.title')) + '</h2>' +
            (c.header.intro ? '<div class="of-prose">' + c.header.intro + '</div>' : '<p class="of-lead">' + esc(t('form.lead')) + '</p>') +
            '</header>';
        // Prodejní akce — množstevní sleva: the strip at the top
        var Q = c.quantity || null;
        if (Q && Q.banner !== null && Q.banner !== undefined) h += '<div class="of-promo">' + icon(IC.tag) + '<span>' + esc(Q.banner !== '' ? Q.banner : t('form.qty.banner', { from: Q.from, pct: Q.pct })) + '</span></div>';
        h += '<div class="of-alert err" role="alert" tabindex="-1" data-errors hidden></div>';

        // 1 · voucher
        h += '<fieldset class="of-sec of-err-host" data-field="hodnota">' + leg(single ? t('form.stepVoucherOne') : t('form.stepVoucher')) +
            '<div data-picker style="display:flex;flex-direction:column;gap:14px">';
        var cats = Object.keys(p.categories || {});
        if (cats.length) {
            h += '<div class="of-chips" role="group" aria-label="' + esc(t('form.categories')) + '"><button type="button" class="of-chip on" data-chip="" aria-pressed="true">' + esc(t('form.all')) + ' <span class="c">' + p.count + '</span></button>';
            cats.forEach(function (k) { h += '<button type="button" class="of-chip" data-chip="' + esc(k) + '" aria-pressed="false">' + esc(p.categories[k].name) + ' <span class="c">' + p.categories[k].count + '</span></button>'; });
            h += '</div>';
        }
        if (p.search) {
            h += '<div class="of-f"><div style="position:relative">' + icon(IC.search, 'position:absolute;left:14px;top:14px;color:var(--t3)') +
                '<input type="search" class="of-in" placeholder="' + esc(t('form.search')) + '" aria-label="' + esc(t('form.search')) + '" data-search style="padding-left:44px" autocomplete="off"></div></div>';
        }
        h += '<div class="of-list" role="radiogroup" aria-label="' + esc(t('form.stepVoucher')) + '">';
        p.groups.forEach(function (g) {
            h += '<div data-group style="display:flex;flex-direction:column;gap:8px">';
            if (g.name !== null && p.groups.length > 1) h += '<div class="of-gh">' + esc(g.name) + '</div>';
            g.items.forEach(function (it) {
                h += '<label class="of-item" data-item data-cat="' + esc(it.cat) + '" data-text="' + esc(it.name + ' ' + it.desc + ' ' + (g.name || '')) + '"' + (it.extra ? ' data-extra' : '') + '>' +
                    '<input type="radio" name="hodnota" value="' + it.id + '" class="of-sr" data-name="' + esc(it.name) + '" data-price="' + esc(it.price) + '" data-value="' + esc(it.value) + '" data-currency="' + esc(it.currency) + '"' + (it.amount ? ' data-amount="' + esc(JSON.stringify(it.amount)) + '"' : '') + (single ? ' checked' : '') + '>' +
                    (single ? '' : '<span class="of-radio" aria-hidden="true"></span>') +
                    '<span class="tx"><span class="nm">' + esc(it.name) + '</span>' + (it.desc ? '<span class="ds">' + esc(it.desc) + '</span>' : '') + '</span>' +
                    '<span class="pr">' + esc(it.price) + '</span></label>';
            });
            if (g.more) h += '<button type="button" class="of-more" data-more>' + esc(t('form.more', { n: g.more })) + '</button>';
            h += '</div>';
        });
        h += '<p class="of-hint" data-none hidden>' + esc(t('form.nothingFound')) + '</p></div></div>';
        // a service with a range: the customer types the value (or picks one of three round ones)
        h += '<div class="of-f of-err-host" data-field="amount" data-amount-box style="margin-top:14px" hidden>' +
            '<label class="of-lab" for="vm-amount">' + esc(t('form.amount')) + '</label>' +
            '<div style="position:relative"><input id="vm-amount" name="amount" class="of-in" type="text" inputmode="numeric" autocomplete="off" style="padding-right:56px">' +
            '<span data-amount-cur style="position:absolute;right:16px;top:50%;transform:translateY(-50%);color:var(--t3);pointer-events:none"></span></div>' +
            '<div class="of-chips" data-amount-presets role="group" aria-label="' + esc(t('form.amount')) + '"></div>' +
            '<p class="of-hint" data-amount-hint></p></div>';
        // množstevní sleva: number of vouchers, a nudge below the threshold, the saving above it
        if (Q) h += '<div class="of-f" data-qty-box style="margin-top:14px"><span class="of-lab" id="vm-qty-l">' + esc(t('form.qty.label')) + '</span>' +
            '<div style="display:flex;align-items:center;gap:12px"><div class="of-qty" role="group" aria-labelledby="vm-qty-l" data-qty-ctl>' +
            '<button type="button" data-qty-step="-1" aria-label="' + esc(t('form.qty.less')) + '">' + icon('M5 12h14') + '</button>' +
            '<input name="quantity" type="number" inputmode="numeric" min="1" max="' + Q.max + '" value="1" aria-label="' + esc(t('form.qty.label')) + '" data-qty-in>' +
            '<button type="button" data-qty-step="1" aria-label="' + esc(t('form.qty.more')) + '">' + icon('M5 12h14M12 5v14') + '</button></div>' +
            '<span class="of-hint" data-qty-each></span></div>' +
            '<div class="of-nudge" data-qty-nudge hidden><span></span><button type="button" class="of-btn2" data-qty-add></button></div>' +
            '<div class="of-saved" role="status" data-qty-saved hidden>' + icon(IC.check) + '<span></span></div></div>';
        h += '</fieldset>';

        // 2 · customer
        var field = function (name, label, attrs, hint) {
            return '<div class="of-f of-err-host" data-field="' + name + '"><label class="of-lab" for="vm-' + name + '">' + label + '</label>' +
                '<input id="vm-' + name + '" name="' + name + '" class="of-in" ' + attrs + '>' + (hint || '') + '</div>';
        };
        h += '<fieldset class="of-sec">' + leg(t('form.stepDetails')) + '<div class="of-2">' +
            field('jmeno', esc(t('form.firstName')), 'autocomplete="given-name" placeholder="' + esc(t('form.ph.firstName')) + '" required') +
            field('prijmeni', esc(t('form.lastName')), 'autocomplete="family-name" placeholder="' + esc(t('form.ph.lastName')) + '" required') + '</div>' +
            field('email', esc(t('form.email')), 'type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="' + esc(t('form.ph.email')) + '" required', '<span class="of-hint" data-hint>' + esc(t((c.payments || []).join() === 'card' ? 'form.emailHintCard' : 'form.emailHint')) + '</span>') +
            (f.phone ? field('phone', esc(t('form.phone')) + opt, 'type="tel" autocomplete="tel" inputmode="tel" placeholder="' + esc(t('form.ph.phone')) + '"') : '') +
            // buying for a company: the details go on the payment document (the merchant issues documents)
            (f.company ? '<label class="of-check"><input type="checkbox" name="company" value="1" class="of-sr" data-company>' +
                '<span class="of-chk" aria-hidden="true">' + icon(IC.check, 'width:16px;height:16px;stroke-width:3') + '</span><span>' + esc(t('form.company')) + '</span></label>' +
                '<div data-company-box style="display:flex;flex-direction:column;gap:12px" hidden>' +
                '<div class="of-f of-err-host" data-field="company_ic"><label class="of-lab" for="vm-company_ic">' + esc(t('form.companyIc')) + '</label>' +
                '<div style="display:flex;gap:8px"><input id="vm-company_ic" name="company_ic" class="of-in" inputmode="numeric" autocomplete="off" maxlength="30" style="flex:1">' +
                '<button type="button" class="of-btn2" data-company-load style="flex:none">' + esc(t('form.companyLoad')) + '</button></div></div>' +
                field('company_name', esc(t('form.companyName')), 'autocomplete="organization" maxlength="150"') +
                '<div class="of-2">' + field('company_dic', esc(t('form.companyDic')) + ' <span class="opt">' + esc(t('form.companyDicHint')) + '</span>', 'autocomplete="off" maxlength="20" autocapitalize="characters"') +
                field('company_street', esc(t('form.companyStreet')), 'autocomplete="off" maxlength="255" placeholder="' + esc(t('form.companyStreetPh')) + '"') + '</div>' +
                '<span class="of-hint">' + esc(t('form.companyHint')) + '</span></div>' : '') +
            '</fieldset>';

        // 3 · recipient
        if (f.recipient || f.dedication) {
            h += '<fieldset class="of-sec">' + leg(t('form.stepFor'));
            if (Q) h += '<label class="of-check" data-per-recipient-box hidden><input type="checkbox" name="per_recipient" value="1" class="of-sr" data-per-recipient>' +
                '<span class="of-chk" aria-hidden="true">' + icon(IC.check, 'width:16px;height:16px;stroke-width:3') + '</span><span>' + esc(t('form.qty.perRecipient')) + '</span></label>' +
                '<div data-recipients style="display:flex;flex-direction:column;gap:12px" hidden></div>' +
                '<p class="of-hint" data-recipients-note hidden>' + esc(t('form.qty.oneDelivery')) + '</p>';
            if (f.recipient) h += field('jmeno_odarovaneho', esc(t('form.recipient')) + opt, 'autocomplete="off" placeholder="' + esc(t('form.ph.recipient')) + '"').replace('<div ', '<div data-one-recipient ');
            if (f.dedication) h += '<div class="of-f" data-one-recipient data-field="content"><label class="of-lab" for="vm-content">' + esc(t('form.dedication')) + opt + '</label>' +
                '<textarea id="vm-content" name="content" class="of-in" rows="2" maxlength="' + dedMax(f) + '" placeholder="' + esc(t('form.ph.dedication')) + '"></textarea><div style="display:flex;gap:12px;justify-content:space-between">' + (f.dedicationOnVoucher ? '<span class="of-hint">' + esc(t('form.dedicationHint')) + '</span>' : '') + '<span class="of-hint" data-count aria-live="polite" style="margin-left:auto">0 / ' + dedMax(f) + '</span></div></div>';
            h += '</fieldset>';
        }

        // 4 · delivery (only the methods the merchant allows; a single one is not shown)
        var types = f.delivery || [];
        if (types.length > 1) {
            h += '<fieldset class="of-sec of-err-host" data-field="type">' + leg(t('form.stepDelivery')) + '<div class="of-list" role="radiogroup" aria-label="' + esc(t('form.stepDelivery')) + '">';
            types.forEach(function (k) {
                h += '<label class="of-item"><input type="radio" name="type" value="' + k + '" class="of-sr" data-label="' + esc(deliv[k][0]) + '"><span class="of-radio" aria-hidden="true"></span>' +
                    '<span class="tx"><span class="nm">' + esc(deliv[k][0]) + '</span><span class="ds">' + esc(deliv[k][1]) + '</span></span>' +
                    icon(IC[k], 'color:var(--t3);margin-top:2px') + '</label>';
            });
            h += '</div></fieldset>';
        } else if (types.length === 1) {
            h += '<input type="hidden" name="type" value="' + types[0] + '" data-label="' + esc(deliv[types[0]][0]) + '">';
        }
        if (types.indexOf('address') !== -1) {
            h += '<div class="of-f of-err-host of-addr" data-field="delivery_street" data-address' + (types.length === 1 ? '' : ' hidden') + '>' +
                '<label class="of-lab" for="vm-delivery_street">' + esc(t('form.address')) + '</label><input id="vm-delivery_street" name="delivery_street" class="of-in" autocomplete="street-address" placeholder="' + esc(t('form.addressPlaceholder')) + '"></div>';
        }

        // 5 · payment: card online (Stripe) or transfer; a single method is not shown. "Na pobočce" (pick-up in person only)
        // and "Na fakturu" (buying for a company only) come from fields.onsite / fields.invoice and show when they apply
        var pays = (c.payments || ['transfer']).slice();
        // GoPay: every enabled method is its own option 'gp:CODE' in place of "card" (GoPay allows no single choice)
        var gp = {};
        if (c.gopay && c.gopay.length && pays.indexOf('card') !== -1) {
            var gpKeys = c.gopay.map(function (m) { gp['gp:' + m.code] = m; return 'gp:' + m.code; });
            pays.splice.apply(pays, [pays.indexOf('card'), 1].concat(gpKeys));
        }
        var applePay = false;
        try { applePay = !!(window.ApplePaySession && window.ApplePaySession.canMakePayments()); } catch (e) { /* insecure context */ }
        if (f.onsite && types.indexOf('personal') !== -1) pays.push('onsite');
        if (f.invoice && f.company) pays.push('invoice');
        var payL = {
            card: [t('form.pay.card'), t('form.pay.cardDesc')],
            transfer: [t('form.pay.transfer'), t('form.pay.transferDesc')],
            onsite: [t('form.pay.onsite'), (f.onsite && f.onsite.text) || t('form.pay.onsiteDesc')],
            invoice: [t('form.pay.invoice'), t('form.pay.invoiceDesc', { days: f.invoice ? f.invoice.days : 21 })]
        };
        Object.keys(gp).forEach(function (k) {
            payL[k] = [gp[k].label, t(gp[k].code === 'BANK_ACCOUNT' ? 'form.pay.gopayBankDesc' : 'form.pay.gopayDesc')];
        });
        // GoPay's logo (only its own https images), else our icon
        var payIcon = function (k) {
            var img = gp[k] && gp[k].image;
            return img && /^https:\/\/([a-z0-9-]+\.)*gopay\.(cz|com)\//i.test(img)
                ? '<img src="' + esc(img) + '" alt="" class="of-pm-logo" width="48" height="24" loading="lazy" referrerpolicy="no-referrer">'
                : icon(IC[gp[k] ? 'card' : k], 'color:var(--t3);margin-top:2px');
        };
        if (pays.length > 1) {
            var needs = { onsite: 'personal', invoice: 'company' };
            h += '<fieldset class="of-sec" data-field="payment">' + leg(t('form.payment')) + '<div class="of-list" role="radiogroup" aria-label="' + esc(t('form.payment')) + '">';
            pays.forEach(function (k, i) {
                var hide = (k === 'onsite' && !(types.length === 1 && types[0] === 'personal')) || k === 'invoice' || (k === 'gp:APPLE_PAY' && !applePay);
                h += '<label class="of-item"' + (needs[k] ? ' data-needs="' + needs[k] + '"' : '') + (hide ? ' hidden' : '') + '><input type="radio" name="payment" value="' + k + '" class="of-sr" data-label="' + esc(payL[k][0]) + '"' + (i === 0 ? ' checked' : '') + '><span class="of-radio" aria-hidden="true"></span>' +
                    '<span class="tx"><span class="nm">' + esc(payL[k][0]) + '</span><span class="ds">' + esc(payL[k][1]) + '</span></span>' +
                    payIcon(k) + '</label>';
            });
            h += '</div>';
            if (pays.indexOf('invoice') !== -1) {
                h += '<div class="of-f" data-invoice-note hidden><label class="of-lab" for="vm-invoice_note">' + esc(t('form.invoiceNote')) + ' <span class="opt">' + esc(t('form.optional')) + '</span></label>' +
                    '<textarea id="vm-invoice_note" name="invoice_note" class="of-in" rows="2" maxlength="500" placeholder="' + esc(t('form.ph.invoiceNote')) + '"></textarea>' +
                    '<span class="of-hint">' + esc(t('form.invoiceNoteHint')) + '</span></div>';
            }
            h += '</fieldset>';
        } else {
            h += '<input type="hidden" name="payment" value="' + pays[0] + '" data-label="' + esc(payL[pays[0]][0]) + '">';
        }

        // seller + terms + validity: the buyer sees who sells; the consent checkbox only with a link to the terms
        var seller = f.seller || {}, sellerName = seller.name || c.project.name;
        h += '<div class="of-sec" style="gap:12px"><div class="of-err-host" data-field="accept">' +
            (f.termsUrl ? '<label class="of-check"><input type="checkbox" name="accept" class="of-sr" required>' +
                '<span class="of-chk" aria-hidden="true">' + icon(IC.check, 'width:16px;height:16px;stroke-width:3') + '</span><span>' + esc(t('form.agree')) + ' ' +
                '<a class="of-a" href="' + esc(f.termsUrl) + '" target="_blank" rel="noopener">' + esc(t('form.terms')) + '</a>' +
                (f.seller ? ' ' + esc(t('form.termsOf')) + ' ' + esc(sellerName) : '') + '</span></label>' : '') +
            '<p class="of-hint" style="' + (f.termsUrl ? 'padding-left:36px;margin:-6px 0 0' : 'margin:0') + '">' + esc(t('form.privacy', { name: sellerName })) + (f.privacyUrl ? ' ' + esc(t('form.privacyMore')) + ' <a class="of-a" href="' + esc(f.privacyUrl) + '" target="_blank" rel="noopener">' + esc(t('form.privacyLink')) + '</a>.' : '') + '</p></div>' +
            '<div class="of-alert info">' + icon(IC.cal) + '<span>' + esc(c.validity) + '</span></div></div>';

        // summary + submit
        h += '<section class="of-sec" style="gap:12px"><h3 class="of-leg">' + esc(t('form.summary')) + '</h3><div class="of-sum">' +
            '<div class="of-row"><span class="k">' + esc(t('form.voucher')) + '</span><span class="v" data-sum-item>' + esc(t('form.choose')) + '</span></div>' +
            (Q ? '<div class="of-row" data-sum-qty hidden><span class="k">' + esc(t('form.qty.count')) + '</span><span class="v"></span></div>' +
                '<div class="of-row" data-sum-sub hidden><span class="k">' + esc(t('form.qty.subtotal')) + '</span><span class="v"></span></div>' +
                '<div class="of-row" data-sum-disc hidden><span class="k"></span><span class="v ok"></span></div>' : '') +
            (f.postage && types.indexOf('address') !== -1 ? '<div class="of-row" data-sum-post hidden><span class="k">' + esc(t('form.postage')) + '</span><span class="v"></span></div>' : '') +
            (types.length ? '<div class="of-row"><span class="k">' + esc(t('form.stepDelivery')) + '</span><span class="v" data-sum-delivery>' + (types.length === 1 ? esc(deliv[types[0]][0]) : '—') + '</span></div>' : '') +
            '<div class="of-row"><span class="k">' + esc(t('form.payment')) + '</span><span class="v" data-sum-payment>' + esc(payL[pays[0]][0]) + '</span></div>' +
            '<div class="of-row tot"><span>' + esc(t('form.total')) + '</span><span class="v" data-sum-total>—</span></div></div>' +
            '<button type="submit" class="of-btn" data-submit><span class="of-spin" data-spin hidden aria-hidden="true"></span><span data-submit-label aria-live="polite">' + esc(t('form.order')) + '</span></button>' +
            (Q ? '<p class="of-hint" style="text-align:center" data-qty-get hidden></p>' : '') +
            '<p class="of-hint" style="text-align:center" data-pay-hint>' + esc(t(gp[pays[0]] ? (framed() ? 'form.afterPayGopayWindow' : 'form.afterPayGopay') : pays[0] === 'card' ? (framed() ? 'form.afterPayCardWindow' : 'form.afterPayCard') : 'form.afterPay')) + '</p>' + this.verifyHtml() + '</section>';

        // honeypot: invisible to people, bots fill it in
        h += '<div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>';
        // who sells: in the form's footer, always (also with the brand hidden)
        if (f.seller) {
            h += '<p class="of-foot" style="display:block;margin-bottom:-8px" data-seller>' + esc(t('form.seller')) + ': ' + esc(sellerName) +
                (seller.ic ? ', ' + esc(t('form.sellerIc')) + ' ' + esc(seller.ic) : '') + (seller.street ? ', ' + esc(seller.street) : '') + '</p>';
        }
        // withdrawal function, available all the time (§ 1830a OZ / § 20a zák. 108/2024 Z. z.)
        if (f.withdrawUrl && t('form.withdraw') !== 'form.withdraw') {
            h += '<p class="of-foot" style="display:block;margin-bottom:-8px"><a href="' + esc(f.withdrawUrl) + '" target="_blank" rel="noopener" data-withdraw>' + esc(t('form.withdraw')) + '</a></p>';
        }
        h += this.footHtml() + '</form>';

        this.mount(h);
        this.form = this.q('form');
        this.bindForm();
    };

    Widget.prototype.bindForm = function () {
        var self = this, form = this.form, t = this.t.bind(this);

        // picker: chips, search, "+ more"
        var picker = this.q('[data-picker]'), activeCat = '', query = '';
        var norm = function (s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
        var applyFilter = function () {
            var qn = norm(query), filtering = !!(qn || activeCat);
            self.qa('[data-group]', picker).forEach(function (g) {
                var shown = 0;
                self.qa('[data-item]', g).forEach(function (it) {
                    var ok = (!activeCat || it.getAttribute('data-cat') === activeCat) && (!qn || norm(it.getAttribute('data-text')).indexOf(qn) !== -1);
                    var collapsed = !filtering && it.hasAttribute('data-extra') && !g.hasAttribute('data-open');
                    it.hidden = !ok || (collapsed && !it.querySelector('input:checked'));
                    if (ok) shown++;
                });
                g.hidden = shown === 0;
                var more = g.querySelector('[data-more]');
                if (more) more.hidden = filtering || g.hasAttribute('data-open');
            });
            self.q('[data-none]').hidden = self.qa('[data-item]:not([hidden])', picker).length > 0;
        };
        this.qa('[data-chip]').forEach(function (chip) {
            chip.addEventListener('click', function () {
                activeCat = chip.getAttribute('data-chip');
                self.qa('[data-chip]').forEach(function (x) { var on = x === chip; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
                applyFilter();
            });
        });
        var search = this.q('[data-search]');
        if (search) search.addEventListener('input', function () { query = search.value; applyFilter(); });
        this.qa('[data-more]').forEach(function (b) { b.addEventListener('click', function () { b.closest('[data-group]').setAttribute('data-open', ''); applyFilter(); }); });
        applyFilter();

        // a service with a range: value field + quick picks, shown for the checked item
        var amtBox = this.q('[data-amount-box]'), amtIn = form.elements.amount, amtShown = null;
        var setupAmount = function (item) {
            var a = amountOf(item);
            amtBox.hidden = !a;
            if (!a) { amtShown = null; return null; }
            if (amtShown !== item) {
                amtShown = item;
                amtBox.querySelector('[data-amount-cur]').textContent = a.symbol;
                var n = function (v) { try { return new Intl.NumberFormat(self.cfg.lang || 'cs').format(v).replace(/[\u00a0\u202f]/g, ' '); } catch (e) { return String(v); } };
                amtIn.setAttribute('placeholder', n(a.min) + ' – ' + n(a.max));
                amtBox.querySelector('[data-amount-hint]').textContent = t('form.amountHint', { range: item.getAttribute('data-price') });
                var chips = amtBox.querySelector('[data-amount-presets]');
                chips.innerHTML = '';
                chips.hidden = !a.presets.length;
                a.presets.forEach(function (p) {
                    var b = document.createElement('button');
                    b.type = 'button'; b.className = 'of-chip'; b.setAttribute('data-preset', String(p.value)); b.textContent = p.label;
                    chips.appendChild(b);
                });
            }
            var v = amountValue(form);
            self.qa('[data-preset]', amtBox).forEach(function (b) { var on = String(v) === b.getAttribute('data-preset'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
            if (v === null || v < a.min || v > a.max) return null;
            try { return new Intl.NumberFormat(self.cfg.lang || 'cs', { style: 'currency', currency: a.currency, maximumFractionDigits: 0 }).format(v).replace(/\u00a0/g, ' '); }
            catch (e) { return v + ' ' + a.symbol; }
        };
        amtBox.addEventListener('click', function (e) {
            var b = e.target.closest('[data-preset]');
            if (!b) return;
            amtIn.value = b.getAttribute('data-preset');
            self.clearError(amtBox);
            refresh();
        });
        amtIn.addEventListener('input', function () { refresh(); });

        // live summary
        var label = this.q('[data-submit-label]');
        var Q = this.cfg.quantity || null, qtyIn = Q && form.elements.quantity;
        var qtyOf = function () { var n = qtyIn ? parseInt(qtyIn.value, 10) : 1; return Math.max(1, Math.min(Q ? Q.max : 1, isNaN(n) ? 1 : n)); };
        var money = function (v, cur) {
            try { return new Intl.NumberFormat(self.cfg.lang || 'cs', { style: 'currency', currency: cur || 'CZK', maximumFractionDigits: 0 }).format(v).replace(/[\u00a0\u202f]/g, ' '); }
            catch (e) { return v + ' ' + (cur || ''); }
        };
        var unitPrice = function (value, pct) { return Math.round(value * (100 - pct) / 100); }; // = QuantityDiscount::unitPrice()
        // one card per voucher with its own recipient name and dedication; typed texts survive changing the count
        var renderRecipients = function (n) {
            var wrap = self.q('[data-recipients]');
            if (!wrap) return;
            var per = self.q('[data-per-recipient]');
            var on = n > 1 && per.checked;
            self.q('[data-per-recipient-box]').hidden = n < 2;
            wrap.hidden = !on;
            self.q('[data-recipients-note]').hidden = !on;
            self.qa('[data-one-recipient]').forEach(function (el) { el.hidden = on; });
            var cards = self.qa('[data-recip]', wrap);
            for (var i = cards.length; i < n; i++) {
                var card = document.createElement('div');
                card.className = 'of-recip'; card.setAttribute('data-recip', '');
                var h = '<span class="of-recip-h"></span>';
                if (self.cfg.fields.recipient) h += '<div class="of-f"><label class="of-lab" for="vm-rn' + i + '">' + esc(t('form.recipient')) + ' <span class="opt">' + esc(t('form.optional')) + '</span></label><input id="vm-rn' + i + '" class="of-in" data-rname maxlength="100" autocomplete="off"></div>';
                if (self.cfg.fields.dedication) h += '<div class="of-f"><label class="of-lab" for="vm-rd' + i + '">' + esc(t('form.dedication')) + ' <span class="opt">' + esc(t('form.optional')) + '</span></label><textarea id="vm-rd' + i + '" class="of-in" data-rded rows="2" maxlength="' + dedMax(self.cfg.fields) + '"></textarea></div>';
                card.innerHTML = h;
                wrap.appendChild(card);
            }
            self.qa('[data-recip]', wrap).forEach(function (card, i) {
                card.hidden = i >= n;
                card.querySelector('.of-recip-h').textContent = t('form.qty.voucherOf', { i: i + 1, n: n });
            });
        };
        if (qtyIn) {
            var setQty = function (n) { qtyIn.value = String(Math.max(1, Math.min(Q.max, n))); refresh(); };
            this.qa('[data-qty-step]').forEach(function (b) { b.addEventListener('click', function () { setQty(qtyOf() + parseInt(b.getAttribute('data-qty-step'), 10)); }); });
            this.q('[data-qty-add]').addEventListener('click', function () { setQty(Q.from); });
            qtyIn.addEventListener('input', function () { refresh(); });
            qtyIn.addEventListener('change', function () { setQty(qtyOf()); });
            var perBox = this.q('[data-per-recipient]');
            if (perBox) perBox.addEventListener('change', function () { refresh(); });
        }
        var postage = self.cfg.fields.postage || null; // currency => price for delivery by post
        var refresh = function () {
            var item = form.querySelector('input[name="hodnota"]:checked');
            var price = item ? (setupAmount(item) || item.getAttribute('data-price')) : (setupAmount(null), '');
            // the amount as a number (for the postage), in the service's currency
            var rangeOf = amountOf(item);
            var curOf = item ? (rangeOf ? rangeOf.currency : item.getAttribute('data-currency')) : 'CZK';
            var numTotal = item ? (rangeOf ? amountValue(form) : parseInt(item.getAttribute('data-value'), 10)) : null;
            if (numTotal !== null && (isNaN(numTotal) || (rangeOf && (numTotal < rangeOf.min || numTotal > rangeOf.max)))) numTotal = null;
            if (qtyIn) {
                // the value of one voucher: the service's, or the amount the customer typed
                var range = amountOf(item);
                var unit = item ? (range ? amountValue(form) : parseInt(item.getAttribute('data-value'), 10)) : null;
                if (range && unit !== null && (unit < range.min || unit > range.max)) unit = null;
                var cur = item ? (range ? range.currency : item.getAttribute('data-currency')) : 'CZK';
                var n = qtyOf(), pct = n >= Q.from ? Q.pct : 0;
                var ok = unit !== null && !isNaN(unit) && unit > 0;
                var full = ok ? unit * n : 0, total = ok ? unitPrice(unit, pct) * n : 0;
                self.q('[data-qty-ctl]').classList.toggle('on', pct > 0);
                self.q('[data-qty-step="-1"]').disabled = n <= 1;
                self.q('[data-qty-step="1"]').disabled = n >= Q.max;
                self.q('[data-qty-each]').textContent = ok ? t('form.qty.each', { price: money(unit, cur) }) : '';
                var nudge = self.q('[data-qty-nudge]'), missing = Q.from - n;
                nudge.hidden = !(ok && n > 1 && missing > 0);
                if (!nudge.hidden) {
                    nudge.querySelector('span').innerHTML = bold(t('form.qty.nudge', { n: missing + ' ' + plural(t('form.qty.pieces'), missing), save: money(unit * Q.from - unitPrice(unit, Q.pct) * Q.from, cur), pct: Q.pct }));
                    nudge.querySelector('[data-qty-add]').textContent = '+ ' + missing;
                }
                var saved = self.q('[data-qty-saved]');
                saved.hidden = !(ok && pct > 0);
                if (!saved.hidden) saved.querySelector('span').textContent = t('form.qty.applied', { pct: pct, save: money(full - total, cur) });
                var row = function (sel, show, k, v) {
                    var r = self.q(sel); if (!r) return;
                    r.hidden = !show;
                    if (k !== null) r.querySelector('.k').textContent = k;
                    r.querySelector('.v').textContent = v;
                };
                row('[data-sum-qty]', ok && n > 1, null, ok ? n + ' × ' + money(unit, cur) : '');
                row('[data-sum-sub]', ok && pct > 0, null, money(full, cur));
                row('[data-sum-disc]', ok && pct > 0, t('form.qty.discount', { pct: pct }), '−' + money(full - total, cur));
                var get = self.q('[data-qty-get]');
                get.hidden = !(ok && n > 1);
                if (!get.hidden) get.textContent = t('form.qty.youGet', { n: n + ' ' + plural(t('form.qty.piecesSep'), n), value: money(unit, cur) });
                if (ok && n > 1) price = money(total, cur);
                numTotal = ok ? total : null;
                renderRecipients(n);
            }
            // postage for delivery by post (f.postage: currency => price) is added to the total
            var del = form.querySelector('input[name="type"]:checked') || form.querySelector('input[name="type"][type="hidden"]');
            var post = postage && del && del.value === 'address' ? (postage[curOf] || 0) : 0;
            var postRow = self.q('[data-sum-post]');
            if (postRow) {
                postRow.hidden = !(item && post > 0);
                postRow.querySelector('.v').textContent = post > 0 ? money(post, curOf) : '';
            }
            if (post > 0 && numTotal) price = money(numTotal + post, curOf);
            self.q('[data-sum-item]').textContent = item ? item.getAttribute('data-name') : t('form.choose');
            self.q('[data-sum-total]').textContent = item ? price : '—';
            label.textContent = t('form.order') + (item ? ' ' + price : '');
            var sumDel = self.q('[data-sum-delivery]');
            if (sumDel && del) sumDel.textContent = del.getAttribute('data-label');
            var addr = self.q('[data-address]');
            if (addr && form.querySelector('input[name="type"][type="radio"]')) addr.hidden = !(del && del.value === 'address');
            // "Na pobočce" only with pick-up in person, "Na fakturu" only when buying for a company
            var coOn = self.q('[data-company]');
            self.qa('[data-needs]').forEach(function (l) {
                l.hidden = l.getAttribute('data-needs') === 'personal' ? !(del && del.value === 'personal') : !(coOn && coOn.checked);
            });
            var sel = form.querySelector('input[name="payment"]:checked');
            if (sel && sel.closest('[data-needs]') && sel.closest('[data-needs]').hidden) {
                var vis = self.qa('input[name="payment"]').filter(function (r) { return !r.closest('label').hidden; })[0];
                if (vis) vis.checked = true;
            }
            var pay = self.payment();
            var invNote = self.q('[data-invoice-note]');
            if (invNote) invNote.hidden = pay.value !== 'invoice';
            self.q('[data-sum-payment]').textContent = pay.getAttribute('data-label');
            self.q('[data-pay-hint]').textContent = t(pay.value.indexOf('gp:') === 0 ? (framed() ? 'form.afterPayGopayWindow' : 'form.afterPayGopay') : { card: framed() ? 'form.afterPayCardWindow' : 'form.afterPayCard', onsite: 'form.afterPayOnsite', invoice: 'form.afterPayInvoice' }[pay.value] || 'form.afterPay');
        };
        form.addEventListener('change', function (e) {
            if (e.target.name === 'hodnota' || e.target.name === 'type' || e.target.name === 'payment' || e.target.name === 'company') refresh();
            var host = e.target.closest('.of-err-host'); if (host) self.clearError(host);
        });
        form.addEventListener('input', function (e) { var host = e.target.closest('.of-err-host'); if (host) self.clearError(host); });
        refresh();

        // dedication counter
        var ded = form.querySelector('textarea[name="content"]'), cnt = this.q('[data-count]');
        if (ded && cnt) ded.addEventListener('input', function () { cnt.textContent = ded.value.length + ' / ' + (ded.maxLength > 0 ? ded.maxLength : 100); });

        // address suggestions
        var addrIn = form.querySelector('input[name="delivery_street"]');
        if (addrIn) this.bindAddress(addrIn);

        // buying for a company: show the fields, look the company up by its IČO (ARES / RPO)
        var co = this.q('[data-company]'), coBox = this.q('[data-company-box]'), coLoad = this.q('[data-company-load]');
        if (co && coBox) co.addEventListener('change', function () { coBox.hidden = !co.checked; });
        if (coLoad) coLoad.addEventListener('click', function () {
            var ic = form.elements.company_ic.value.replace(/\s+/g, '');
            if (!/^\d{6,8}$/.test(ic)) { self.setError('company_ic', t('err.companyIc')); return; }
            coLoad.disabled = true;
            self.request('GET', 'company?lang=' + encodeURIComponent(self.cfg.lang) + '&ic=' + encodeURIComponent(ic)).then(function (r) {
                coLoad.disabled = false;
                if (r.status !== 200 || !r.data.name) { self.setError('company_ic', t('err.companyLookup')); return; }
                form.elements.company_ic.value = r.data.ic || ic;
                form.elements.company_name.value = r.data.name;
                form.elements.company_dic.value = r.data.dic || '';
                form.elements.company_street.value = r.data.street || '';
                ['company_ic', 'company_name', 'company_dic', 'company_street'].forEach(function (n) { self.clearError(self.q('[data-field="' + n + '"]')); });
            }).catch(function () { coLoad.disabled = false; self.setError('company_ic', t('err.companyLookup')); });
        });

        // error summary links
        form.addEventListener('click', function (e) {
            var a = e.target.closest('[data-errors] a');
            if (!a) return;
            e.preventDefault();
            var host = self.q('[data-field="' + a.getAttribute('data-to') + '"]');
            var input = host && host.querySelector('input:not([type=hidden]), textarea');
            if (input) { input.focus({ preventScroll: true }); host.scrollIntoView({ block: 'center' }); }
        });

        form.addEventListener('submit', function (e) { e.preventDefault(); self.submit(); });
    };

    /** the chosen payment method input (radio or the single hidden one) */
    Widget.prototype.payment = function () {
        return this.form.querySelector('input[name="payment"]:checked') || this.form.querySelector('input[name="payment"][type="hidden"]');
    };

    /**
     * GoPay Inline (the merchant's choice in Vouchermat): the gateway opens in a window over this page (GoPay's embed.js).
     * Its callback (paid without leaving the window) and GoPay's own return both land on the return address, where
     * the widget asks for the state. embed.js blocked (CSP, extension) or slow: the gateway as a page, as before.
     */
    var GOPAY_URL = /^https:\/\/([a-z0-9-]+\.)*gopay\.(cz|com)\//i;
    function gopayInline(data, win) {
        var inline = data.inline || {};
        if (!GOPAY_URL.test(data.checkoutUrl || '') || !GOPAY_URL.test(inline.embed || '') || !/^https?:\/\//i.test(inline.back || '')) return false;
        if (win && !win.closed) { try { win.close(); } catch (e) { /* not ours to close */ } }
        var done = false;
        var redirect = function () { if (!done) { done = true; location.href = data.checkoutUrl; } };
        var open = function () {
            if (done) return;
            if (!window._gopay || typeof window._gopay.checkout !== 'function') { redirect(); return; }
            done = true;
            window._gopay.checkout({ gatewayUrl: data.checkoutUrl, inline: true }, function () { location.href = inline.back; });
        };
        if (window._gopay) { open(); return true; }
        var s = document.createElement('script');
        s.src = inline.embed;
        s.async = true;
        s.onload = open;
        s.onerror = redirect;
        setTimeout(function () { if (!window._gopay) redirect(); }, 8000);
        document.head.appendChild(s);
        return true;
    }

    /**
     * Leaves for the card gateway; the order token stays in sessionStorage for the way back.
     * In a frame: the gateway goes into the window opened on the click (win) and the thank-you part waits for the payment.
     */
    Widget.prototype.toCheckout = function (data, win) {
        storage(function (s) { s.setItem(STORE + this.slug, data.token); }.bind(this));
        if (!framed() && data.inline && gopayInline(data, win)) return;
        if (!framed()) { location.href = data.checkoutUrl; return; }
        this.sending = false;
        if (win && !win.closed) { try { win.location.href = data.checkoutUrl; } catch (e) { /* the link in the thank-you part */ } }
        this.renderThanks(data, 'window');
    };

    Widget.prototype.bindAddress = function (input) {
        var self = this, list = document.createElement('div'), timer = null, items = [], active = -1, seq = 0;
        list.className = 'of-suggest'; list.setAttribute('role', 'listbox'); list.hidden = true;
        input.closest('.of-f').appendChild(list);
        input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
        var close = function () { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
        var pick = function (i) { input.value = items[i].full; close(); self.clearError(input.closest('.of-err-host')); };
        var render = function () {
            list.innerHTML = '';
            items.forEach(function (it, i) {
                var o = document.createElement('div');
                o.setAttribute('role', 'option'); o.setAttribute('aria-selected', i === active ? 'true' : 'false');
                if (i === active) o.className = 'on';
                var b = document.createElement('b'); b.textContent = it.street;
                o.appendChild(b); o.appendChild(document.createTextNode(it.rest ? ', ' + it.rest : ''));
                o.addEventListener('mousedown', function (ev) { ev.preventDefault(); pick(i); });
                list.appendChild(o);
            });
            list.hidden = !items.length;
            input.setAttribute('aria-expanded', items.length ? 'true' : 'false');
        };
        input.addEventListener('input', function () {
            clearTimeout(timer);
            var q = input.value.trim();
            if (q.length < 3) { items = []; render(); return; }
            timer = setTimeout(function () {
                var my = ++seq;
                self.request('GET', 'address?lang=' + encodeURIComponent(self.cfg.lang) + '&q=' + encodeURIComponent(q)).then(function (r) {
                    if (my !== seq) return;
                    items = (r.data.items || []).map(function (a) {
                        var rest = ((a.zip || '') + ' ' + (a.location || '').split(',')[0]).trim();
                        return { street: a.name, rest: rest, full: a.name + (rest ? ', ' + rest : '') };
                    }).filter(function (a) { return a.street; });
                    active = -1; render();
                }).catch(function () { items = []; render(); });
            }, 300);
        });
        input.addEventListener('keydown', function (e) {
            if (list.hidden || !items.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; render(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; render(); }
            else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
            else if (e.key === 'Escape') close();
        });
        input.addEventListener('blur', function () { setTimeout(close, 150); });
    };

    // ------------------------------------------------------------------ validation + submit

    // a service with a range: {min, max, currency, symbol, presets} on the radio, the typed value as a whole number
    function amountOf(item) { try { return item && item.getAttribute('data-amount') ? JSON.parse(item.getAttribute('data-amount')) : null; } catch (e) { return null; } }
    function amountValue(form) { var v = form.elements.amount ? form.elements.amount.value.replace(/[\s\u00a0\u202f]/g, '') : ''; return /^\d+$/.test(v) ? parseInt(v, 10) : null; }

    var ERR = { // field → [message key, short label key] (same rules as the server)
        hodnota: ['voucher', 'voucherShort'], amount: ['amount', 'amountShort'], jmeno: ['firstName', 'firstNameShort'], prijmeni: ['lastName', 'lastNameShort'],
        email: ['email', 'emailShort'], phone: ['phone', 'phoneShort'], type: ['delivery', 'deliveryShort'],
        delivery_street: ['address', 'addressShort'], accept: ['terms', 'termsShort'],
        company_name: ['companyName', 'companyName'], company_ic: ['companyIc', 'companyIc'], company_dic: ['companyDic', 'companyDic'], company_street: ['companyStreet', 'companyStreet']
    };

    Widget.prototype.setError = function (name, msg) {
        var host = this.q('[data-field="' + name + '"]');
        if (!host) return;
        var err = host.querySelector('.of-err');
        if (!err) { err = document.createElement('span'); err.className = 'of-err'; host.appendChild(err); }
        err.innerHTML = icon(IC.err, 'width:16px;height:16px;margin-top:2px');
        err.appendChild(document.createTextNode(msg));
        host.classList.add('has-err');
        var hint = host.querySelector('[data-hint]'); if (hint) hint.hidden = true;
        this.qa('.of-in, .of-check, .of-item', host).forEach(function (el) { el.classList.add('err'); });
        this.qa('input, textarea', host).forEach(function (el) { el.setAttribute('aria-invalid', 'true'); });
    };

    Widget.prototype.clearError = function (host) {
        if (!host || !host.classList.contains('has-err')) return;
        var err = host.querySelector('.of-err'); if (err) err.remove();
        var hint = host.querySelector('[data-hint]'); if (hint) hint.hidden = false;
        host.classList.remove('has-err');
        this.qa('.err', host).forEach(function (el) { el.classList.remove('err'); });
        this.qa('[aria-invalid]', host).forEach(function (el) { el.removeAttribute('aria-invalid'); });
    };

    Widget.prototype.validate = function () {
        var form = this.form, t = this.t.bind(this), errors = {};
        var val = function (n) { var el = form.elements[n]; return el && el.value ? el.value.trim() : ''; };
        var picked = form.querySelector('input[name="hodnota"]:checked');
        if (!picked) errors.hodnota = t('err.voucher');
        var range = amountOf(picked), av = amountValue(form);
        if (range && (av === null || av < range.min || av > range.max)) errors.amount = t('err.amount', { range: picked.getAttribute('data-price') });
        if (!val('jmeno')) errors.jmeno = t('err.firstName');
        if (!val('prijmeni')) errors.prijmeni = t('err.lastName');
        var em = val('email');
        if (!em) errors.email = t('err.email');
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) errors.email = t('err.emailFormat');
        if (form.elements.phone && val('phone') && !/^\+?[0-9\s\-]{9,15}$/.test(val('phone'))) errors.phone = t('err.phone');
        if (form.querySelector('input[name="type"][type="radio"]') && !form.querySelector('input[name="type"]:checked')) errors.type = t('err.delivery');
        var del = form.querySelector('input[name="type"]:checked') || form.querySelector('input[name="type"][type="hidden"]');
        if (del && del.value === 'address' && !val('delivery_street')) errors.delivery_street = t('err.address');
        var co = this.q('[data-company]');
        if (co && co.checked) {
            if (!val('company_name')) errors.company_name = t('err.companyName');
            if (!val('company_ic')) errors.company_ic = t('err.companyIc');
            if (!val('company_street')) errors.company_street = t('err.companyStreet');
        }
        if (form.elements.accept && !form.elements.accept.checked) errors.accept = t('err.terms');
        return errors;
    };

    Widget.prototype.showErrors = function (errors, general) {
        var self = this, box = this.q('[data-errors]'), names = Object.keys(errors);
        names.forEach(function (n) { self.setError(n, errors[n]); });
        if (!names.length && !general) { box.hidden = true; return; }
        var links = names.map(function (n) {
            return '<a class="of-a" href="#" data-to="' + n + '">' + esc(self.t('err.' + (ERR[n] ? ERR[n][1] : n))) + '</a>';
        }).join('');
        box.innerHTML = icon(IC.err) + '<div style="display:flex;flex-direction:column;gap:4px">' +
            (names.length ? '<b>' + esc(this.t('form.errorsTitle', { n: names.length })) + '</b>' : '') + links +
            (general ? '<span>' + esc(general) + '</span>' : '') + '</div>';
        box.hidden = false;
        box.focus({ preventScroll: true });
        box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    Widget.prototype.busy = function (on) {
        var btn = this.q('[data-submit]'), label = this.q('[data-submit-label]');
        btn.disabled = on;
        this.q('[data-spin]').hidden = !on;
        this.qa('fieldset').forEach(function (f) { f.classList.toggle('of-dis', on); });
        if (on) label.textContent = this.t('form.sending');
        else this.form.dispatchEvent(new Event('change'));
    };

    Widget.prototype.submit = function () {
        var self = this, form = this.form;
        if (this.sending) return;
        var errors = this.validate();
        this.showErrors(errors);
        if (Object.keys(errors).length) return;

        var body = { slug: this.slug, lang: this.cfg.lang, formToken: this.cfg.formToken, website: form.elements.website.value, accept: true };
        var checked = form.querySelector('input[name="hodnota"]:checked');
        body.service = checked ? Number(checked.value) : 0;
        if (amountOf(checked)) body.amount = amountValue(form);
        ['jmeno', 'prijmeni', 'email', 'phone', 'jmeno_odarovaneho', 'content', 'delivery_street'].forEach(function (n) {
            if (form.elements[n]) body[n] = form.elements[n].value;
        });
        var company = this.q('[data-company]');
        if (company && company.checked) {
            body.company = '1';
            ['company_name', 'company_ic', 'company_dic', 'company_street'].forEach(function (n) { body[n] = form.elements[n].value; });
        }
        // množstevní sleva: pieces + one recipient per voucher ("Každý poukaz je pro někoho jiného")
        if (form.elements.quantity) {
            body.quantity = Math.max(1, parseInt(form.elements.quantity.value, 10) || 1);
            var per = this.q('[data-per-recipient]');
            if (body.quantity > 1 && per && per.checked) {
                body.recipients = this.qa('[data-recip]').slice(0, body.quantity).map(function (card) {
                    var n = card.querySelector('[data-rname]'), d = card.querySelector('[data-rded]');
                    return { name: n ? n.value : '', dedication: d ? d.value : '' };
                });
                body.jmeno_odarovaneho = ''; body.content = '';
            }
        }
        var del = form.querySelector('input[name="type"]:checked') || form.querySelector('input[name="type"][type="hidden"]');
        if (del) body.type = del.value;
        body.payment = this.payment().value;
        if (body.payment === 'invoice' && form.elements.invoice_note) body.invoice_note = form.elements.invoice_note.value;
        // in a frame the gateway returns to the thank-you page on Vouchermat (the frame's own address is no page to come back to)
        var win = null;
        if (!framed()) body.returnUrl = pageUrl();
        else if (body.payment === 'card' || body.payment.indexOf('gp:') === 0) win = payWindow(this.t('thanks.cardRedirect'));
        if (this.cfg.meta && this.cfg.meta.capi) {
            var ids = metaIds();
            if (ids.fbp) body.fbp = ids.fbp;
            if (ids.fbc) body.fbc = ids.fbc;
        }

        this.sending = true;
        this.busy(true);
        this.request('POST', 'order', body).then(function (r) {
            if ((r.status === 201 || r.status === 200) && r.data.checkoutUrl) {
                self.toCheckout(r.data, win); // stays "sending" until the browser leaves
                return;
            }
            if (win) win.close();
            self.sending = false;
            if (r.status === 201 || r.status === 200) {
                storage(function (s) { s.setItem(STORE + self.slug, r.data.token); });
                self.renderThanks(r.data, r.data.cardError ? 'error' : null);
                return;
            }
            self.busy(false);
            if (r.status === 422 && r.data.fields) {
                var f = r.data.fields;
                if (f.service) { f.hodnota = f.service; delete f.service; }
                self.showErrors(f);
            } else if (r.status === 409) {
                self.renderUnavailable();
            } else {
                self.showErrors({}, r.status === 429 && r.data.error ? r.data.error : self.t('err.network'));
            }
        }).catch(function () {
            if (win) win.close();
            self.sending = false;
            self.busy(false);
            self.showErrors({}, self.t('err.network'));
        });
    };

    // ------------------------------------------------------------------ thank-you

    /** @param card null | 'return' | 'cancel' | 'error' — how the customer came back from (or failed to reach) Stripe */
    Widget.prototype.renderThanks = function (o, card) {
        var self = this, t = this.t.bind(this), c = this.cfg;
        var transfer = o.canPayByTransfer !== false && !o.paid;
        var onsite = o.paymentMethod === 'onsite', invoice = o.paymentMethod === 'invoice'; // LAYA L17
        var copyRow = function (label, value, display, accent, mono) {
            return '<div class="of-copy"' + (accent ? ' style="border-color:var(--a);background:var(--a-soft)"' : '') + '>' +
                '<span class="tx"><span class="k">' + esc(label) + '</span><span class="v' + (mono === false ? '' : ' of-mono') + '">' + esc(display || value) + '</span></span>' +
                '<button type="button" class="of-ib" data-copy="' + esc(value) + '" aria-label="' + esc(t('thanks.copy') + ': ' + label) + '">' + icon(IC.copy) + '</button></div>';
        };
        // množstevní sleva: several vouchers paid together
        var g = o.group || null;
        var amountLabel = !g ? t('thanks.amount') : (g.pct ? t('thanks.group.amount', { n: g.count, value: g.value, pct: g.pct }) : t('thanks.group.amountNoDiscount', { n: g.count, value: g.value }));
        var rows = copyRow(amountLabel, o.amountRaw, o.amount, true, false);
        if (o.account) rows += copyRow(t('thanks.account'), o.account, o.account.replace('/', ' / '));
        if (o.vs) rows += copyRow(t('thanks.vs'), o.vs);
        if (o.iban) rows += copyRow(t('thanks.iban'), o.iban, o.iban.replace(/(.{4})/g, '$1 ').trim());
        rows += copyRow(t('thanks.message'), o.message);

        var P = o.paid ? 'Paid' : ''; // paid by card: "the voucher was sent", as on the thank-you page
        var step2 = o.delivery === 'address' ? (o.deliveryStreet ? t('thanks.stepAddressTo' + P, { address: o.deliveryStreet }) : t('thanks.stepAddress' + P))
            : onsite ? t('thanks.onsiteStep2')
            : o.delivery === 'personal' ? (o.pickupAddress ? t('thanks.stepPersonalAt' + P, { address: o.pickupAddress }) : t('thanks.stepPersonal' + P))
            : g ? t('thanks.group.stepEmail' + P, { email: o.email }) : t('thanks.stepEmail' + P);
        var pieces = g ? g.count + ' ' + plural(t('form.qty.pieces'), g.count) : '';
        var vouchers = g ? '<section class="of-sec" style="gap:12px"><div style="display:flex;flex-direction:column;gap:2px"><h3 class="of-leg">' + esc(t('thanks.group.title')) + '</h3>' +
            '<span class="of-hint">' + esc(t('thanks.group.hint')) + '</span></div><div class="of-list" style="gap:8px">' +
            g.vouchers.map(function (v) {
                return '<div class="of-vrow"><span class="n">' + v.no + '</span><span class="tx"><b>' + esc((o.itemName || '') + ' · ' + g.value) + '</b><span class="of-hint">' +
                    esc(v.name ? t('thanks.group.for', { name: v.name }) : t('thanks.group.noName')) + '</span></span>' +
                    '<span class="st' + (v.paid ? ' ok' : '') + '">' + esc(t(v.paid ? 'thanks.group.paid' : 'thanks.group.waiting')) + '</span></div>';
            }).join('') + '</div></section>' : '';

        var h = '<main class="of-card" style="gap:28px">' +
            '<header class="of-head" style="align-items:flex-start">' +
            '<span style="width:56px;height:56px;border-radius:999px;background:var(--ok-s);color:var(--ok);display:grid;place-items:center" aria-hidden="true">' + icon(IC.check, 'width:30px;height:30px;stroke-width:2.6') + '</span>' +
            '<h2 class="of-h1">' + esc(t(o.paid ? 'thanks.paidTitle' : 'thanks.title')) + '</h2>' +
            '<p class="of-lead">' + esc(o.paid ? (o.delivery === 'address' ? t('thanks.paidLeadAddress') : t('thanks.paidLead', { email: o.email }))
                : card === 'window' ? t('thanks.thanksUnpaid')
                : onsite ? t('thanks.onsiteLead', { email: o.email }) : invoice ? t('thanks.invoiceLead', { email: o.email })
                : o.firstName ? t('thanks.thanksName', { name: o.firstName, email: o.email }) : t('thanks.thanks', { email: o.email })) + '</p>' +
            (g ? '<p class="of-lead" style="margin-top:-8px">' + bold(g.pct ? t('thanks.group.lead', { count: pieces, pct: g.pct }) : t('thanks.group.leadNoDiscount', { count: pieces })) + '</p>' : '') +
            '<span class="of-hint">' + esc(t('thanks.orderNo')) + ' <span class="of-mono" style="color:var(--t)">' + esc(o.orderNo) + '</span></span></header>' +
            (o.cardPending ? '<div class="of-alert info" role="status">' + icon(IC.clock) + '<span>' + esc(t('thanks.cardPending')) + ' <button type="button" class="of-a" data-reload style="background:none;border:0;padding:0;font:inherit;cursor:pointer">' + esc(t('thanks.reload')) + '</button></span></div>' : '') +
            (o.cardAwaiting ? '<div class="of-alert info" role="status">' + icon(IC.clock) + '<span>' + esc(t('thanks.cardAwaiting')) + '</span></div>' : '') +
            (!o.paid && (card === 'cancel' || card === 'error' || o.cardCancelled) ? '<div class="of-alert err" role="alert">' + icon(IC.err) + '<span>' + esc(t(card === 'error' ? 'thanks.cardError' : 'thanks.cardCancelled')) + '</span></div>' : '') +
            (card === 'window' && !o.paid && /^https:\/\//.test(o.checkoutUrl || '') ? '<section class="of-sec" style="gap:14px"><div class="of-alert info" role="status">' + icon(IC.clock) + '<span>' + esc(t('thanks.cardWindow')) + '</span></div>' +
                '<a class="of-btn" href="' + esc(o.checkoutUrl) + '" target="_blank" rel="noopener">' + icon(IC.card) + '<span>' + esc(t('thanks.cardWindowOpen', { amount: o.amount })) + '</span></a></section>'
            : o.canPayByCard && !o.cardPending ? '<section class="of-sec" style="gap:14px"><div style="display:flex;flex-direction:column;gap:2px"><h3 class="of-leg">' + esc(t('thanks.cardTitle')) + '</h3>' +
                '<span class="of-hint">' + esc(t('thanks.cardHint')) + '</span></div>' +
                '<button type="button" class="of-btn" data-pay-card><span class="of-spin" data-spin hidden aria-hidden="true"></span>' + icon(IC.card) + '<span>' + esc(t('thanks.cardPay', { amount: o.amount })) + '</span></button></section>' : '') +
            (transfer ? '<section class="of-sec" style="gap:14px"><div style="display:flex;flex-direction:column;gap:2px"><h3 class="of-leg">' + esc(t(invoice ? 'thanks.invoicePayTitle' : g ? 'thanks.group.payTitle' : 'thanks.payTitle')) + '</h3>' +
            '<span class="of-hint">' + (o.dueDate ? esc(t('thanks.due', { date: o.dueDate })) + ' · ' : '') + esc(o.qr ? t('thanks.byTransferQr') : t('thanks.byTransfer')) + '</span></div>' +
            '<div class="of-pay">' +
            (o.qr ? '<div class="of-pay-qr"><div class="of-qr" role="img" aria-label="' + esc(t('thanks.qrAlt', { amount: o.amount })) + '"><img src="' + esc(o.qr) + '" alt="" width="148" height="148"></div>' +
                '<div style="display:flex;flex-direction:column;gap:10px;flex:1;min-width:180px"><b style="font-size:16px">' + esc(t('thanks.qrTitle')) + '</b><span class="of-hint">' + esc((g ? t('thanks.group.qrHint') + ' ' : '') + t('thanks.qrHint')) + '</span>' +
                '<a class="of-btn2" href="' + esc(o.qr) + '" download="platba-' + esc(o.orderNo) + '.png" style="align-self:flex-start">' + icon(IC.download) + esc(t('thanks.qrDownload')) + '</a></div></div>' : '') +
            '<div class="of-list" style="gap:8px">' + rows + '</div></div></section>' : '') +
            vouchers +
            '<section class="of-sec"><h3 class="of-leg">' + esc(t('thanks.nextTitle')) + '</h3><ol class="of-steps">' +
            (o.paid ? '<li><span class="d on">1</span><span><b>' + esc(t('thanks.step1Paid')) + '</b></span></li>'
                : onsite ? '<li><span class="d on">1</span><span><b>' + esc(o.pickupAddress ? t('thanks.onsiteStep1At', { address: o.pickupAddress }) : t('thanks.onsiteStep1')) + '</b> ' + esc(o.onsiteText || t('form.pay.onsiteDesc')) + '</span></li>'
                : invoice ? '<li><span class="d on">1</span><span><b>' + esc(t('thanks.invoiceStep1', { date: o.dueDate || '' })) + '</b> ' + esc(t('thanks.invoiceStep1Note')) + '</span></li>'
                : g ? '<li><span class="d on">1</span><span><b>' + esc(o.dueDate ? t('thanks.group.step1', { amount: o.amount, date: o.dueDate }) : t('thanks.group.step1NoDate', { amount: o.amount })) + '</b> ' + esc(t('thanks.group.step1Note')) + '</span></li>'
                : '<li><span class="d on">1</span><span><b>' + esc(o.dueDate ? t('thanks.step1Due', { date: o.dueDate }) : t('thanks.step1')) + '</b> ' + esc(t('thanks.step1Note')) + '</span></li>') +
            '<li><span class="d">2</span><span>' + esc(step2) + '</span></li>' +
            '<li><span class="d">3</span><span>' + esc(o.validTo ? t('thanks.validTo', { date: o.validTo }) : t('thanks.validUnlimited')) + ' ' + esc(t('thanks.validNote')) + '</span></li>' +
            '</ol></section>' +
            '<div style="display:flex;flex-direction:column;align-items:center;gap:4px">' + this.verifyHtml() +
            '<button type="button" class="of-a" data-again style="background:none;border:0;font:inherit;font-size:15px;min-height:44px;cursor:pointer">' + esc(t('thanks.back')) + '</button>' +
            this.footHtml() + '</div></main>';

        this.mount(h);
        var reload = this.q('[data-reload]');
        if (reload) reload.addEventListener('click', function () {
            self.request('GET', 'order/' + encodeURIComponent(o.token) + '?card=return').then(function (r) { if (r.status === 200) self.renderThanks(r.data, 'return'); });
        });
        var payCard = this.q('[data-pay-card]');
        if (payCard) payCard.addEventListener('click', function () {
            payCard.disabled = true;
            payCard.querySelector('[data-spin]').hidden = false;
            var win = framed() ? payWindow(t('thanks.cardRedirect')) : null;
            self.request('POST', 'order/' + encodeURIComponent(o.token) + '/card', { returnUrl: framed() ? '' : pageUrl() }).then(function (r) {
                if (r.status === 200 && r.data.checkoutUrl) { self.toCheckout(r.data, win); return; }
                if (win) win.close();
                self.renderThanks(r.status === 200 ? r.data : o, 'error');
            }).catch(function () { if (win) win.close(); self.renderThanks(o, 'error'); });
        });
        this.q('[data-again]').addEventListener('click', function () {
            self.watchPayment(null);
            storage(function (s) { s.removeItem(STORE + self.slug); });
            self.start();
        });
        this.watchPayment(card === 'window' && !o.paid ? o.token : null);
        this.$.addEventListener('click', function (e) { self.copy(e); });
        var top = this.host.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.6) this.host.scrollIntoView({ behavior: 'smooth', block: 'start' });
        this.trackPurchase(o, card);
    };

    /**
     * Card payment in another window (widget in a frame): the thank-you part turns "paid" by itself — asks every 5 s
     * for 15 minutes (the gateway's notification marks the order) and right away when the customer comes back to the tab.
     * null stops it.
     */
    Widget.prototype.watchPayment = function (token) {
        var self = this;
        clearInterval(this.payTimer);
        this.payWatch = token;
        if (!token) return;
        var ticks = 0;
        this.payCheck = function (confirm) {
            if (self.payWatch !== token) return;
            self.request('GET', 'order/' + encodeURIComponent(token) + (confirm ? '?card=return' : '')).then(function (r) {
                if (self.payWatch !== token || r.status !== 200 || !r.data.paid) return;
                self.watchPayment(null);
                self.renderThanks(r.data, 'return');
            }).catch(function () { /* next tick */ });
        };
        this.payTimer = setInterval(function () {
            if (++ticks > 180) self.watchPayment(null);
            else if (!document.hidden) self.payCheck(false);
        }, 5000);
        if (!this.payVisible) { // once per widget: back on the tab → ask the gateway right away
            this.payVisible = true;
            document.addEventListener('visibilitychange', function () { if (!document.hidden && self.payWatch) self.payCheck(true); });
        }
    };

    // ------------------------------------------------------------------ conversion tracking (Plus)

    /**
     * Reports the purchase to the merchant's own tools (Admin → Nastavení → Měření konverzí): a GA4 e-commerce
     * "purchase" in the GTM dataLayer, gtag('event', 'purchase') and/or fbq('track', 'Purchase'). Once per order
     * (thank-you reloads, the way back from the card gateway): a transfer order counts when placed, a card one when paid.
     * Always also fires a DOM event "vouchermat:purchase" on the widget element for custom setups.
     * Consent is the merchant's: their tools apply their cookie banner, the widget itself sets no cookies.
     */
    Widget.prototype.trackPurchase = function (o, card) {
        var tools = (this.cfg && this.cfg.conversions) || [];
        if (!tools.length || !o || !o.orderNo) return;
        if (!o.paid && (card === 'cancel' || card === 'return' || o.cardPending || o.canPayByTransfer === false)) return; // not bought (yet)
        var key = 'vouchermat-purchase-' + o.orderNo;
        var seen = false;
        try { seen = !!window.localStorage.getItem(key); window.localStorage.setItem(key, '1'); } catch (e) { /* storage blocked: report anyway */ }
        if (seen) return;

        var value = Number(o.amountRaw) || 0, currency = o.currency || 'CZK';
        var payment = o.paid ? 'card' : 'transfer';
        var purchase = {
            transaction_id: String(o.orderNo),
            affiliation: 'Vouchermat',
            value: value,
            currency: currency,
            payment_type: payment,
            items: [{ item_id: String(o.orderNo), item_name: o.itemName || 'Voucher', item_category: 'Voucher', price: o.group ? Math.round(value / o.group.count * 100) / 100 : value, quantity: o.group ? o.group.count : 1 }]
        };
        var has = function (tool) { return tools.indexOf(tool) !== -1; };
        try {
            if (has('gtm')) {
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({ ecommerce: null }); // clear the previous ecommerce object (GTM recommendation)
                window.dataLayer.push({ event: 'purchase', payment_type: payment, ecommerce: purchase });
            }
            if (has('gtag') && typeof window.gtag === 'function') window.gtag('event', 'purchase', purchase);
            if (has('fbq') && typeof window.fbq === 'function') {
                var fbData = { value: value, currency: currency, content_name: purchase.items[0].item_name, content_type: 'product', num_items: o.group ? o.group.count : 1 };
                // Conversions API "až po zaplacení": an unpaid order only started the checkout, the server reports
                // the Purchase once it is paid (same eventID as here → Meta counts it once)
                if (!o.paid && this.cfg.meta && this.cfg.meta.purchaseOn === 'paid') {
                    window.fbq('track', 'InitiateCheckout', fbData, { eventID: 'vouchermat-ic-' + o.orderNo });
                } else {
                    window.fbq('track', 'Purchase', fbData, { eventID: 'vouchermat-' + o.orderNo });
                }
            }
        } catch (e) { /* a broken tool on the page must not break the thank-you part */ }
        try { this.host.dispatchEvent(new CustomEvent('vouchermat:purchase', { bubbles: true, detail: purchase })); } catch (e) { /* old browsers */ }
    };

    Widget.prototype.copy = function (e) {
        var btn = e.target.closest('[data-copy]');
        if (!btn) return;
        var t = this.t.bind(this), text = btn.getAttribute('data-copy');
        var done = function () {
            var ok = document.createElement('span');
            ok.className = 'of-copied'; ok.setAttribute('role', 'status');
            ok.innerHTML = icon(IC.check, 'width:16px;height:16px;stroke-width:2.6');
            ok.appendChild(document.createTextNode(t('thanks.copied')));
            btn.hidden = true; btn.after(ok);
            setTimeout(function () { ok.remove(); btn.hidden = false; }, 2000);
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
    };

    // ------------------------------------------------------------------ boot

    function boot() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-vouchermat]'), function (el) {
            if (el.__vouchermat) return;
            el.__vouchermat = new Widget(el);
            el.__vouchermat.start();
        });
    }

    /**
     * Site builders that run pasted HTML in an <iframe srcdoc> (Framer's Embed component): the frame has a fixed size
     * (inner scrollbar, a narrow column) and no access to the page's Pixel/GA. A srcdoc frame without sandbox shares the
     * page's origin, so the widget moves its elements out into the page, in place of the frame, and runs there.
     * Returns true when it did (nothing more to do inside the frame).
     */
    function leaveSrcdocFrame() {
        var frame, page;
        try {
            if (location.href !== 'about:srcdoc' || !(frame = window.frameElement)) return false;
            page = frame.ownerDocument;
            if (!page || !page.defaultView || !frame.parentNode) return false;
        } catch (e) { return false; } // sandboxed or cross-origin: stay in the frame
        var hosts = document.querySelectorAll('[data-vouchermat]');
        if (!hosts.length) return false;
        var box = frame.parentNode, alone = box.children.length === 1;
        Array.prototype.forEach.call(hosts, function (src) {
            var el = page.createElement('div');
            Array.prototype.forEach.call(src.attributes, function (a) { el.setAttribute(a.name, a.value); });
            box.insertBefore(el, frame);
        });
        frame.style.display = 'none';
        if (alone && box.style) { box.style.height = 'auto'; box.style.minHeight = '0'; } // the builder's fixed-height wrapper
        var win = page.defaultView;
        if (win.Vouchermat && typeof win.Vouchermat.init === 'function') win.Vouchermat.init();
        else {
            var s = page.createElement('script');
            s.src = script && script.src ? script.src : ORIGIN + '/widget.js';
            s.async = true;
            (page.head || page.documentElement).appendChild(s);
        }
        return true;
    }

    /** Pages that add the element later (SPA navigation, builders that render after load): start those too. */
    function watch() {
        if (typeof MutationObserver !== 'function' || !document.body) return;
        var queued = false;
        new MutationObserver(function (records) {
            if (queued) return;
            for (var i = 0; i < records.length; i++) {
                if (records[i].addedNodes.length) {
                    queued = true;
                    setTimeout(function () { queued = false; boot(); }, 50);
                    return;
                }
            }
        }).observe(document.body, { childList: true, subtree: true });
    }

    function start() {
        if (leaveSrcdocFrame()) return;
        boot();
        watch();
    }
    window.Vouchermat = { version: VERSION, init: boot };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
