<?php
declare(strict_types=1);

// Copy this file to config.php and add the MySQL database made in cPanel.
return [
    'db_host' => 'localhost',
    'db_name' => 'toddlove_shindana',
    'db_user' => 'toddlove_1906',
    'db_password' => 'replace-with-a-unique-database-password',
    // Generate with: php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
    'install_token' => 'replace-with-a-random-one-time-install-token',
    // Base64 encoding of 32 random bytes; keep private and back it up separately.
    'app_key' => 'replace-with-base64-encoded-32-byte-secret',
    'session_timeout_minutes' => 20,
    'session_warning_minutes' => 2.5,
    // Optional public STUN URLs. No external service is contacted when empty.
    'webrtc_stun_servers' => [],
    // Optional coturn REST credentials. Keep the shared secret private; the API
    // returns short-lived HMAC credentials to browsers, never this secret.
    'webrtc_turn' => [
        'urls' => [],
        'shared_secret' => '',
        'ttl_seconds' => 3600,
    ],
    'staff_notification_email' => '',
    'mail_from' => '',
    'public_url' => 'https://shindinc.com/shindana/index.php',
];
