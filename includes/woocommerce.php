<?php
/**
 * WooCommerce (when active): connecting the store to Vouchermat. Vouchermat then keeps paid vouchers as WooCommerce
 * coupons (code = voucher code, remaining value, single use), records redemptions from orders and can sell vouchers
 * as WooCommerce products. All of that runs on Vouchermat's side through the WooCommerce REST API: the store's
 * admin approves API keys for Vouchermat on WooCommerce's own authorization page, the plugin only starts it.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** WooCommerce is active on this site. */
function vouchermat_has_woocommerce() {
	return class_exists( 'WooCommerce' );
}

/** Where the "Connect" button leads: Vouchermat login, project, then WooCommerce's key approval. */
function vouchermat_woocommerce_connect_url() {
	$lang = substr( (string) get_user_locale(), 0, 2 );
	return add_query_arg(
		array(
			'site' => rawurlencode( untrailingslashit( home_url() ) ),
			'lang' => in_array( $lang, array( 'cs', 'sk' ), true ) ? $lang : 'en',
		),
		vouchermat_api_url() . '/woocommerce/connect'
	);
}

/**
 * API keys WooCommerce issued to Vouchermat (description "Vouchermat - API (…)"), newest first.
 * @return array<int, object{key_id: string, permissions: string, last_access: ?string}>
 */
function vouchermat_woocommerce_keys() {
	global $wpdb;
	// WooCommerce's own table; no API for listing keys
	// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
	return (array) $wpdb->get_results(
		$wpdb->prepare(
			"SELECT key_id, permissions, last_access FROM {$wpdb->prefix}woocommerce_api_keys WHERE description LIKE %s ORDER BY key_id DESC",
			$wpdb->esc_like( 'Vouchermat' ) . '%'
		)
	);
}

/** The card on Settings → Vouchermat. */
function vouchermat_woocommerce_card( $icons ) {
	if ( ! vouchermat_has_woocommerce() ) {
		return;
	}
	$keys      = vouchermat_woocommerce_keys();
	$connected = ! empty( $keys );
	?>
	<section class="vmwp-card vmwp-manage">
		<header class="vmwp-card-h">
			<span class="vmwp-step vmwp-step-icon"><?php echo wp_kses( vouchermat_icon( 'gift' ), $icons ); ?></span>
			<div><h2><?php esc_html_e( 'WooCommerce: vouchers in the cart', 'vouchermat' ); ?></h2>
			<p><?php esc_html_e( 'Customers redeem paid vouchers in your WooCommerce cart: the voucher code works as a coupon worth the remaining value, and each redemption shows up in Vouchermat. You can also sell vouchers as WooCommerce products – Vouchermat issues the voucher once the order is paid.', 'vouchermat' ); ?></p></div>
		</header>
		<div class="vmwp-card-b">
			<p class="vmwp-status">
				<span class="vmwp-pill is-<?php echo $connected ? 'ok' : 'off'; ?>"><span class="vmwp-dot"></span>
				<?php echo $connected ? esc_html__( 'Connected to Vouchermat', 'vouchermat' ) : esc_html__( 'Not connected yet', 'vouchermat' ); ?></span>
			</p>
			<p><?php esc_html_e( 'You sign in to Vouchermat, pick the project and then approve access for Vouchermat on the WooCommerce page of this site.', 'vouchermat' ); ?></p>
			<div class="vmwp-actions">
				<a class="button button-primary" href="<?php echo esc_url( vouchermat_woocommerce_connect_url() ); ?>">
					<?php echo $connected ? esc_html__( 'Settings and product assignment', 'vouchermat' ) : esc_html__( 'Connect WooCommerce', 'vouchermat' ); ?>
				</a>
			</div>
		</div>
	</section>
	<?php
}
