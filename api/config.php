<?php
$host = getenv('DB_HOST');
$port = getenv('DB_PORT');
$name = getenv('DB_NAME');
$user = getenv('DB_USER');
$pass = getenv('DB_PASSWORD');
if ($pass === false) $pass = getenv('DB_PASS');
$sslCa = getenv('DB_SSL_CA');

return [
  'host' => $host === false ? '' : $host,
  'port' => $port === false ? '' : $port,
  'name' => $name === false ? '' : $name,
  'user' => $user === false ? '' : $user,
  'pass' => $pass,
  'ssl_ca' => $sslCa === false ? '' : $sslCa,
  'charset' => 'utf8mb4',
  'admin_prefix' => getenv('ADMIN_PREFIX') ?: 'admin',
  'admin_allowed_ips' => [],
  'debug' => false,
];
