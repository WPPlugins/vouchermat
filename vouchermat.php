<?php
/**
 * Plugin Name:       Vouchermat
 * Description:       The Vouchermat gift voucher order form right on your website. Add the “Vouchermat form” block or the [vouchermat] shortcode.
 * Version:           1.1.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Author:            Vouchermat
 * Author URI:        https://vouchermat.com/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       vouchermat
 * Domain Path:       /languages
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'VOUCHERMAT_VERSION', '1.1.0' );
define( 'VOUCHERMAT_FILE', __FILE__ );
define( 'VOUCHERMAT_URL', plugin_dir_url( __FILE__ ) );
define( 'VOUCHERMAT_OPTION', 'vouchermat_settings' );

/**
 * Vouchermat service the form talks to. Override for a staging server:
 * define( 'VOUCHERMAT_API_URL', 'https://…' ) in wp-config.php, or the `vouchermat_api_url` filter.
 */
function vouchermat_api_url() {
	$url = defined( 'VOUCHERMAT_API_URL' ) ? VOUCHERMAT_API_URL : 'https://vouchermat.com';
	return untrailingslashit( apply_filters( 'vouchermat_api_url', $url ) );
}

/** Saved form slug ("kadernictvi-gaga"), or ''. */
function vouchermat_default_form() {
	$settings = get_option( VOUCHERMAT_OPTION, array() );
	return isset( $settings['form'] ) ? (string) $settings['form'] : '';
}

/**
 * "https://vouchermat.com/kadernictvi-gaga", "vouchermat.com/kadernictvi-gaga/" or "kadernictvi-gaga" → "kadernictvi-gaga".
 */
function vouchermat_parse_form( $value ) {
	$value = trim( (string) $value );
	if ( '' === $value ) {
		return '';
	}
	if ( preg_match( '~^(https?://)?[^/\s]+\.[a-z]{2,}(/|$)~i', $value ) ) {
		$path  = (string) wp_parse_url( ( preg_match( '~^https?://~i', $value ) ? '' : 'https://' ) . $value, PHP_URL_PATH );
		$parts = array_values( array_filter( explode( '/', $path ) ) );
		$value = $parts ? end( $parts ) : '';
	}
	$value = strtolower( trim( $value, '/ ' ) );
	return preg_match( '~^[a-z0-9][a-z0-9-]{0,99}$~', $value ) ? $value : '';
}

add_action(
	'init',
	function () {
		wp_register_script( 'vouchermat-widget', VOUCHERMAT_URL . 'assets/js/widget.js', array(), VOUCHERMAT_VERSION, array( 'in_footer' => true, 'strategy' => 'defer' ) );

		add_shortcode( 'vouchermat', 'vouchermat_shortcode' );

		register_block_type(
			__DIR__ . '/block',
			array( 'render_callback' => 'vouchermat_render_block' )
		);
	}
);

// texts and the saved form for the block's editor placeholder
add_action(
	'enqueue_block_editor_assets',
	function () {
		$data = array(
			'defaultForm' => vouchermat_default_form(),
			'apiUrl'      => vouchermat_api_url(),
			'settingsUrl' => admin_url( 'options-general.php?page=vouchermat' ),
			'markUrl'     => VOUCHERMAT_URL . 'assets/img/mark-color.svg',
			'texts'       => array(
				'title'     => __( 'Vouchermat form', 'vouchermat' ),
				'panel'     => __( 'Form', 'vouchermat' ),
				'formLabel' => __( 'Form address (optional)', 'vouchermat' ),
				'formHelp'  => __( 'Leave empty for the form from Settings → Vouchermat. Enter an address to show a different form.', 'vouchermat' ),
				/* translators: %s: form address (slug) */
				'ready'     => __( 'The form “%s” will show up here on your website.', 'vouchermat' ),
				'preview'   => __( 'Save and view the page to see the form.', 'vouchermat' ),
				'missing'   => __( 'First enter the form address in Settings → Vouchermat.', 'vouchermat' ),
				'settings'  => __( 'Open settings', 'vouchermat' ),
			),
		);
		wp_add_inline_script( generate_block_asset_handle( 'vouchermat/form', 'editorScript' ), 'window.vouchermatBlock = ' . wp_json_encode( $data ) . ';', 'before' );
	}
);

