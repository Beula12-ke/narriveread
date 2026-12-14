<?php
declare(strict_types=1);

$config = require dirname(__DIR__, 2) . '/library_private/config.php';
if (!is_array($config) || strlen($config['secret'] ?? '') < 32) { http_response_code(500); exit; }

function json_out(int $code, array $body): void {
    http_response_code($code);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($body);
    exit;
}

function b64url_encode(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64url_decode(string $s): string|false { return base64_decode(strtr($s, '-_', '+/'), true); }

function sign_token(array $payload, string $secret): string {
    $part = b64url_encode(json_encode($payload, JSON_UNESCAPED_SLASHES));
    return $part . '.' . b64url_encode(hash_hmac('sha256', $part, $secret, true));
}

function verify_token(string $token, string $secret, string $act): array {
    $bits = explode('.', $token);
    if (count($bits) !== 2) json_out(401, ['error' => 'Invalid token']);
    [$part, $sig] = $bits;
    $expected = b64url_encode(hash_hmac('sha256', $part, $secret, true));
    if (!hash_equals($expected, $sig)) json_out(401, ['error' => 'Invalid token']);
    $p = json_decode((string) b64url_decode($part), true);
    if (!is_array($p) || ($p['act'] ?? '') !== $act || ($p['exp'] ?? 0) < time()) json_out(401, ['error' => 'Token expired']);
    // Ebooks: ab/<book-id>.pdf|epub — audiobook chapters: audio/ab/<book-id>/<chapter-id>.mp3|m4a
    if (!preg_match('#^(?:[a-f0-9]{2}/[a-f0-9-]{36}\.(?:pdf|epub)|audio/[a-f0-9]{2}/[a-f0-9-]{36}/[a-f0-9-]{36}\.(?:mp3|m4a))$#', (string) ($p['path'] ?? ''))) json_out(400, ['error' => 'Bad path']);
    if (!in_array($p['fmt'] ?? '', ['pdf', 'epub', 'mp3', 'm4a'], true)) json_out(400, ['error' => 'Bad format']);
    return $p;
}

function cors(array $config): void {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        if (!in_array($origin, $config['allowed_origins'], true)) json_out(403, ['error' => 'Origin not allowed']);
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        header('Access-Control-Max-Age: 600');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}
