/* Settings → Vouchermat: "Ověřit" asks the Vouchermat API (through admin-ajax) whether the form exists. */
(function () {
	'use strict';
	var cfg = window.vouchermatAdmin || {};
	var input = document.getElementById('vouchermat-form');
	var button = document.getElementById('vouchermat-check');
	var status = document.getElementById('vouchermat-status');

	function say(text, ok) {
		status.textContent = text || '';
		status.style.color = ok === true ? '#18794A' : ok === false ? '#B32D2E' : '';
	}

	if (button && input) {
		button.addEventListener('click', function () {
			say(cfg.checking);
			button.disabled = true;
			var body = new URLSearchParams({ action: 'vouchermat_check', _ajax_nonce: cfg.nonce, form: input.value });
			fetch(cfg.ajaxUrl, { method: 'POST', body: body, credentials: 'same-origin' })
				.then(function (r) { return r.json(); })
				.then(function (res) {
					var data = res && res.data || {};
					if (res && res.success) {
						say(data.message, data.available);
					} else {
						say(data.error || cfg.failed, false);
					}
				})
				.catch(function () { say(cfg.failed, false); })
				.then(function () { button.disabled = false; });
		});
		input.addEventListener('input', function () { say(''); });
	}

	document.querySelectorAll('[data-vouchermat-copy]').forEach(function (btn) {
		btn.addEventListener('click', function () {
			var el = document.querySelector(btn.getAttribute('data-vouchermat-copy'));
			if (!el || !navigator.clipboard) return;
			navigator.clipboard.writeText(el.textContent.trim()).then(function () {
				var old = btn.textContent;
				btn.textContent = cfg.copied;
				setTimeout(function () { btn.textContent = old; }, 1500);
			});
		});
	});
})();
