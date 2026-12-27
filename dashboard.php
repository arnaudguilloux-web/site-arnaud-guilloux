<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
require_once __DIR__ . '/lib_view.php';
require_once __DIR__ . '/lib_dash.php';

/*
 * Tableau de bord athlètes (accès par mot de passe). Français seul, comme le back office.
 * - Sans session : connexion, ou « première connexion » (lien envoyé à l'adresse e-mail du compte TrainingPeaks).
 * - Coach : tous les athlètes, réglages. Athlète : uniquement sa fiche.
 * - ?d=<jeu>[&a=<athlète>] : données en JSON ; ?photo=<athlète> ; POST ?api=save : réglages du coach.
 */

$lang = 'fr';
$base = base_path(dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/dashboard.php')));
$home = ['fr' => $base, 'en' => $base . 'en/'];
$self = ['fr' => $base . 'dashboard.php', 'en' => $base . 'dashboard.php'];
$page = $base . 'dashboard.php';

date_default_timezone_set('Europe/Paris');
dash_session();
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex, nofollow');
$user = dash_user();
$csrf = (string) $_SESSION['csrf'];

/* ---------- Données (JSON) ---------- */
if (isset($_GET['d'])) {
    header('Content-Type: application/json; charset=utf-8');
    if ($user === null) {
        http_response_code(401);
        exit('[]');
    }
    session_write_close();
    $rows = dash_dataset((string) $_GET['d'], $user, (int) ($_GET['a'] ?? 0));
    if ($rows === null) {
        http_response_code(404);
        exit('[]');
    }
    echo json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
if (isset($_GET['photo'])) {
    $a = (int) $_GET['photo'];
    $f = ($user !== null && ($user['role'] === 'coach' || (int) $user['a'] === $a)) ? dash_photo_file($a) : null;
    if ($f === null) {
        http_response_code(404);
        exit;
    }
    session_write_close();
    header('Content-Type: image/jpeg');
    header('Cache-Control: private, max-age=86400');
    readfile($f);
    exit;
}
if (($_GET['api'] ?? '') === 'save') {
    header('Content-Type: application/json; charset=utf-8');
    $in = json_decode((string) file_get_contents('php://input'), true);
    $ok = $_SERVER['REQUEST_METHOD'] === 'POST' && $user !== null && $user['role'] === 'coach'
        && hash_equals($csrf, (string) ($_SERVER['HTTP_X_DASH_CSRF'] ?? '')) && is_array($in)
        && dash_save((string) ($in['op'] ?? ''), (string) ($in['path'] ?? ''), is_array($in['data'] ?? null) ? $in['data'] : []);
    if (!$ok) {
        http_response_code(400);
    }
    echo json_encode(['ok' => $ok]);
    exit;
}

if (($_GET['api'] ?? '') === 'refresh') {
    /* Bouton « Mettre à jour maintenant » (coach) : POST enregistre la demande, GET donne l'état.
       La collecte elle-même tourne sur l'ordinateur du coach (poll_refresh.py), qui interroge dashboard_push.php. */
    header('Content-Type: application/json; charset=utf-8');
    if ($user === null || $user['role'] !== 'coach') {
        http_response_code(403);
        exit('{"ok":false}');
    }
    session_write_close();
    $r = dash_read('refresh.json');
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!hash_equals($csrf, (string) ($_SERVER['HTTP_X_DASH_CSRF'] ?? ''))) {
            http_response_code(400);
            exit('{"ok":false}');
        }
        $pending = (int) ($r['req'] ?? 0) > (int) ($r['start'] ?? 0);
        $running = (int) ($r['start'] ?? 0) > 0 && (int) ($r['done'] ?? 0) < (int) ($r['start'] ?? 0) && time() - (int) $r['start'] < 3600;
        if (!$pending && !$running) {
            $r = ['req' => time(), 'start' => 0, 'done' => 0, 'error' => ''];
            dash_write('refresh.json', $r);
        }
    }
    echo json_encode(['ok' => true, 'req' => (int) ($r['req'] ?? 0), 'start' => (int) ($r['start'] ?? 0), 'done' => (int) ($r['done'] ?? 0),
        'error' => (string) ($r['error'] ?? ''), 'now' => time()], JSON_UNESCAPED_UNICODE);
    exit;
}

