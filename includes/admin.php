<?php
/**
 * Settings → Vouchermat: the form address (+ check against the Vouchermat API) and how to place the form.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'admin_menu',
	function () {
		add_options_page(
			__( 'Vouchermat', 'vouchermat' ),
			__( 'Vouchermat', 'vouchermat' ),
			'manage_options',
			'vouchermat',
			'vouchermat_settings_page'
		);
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( VOUCHERMAT_FILE ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=vouchermat' ) ) . '">' . esc_html__( 'Settings', 'vouchermat' ) . '</a>' );
		return $links;
	}
);

add_action(
	'admin_init',
	function () {
		register_setting(
			'vouchermat',
			VOUCHERMAT_OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => 'vouchermat_sanitize_settings',
				'default'           => array( 'form' => '' ),
			)
		);
	}
);

/** Saves just the slug. An address Vouchermat does not know is reported and not saved; when Vouchermat is unreachable it is saved as typed. */
function vouchermat_sanitize_settings( $input ) {
	$raw  = isset( $input['form'] ) ? sanitize_text_field( wp_unslash( $input['form'] ) ) : '';
	$form = vouchermat_parse_form( $raw );
	if ( '' !== $raw ) {
		$check = vouchermat_check_form( $raw );
		if ( '' !== $form ) {
			delete_transient( 'vouchermat_conn_' . md5( vouchermat_api_url() . '|' . $form ) );
		}
		if ( ! $check['ok'] ) {
			add_settings_error( VOUCHERMAT_OPTION, 'vouchermat_form', $check['error'], 'error' );
			if ( ! empty( $check['notFound'] ) ) {
				// a form Vouchermat does not know would show an error on the website — keep the previous one
				return array( 'form' => vouchermat_default_form() );
			}
		} elseif ( ! $check['available'] ) {
			/* translators: %s: business name */
			add_settings_error( VOUCHERMAT_OPTION, 'vouchermat_form', sprintf( __( 'Saved. The form “%s” does not take orders right now, though – add a bank account and an active service in the Vouchermat admin.', 'vouchermat' ), $check['name'] ), 'warning' );
		} else {
			/* translators: %s: business name */
			add_settings_error( VOUCHERMAT_OPTION, 'vouchermat_form', sprintf( __( 'Saved. The form “%s” is ready.', 'vouchermat' ), $check['name'] ), 'success' );
		}
	}
	return array( 'form' => $form );
}

add_action(
	'wp_ajax_vouchermat_check',
	function () {
		check_ajax_referer( 'vouchermat_check' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'error' => __( 'You are not allowed to do this.', 'vouchermat' ) ), 403 );
		}
		$check = vouchermat_check_form( isset( $_POST['form'] ) ? sanitize_text_field( wp_unslash( $_POST['form'] ) ) : '' );
		if ( ! $check['ok'] ) {
			wp_send_json_error( $check );
		}
		$check['message'] = $check['available']
			/* translators: %s: business name */
			? sprintf( __( 'Form found: %s', 'vouchermat' ), $check['name'] )
			/* translators: %s: business name */
			: sprintf( __( 'Form found: %s – but it does not take orders right now (bank account or an active service is missing).', 'vouchermat' ), $check['name'] );
		wp_send_json_success( $check );
	}
);

add_action(
	'admin_enqueue_scripts',
	function ( $hook ) {
		if ( 'settings_page_vouchermat' !== $hook ) {
			return;
		}
		wp_enqueue_style( 'vouchermat-admin', VOUCHERMAT_URL . 'assets/admin.css', array(), VOUCHERMAT_VERSION );
		// Geist from the plugin (same font as the order form) for the page header
		wp_add_inline_style(
			'vouchermat-admin',
			'@font-face{font-family:"Geist";font-weight:100 900;font-display:swap;src:url(' . esc_url( VOUCHERMAT_URL . 'assets/fonts/geist/geist-latin-ext-wght-normal.woff2' ) . ') format("woff2-variations");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1EFF,U+20A0-20AB,U+20AD-20C0}'
			. '@font-face{font-family:"Geist";font-weight:100 900;font-display:swap;src:url(' . esc_url( VOUCHERMAT_URL . 'assets/fonts/geist/geist-latin-wght-normal.woff2' ) . ') format("woff2-variations");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}'
		);
		wp_enqueue_script( 'vouchermat-admin', VOUCHERMAT_URL . 'assets/js/admin.js', array(), VOUCHERMAT_VERSION, true );
		wp_localize_script(
			'vouchermat-admin',
			'vouchermatAdmin',
			array(
				'ajaxUrl'  => admin_url( 'admin-ajax.php' ),
				'nonce'    => wp_create_nonce( 'vouchermat_check' ),
				'checking' => __( 'Checking…', 'vouchermat' ),
				'failed'   => __( 'Could not reach Vouchermat. Please try again in a moment.', 'vouchermat' ),
				'copied'   => __( 'Copied', 'vouchermat' ),
			)
		);
	}
);

