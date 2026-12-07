<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
require_once __DIR__ . '/lib_dash.php';

/*
 * Réception des fichiers de la collecte TrainingPeaks (script collect.py, option --push).
 * Un fichier par requête POST : champ « name » (nom attendu) et fichier « f ».
 * Autorisé par l'en-tête X-Dash-Token, dont seule l'empreinte SHA-256 est connue du site (data/dash.config.php).
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$fail = static function (int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg]);
    exit;
};

$config = is_file(DATA_DIR . '/dash.config.php') ? (require DATA_DIR . '/dash.config.php') : [];
$hash   = is_array($config) ? (string) ($config['push_hash'] ?? '') : '';
$token  = (string) ($_SERVER['HTTP_X_DASH_TOKEN'] ?? '');
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !preg_match('/^[a-f0-9]{64}$/', $hash) || $token === '' || !hash_equals($hash, hash('sha256', $token))) {
    $fail(403, 'refusé');
}

/* Mise à jour demandée depuis le bouton du coach : l'ordinateur de la collecte (poll_refresh.py) demande s'il y a
   une demande en attente (poll), signale qu'il commence (start) puis qu'il a fini (done, avec l'erreur éventuelle). */
$action = (string) ($_POST['action'] ?? '');
if ($action !== '') {
    $r = dash_read('refresh.json');
    $now = time();
    if ($action === 'poll') {
        $req = (int) ($r['req'] ?? 0);
        echo json_encode(['ok' => true, 'pending' => $req > 0 && $req > (int) ($r['start'] ?? 0), 'req' => $req]);
        exit;
    }
    if ($action === 'start') {
        $r['start'] = $now;
        $r['done'] = 0;
        $r['error'] = '';
    } elseif ($action === 'done') {
        $r['done'] = $now;
        $r['error'] = preg_match('/^.{0,300}/us', (string) ($_POST['error'] ?? ''), $m) ? $m[0] : '';
    } else {
        $fail(400, 'action inconnue');
    }
    echo json_encode(['ok' => dash_write('refresh.json', $r)]);
    exit;
}

$name = (string) ($_POST['name'] ?? '');
$file = $_FILES['f'] ?? null;
if (!is_array($file) || ($file['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file((string) $file['tmp_name'])) {
    $fail(400, 'fichier manquant');
}
if ((int) $file['size'] > 12 * 1024 * 1024) {
    $fail(413, 'fichier trop gros');
}

$json = ['athletes', 'days', 'alerts', 'events', 'confidence', 'profile', 'trends', 'intensity', 'weeks', 'records', 'accounts'];
dash_dirs();
if (preg_match('/^(' . implode('|', $json) . ')\.json$/', $name)) {
    if (!is_array(json_decode((string) file_get_contents((string) $file['tmp_name']), true))) {
        $fail(400, 'JSON invalide');
    }
    $dest = DASH_STORE . '/' . $name;
} elseif ($name === 'prefs_seed.json') {
    /* Réglages de départ du coach (numéros WhatsApp, fusions) repris de la page d'origine :
       acceptés une seule fois, jamais par-dessus des réglages déjà enregistrés sur le site. */
    if (is_file(DASH_DIR . '/prefs.json')) {
        echo json_encode(['ok' => true, 'name' => $name, 'skipped' => true]);
        exit;
    }
    if (!is_array(json_decode((string) file_get_contents((string) $file['tmp_name']), true))) {
        $fail(400, 'JSON invalide');
    }
    $dest = DASH_DIR . '/prefs.json';
} elseif ($name === 'prefs_patch.json') {
    /* Compléments du coach envoyés par la collecte : son numéro WhatsApp (pour les athlètes) et les liens
       des conversations Claude. Fusionnés champ par champ, sans toucher au reste des réglages. */
    $in = json_decode((string) file_get_contents((string) $file['tmp_name']), true);
    if (!is_array($in)) {
        $fail(400, 'JSON invalide');
    }
    $p = dash_read('prefs.json');
    $wa = preg_replace('/[^\d+]/', '', (string) (($in['coach'] ?? [])['wa'] ?? ''));
    if ($wa !== '') {
        $p['coach']['wa'] = $wa;
    }
    $n = 0;
    foreach ((array) ($in['cl'] ?? []) as $aid => $url) {
        $url = trim((string) $url);
        if (preg_match('/^\d{1,12}$/', (string) $aid) && ($url === '' || preg_match('#^https://claude\.ai/\S{1,280}$#', $url))) {
            $p['athletes'][(string) $aid] = ($p['athletes'][(string) $aid] ?? ['hidden' => false, 'wa' => '']);
            $p['athletes'][(string) $aid]['cl'] = $url;
            $n++;
        }
    }
    if (!dash_write('prefs.json', $p)) {
        $fail(500, 'écriture impossible');
    }
    echo json_encode(['ok' => true, 'name' => $name, 'links' => $n]);
    exit;
} elseif ($name === 'daily.csv') {
    $dest = DASH_STORE . '/daily.csv';
} elseif (preg_match('/^photo_(\d{1,12})\.jpg$/', $name, $m)) {
    $info = @getimagesize((string) $file['tmp_name']);
    if (!$info || $info[2] !== IMAGETYPE_JPEG) {
        $fail(400, 'image invalide');
    }
    $dest = DASH_STORE . '/photos/' . $m[1] . '.jpg';
} else {
    $fail(400, 'nom refusé');
}

$tmp = $dest . '.tmp';
if (!move_uploaded_file((string) $file['tmp_name'], $tmp) || !rename($tmp, $dest)) {
    $fail(500, 'écriture impossible');
}
echo json_encode(['ok' => true, 'name' => $name, 'bytes' => (int) $file['size']]);