/**
 * The form placeholder; widget.js (bundled) renders the order form into it, data comes from the Vouchermat API.
 */
function vouchermat_render_form( $form ) {
	$form = vouchermat_parse_form( $form ? $form : vouchermat_default_form() );
	if ( '' === $form ) {
		if ( current_user_can( 'edit_posts' ) ) {
			return '<p class="vouchermat-notice" style="padding:12px 16px;border:1px dashed #c3c4c7;border-radius:8px">'
				. esc_html__( 'Vouchermat: enter the form address in Settings → Vouchermat (only logged-in editors see this message).', 'vouchermat' )
				. '</p>';
		}
		return '';
	}

	wp_enqueue_script( 'vouchermat-widget' );

	return sprintf(
		'<div class="vouchermat-form" data-vouchermat="%s" data-api="%s" data-css="%s" data-lang="%s"></div>',
		esc_attr( $form ),
		esc_url( vouchermat_api_url() ),
		esc_url( VOUCHERMAT_URL . 'assets/css/order-form.css?ver=' . VOUCHERMAT_VERSION ),
		esc_attr( substr( get_locale(), 0, 2 ) )
	);
}

/** [vouchermat] or [vouchermat form="kadernictvi-gaga"] */
function vouchermat_shortcode( $atts ) {
	$atts = shortcode_atts( array( 'form' => '', 'project' => '' ), $atts, 'vouchermat' );
	return vouchermat_render_form( $atts['form'] ? $atts['form'] : $atts['project'] );
}

function vouchermat_render_block( $attributes ) {
	$html = vouchermat_render_form( isset( $attributes['form'] ) ? $attributes['form'] : '' );
	return $html ? '<div ' . get_block_wrapper_attributes() . '>' . $html . '</div>' : '';
}

/**
 * Looks the form up in the Vouchermat API.
 * @return array{ok: bool, name?: string, available?: bool, error?: string}
 */
function vouchermat_check_form( $form ) {
	$form = vouchermat_parse_form( $form );
	if ( '' === $form ) {
		return array( 'ok' => false, 'error' => __( 'Enter the form address, e.g. https://vouchermat.com/your-project.', 'vouchermat' ) );
	}
	$response = wp_remote_get( vouchermat_api_url() . '/api/v1/public/form/' . rawurlencode( $form ), array( 'timeout' => 8 ) );
	if ( is_wp_error( $response ) ) {
		return array( 'ok' => false, 'error' => __( 'Could not reach Vouchermat. Please try again in a moment.', 'vouchermat' ) );
	}
	$code = wp_remote_retrieve_response_code( $response );
	if ( 404 === $code ) {
		/* translators: %s: form address (slug) */
		return array( 'ok' => false, 'notFound' => true, 'error' => sprintf( __( 'The form “%s” does not exist in Vouchermat. Copy the address from the Vouchermat admin (Forms and services → Embed code → Link).', 'vouchermat' ), $form ) );
	}
	$data = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( 200 !== $code || ! is_array( $data ) || empty( $data['project']['name'] ) ) {
		return array( 'ok' => false, 'error' => __( 'Vouchermat is not responding right now. Please try again in a moment.', 'vouchermat' ) );
	}
	return array(
		'ok'        => true,
		'form'      => $form,
		'name'      => (string) $data['project']['name'],
		'available' => ! empty( $data['available'] ),
	);
}

if ( is_admin() ) {
	require __DIR__ . '/includes/admin.php';
	require __DIR__ . '/includes/woocommerce.php';
}
