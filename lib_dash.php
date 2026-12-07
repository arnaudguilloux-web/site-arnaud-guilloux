<?php
declare(strict_types=1);

/*
 * Tableau de bord athlètes (page dashboard.php) : comptes, session, lecture et enregistrement des données.
 * Tout vit dans data/dash/ (jamais versionné, jamais servi directement) :
 *   store/        fichiers envoyés par la collecte TrainingPeaks (dashboard_push.php)
 *   users.json    mots de passe (hachés), par adresse e-mail
 *   tokens.json   liens de création de mot de passe en cours de validité
 *   prefs.json    réglages du coach (athlètes affichés, WhatsApp, conversation Claude, dates, fusions de courses)
 *   throttle.json limitation des tentatives
 * Un compte n'existe que si son adresse e-mail est celle d'un athlète (ou du coach) dans TrainingPeaks :
 * la liste vient de store/accounts.json, écrite par la collecte.
 */

const DASH_DIR   = DATA_DIR . '/dash';
const DASH_STORE = DASH_DIR . '/store';
const DASH_GLOBAL = ['athletes', 'days', 'alerts', 'events'];                                        /* une ligne par athlète, chargées d'un bloc */
const DASH_PER    = ['confidence', 'profile', 'trends', 'intensity', 'weeks', 'daily', 'records'];  /* chargées athlète par athlète */
const DASH_COACH  = ['prefs', 'dates', 'merges'];                                                    /* réglages du coach */
const DASH_TOKEN_TTL = 3600;

function dash_dirs(): void
{
    foreach ([DASH_DIR, DASH_STORE, DASH_STORE . '/photos'] as $d) {
        if (!is_dir($d)) {
            @mkdir($d, 0775, true);
        }
    }
}

function dash_read(string $name): array
{
    return read_json_file(DASH_DIR . '/' . $name) ?? [];
}

function dash_write(string $name, array $data): bool
{
    dash_dirs();
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return false;
    }
    $file = DASH_DIR . '/' . $name;
    $tmp  = $file . '.tmp';
    return file_put_contents($tmp, $json, LOCK_EX) !== false && rename($tmp, $file);
}

/** Comptes autorisés : e-mail (minuscules) => ['a' => id athlète ou 0, 'name' => …, 'role' => 'coach'|'athlete']. */
function dash_accounts(): array
{
    $out = [];
    foreach (read_json_file(DASH_STORE . '/accounts.json') ?? [] as $r) {
        $mail = strtolower(trim((string) ($r['email'] ?? '')));
        if ($mail === '' || !filter_var($mail, FILTER_VALIDATE_EMAIL)) {
            continue;
        }
        $role = ($r['role'] ?? '') === 'coach' ? 'coach' : 'athlete';
        if (isset($out[$mail]) && $out[$mail]['role'] === 'coach') {
            continue;   /* le coach reste coach même s'il figure aussi parmi les athlètes */
        }
        $out[$mail] = ['a' => (int) ($r['a'] ?? 0), 'name' => (string) ($r['name'] ?? ''), 'role' => $role];
    }
    return $out;
}

function dash_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('ag_dash');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

/** Utilisateur connecté (revérifié à chaque requête : un athlète retiré de TrainingPeaks perd l'accès), sinon null. */
function dash_user(): ?array
{
    $mail = (string) ($_SESSION['dash_mail'] ?? '');
    if ($mail === '') {
        return null;
    }
    $acc = dash_accounts()[$mail] ?? null;
    if ($acc === null) {
        unset($_SESSION['dash_mail']);
        return null;
    }
    return $acc + ['email' => $mail];
}

/** Limite les tentatives : true si l'action reste permise (et la compte), false au-delà de $max sur $window secondes. */
function dash_throttle(string $key, int $max, int $window): bool
{
    $now   = time();
    $state = dash_read('throttle.json');
    foreach ($state as $k => $hits) {
        $state[$k] = array_values(array_filter((array) $hits, static function ($t) use ($now): bool {
            return $now - (int) $t < 3600;
        }));
        if ($state[$k] === []) {
            unset($state[$k]);
        }
    }
    $k    = hash('sha256', $key);
    $hits = array_filter($state[$k] ?? [], static function ($t) use ($now, $window): bool {
        return $now - (int) $t < $window;
    });
    $ok = count($hits) < $max;
    if ($ok) {
        $state[$k][] = $now;
    }
    dash_write('throttle.json', $state);
    return $ok;
}