/** Connection state for the page header, cached for 5 minutes (one API call, not on every visit). */
function vouchermat_connection( $form ) {
	if ( '' === $form ) {
		return null;
	}
	$key   = 'vouchermat_conn_' . md5( vouchermat_api_url() . '|' . $form );
	$check = get_transient( $key );
	if ( false === $check ) {
		$check = vouchermat_check_form( $form );
		set_transient( $key, $check, 5 * MINUTE_IN_SECONDS );
	}
	return $check;
}

/** Feather-style inline icon. */
function vouchermat_icon( $name ) {
	$paths = array(
		'link'   => 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
		'block'  => 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
		'code'   => 'M16 18l6-6-6-6M8 6l-6 6 6 6',
		'gift'   => 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
		'list'   => 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
		'brush'  => 'M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5zM2 2l7.586 7.586M11 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
		'help'   => 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01',
		'check'  => 'M20 6 9 17l-5-5',
		'ext'    => 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
		'qr'     => 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v.01M17 21h4v-4M14 21v.01',
	);
	return '<svg class="vmwp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="' . esc_attr( $paths[ $name ] ) . '"/></svg>';
}

function vouchermat_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$form  = vouchermat_default_form();
	$conn  = vouchermat_connection( $form );
	$api   = vouchermat_api_url();
	$name  = $conn && $conn['ok'] ? $conn['name'] : get_bloginfo( 'name' );
	$icons = array( 'allowed' => array(), 'svg' => array( 'class' => true, 'viewbox' => true, 'aria-hidden' => true ), 'path' => array( 'd' => true ) );

	if ( ! $conn ) {
		$state = array( 'off', __( 'Not connected yet', 'vouchermat' ) );
	} elseif ( ! $conn['ok'] ) {
		$state = array( 'warn', empty( $conn['notFound'] ) ? __( 'Vouchermat is not responding right now. Please try again in a moment.', 'vouchermat' ) : __( 'Form not found', 'vouchermat' ) );
	} elseif ( ! $conn['available'] ) {
		/* translators: %s: business name */
		$state = array( 'warn', sprintf( __( 'Connected: %s – not taking orders', 'vouchermat' ), $conn['name'] ) );
	} else {
		/* translators: %s: business name */
		$state = array( 'ok', sprintf( __( 'Connected: %s', 'vouchermat' ), $conn['name'] ) );
	}
	?>
	<div class="wrap vmwp">
		<h1 class="screen-reader-text"><?php esc_html_e( 'Vouchermat – gift vouchers', 'vouchermat' ); ?></h1>

		<section class="vmwp-hero">
			<img class="vmwp-hero-mark vmwp-hero-mark-a" src="<?php echo esc_url( VOUCHERMAT_URL . 'assets/img/mark.svg' ); ?>" alt="" aria-hidden="true">
			<img class="vmwp-hero-mark vmwp-hero-mark-b" src="<?php echo esc_url( VOUCHERMAT_URL . 'assets/img/mark.svg' ); ?>" alt="" aria-hidden="true">
			<div class="vmwp-hero-text">
				<img class="vmwp-logo" src="<?php echo esc_url( VOUCHERMAT_URL . 'assets/img/logo-white.svg' ); ?>" alt="Vouchermat">
				<p class="vmwp-hero-title"><?php esc_html_e( 'Gift vouchers', 'vouchermat' ); ?> <span><?php esc_html_e( 'right on your website', 'vouchermat' ); ?></span></p>
				<p class="vmwp-hero-lead"><?php esc_html_e( 'The Vouchermat gift voucher order form right on your website. Services, prices, colour, language and texts are set in the Vouchermat admin – here you just connect your website to your form.', 'vouchermat' ); ?></p>
				<span class="vmwp-pill is-<?php echo esc_attr( $state[0] ); ?>"><span class="vmwp-dot"></span><?php echo esc_html( $state[1] ); ?></span>
			</div>
			<div class="vmwp-hero-art" aria-hidden="true">
				<div class="vmwp-voucher">
					<div class="vmwp-voucher-top"><span><?php esc_html_e( 'Gift voucher', 'vouchermat' ); ?></span><img src="<?php echo esc_url( VOUCHERMAT_URL . 'assets/img/mark.svg' ); ?>" alt=""></div>
					<div class="vmwp-voucher-bottom">
						<div><b><?php echo esc_html( $name ); ?></b><span class="vmwp-mono">VM-8K2F-Q7RD</span></div>
						<span class="vmwp-voucher-qr"><?php echo wp_kses( vouchermat_icon( 'qr' ), $icons ); ?></span>
					</div>
				</div>
				<div class="vmwp-chip">
					<span class="vmwp-chip-ic"><?php echo wp_kses( vouchermat_icon( 'check' ), $icons ); ?></span>
					<span><b><?php esc_html_e( 'Order received', 'vouchermat' ); ?></b><span class="vmwp-mono">VS 389102543</span></span>
				</div>
			</div>
		</section>

		<div class="vmwp-grid">
			<section class="vmwp-card">
				<header class="vmwp-card-h">
					<span class="vmwp-step">1</span>
					<div><h2><?php esc_html_e( 'Connect your form', 'vouchermat' ); ?></h2>
					<p>
						<?php
						printf(
							/* translators: %s: link to Vouchermat admin */
							esc_html__( 'You will find it in the %s under Forms and services → Embed code → Link.', 'vouchermat' ),
							'<a href="' . esc_url( $api . '/admin/form' ) . '" target="_blank" rel="noopener">' . esc_html__( 'Vouchermat admin', 'vouchermat' ) . '</a>'
						);
						?>
					</p></div>
				</header>
				<form method="post" action="options.php" class="vmwp-card-b">
					<?php settings_fields( 'vouchermat' ); ?>
					<label class="vmwp-label" for="vouchermat-form"><?php esc_html_e( 'Form address', 'vouchermat' ); ?></label>
					<div class="vmwp-input-row">
						<span class="vmwp-input-ic"><?php echo wp_kses( vouchermat_icon( 'link' ), $icons ); ?></span>
						<input type="text" id="vouchermat-form" name="<?php echo esc_attr( VOUCHERMAT_OPTION ); ?>[form]" value="<?php echo esc_attr( $form ? $api . '/' . $form : '' ); ?>" class="vmwp-input" placeholder="https://vouchermat.com/vas-projekt" autocomplete="off" spellcheck="false">
						<button type="button" class="button" id="vouchermat-check"><?php esc_html_e( 'Check', 'vouchermat' ); ?></button>
					</div>
					<p id="vouchermat-status" class="vmwp-status" role="status" aria-live="polite"></p>
					<div class="vmwp-actions">
						<?php submit_button( __( 'Save', 'vouchermat' ), 'primary', 'submit', false ); ?>
						<a class="vmwp-muted-link" href="https://vouchermat.com/" target="_blank" rel="noopener"><?php esc_html_e( 'No account yet? Sign up for free', 'vouchermat' ); ?></a>
					</div>
				</form>
			</section>

			<section class="vmwp-card">
				<header class="vmwp-card-h">
					<span class="vmwp-step">2</span>
					<div><h2><?php esc_html_e( 'Add it to a page', 'vouchermat' ); ?></h2>
					<p><?php esc_html_e( 'Customers order right on your website and see the payment details with a QR code on the same page and by e-mail. You will find the orders in the Vouchermat admin.', 'vouchermat' ); ?></p></div>
				</header>
				<div class="vmwp-card-b vmwp-ways">
					<div class="vmwp-way">
						<span class="vmwp-way-ic"><?php echo wp_kses( vouchermat_icon( 'block' ), $icons ); ?></span>
						<div><b><?php esc_html_e( 'Block', 'vouchermat' ); ?></b>
						<p><?php echo wp_kses( __( 'In the page editor, add the <strong>Vouchermat form</strong> block.', 'vouchermat' ), array( 'strong' => array() ) ); ?></p></div>
					</div>
					<div class="vmwp-way">
						<span class="vmwp-way-ic"><?php echo wp_kses( vouchermat_icon( 'code' ), $icons ); ?></span>
						<div><b><?php esc_html_e( 'Shortcode', 'vouchermat' ); ?></b>
						<p><?php esc_html_e( 'For the classic editor and page builders.', 'vouchermat' ); ?></p>
						<div class="vmwp-code"><code id="vouchermat-shortcode">[vouchermat]</code><button type="button" class="button button-small" data-vouchermat-copy="#vouchermat-shortcode"><?php esc_html_e( 'Copy', 'vouchermat' ); ?></button></div>
						<p class="vmwp-hint"><?php echo wp_kses( __( 'A different form on one page: <code>[vouchermat form="other-project"]</code>.', 'vouchermat' ), array( 'code' => array() ) ); ?></p></div>
					</div>
				</div>
			</section>
		</div>

		<?php vouchermat_woocommerce_card( $icons ); ?>

		<section class="vmwp-card vmwp-manage">
			<header class="vmwp-card-h">
				<span class="vmwp-step vmwp-step-icon"><?php echo wp_kses( vouchermat_icon( 'gift' ), $icons ); ?></span>
				<div><h2><?php esc_html_e( 'Manage in Vouchermat', 'vouchermat' ); ?></h2>
				<p><?php esc_html_e( 'Changes show up on your website straight away.', 'vouchermat' ); ?></p></div>
			</header>
			<div class="vmwp-card-b vmwp-links">
				<?php
				$links = array(
					array( 'list', __( 'Services and prices', 'vouchermat' ), '/admin/form' ),
					array( 'gift', __( 'Orders and vouchers', 'vouchermat' ), '/admin/order' ),
					array( 'brush', __( 'Form look and texts', 'vouchermat' ), '/admin/setting#s-content' ),
					array( 'help', __( 'Help', 'vouchermat' ), '/admin/blog' ),
				);
				foreach ( $links as $l ) {
					printf(
						'<a class="vmwp-link" href="%s" target="_blank" rel="noopener"><span class="vmwp-way-ic">%s</span><span>%s</span>%s</a>',
						esc_url( $api . $l[2] ),
						wp_kses( vouchermat_icon( $l[0] ), $icons ),
						esc_html( $l[1] ),
						wp_kses( vouchermat_icon( 'ext' ), $icons )
					);
				}
				?>
			</div>
		</section>
	</div>
	<?php
}
