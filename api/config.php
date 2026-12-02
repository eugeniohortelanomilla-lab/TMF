<?php
return [
  // TiDB Cloud (Render) defaults — overridden by Environment Variables if set.
  // ⚠️ Password is committed here, so make this repo PRIVATE and rotate the TiDB password after deploy.
  'host' => getenv('DB_HOST') ?: 'gateway01.ap-northeast-1.prod.aws.tidbcloud.com',
  'port' => getenv('DB_PORT') ?: '4000',
  'name' => getenv('DB_NAME') ?: 'TMF',
  'user' => getenv('DB_USER') ?: '4QasECcapGYo5hn.root',
  'pass' => getenv('DB_PASS') ?: 'vFOuHX16GG8dRsEl',
  'charset' => 'utf8mb4',
  'admin_prefix' => getenv('ADMIN_PREFIX') ?: '',
  'admin_allowed_ips' => [],
  'debug' => (getenv('APP_DEBUG') === '1'),
];
