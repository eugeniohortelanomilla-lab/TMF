<?php
// The Modern Fisher API: connects the website and admin panel to the MySQL database.
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Strict', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']);
session_start();
$cfg = require __DIR__ . '/config.php';

function out($d = null, $c = 200) { http_response_code($c); echo json_encode(['ok' => true, 'data' => $d], JSON_UNESCAPED_UNICODE); exit; }
function fail($m, $c = 400) { http_response_code($c); echo json_encode(['ok' => false, 'error' => $m], JSON_UNESCAPED_UNICODE); exit; }
function s($v, $max) { return mb_substr(trim((string)($v ?? '')), 0, $max); }
function need($v, $label) { if ($v === '') fail("$label is required."); return $v; }
function vdate($d) { $x = DateTime::createFromFormat('Y-m-d', (string)$d); return ($x && $x->format('Y-m-d') === $d) ? $d : null; }

try {
  $db = new PDO("mysql:host={$cfg['host']};dbname={$cfg['name']};charset={$cfg['charset']}", $cfg['user'], $cfg['pass'],
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
} catch (Throwable $e) { fail('Database connection failed. Check api/config.php and that MySQL is running.', 500); }

$r = $_GET['r'] ?? '';
$m = $_SERVER['REQUEST_METHOD'];
$in = json_decode(file_get_contents('php://input') ?: '[]', true);
if (!is_array($in)) $in = [];
$CATS = ['news', 'sports', 'editorial', 'literary', 'feature'];

// ---------- admin lock: sign-in and admin actions only answer on the admin subdomain ----------
if (in_array($r, ['login', 'me', 'logout'], true) || strpos($r, 'a_') === 0) {
  $pre = strtolower((string)($cfg['admin_prefix'] ?? ''));
  if ($pre !== '') {
    $hostname = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
    if (strpos($hostname, $pre) !== 0) fail('Not found.', 404);
  }
  $ips = $cfg['admin_allowed_ips'] ?? [];
  if ($ips && !in_array($_SERVER['REMOTE_ADDR'] ?? '', $ips, true)) fail('Not found.', 404);
}

function story($x) {
  return ['id' => (int)$x['id'], 'cat' => $x['cat'], 't' => $x['title'], 'd' => $x['summary'], 'b' => $x['body'], 'by' => $x['byline'],
    'dt' => $x['pub_date'], 'v' => (int)$x['views'], 'g' => $x['tags'] === '' ? [] : array_map('trim', explode(',', $x['tags'])),
    'lead' => (int)$x['is_lead'], 'img' => $x['image'], 'st' => $x['status']];
}

// ---------- site settings (footer details, Facebook link, coverage options, weather place) ----------
function settings_defaults() {
  return [
    'tagline' => 'The Official Student Publication of Cebu Technological University – Daanbantayan Campus',
    'about' => 'The official student publication of Cebu Technological University – Daanbantayan Campus. We report campus news, sports, opinion, literary works, and features.',
    'masthead' => [['role' => 'Editor-in-Chief', 'name' => ''], ['role' => 'Associate Editor', 'name' => ''], ['role' => 'Publication Adviser', 'name' => '']],
    'contact' => ['office' => 'Publication office, CTU Daanbantayan Campus', 'email' => '', 'phone' => ''],
    'facebook' => 'https://www.facebook.com/',
    'coverage_types' => ['Photos only', 'Video only', 'Photos or video with article'],
    'weather' => ['name' => 'Daanbantayan, Cebu', 'lat' => 11.25, 'lon' => 124.0],
  ];
}
function settings_table($db) {
  $db->exec('CREATE TABLE IF NOT EXISTS settings (k VARCHAR(40) NOT NULL PRIMARY KEY, v MEDIUMTEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}
function settings_get($db) {
  $d = settings_defaults();
  try {
    foreach ($db->query('SELECT k, v FROM settings')->fetchAll() as $r) {
      $j = json_decode($r['v'], true);
      if ($j !== null && array_key_exists($r['k'], $d)) $d[$r['k']] = $j;
    }
  } catch (Throwable $e) { /* table not created yet: use the defaults */ }
  return $d;
}
function ann_table($db) {
  $db->exec('CREATE TABLE IF NOT EXISTS announcements (id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(160) NOT NULL, body TEXT NOT NULL, pinned TINYINT(1) NOT NULL DEFAULT 0, start_date DATE NOT NULL, end_date DATE NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}
function fun_table($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS fun_items (id INT AUTO_INCREMENT PRIMARY KEY, kind ENUM('cartoon','photo','video') NOT NULL, title VARCHAR(160) NOT NULL, caption TEXT, credit VARCHAR(100) NOT NULL DEFAULT '', file VARCHAR(200) NOT NULL DEFAULT '', video_url VARCHAR(300) NOT NULL DEFAULT '', pub_date DATE NOT NULL, status ENUM('published','draft') NOT NULL DEFAULT 'published', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_kind (kind), INDEX idx_date (pub_date)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  $db->exec("CREATE TABLE IF NOT EXISTS fun_images (id INT AUTO_INCREMENT PRIMARY KEY, item_id INT NOT NULL, file VARCHAR(200) NOT NULL, sort_order INT NOT NULL DEFAULT 0, INDEX idx_item (item_id), FOREIGN KEY (item_id) REFERENCES fun_items(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
// attach the list of photos to each cartoon / photo post (older posts that only have one file still work)
function fun_attach($db, $rows) {
  $imgs = [];
  if ($rows) {
    $ids = implode(',', array_map('intval', array_column($rows, 'id')));
    try {
      foreach ($db->query("SELECT item_id, file FROM fun_images WHERE item_id IN ($ids) ORDER BY sort_order, id")->fetchAll() as $r) $imgs[$r['item_id']][] = $r['file'];
    } catch (Throwable $e) { /* fun_images not created yet */ }
  }
  foreach ($rows as &$r) { $r['imgs'] = $imgs[$r['id']] ?? (($r['k'] !== 'video' && $r['f'] !== '') ? [$r['f']] : []); }
  unset($r);
  return $rows;
}
function login_table($db) {
  $db->exec('CREATE TABLE IF NOT EXISTS login_attempts (id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, tried_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_ip (ip, tried_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
}
function trivia_table($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS trivia_questions (id INT AUTO_INCREMENT PRIMARY KEY, topic VARCHAR(40) NOT NULL DEFAULT '', question VARCHAR(300) NOT NULL, opt_a VARCHAR(160) NOT NULL, opt_b VARCHAR(160) NOT NULL, opt_c VARCHAR(160) NOT NULL DEFAULT '', opt_d VARCHAR(160) NOT NULL DEFAULT '', answer CHAR(1) NOT NULL, explanation VARCHAR(400) NOT NULL DEFAULT '', status ENUM('published','draft') NOT NULL DEFAULT 'published', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
function lf_table($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS lost_found (id INT AUTO_INCREMENT PRIMARY KEY, kind ENUM('lost','found') NOT NULL, title VARCHAR(120) NOT NULL, description VARCHAR(500) NOT NULL DEFAULT '', place VARCHAR(120) NOT NULL DEFAULT '', item_date DATE NOT NULL, claim VARCHAR(160) NOT NULL DEFAULT 'Contact The Modern Fisher office', contact VARCHAR(120) NOT NULL DEFAULT '', reporter VARCHAR(80) NOT NULL DEFAULT '', photo VARCHAR(200) NOT NULL DEFAULT '', status ENUM('pending','open','claimed') NOT NULL DEFAULT 'open', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_status (status)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
function ev_table($db) {
  $db->exec("CREATE TABLE IF NOT EXISTS events (id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(160) NOT NULL, event_date DATE NOT NULL, end_date DATE NULL, when_text VARCHAR(60) NOT NULL DEFAULT '', venue VARCHAR(120) NOT NULL DEFAULT '', description VARCHAR(500) NOT NULL DEFAULT '', status ENUM('published','draft') NOT NULL DEFAULT 'published', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_date (event_date)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
function me() {
  global $db;
  if (empty($_SESSION['uid'])) return null;
  $q = $db->prepare('SELECT id, username, full_name, role FROM users WHERE id = ?');
  $q->execute([$_SESSION['uid']]);
  return $q->fetch() ?: null;
}

try {
  // ---------- admin gate ----------
  $U = null;
  if (strpos($r, 'a_') === 0) {
    $U = me();
    if (!$U) fail('Please sign in.', 401);
    if ($m === 'POST' && !hash_equals($_SESSION['csrf'] ?? '', $_SERVER['HTTP_X_CSRF'] ?? '')) fail('Security token mismatch. Refresh the page and sign in again.', 403);
  }

  switch ($r) {
    // ---------- public ----------
    case 'stories':
      $q = $db->query("SELECT * FROM stories WHERE status = 'published' AND pub_date <= CURDATE() ORDER BY pub_date DESC, id DESC");
      out(array_map('story', $q->fetchAll()));
    case 'settings':
      out(settings_get($db));
    case 'announcements':
      try {
        $q = $db->query("SELECT id, title AS t, body AS b, pinned AS pin, start_date AS dt FROM announcements WHERE start_date <= CURDATE() AND (end_date IS NULL OR end_date >= CURDATE()) ORDER BY pinned DESC, start_date DESC, id DESC LIMIT 20");
        out($q->fetchAll());
      } catch (Throwable $e) { out([]); } // table not created yet
    case 'fun':
      try {
        $q = $db->query("SELECT id, kind AS k, title AS t, caption AS c, credit AS cr, file AS f, video_url AS u, pub_date AS dt FROM fun_items WHERE status = 'published' AND pub_date <= CURDATE() ORDER BY pub_date DESC, id DESC LIMIT 200");
        out(fun_attach($db, $q->fetchAll()));
      } catch (Throwable $e) { out([]); } // table not created yet
    case 'trivia':
      try {
        $out = [];
        foreach ($db->query("SELECT id, topic, question, opt_a, opt_b, opt_c, opt_d FROM trivia_questions WHERE status = 'published' ORDER BY RAND() LIMIT 10")->fetchAll() as $r) {
          $o = [];
          foreach (['A' => 'opt_a', 'B' => 'opt_b', 'C' => 'opt_c', 'D' => 'opt_d'] as $L => $col) { if ($r[$col] !== '') $o[] = ['k' => $L, 't' => $r[$col]]; }
          $out[] = ['id' => (int)$r['id'], 'tp' => $r['topic'], 'q' => $r['question'], 'o' => $o];
        }
        out($out);
      } catch (Throwable $e) { out([]); } // table not created yet
    case 'trivia_check':
      if ($m !== 'POST') fail('POST only.', 405);
      $ans = is_array($in['answers'] ?? null) ? array_slice($in['answers'], 0, 20, true) : [];
      if (!$ans) fail('Answer at least one question.');
      $ids = array_map('intval', array_keys($ans));
      $marks = implode(',', array_fill(0, count($ids), '?'));
      $tq = $db->prepare("SELECT id, answer, explanation FROM trivia_questions WHERE status = 'published' AND id IN ($marks)");
      $tq->execute($ids);
      $res = []; $score = 0;
      foreach ($tq->fetchAll() as $r) {
        $mine = strtoupper(substr((string)($ans[$r['id']] ?? ''), 0, 1));
        $good = $mine === $r['answer'];
        if ($good) $score++;
        $res[] = ['id' => (int)$r['id'], 'ok' => $good, 'answer' => $r['answer'], 'ex' => $r['explanation']];
      }
      out(['score' => $score, 'total' => count($res), 'results' => $res]);
    case 'lostfound':
      try {
        out($db->query("SELECT id, kind AS k, title AS t, description AS d, place AS pl, item_date AS dt, claim AS cl, photo AS ph, status AS st FROM lost_found WHERE status IN ('open','claimed') ORDER BY (status = 'open') DESC, item_date DESC, id DESC LIMIT 100")->fetchAll());
      } catch (Throwable $e) { out([]); }
    case 'lf_report':
      if ($m !== 'POST') fail('POST only.', 405);
      if (s($in['hp'] ?? '', 20) !== '') out(true); // honeypot for bots
      if (!empty($_SESSION['lr']) && time() - $_SESSION['lr'] < 20) fail('Please wait a little before sending another report.', 429);
      $lk = ($in['k'] ?? '') === 'found' ? 'found' : 'lost';
      $lt = need(s($in['t'] ?? '', 120), 'Item name');
      $ld = s($in['d'] ?? '', 500);
      $lp = need(s($in['pl'] ?? '', 120), 'Where it was lost or found');
      $ldt = vdate($in['dt'] ?? '');
      if (!$ldt) fail('Pick the date.');
      $lc = need(s($in['c'] ?? '', 120), 'Your contact details');
      $ln = need(s($in['n'] ?? '', 80), 'Your name');
      lf_table($db);
      $db->prepare("INSERT INTO lost_found (kind, title, description, place, item_date, contact, reporter, status) VALUES (?,?,?,?,?,?,?, 'pending')")->execute([$lk, $lt, $ld, $lp, $ldt, $lc, $ln]);
      $_SESSION['lr'] = time();
      out(true);
    case 'events':
      try {
        out($db->query("SELECT id, title AS t, event_date AS dt, end_date AS ed, when_text AS w, venue AS v, description AS d FROM events WHERE status = 'published' AND event_date BETWEEN (CURDATE() - INTERVAL 60 DAY) AND (CURDATE() + INTERVAL 400 DAY) ORDER BY event_date, id")->fetchAll());
      } catch (Throwable $e) { out([]); }
    case 'scores':
      out($db->query('SELECT id, team_a AS a, score_a AS sa, team_b AS b, score_b AS sb, label AS l FROM scores ORDER BY sort_order, id')->fetchAll());
    case 'newsletters':
      out($db->query('SELECT id, title AS t, note, file AS f FROM newsletters ORDER BY sort_order, id DESC')->fetchAll());
    case 'comments':
      $q = $db->prepare("SELECT id, name AS n, body AS t, reply AS re, DATE(created_at) AS dt FROM comments WHERE story_id = ? AND status = 'approved' ORDER BY id");
      $q->execute([(int)($_GET['sid'] ?? 0)]);
      out($q->fetchAll());
    case 'view':
      if ($m !== 'POST') fail('POST only.', 405);
      $db->prepare("UPDATE stories SET views = views + 1 WHERE id = ? AND status = 'published'")->execute([(int)($in['id'] ?? 0)]);
      out(true);
    case 'comment':
      if ($m !== 'POST') fail('POST only.', 405);
      if (s($in['hp'] ?? '', 20) !== '') out(true); // honeypot for bots
      $sid = (int)($in['sid'] ?? 0);
      $n = need(s($in['n'] ?? '', 60), 'Name');
      $t = need(s($in['t'] ?? '', 800), 'Comment');
      if (!empty($_SESSION['lp']) && time() - $_SESSION['lp'] < 8) fail('Please wait a few seconds before posting again.', 429);
      $c = $db->prepare("SELECT COUNT(*) FROM stories WHERE id = ? AND status = 'published'");
      $c->execute([$sid]);
      if (!$c->fetchColumn()) fail('Story not found.', 404);
      $db->prepare('INSERT INTO comments (story_id, name, body) VALUES (?, ?, ?)')->execute([$sid, $n, $t]);
      $_SESSION['lp'] = time();
      out(true);
    case 'request':
      if ($m !== 'POST') fail('POST only.', 405);
      $n = need(s($in['n'] ?? '', 80), 'Name');
      $c = need(s($in['c'] ?? '', 120), 'Contact');
      $e = need(s($in['e'] ?? '', 150), 'Event name');
      $d = vdate($in['d'] ?? '');
      if (!$d) fail('Event date is required.');
      $v = need(s($in['v'] ?? '', 150), 'Time and venue');
      $ref = 'TMF-' . strtoupper(bin2hex(random_bytes(3)));
      $db->prepare('INSERT INTO coverage_requests (ref, name, role, contact, organization, event_name, event_date, venue, coverage_type, notes) VALUES (?,?,?,?,?,?,?,?,?,?)')
         ->execute([$ref, $n, s($in['r'] ?? '', 40), $c, s($in['o'] ?? '', 120), $e, $d, $v, s($in['t'] ?? '', 60), s($in['m'] ?? '', 2000)]);
      out(['ref' => $ref]);

    // ---------- login ----------
    case 'login':
      if ($m !== 'POST') fail('POST only.', 405);
      login_table($db);
      $ip = substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
      $db->exec('DELETE FROM login_attempts WHERE tried_at < (NOW() - INTERVAL 1 DAY)');
      $cn = $db->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND tried_at > (NOW() - INTERVAL 15 MINUTE)');
      $cn->execute([$ip]);
      if ((int)$cn->fetchColumn() >= 8) fail('Too many failed sign-ins from this device. Try again in 15 minutes.', 429);
      $_SESSION['fa'] = $_SESSION['fa'] ?? 0; $_SESSION['ft'] = $_SESSION['ft'] ?? 0;
      if ($_SESSION['fa'] >= 5 && time() - $_SESSION['ft'] < 300) fail('Too many attempts. Try again in a few minutes.', 429);
      $q = $db->prepare('SELECT * FROM users WHERE username = ?');
      $q->execute([s($in['u'] ?? '', 40)]);
      $u = $q->fetch();
      if (!$u || !password_verify((string)($in['p'] ?? ''), $u['pass_hash'])) { $_SESSION['fa']++; $_SESSION['ft'] = time(); $db->prepare('INSERT INTO login_attempts (ip) VALUES (?)')->execute([$ip]); fail('Wrong username or password.', 401); }
      $db->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
      session_regenerate_id(true);
      $_SESSION['uid'] = (int)$u['id'];
      $_SESSION['csrf'] = bin2hex(random_bytes(16));
      $_SESSION['fa'] = 0;
      out(['user' => ['id' => (int)$u['id'], 'username' => $u['username'], 'name' => $u['full_name'], 'role' => $u['role']], 'csrf' => $_SESSION['csrf']]);
    case 'me':
      $u = me();
      out($u ? ['user' => ['id' => (int)$u['id'], 'username' => $u['username'], 'name' => $u['full_name'], 'role' => $u['role']], 'csrf' => $_SESSION['csrf'] ?? ''] : null);
    case 'logout':
      $_SESSION = []; session_destroy(); out(true);

    // ---------- admin: overview ----------
    case 'a_stats':
      $x = $db->query("SELECT COUNT(*) AS total, SUM(status='published') AS pub, SUM(status='draft') AS draft, COALESCE(SUM(views),0) AS reads FROM stories")->fetch();
      $x['pend_req'] = (int)$db->query("SELECT COUNT(*) FROM coverage_requests WHERE status='Pending'")->fetchColumn();
      $x['pend_com'] = (int)$db->query("SELECT COUNT(*) FROM comments WHERE status='pending'")->fetchColumn();
      $x['by_cat'] = $db->query('SELECT cat, COALESCE(SUM(views),0) AS reads, COUNT(*) AS n FROM stories GROUP BY cat')->fetchAll();
      $x['top'] = $db->query('SELECT id, title AS t, views AS v FROM stories ORDER BY views DESC LIMIT 5')->fetchAll();
      out($x);

    // ---------- admin: stories ----------
    case 'a_stories':
      out(array_map('story', $db->query('SELECT * FROM stories ORDER BY pub_date DESC, id DESC')->fetchAll()));
    case 'a_story_save':
      $id = (int)($in['id'] ?? 0);
      $cat = $in['cat'] ?? '';
      if (!in_array($cat, $CATS, true)) fail('Choose a section.');
      $t = need(s($in['t'] ?? '', 200), 'Headline');
      $d = need(s($in['d'] ?? '', 400), 'Summary');
      $b = need(s($in['b'] ?? '', 100000), 'Story text');
      $by = need(s($in['by'] ?? '', 100), 'Byline');
      $dt = vdate($in['dt'] ?? '');
      if (!$dt) fail('Pick a valid date.');
      $tags = s(is_array($in['g'] ?? null) ? implode(', ', $in['g']) : ($in['g'] ?? ''), 200);
      $lead = !empty($in['lead']) ? 1 : 0;
      $img = (string)($in['img'] ?? '');
      if (!preg_match('/^[A-Za-z0-9._\-\/]{0,160}$/', $img) || strpos($img, '..') !== false) $img = '';
      $stt = ($in['st'] ?? '') === 'draft' ? 'draft' : 'published';
      if ($id) {
        $db->prepare('UPDATE stories SET cat=?, title=?, summary=?, body=?, byline=?, pub_date=?, tags=?, is_lead=?, image=?, status=? WHERE id=?')
           ->execute([$cat, $t, $d, $b, $by, $dt, $tags, $lead, $img, $stt, $id]);
      } else {
        $db->prepare('INSERT INTO stories (cat, title, summary, body, byline, pub_date, tags, is_lead, image, status, author_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
           ->execute([$cat, $t, $d, $b, $by, $dt, $tags, $lead, $img, $stt, $U['id']]);
        $id = (int)$db->lastInsertId();
      }
      $q = $db->prepare('SELECT * FROM stories WHERE id = ?'); $q->execute([$id]);
      out(story($q->fetch()));
    case 'a_story_del':
      $db->prepare('DELETE FROM stories WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: coverage requests ----------
    case 'a_requests':
      out($db->query('SELECT id, ref, name AS n, role AS r, contact AS c, organization AS o, event_name AS e, event_date AS d, venue AS v, coverage_type AS t, notes AS m, status AS st, reply AS re, created_at FROM coverage_requests ORDER BY id DESC')->fetchAll());
    case 'a_request_save':
      $st = $in['st'] ?? '';
      if (!in_array($st, ['Pending', 'Approved', 'Declined', 'Done'], true)) fail('Invalid status.');
      $db->prepare('UPDATE coverage_requests SET status = ?, reply = ? WHERE id = ?')->execute([$st, s($in['re'] ?? '', 4000), (int)($in['id'] ?? 0)]);
      out(true);
    case 'a_request_del':
      $db->prepare('DELETE FROM coverage_requests WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: comments ----------
    case 'a_comments':
      out($db->query('SELECT c.id, c.story_id, s.title AS story, c.name AS n, c.body AS t, c.status AS st, c.reply AS re, DATE(c.created_at) AS dt FROM comments c JOIN stories s ON s.id = c.story_id ORDER BY c.id DESC')->fetchAll());
    case 'a_comment_save':
      $st = ($in['st'] ?? '') === 'approved' ? 'approved' : 'pending';
      $db->prepare('UPDATE comments SET status = ?, reply = ? WHERE id = ?')->execute([$st, s($in['re'] ?? '', 800), (int)($in['id'] ?? 0)]);
      out(true);
    case 'a_comment_del':
      $db->prepare('DELETE FROM comments WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: scoreboard ----------
    case 'a_scores_save':
      $rows = is_array($in['rows'] ?? null) ? $in['rows'] : [];
      $db->beginTransaction();
      $db->exec('DELETE FROM scores');
      $ins = $db->prepare('INSERT INTO scores (team_a, score_a, team_b, score_b, label, sort_order) VALUES (?,?,?,?,?,?)');
      foreach (array_slice($rows, 0, 12) as $i => $x) {
        if (s($x['a'] ?? '', 60) === '' && s($x['b'] ?? '', 60) === '') continue;
        $ins->execute([s($x['a'] ?? '', 60), s($x['sa'] ?? '', 10), s($x['b'] ?? '', 60), s($x['sb'] ?? '', 10), s($x['l'] ?? '', 80), $i]);
      }
      $db->commit();
      out(true);

    // ---------- admin: newsletters ----------
    case 'a_nl_save':
      $id = (int)($in['id'] ?? 0);
      $t = need(s($in['t'] ?? '', 120), 'Title');
      $f = (string)($in['f'] ?? '');
      if (!preg_match('/^[A-Za-z0-9._\-\/]{1,200}$/', $f) || strpos($f, '..') !== false) fail('Upload a PDF first.');
      if ($id) $db->prepare('UPDATE newsletters SET title=?, note=?, file=? WHERE id=?')->execute([$t, s($in['note'] ?? '', 120), $f, $id]);
      else $db->prepare('INSERT INTO newsletters (title, note, file) VALUES (?,?,?)')->execute([$t, s($in['note'] ?? '', 120), $f]);
      out(true);
    case 'a_nl_del':
      $db->prepare('DELETE FROM newsletters WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: file upload (photos and newsletter PDFs) ----------
    case 'a_upload':
      $kk = $_POST['kind'] ?? '';
      $kind = $kk === 'pdf' ? 'pdf' : ($kk === 'video' ? 'video' : 'photo');
      if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) fail('Upload failed. The file may be larger than the limit set in php.ini (upload_max_filesize and post_max_size).');
      $f = $_FILES['file'];
      $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
      if ($kind === 'pdf') { $map = ['application/pdf' => 'pdf']; $msg = 'Only PDF files are allowed.'; $maxmb = 25; $sub = 'newsletters'; }
      elseif ($kind === 'video') { $map = ['video/mp4' => 'mp4', 'video/webm' => 'webm']; $msg = 'Only MP4 or WebM videos are allowed.'; $maxmb = 60; $sub = 'videos'; }
      else { $map = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif']; $msg = 'Only JPG, PNG, WEBP or GIF images are allowed.'; $maxmb = 6; $sub = 'photos'; }
      if (!isset($map[$mime])) fail($msg);
      if ($f['size'] > $maxmb * 1048576) fail('That file is too large (limit ' . $maxmb . ' MB).');
      $dir = __DIR__ . '/../uploads/' . $sub;
      if (!is_dir($dir)) mkdir($dir, 0755, true);
      $name = date('Ymd') . '-' . bin2hex(random_bytes(5)) . '.' . $map[$mime];
      if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) fail('Could not save the file. Check folder permissions.', 500);
      out(['file' => $name, 'path' => "uploads/$sub/$name"]);

    // ---------- admin: entertainment (Dibuho Sugalanon, Handumanag Pitik, video memes) ----------
    case 'a_fun':
      fun_table($db);
      out(fun_attach($db, $db->query('SELECT id, kind AS k, title AS t, caption AS c, credit AS cr, file AS f, video_url AS u, pub_date AS dt, status AS st FROM fun_items ORDER BY pub_date DESC, id DESC')->fetchAll()));
    case 'a_fun_save':
      fun_table($db);
      $id = (int)($in['id'] ?? 0);
      $k = $in['k'] ?? '';
      if (!in_array($k, ['cartoon', 'photo', 'video'], true)) fail('Choose a category.');
      $t = need(s($in['t'] ?? '', 160), 'Title');
      $c = s($in['c'] ?? '', 1000);
      $cr = s($in['cr'] ?? '', 100);
      $imgs = []; $f = ''; $u = '';
      if ($k === 'video') {
        $f = (string)($in['f'] ?? '');
        if (!preg_match('/^[A-Za-z0-9._\-]{0,200}$/', $f)) $f = '';
        $u = trim((string)($in['u'] ?? ''));
        if ($u !== '') {
          $host = strtolower((string)parse_url($u, PHP_URL_HOST));
          $okh = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'];
          if (!preg_match('#^https://#i', $u) || !in_array($host, $okh, true) || strlen($u) > 300) fail('Use a YouTube or Facebook video link that starts with https://');
        }
        if ($f === '' && $u === '') fail('Upload a video file or paste a YouTube or Facebook link.');
      } else {
        foreach (array_slice(is_array($in['imgs'] ?? null) ? $in['imgs'] : [], 0, 30) as $im) {
          $im = (string)$im;
          if (preg_match('/^[A-Za-z0-9._\-]{1,200}$/', $im)) $imgs[] = $im;
        }
        if (!$imgs) fail('Upload at least one photo.');
        $f = $imgs[0];
      }
      $dt = vdate($in['dt'] ?? '');
      if (!$dt) fail('Pick a valid date.');
      $stt = ($in['st'] ?? '') === 'draft' ? 'draft' : 'published';
      $db->beginTransaction();
      if ($id) $db->prepare('UPDATE fun_items SET kind=?, title=?, caption=?, credit=?, file=?, video_url=?, pub_date=?, status=? WHERE id=?')->execute([$k, $t, $c, $cr, $f, $u, $dt, $stt, $id]);
      else { $db->prepare('INSERT INTO fun_items (kind, title, caption, credit, file, video_url, pub_date, status) VALUES (?,?,?,?,?,?,?,?)')->execute([$k, $t, $c, $cr, $f, $u, $dt, $stt]); $id = (int)$db->lastInsertId(); }
      $db->prepare('DELETE FROM fun_images WHERE item_id = ?')->execute([$id]);
      $ins = $db->prepare('INSERT INTO fun_images (item_id, file, sort_order) VALUES (?,?,?)');
      foreach ($imgs as $n => $im) $ins->execute([$id, $im, $n]);
      $db->commit();
      out(true);
    case 'a_fun_move':
      fun_table($db);
      $k = $in['k'] ?? '';
      if (!in_array($k, ['cartoon', 'photo'], true)) fail('Choose Dibuho Sugilanon or Handumanang Pitik.');
      $db->prepare("UPDATE fun_items SET kind = ? WHERE id = ? AND kind IN ('cartoon', 'photo')")->execute([$k, (int)($in['id'] ?? 0)]);
      out(true);
    case 'a_fun_del':
      fun_table($db);
      $db->prepare('DELETE FROM fun_items WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: trivia ----------
    case 'a_trivia':
      trivia_table($db);
      out($db->query('SELECT id, topic AS tp, question AS q, opt_a AS a, opt_b AS b, opt_c AS c, opt_d AS d, answer AS ans, explanation AS ex, status AS st FROM trivia_questions ORDER BY id DESC')->fetchAll());
    case 'a_trivia_save':
      trivia_table($db);
      $id = (int)($in['id'] ?? 0);
      $tq = need(s($in['q'] ?? '', 300), 'Question');
      $oa = need(s($in['a'] ?? '', 160), 'Option A');
      $ob = need(s($in['b'] ?? '', 160), 'Option B');
      $oc = s($in['c'] ?? '', 160);
      $od = s($in['d'] ?? '', 160);
      $opts = ['A' => $oa, 'B' => $ob, 'C' => $oc, 'D' => $od];
      $ta = strtoupper(s($in['ans'] ?? '', 1));
      if (!isset($opts[$ta]) || $opts[$ta] === '') fail('Choose which option is the correct answer (it must not be empty).');
      $tp = s($in['tp'] ?? '', 40);
      $tx = s($in['ex'] ?? '', 400);
      $stt = ($in['st'] ?? '') === 'draft' ? 'draft' : 'published';
      if ($id) $db->prepare('UPDATE trivia_questions SET topic=?, question=?, opt_a=?, opt_b=?, opt_c=?, opt_d=?, answer=?, explanation=?, status=? WHERE id=?')->execute([$tp, $tq, $oa, $ob, $oc, $od, $ta, $tx, $stt, $id]);
      else $db->prepare('INSERT INTO trivia_questions (topic, question, opt_a, opt_b, opt_c, opt_d, answer, explanation, status) VALUES (?,?,?,?,?,?,?,?,?)')->execute([$tp, $tq, $oa, $ob, $oc, $od, $ta, $tx, $stt]);
      out(true);
    case 'a_trivia_del':
      trivia_table($db);
      $db->prepare('DELETE FROM trivia_questions WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: lost and found ----------
    case 'a_lf':
      lf_table($db);
      out($db->query("SELECT id, kind AS k, title AS t, description AS d, place AS pl, item_date AS dt, claim AS cl, contact AS c, reporter AS rp, photo AS ph, status AS st FROM lost_found ORDER BY (status = 'pending') DESC, id DESC")->fetchAll());
    case 'a_lf_save':
      lf_table($db);
      $id = (int)($in['id'] ?? 0);
      $lk = ($in['k'] ?? '') === 'found' ? 'found' : 'lost';
      $lt = need(s($in['t'] ?? '', 120), 'Item name');
      $ld = s($in['d'] ?? '', 500);
      $lp = s($in['pl'] ?? '', 120);
      $ldt = vdate($in['dt'] ?? '');
      if (!$ldt) fail('Pick the date.');
      $lcl = s($in['cl'] ?? '', 160);
      if ($lcl === '') $lcl = 'Contact The Modern Fisher office';
      $lc = s($in['c'] ?? '', 120);
      $lr = s($in['rp'] ?? '', 80);
      $lph = (string)($in['ph'] ?? '');
      if (!preg_match('/^[A-Za-z0-9._\-]{0,200}$/', $lph)) $lph = '';
      $lst = in_array($in['st'] ?? '', ['pending', 'open', 'claimed'], true) ? $in['st'] : 'open';
      if ($id) $db->prepare('UPDATE lost_found SET kind=?, title=?, description=?, place=?, item_date=?, claim=?, contact=?, reporter=?, photo=?, status=? WHERE id=?')->execute([$lk, $lt, $ld, $lp, $ldt, $lcl, $lc, $lr, $lph, $lst, $id]);
      else $db->prepare('INSERT INTO lost_found (kind, title, description, place, item_date, claim, contact, reporter, photo, status) VALUES (?,?,?,?,?,?,?,?,?,?)')->execute([$lk, $lt, $ld, $lp, $ldt, $lcl, $lc, $lr, $lph, $lst]);
      out(true);
    case 'a_lf_status':
      lf_table($db);
      $lst = in_array($in['st'] ?? '', ['pending', 'open', 'claimed'], true) ? $in['st'] : 'open';
      $db->prepare('UPDATE lost_found SET status = ? WHERE id = ?')->execute([$lst, (int)($in['id'] ?? 0)]);
      out(true);
    case 'a_lf_del':
      lf_table($db);
      $db->prepare('DELETE FROM lost_found WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: event calendar ----------
    case 'a_events':
      ev_table($db);
      out($db->query('SELECT id, title AS t, event_date AS dt, end_date AS ed, when_text AS w, venue AS v, description AS d, status AS st FROM events ORDER BY event_date DESC, id DESC')->fetchAll());
    case 'a_event_save':
      ev_table($db);
      $id = (int)($in['id'] ?? 0);
      $et = need(s($in['t'] ?? '', 160), 'Event name');
      $edt = vdate($in['dt'] ?? '');
      if (!$edt) fail('Pick the event date.');
      $eedRaw = (string)($in['ed'] ?? '');
      $eed = $eedRaw === '' ? null : vdate($eedRaw);
      if ($eedRaw !== '' && !$eed) fail('The end date is not valid.');
      if ($eed && $eed < $edt) fail('The end date must be on or after the start date.');
      $ew = s($in['w'] ?? '', 60); $ev = s($in['v'] ?? '', 120); $ed2 = s($in['d'] ?? '', 500);
      $stt = ($in['st'] ?? '') === 'draft' ? 'draft' : 'published';
      if ($id) $db->prepare('UPDATE events SET title=?, event_date=?, end_date=?, when_text=?, venue=?, description=?, status=? WHERE id=?')->execute([$et, $edt, $eed, $ew, $ev, $ed2, $stt, $id]);
      else $db->prepare('INSERT INTO events (title, event_date, end_date, when_text, venue, description, status) VALUES (?,?,?,?,?,?,?)')->execute([$et, $edt, $eed, $ew, $ev, $ed2, $stt]);
      out(true);
    case 'a_event_del':
      ev_table($db);
      $db->prepare('DELETE FROM events WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: campus announcements ----------
    case 'a_ann':
      ann_table($db);
      out($db->query('SELECT id, title AS t, body AS b, pinned AS pin, start_date AS sd, end_date AS ed FROM announcements ORDER BY pinned DESC, start_date DESC, id DESC')->fetchAll());
    case 'a_ann_save':
      ann_table($db);
      $id = (int)($in['id'] ?? 0);
      $t = need(s($in['t'] ?? '', 160), 'Title');
      $b = need(s($in['b'] ?? '', 3000), 'Message');
      $sd = vdate($in['sd'] ?? '');
      if (!$sd) fail('Pick a start date.');
      $edRaw = (string)($in['ed'] ?? '');
      $ed = $edRaw === '' ? null : vdate($edRaw);
      if ($edRaw !== '' && !$ed) fail('The end date is not valid.');
      if ($ed && $ed < $sd) fail('The end date must be on or after the start date.');
      $pin = !empty($in['pin']) ? 1 : 0;
      if ($id) $db->prepare('UPDATE announcements SET title=?, body=?, pinned=?, start_date=?, end_date=? WHERE id=?')->execute([$t, $b, $pin, $sd, $ed, $id]);
      else $db->prepare('INSERT INTO announcements (title, body, pinned, start_date, end_date) VALUES (?,?,?,?,?)')->execute([$t, $b, $pin, $sd, $ed]);
      out(true);
    case 'a_ann_del':
      ann_table($db);
      $db->prepare('DELETE FROM announcements WHERE id = ?')->execute([(int)($in['id'] ?? 0)]);
      out(true);

    // ---------- admin: site settings ----------
    case 'a_settings_save':
      if ($U['role'] !== 'admin') fail('Admins only.', 403);
      $fb = s($in['facebook'] ?? '', 200);
      if ($fb !== '' && !preg_match('#^https://#i', $fb)) fail('The Facebook link must start with https://');
      $mh = [];
      foreach (array_slice(is_array($in['masthead'] ?? null) ? $in['masthead'] : [], 0, 12) as $m) {
        $role = s($m['role'] ?? '', 60);
        if ($role !== '') $mh[] = ['role' => $role, 'name' => s($m['name'] ?? '', 80)];
      }
      $c = is_array($in['contact'] ?? null) ? $in['contact'] : [];
      $contact = ['office' => s($c['office'] ?? '', 160), 'email' => s($c['email'] ?? '', 120), 'phone' => s($c['phone'] ?? '', 40)];
      if ($contact['email'] !== '' && !filter_var($contact['email'], FILTER_VALIDATE_EMAIL)) fail('Enter a valid email address.');
      $ct = [];
      foreach (array_slice(is_array($in['coverage_types'] ?? null) ? $in['coverage_types'] : [], 0, 10) as $t) { $t = s($t, 60); if ($t !== '') $ct[] = $t; }
      if (!$ct) fail('Add at least one coverage option.');
      $w = is_array($in['weather'] ?? null) ? $in['weather'] : [];
      $lat = (float)($w['lat'] ?? 0); $lon = (float)($w['lon'] ?? 0);
      if ($lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) fail('The weather coordinates are out of range.');
      $vals = ['tagline' => s($in['tagline'] ?? '', 160), 'about' => s($in['about'] ?? '', 600), 'masthead' => $mh, 'contact' => $contact, 'facebook' => $fb,
               'coverage_types' => $ct, 'weather' => ['name' => s($w['name'] ?? '', 60), 'lat' => $lat, 'lon' => $lon]];
      settings_table($db);
      $up = $db->prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)');
      foreach ($vals as $k => $v) $up->execute([$k, json_encode($v, JSON_UNESCAPED_UNICODE)]);
      out(settings_get($db));

    // ---------- admin: account and users ----------
    case 'a_password':
      $q = $db->prepare('SELECT pass_hash FROM users WHERE id = ?'); $q->execute([$U['id']]);
      if (!password_verify((string)($in['cur'] ?? ''), $q->fetchColumn())) fail('Your current password is wrong.');
      $new = (string)($in['new'] ?? '');
      if (strlen($new) < 8) fail('The new password must be at least 8 characters.');
      $db->prepare('UPDATE users SET pass_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $U['id']]);
      out(true);
    case 'a_users':
      if ($U['role'] !== 'admin') fail('Admins only.', 403);
      out($db->query('SELECT id, username, full_name AS name, role, created_at FROM users ORDER BY id')->fetchAll());
    case 'a_user_add':
      if ($U['role'] !== 'admin') fail('Admins only.', 403);
      $un = s($in['u'] ?? '', 40); $pw = (string)($in['p'] ?? '');
      if (!preg_match('/^[A-Za-z0-9_.\-]{3,40}$/', $un)) fail('Username: 3 to 40 letters, numbers, dot, dash or underscore.');
      if (strlen($pw) < 8) fail('Password must be at least 8 characters.');
      $c = $db->prepare('SELECT COUNT(*) FROM users WHERE username = ?'); $c->execute([$un]);
      if ($c->fetchColumn()) fail('That username is taken.');
      $db->prepare('INSERT INTO users (username, full_name, pass_hash, role) VALUES (?,?,?,?)')
         ->execute([$un, need(s($in['name'] ?? '', 80), 'Full name'), password_hash($pw, PASSWORD_DEFAULT), ($in['role'] ?? '') === 'admin' ? 'admin' : 'editor']);
      out(true);
    case 'a_user_del':
      if ($U['role'] !== 'admin') fail('Admins only.', 403);
      $id = (int)($in['id'] ?? 0);
      if ($id === (int)$U['id']) fail('You cannot delete your own account.');
      $db->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
      out(true);

    // ---------- admin: backup ----------
    case 'a_export':
      out(['stories' => $db->query('SELECT * FROM stories')->fetchAll(), 'comments' => $db->query('SELECT * FROM comments')->fetchAll(),
           'requests' => $db->query('SELECT * FROM coverage_requests')->fetchAll(), 'scores' => $db->query('SELECT * FROM scores')->fetchAll(),
           'newsletters' => $db->query('SELECT * FROM newsletters')->fetchAll(), 'exported' => date('c')]);

    default:
      fail('Unknown request.', 404);
  }
} catch (Throwable $e) {
  fail('Server error. ' . (($cfg['debug'] ?? false) ? $e->getMessage() : 'Check the PHP error log.'), 500);
}