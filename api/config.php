<?php
$host = getenv('DB_HOST');
$port = getenv('DB_PORT');
$name = getenv('DB_NAME');
$user = getenv('DB_USER');
$pass = getenv('DB_PASSWORD');

return [
  'host' => $host === false ? '' : $host,
  'port' => $port === false ? '' : $port,
  'name' => $name === false ? '' : $name,
  'user' => $user === false ? '' : $user,
  'pass' => $pass,
  'charset' => 'utf8mb4',
  'admin_prefix' => '',
  'admin_allowed_ips' => [],
  'debug' => false,
];
