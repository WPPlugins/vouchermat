<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
// Dependencies of block/index.js (plain JS using the wp.* globals, no build step).
return array(
	'dependencies' => array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-i18n' ),
	'version'      => (string) filemtime( __DIR__ . '/index.js' ),
);
