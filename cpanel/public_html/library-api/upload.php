<?php
declare(strict_types=1);
require __DIR__ . '/common.php';
cors($config);

$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if (!str_starts_with($auth, 'Bearer ')) json_out(401, ['error' => 'Missing token']);
$t = verify_token(substr($auth, 7), $config['secret'], 'upload');

$root = rtrim($config['storage_root'], '/');
$bid = (string) $t['bid'];
if (!preg_match('/^[a-f0-9-]{36}$/', $bid)) json_out(400, ['error' => 'Bad id']);
$partDir = "$root/.partial/$bid";
$final = "$root/{$t['path']}";
$size = (int) $t['size']; $cs = (int) $t['cs']; $chunks = (int) $t['chunks'];

function receipt(array $t, string $secret): void {
    json_out(200, ['receipt' => sign_token(['act' => 'receipt', 'bid' => $t['bid'], 'path' => $t['path'], 'size' => (int) $t['size'], 'sha' => $t['sha'], 'ts' => time()], $secret)]);
}

$action = $_GET['action'] ?? '';
if ($action === 'status') {
    if (is_file($final)) json_out(200, ['received' => range(0, $chunks - 1)]);
    $got = [];
    foreach (glob("$partDir/*.part") ?: [] as $f) $got[] = (int) basename($f, '.part');
    json_out(200, ['received' => $got]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(405, ['error' => 'Method not allowed']);

if ($action === 'chunk') {
    $i = filter_var($_GET['index'] ?? '', FILTER_VALIDATE_INT);
    if ($i === false || $i < 0 || $i >= $chunks) json_out(400, ['error' => 'Bad chunk index']);
    $expect = min($cs, $size - $i * $cs);
    if (!is_dir($partDir) && !mkdir($partDir, 0750, true)) json_out(500, ['error' => 'Cannot create upload folder']);
    $tmp = "$partDir/$i.tmp";
    $in = fopen('php://input', 'rb'); $out = $in === false ? false : fopen($tmp, 'wb');
    if ($in === false || $out === false) json_out(500, ['error' => 'Cannot store chunk']);
    $n = stream_copy_to_stream($in, $out, $expect + 1);
    fclose($in); fclose($out);
    if ($n !== $expect) { @unlink($tmp); json_out(400, ['error' => "Chunk size mismatch ($n of $expect)"]); }
    rename($tmp, "$partDir/$i.part");
    json_out(200, ['ok' => true]);
}

if ($action === 'finalize') {
    if (is_file($final) && hash_file('sha256', $final) === $t['sha']) receipt($t, $config['secret']);
    for ($i = 0; $i < $chunks; $i++) if (!is_file("$partDir/$i.part")) json_out(409, ['error' => "Missing chunk $i"]);
    $assembling = "$partDir/assembled.tmp";
    $out = fopen($assembling, 'wb');
    if ($out === false) json_out(500, ['error' => 'Cannot assemble file']);
    for ($i = 0; $i < $chunks; $i++) { $in = fopen("$partDir/$i.part", 'rb'); if ($in === false) json_out(500, ['error' => 'Cannot read chunk']); stream_copy_to_stream($in, $out); fclose($in); }
    fclose($out);
    if (filesize($assembling) !== $size || hash_file('sha256', $assembling) !== $t['sha']) {
        array_map('unlink', glob("$partDir/*") ?: []);
        json_out(422, ['error' => 'File check failed; please retry the upload']);
    }
    $head = (string) file_get_contents($assembling, false, null, 0, 64);
    $okType = match ($t['fmt']) {
        'pdf' => str_starts_with($head, '%PDF-'),
        'epub' => str_starts_with($head, "PK\x03\x04") && str_contains($head, 'mimetypeapplication/epub+zip'),
        'mp3' => str_starts_with($head, 'ID3') || (strlen($head) > 1 && ord($head[0]) === 0xFF && (ord($head[1]) & 0xE0) === 0xE0),
        'm4a' => substr($head, 4, 4) === 'ftyp',
        default => false,
    };
    if (!$okType) { array_map('unlink', glob("$partDir/*") ?: []); json_out(422, ['error' => 'File type check failed']); }
    $dir = dirname($final);
    if (!is_dir($dir) && !mkdir($dir, 0750, true)) json_out(500, ['error' => 'Cannot create book folder']);
    rename($assembling, $final);
    chmod($final, 0640);
    array_map('unlink', glob("$partDir/*") ?: []);
    @rmdir($partDir);
    receipt($t, $config['secret']);
}

json_out(400, ['error' => 'Unknown action']);