/* ---------- Connexion, première connexion, déconnexion ---------- */
$flash = static function (string $msg, bool $err = false): void {
    $_SESSION['dash_flash'] = [$msg, $err];
};
$go = static function (string $query = '') use ($page): void {
    header('Location: ' . $page . $query, true, 303);
    exit;
};
$token = (string) ($_GET['t'] ?? ($_POST['t'] ?? ''));

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals($csrf, (string) ($_POST['csrf'] ?? ''))) {
        $flash('La page a expiré. Recommencez.', true);
        $go();
    }
    $action = (string) ($_POST['action'] ?? '');
    $mail   = strtolower(trim((string) ($_POST['email'] ?? '')));
    $ip     = dash_ip();

    if ($action === 'logout') {
        unset($_SESSION['dash_mail']);
        session_regenerate_id(true);
        $go();
    }
    if ($action === 'login') {
        if (!dash_throttle('login|' . $ip, 12, 900) || !dash_throttle('login|' . $mail, 8, 900)) {
            $flash('Trop de tentatives. Réessayez dans un quart d\'heure.', true);
            $go();
        }
        $hash = (string) ((dash_read('users.json')[$mail] ?? [])['hash'] ?? '');
        if ($hash !== '' && isset(dash_accounts()[$mail]) && password_verify((string) ($_POST['password'] ?? ''), $hash)) {
            session_regenerate_id(true);
            $_SESSION['dash_mail'] = $mail;
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            $go();
        }
        $flash('Adresse ou mot de passe incorrect. Pour une première connexion, créez d\'abord votre mot de passe.', true);
        $go();
    }
    if ($action === 'link') {
        $done = 'Si cette adresse est bien celle de votre compte TrainingPeaks, un lien vient de vous être envoyé (valable une heure). '
            . 'Sinon rien n\'est envoyé : utilisez exactement l\'adresse e-mail de votre compte TrainingPeaks.';
        if (!filter_var($mail, FILTER_VALIDATE_EMAIL) || !dash_throttle('link|' . $ip, 6, 3600) || !dash_throttle('link|' . $mail, 3, 3600)) {
            $flash(filter_var($mail, FILTER_VALIDATE_EMAIL) ? 'Trop de demandes. Réessayez dans une heure.' : 'Adresse e-mail invalide.', true);
            $go('?first=1');
        }
        if (isset(dash_accounts()[$mail])) {
            $host = preg_replace('/[^a-z0-9.\-:]/i', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost'));
            $url  = (is_https() ? 'https://' : 'http://') . $host . $page . '?t=' . dash_token_create($mail);
            $sent = dash_send_link($mail, $url);
            if (!$sent && dash_is_local()) {
                $done .= ' [Test en local, pas d\'envoi d\'e-mail] Lien : ' . $url;
            }
        }
        $flash($done);
        $go('?first=1');
    }
    if ($action === 'setpw') {
        $mail = dash_token_mail($token);
        $pw   = (string) ($_POST['password'] ?? '');
        if ($mail === null) {
            $flash('Ce lien n\'est plus valable. Demandez-en un nouveau.', true);
            $go('?first=1');
        }
        if (strlen($pw) < 10 || $pw !== (string) ($_POST['password2'] ?? '')) {
            $flash(strlen($pw) < 10 ? 'Le mot de passe doit faire au moins 10 caractères.' : 'Les deux mots de passe sont différents.', true);
            $go('?t=' . $token);
        }
        $users = dash_read('users.json');
        $users[$mail] = ['hash' => password_hash($pw, PASSWORD_DEFAULT), 'at' => date('c')];
        dash_write('users.json', $users);
        dash_token_delete($token);
        session_regenerate_id(true);
        $_SESSION['dash_mail'] = $mail;
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $go();
    }
    $go();
}