function dash_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '');
}

/** Crée un lien à usage unique (1 h) pour définir le mot de passe ; renvoie le jeton en clair (seule son empreinte est gardée). */
function dash_token_create(string $mail): string
{
    $now    = time();
    $tokens = array_filter(dash_read('tokens.json'), static function ($t) use ($now, $mail): bool {
        return is_array($t) && (int) ($t['exp'] ?? 0) > $now && ($t['email'] ?? '') !== $mail;
    });
    $token = bin2hex(random_bytes(32));
    $tokens[hash('sha256', $token)] = ['email' => $mail, 'exp' => $now + DASH_TOKEN_TTL];
    dash_write('tokens.json', $tokens);
    return $token;
}

/** E-mail associé à un jeton encore valide, sinon null. */
function dash_token_mail(string $token): ?string
{
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
        return null;
    }
    $t = dash_read('tokens.json')[hash('sha256', $token)] ?? null;
    if (!is_array($t) || (int) ($t['exp'] ?? 0) <= time()) {
        return null;
    }
    $mail = (string) ($t['email'] ?? '');
    return isset(dash_accounts()[$mail]) ? $mail : null;
}

function dash_token_delete(string $token): void
{
    $tokens = dash_read('tokens.json');
    unset($tokens[hash('sha256', $token)]);
    dash_write('tokens.json', $tokens);
}

