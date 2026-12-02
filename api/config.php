<?php
return [
  // Local (XAMPP) defaults — on Render these are overridden by Environment Variables.
  'host' => getenv('DB_HOST') ?: 'localhost',
  'port' => getenv('DB_PORT') ?: '3306',
  'name' => getenv('DB_NAME') ?: 'modern_fisher',
  'user' => getenv('DB_USER') ?: 'root',
  'pass' => getenv('DB_PASS') ?: '',
  'charset' => 'utf8mb4',
  'admin_prefix' => getenv('ADMIN_PREFIX') ?: '',
  'admin_allowed_ips' => [],
  'debug' => (getenv('APP_DEBUG') === '1'),
];