$msg = $_SESSION['dash_flash'] ?? null;
unset($_SESSION['dash_flash']);
$c = load_content();
$settings = ($c['settings'] ?? []);
$legal = 'Éditeur : Arnaud Guilloux, Saint-Renan (29). Hébergement : OVH SAS, 2 rue Kellermann, 59100 Roubaix.';
$tokenMail = ($user === null && $token !== '') ? dash_token_mail($token) : null;
$first = isset($_GET['first']);
$v = '5';   /* version des fichiers de assets/dash/ (cache) */
?>
<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tableau de bord — Arnaud Guilloux</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#ffffff">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="<?= e($base) ?>assets/style.css?v=101">
<link rel="stylesheet" href="<?= e($base) ?>assets/dash/dash.css?v=<?= $v ?>">
<link rel="icon" href="<?= e($base) ?>assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="<?= e($base) ?>favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="<?= e($base) ?>assets/apple-touch-icon.png">
</head>
<body class="dash-hud">
<?= site_header($lang, $home, $self, $c, 'dashboard') ?>

<?php if ($user === null): ?>
<main>
<section class="dash-auth">
<?php if ($msg): ?><p class="dash-msg<?= $msg[1] ? ' err' : '' ?>" role="status"><?= e($msg[0]) ?></p><?php endif; ?>
<?php if ($tokenMail !== null): ?>
  <h1>Créer votre mot de passe</h1>
  <p>Compte : <?= e($tokenMail) ?>. Dix caractères au minimum.</p>
  <form method="post" action="<?= e($page) ?>">
    <input type="hidden" name="csrf" value="<?= e($csrf) ?>"><input type="hidden" name="action" value="setpw"><input type="hidden" name="t" value="<?= e($token) ?>">
    <label><span>Mot de passe</span><input type="password" name="password" required minlength="10" autocomplete="new-password" autofocus></label>
    <label><span>Confirmer</span><input type="password" name="password2" required minlength="10" autocomplete="new-password"></label>
    <button class="btn" type="submit">Enregistrer et entrer</button>
  </form>
