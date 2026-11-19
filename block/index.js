/* Block "Vouchermat formulář": in the editor a placeholder card, on the website the order form (rendered in PHP). */
(function (blocks, element, blockEditor, components) {
	'use strict';
	var el = element.createElement;
	var cfg = window.vouchermatBlock || { texts: {} };
	var t = cfg.texts;

	function slug(value) {
		value = String(value || '').trim();
		var m = value.match(/^(?:https?:\/\/)?[^\/\s]+\.[a-z]{2,}\/+([^\/?#]+)/i);
		return (m ? m[1] : value).replace(/^\/+|\/+$/g, '').toLowerCase();
	}

	blocks.registerBlockType('vouchermat/form', {
		edit: function (props) {
			var form = slug(props.attributes.form) || cfg.defaultForm;
			var blockProps = blockEditor.useBlockProps();
			return el('div', blockProps,
				el(blockEditor.InspectorControls, null,
					el(components.PanelBody, { title: t.panel },
						el(components.TextControl, {
							label: t.formLabel,
							help: t.formHelp,
							value: props.attributes.form,
							placeholder: cfg.defaultForm ? cfg.apiUrl + '/' + cfg.defaultForm : 'https://vouchermat.com/vas-projekt',
							onChange: function (value) { props.setAttributes({ form: value }); },
							__nextHasNoMarginBottom: true
						})
					)
				),
				form
					? el('div', { className: 'vmwp-block' },
						el('div', { className: 'vmwp-block-h' },
							el('img', { src: cfg.markUrl, alt: '' }),
							el('b', null, t.title),
							el('span', { className: 'vmwp-block-pill' }, form)
						),
						el('div', { className: 'vmwp-block-mock', 'aria-hidden': 'true' },
							el('span', { className: 'l l1' }),
							el('span', { className: 'l l2' }),
							el('div', { className: 'chips' }, el('span', { className: 'on' }), el('span'), el('span')),
							el('div', { className: 'inputs' }, el('span'), el('span')),
							el('span', { className: 'btn' })
						),
						el('p', { className: 'vmwp-block-note' }, t.ready.replace('%s', form) + ' ' + t.preview)
					)
					: el(components.Placeholder, { icon: 'tickets-alt', label: t.title, instructions: t.missing },
						el('a', { href: cfg.settingsUrl, target: '_blank', rel: 'noopener', className: 'components-button is-secondary' }, t.settings)
					)
			);
		},
		save: function () { return null; }
	});
})(window.wp.blocks, window.wp.element, window.wp.blockEditor, window.wp.components);
