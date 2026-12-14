<?php
declare(strict_types=1);
require __DIR__ . '/common.php';

$t = verify_token((string) ($_GET['t'] ?? ''), $config['secret'], 'read');
$root = realpath($config['storage_root']);
$file = realpath($root . '/' . $t['path']);
if ($root === false || $file === false || !str_starts_with($file, $root . '/') || !is_file($file)) json_out(404, ['error' => 'Not found']);

$size = filesize($file);
$name = preg_replace('/[^\w\- .]+/', '', (string) $t['name']) ?: 'book';
$mime = ['pdf' => 'application/pdf', 'epub' => 'application/epub+zip', 'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4'][$t['fmt']] ?? 'application/octet-stream';
// The audio player loads chapters cross-origin, so allow the site to read them.
cors($config);
$start = 0; $end = $size - 1;

header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');
header('Accept-Ranges: bytes');
header('Content-Type: ' . $mime);
header('Content-Disposition: ' . (!empty($t['dl']) ? 'attachment' : 'inline') . '; filename="' . $name . '"');

if (preg_match('/^bytes=(\d*)-(\d*)$/', $_SERVER['HTTP_RANGE'] ?? '', $m)) {
    if ($m[1] === '' && $m[2] !== '') { $start = max(0, $size - (int) $m[2]); }
    else { $start = (int) $m[1]; if ($m[2] !== '') $end = min($end, (int) $m[2]); }
    if ($start > $end) { header("Content-Range: bytes */$size"); http_response_code(416); exit; }
    http_response_code(206);
    header("Content-Range: bytes $start-$end/$size");
}
header('Content-Length: ' . ($end - $start + 1));
while (ob_get_level()) ob_end_clean();
$fh = fopen($file, 'rb'); fseek($fh, $start);
$left = $end - $start + 1;
while ($left > 0 && !feof($fh)) { $buf = fread($fh, (int) min(1048576, $left)); if ($buf === false || $buf === '') break; echo $buf; flush(); $left -= strlen($buf); }
fclose($fh);
