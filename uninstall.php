<?php
// Removing the plugin removes its only setting (the form address). Orders stay in Vouchermat.
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}
delete_option( 'vouchermat_settings' );