<?php elseif ($first || $token !== ''): ?>
  <h1>Première connexion</h1>
  <?php if ($token !== '' && !$msg): ?><p class="dash-msg err">Ce lien n'est plus valable. Demandez-en un nouveau.</p><?php endif; ?>
  <p>Indiquez l'adresse e-mail de votre compte TrainingPeaks : c'est elle, et elle seule, qui relie votre accès à vos données. Vous recevrez un lien pour créer votre mot de passe (le même lien sert en cas d'oubli).</p>
  <form method="post" action="<?= e($page) ?>">
    <input type="hidden" name="csrf" value="<?= e($csrf) ?>"><input type="hidden" name="action" value="link">
    <label><span>Adresse e-mail TrainingPeaks</span><input type="email" name="email" required maxlength="160" autocomplete="email" autofocus></label>
    <button class="btn" type="submit">Recevoir le lien</button>
  </form>
  <p class="dash-alt"><a href="<?= e($page) ?>">J'ai déjà un mot de passe</a></p>
<?php else: ?>
  <h1>Tableau de bord</h1>
  <p>Espace réservé aux athlètes suivis par Arnaud.</p>
  <form method="post" action="<?= e($page) ?>">
    <input type="hidden" name="csrf" value="<?= e($csrf) ?>"><input type="hidden" name="action" value="login">
    <label><span>Adresse e-mail TrainingPeaks</span><input type="email" name="email" required maxlength="160" autocomplete="username" autofocus></label>
    <label><span>Mot de passe</span><input type="password" name="password" required autocomplete="current-password"></label>
    <button class="btn" type="submit">Entrer</button>
  </form>
  <p class="dash-alt"><a href="<?= e($page) ?>?first=1">Première connexion ou mot de passe oublié : créer mon mot de passe</a></p>
<?php endif; ?>
</section>
</main>
<?php else:
    $coach = $user['role'] === 'coach';
    $upd   = dash_updated();
    $view  = (string) @file_get_contents(__DIR__ . '/assets/dash/view.html');
    if (!$coach) {
        $view = preg_replace('/<div class="ad">/', '<div class="ad is-athlete">', $view, 1);
    }
?>
<nav class="dash-menu" aria-label="Tableau de bord"><div class="wrap">
  <?php if ($coach): ?>
  <button type="button" class="ad-btn" data-nav="accueil">Accueil</button>
  <button type="button" class="ad-btn" data-nav="gerer">Gérer les athlètes</button>
  <?php endif; ?>
  <button type="button" class="ad-btn" id="ad-refresh" title="Recharge les dernières données envoyées par la collecte TrainingPeaks">Actualiser</button>
  <?php if ($coach): ?>
  <button type="button" class="ad-btn" id="ad-update" title="Relance la collecte TrainingPeaks sur l'ordinateur d'Arnaud (il doit être allumé), puis l'envoi au site">Mettre à jour maintenant</button>
  <span class="dash-upd" id="ad-update-state" role="status"></span>
  <?php endif; ?>
  <span class="dash-who"><?= e($user['name'] !== '' ? $user['name'] : $user['email']) ?><?= $upd ? ' · données du ' . e(date('d/m à H\hi', $upd)) : '' ?></span>
  <form method="post" action="<?= e($page) ?>"><input type="hidden" name="csrf" value="<?= e($csrf) ?>"><input type="hidden" name="action" value="logout"><button type="submit" class="ad-btn">Déconnexion</button></form>
</div></nav>
<main><div class="wrap">
<?php if ($upd === null): ?><p class="dash-msg" style="margin:24px 0">Aucune donnée reçue pour l'instant : la collecte TrainingPeaks n'a pas encore été envoyée au site.</p><?php endif; ?>
<?= $view ?>
</div></main>
<script>window.DASH_CFG = <?= json_encode(['role' => $coach ? 'coach' : 'athlete', 'athlete' => (int) $user['a'], 'csrf' => $csrf]) ?>;</script>
<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>
<script src="<?= e($base) ?>assets/dash/shim.js?v=<?= $v ?>"></script>
<script src="<?= e($base) ?>assets/dash/lib.js?v=<?= $v ?>"></script>
<script src="<?= e($base) ?>assets/dash/home.js?v=<?= $v ?>"></script>
<script src="<?= e($base) ?>assets/dash/fiche.js?v=<?= $v ?>"></script>
<?php if ($coach): ?>
<script>
(function () {
  var btn = document.getElementById('ad-update'), out = document.getElementById('ad-update-state');
  var url = <?= json_encode($page . '?api=refresh') ?>, timer = null, seen = 0;
  function hm(t) { var d = new Date(t * 1000); return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); }
  function show(s) {
    var pending = s.req > s.start, running = s.start > 0 && s.done < s.start && s.now - s.start < 3600;
    btn.disabled = pending || running;
    if (pending) {
      out.textContent = 'Demandée à ' + hm(s.req) + (s.now - s.req > 600 ? ' : toujours en attente, l\'ordinateur est-il allumé ?' : ' : en attente de l\'ordinateur…');
    } else if (running) {
      out.textContent = 'Collecte en cours depuis ' + hm(s.start) + '…';
    } else if (s.done && s.done >= s.start && s.start) {
      if (seen && seen < s.done) { out.textContent = 'Terminée, rechargement…'; location.reload(); return false; }
      out.textContent = s.error ? 'Échec à ' + hm(s.done) + ' : ' + s.error : (s.now - s.done < 3600 ? 'Mise à jour faite à ' + hm(s.done) : '');
    } else { out.textContent = ''; }
    seen = seen || s.now;
    return pending || running;
  }
  function poll() {
    fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (s) {
      clearTimeout(timer);
      if (show(s)) timer = setTimeout(poll, 15000);
    }).catch(function () { timer = setTimeout(poll, 30000); });
  }
  btn.addEventListener('click', function () {
    btn.disabled = true;
    fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'X-Dash-Csrf': window.DASH_CFG.csrf } })
      .then(function (r) { return r.json(); }).then(function (s) { seen = s.now; if (show(s)) timer = setTimeout(poll, 15000); })
      .catch(function () { btn.disabled = false; out.textContent = 'Demande impossible, réessayez.'; });
  });
  poll();
})();
</script>
<?php endif; ?>
<?php endif; ?>

<?= site_footer($legal, $settings, $lang) ?>
</body>
</html>