function dash_send_link(string $mail, string $url): bool
{
    $host = preg_replace('/^www\./', '', preg_replace('/[^a-z0-9.\-]/i', '', explode(':', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost'))[0]));
    $enc  = static function (string $s): string {
        return '=?UTF-8?B?' . base64_encode($s) . '?=';
    };
    $body = "Bonjour,\n\nVoici le lien pour créer (ou changer) votre mot de passe d'accès au tableau de bord :\n\n$url\n\n"
        . "Ce lien est valable une heure et ne sert qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\nArnaud Guilloux\n";
    $headers = implode("\r\n", [
        'From: ' . $enc('Arnaud Guilloux') . ' <no-reply@' . $host . '>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ]);
    return @mail($mail, $enc('Votre accès au tableau de bord'), $body, $headers);
}

/** En local (php -S), mail() n'existe pas : le lien est affiché à l'écran. Jamais en ligne. */
function dash_is_local(): bool
{
    $host = strtolower(explode(':', (string) ($_SERVER['HTTP_HOST'] ?? ''))[0]);
    return in_array($host, ['localhost', '127.0.0.1'], true) && in_array(dash_ip(), ['127.0.0.1', '::1'], true);
}

/* ---------- Données ---------- */

function dash_photo_file(int $a): ?string
{
    $f = DASH_STORE . '/photos/' . $a . '.jpg';
    return is_file($f) ? $f : null;
}

/** Lignes d'un jeu de données pour l'utilisateur : le coach voit tout, un athlète uniquement ses lignes. */
function dash_dataset(string $id, array $user, int $a): ?array
{
    $coach = $user['role'] === 'coach';
    if (!$coach) {
        $a = (int) $user['a'];
    }
    if (in_array($id, DASH_COACH, true)) {
        $p = dash_read('prefs.json');
        if (!$coach) {
            /* Un athlète ne voit ni les réglages ni les liens Claude du coach :
               seul son logo WhatsApp, qui ouvre une conversation avec le numéro du coach. */
            $wa = (string) (($p['coach'] ?? [])['wa'] ?? '');
            return ($id === 'prefs' && $wa !== '') ? [['id' => (string) $a, 'hidden' => false, 'wa' => $wa, 'cl' => '']] : [];
        }
        $rows = [];
        foreach ((array) ($p[$id === 'prefs' ? 'athletes' : $id] ?? []) as $key => $doc) {
            if (is_array($doc)) {
                $rows[] = ['id' => (string) $key] + $doc;
            }
        }
        return $rows;
    }
    $global = in_array($id, DASH_GLOBAL, true);
    if (!$global && !in_array($id, DASH_PER, true)) {
        return null;
    }
    if ($id === 'daily') {
        $rows = [];
        $fh = @fopen(DASH_STORE . '/daily.csv', 'rb');
        if ($fh) {
            $head = fgetcsv($fh, 0, ',', '"', '\\');
            while ($head && ($r = fgetcsv($fh, 0, ',', '"', '\\')) !== false) {
                if ((int) ($r[0] ?? 0) === $a && count($r) === count($head)) {
                    $rows[] = array_combine($head, $r);
                }
            }
            fclose($fh);
        }
        return $rows;
    }
    $rows = read_json_file(DASH_STORE . '/' . $id . '.json') ?? [];
    if (!$global || !$coach) {
        $rows = array_values(array_filter($rows, static function ($r) use ($a): bool {
            return is_array($r) && (int) ($r['a'] ?? 0) === $a;
        }));
    }
    if ($id === 'athletes') {
        foreach ($rows as $i => $r) {
            $rows[$i]['photo'] = dash_photo_file((int) ($r['a'] ?? 0)) !== null ? 'dashboard.php?photo=' . (int) $r['a'] : '';
        }
    }
    return $rows;
}

/** Enregistre un réglage du coach. $op : set | delete | add. Renvoie false si le chemin ou les valeurs sont refusés. */
function dash_save(string $op, string $path, array $data): bool
{
    $str = static function ($v, int $max): string {
        /* coupe à $max caractères (UTF-8) sans dépendre de l'extension mbstring */
        return preg_match('/^.{0,' . $max . '}/us', trim(is_scalar($v) ? (string) $v : ''), $m) ? $m[0] : '';
    };
    $p = dash_read('prefs.json');
    if (preg_match('#^data/coach/athletes/(\d{1,12})$#', $path, $m) && $op === 'set') {
        $p['athletes'][$m[1]] = ['hidden' => !empty($data['hidden']), 'wa' => $str($data['wa'] ?? '', 200), 'cl' => $str($data['cl'] ?? '', 300)];
    } elseif (preg_match('#^data/coach/merges/([\w-]{1,40})$#', $path, $m)) {
        if ($op === 'delete') {
            unset($p['merges'][$m[1]]);
        } elseif ($op === 'set') {
            $doc = ['decision' => ($data['decision'] ?? '') === 'merge' ? 'merge' : 'split'];
            if ($doc['decision'] === 'merge') {
                $doc['name'] = $str($data['name'] ?? '', 160);
                $doc['tp']   = $str($data['tp'] ?? '', 40);
                $doc['dists'] = [];
                foreach ((array) ($data['dists'] ?? []) as $eid => $dist) {
                    if (preg_match('/^[\w-]{1,40}$/', (string) $eid)) {
                        $doc['dists'][(string) $eid] = $str($dist, 40);
                    }
                }
            }
            $p['merges'][$m[1]] = $doc;
        } else {
            return false;
        }
    } elseif ($path === 'data/coach/dates' && $op === 'add') {
        $date = $str($data['date'] ?? '', 10);
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $str($data['label'] ?? '', 160) === '') {
            return false;
        }
        $p['dates'][bin2hex(random_bytes(6))] = ['date' => $date, 'label' => $str($data['label'], 160), 'a' => preg_replace('/\D/', '', $str($data['a'] ?? '', 12))];
    } elseif (preg_match('#^data/coach/dates/([a-f0-9]{12})$#', $path, $m) && $op === 'delete') {
        unset($p['dates'][$m[1]]);
    } else {
        return false;
    }
    return dash_write('prefs.json', $p);
}

/** Date de la dernière collecte reçue (fichier athletes.json), pour l'afficher dans le menu. */
function dash_updated(): ?int
{
    $f = DASH_STORE . '/athletes.json';
    return is_file($f) ? (int) filemtime($f) : null;
}
