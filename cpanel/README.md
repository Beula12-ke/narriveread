# cPanel book storage — setup checklist

Files are uploaded straight from the admin's browser to your cPanel server in 4 MB pieces.
The website never holds FTP or cPanel passwords: it only signs short-lived upload/read passes
with a shared signing secret, which these PHP scripts verify.

## 1. Check the hosting (cPanel → "Select PHP Version" / "MultiPHP Manager")

- PHP 8.0 or newer.
- `post_max_size` at least **8M**, `max_execution_time` at least **120**.
- SSL certificate active on the domain/subdomain (AutoSSL). HTTPS is required.

## 2. Create folders (cPanel → File Manager), all OUTSIDE `public_html`

- `/home/YOUR_USER/library_files` — permissions 750
- `/home/YOUR_USER/library_private` — permissions 700

## 3. Upload the scripts

- `library_private/config.sample.php` → save as `/home/YOUR_USER/library_private/config.php` (permissions 600) and fill it in.
- `public_html/library-api/*` (including `.htaccess`) → `/home/YOUR_USER/public_html/library-api/`
  (or the document root of a subdomain such as `files.yourdomain.com`; then adjust the
  `dirname(__DIR__, 2)` path in `common.php` so it points at `library_private`).

## 4. Test

Open `https://YOUR_DOMAIN/library-api/upload.php?action=status` — it must reply
`{"error":"Missing token"}`. Anything else (blank page, 500, download) means PHP or the config path needs fixing.

## 5. Connect the website (two secrets)

- `CPANEL_LIBRARY_URL` — e.g. `https://YOUR_DOMAIN/library-api`
- `CPANEL_SIGNING_SECRET` — a long random value; the identical value goes in `config.php`.

## Capacity

32.77 GB / 10,000 books ≈ 3.3 MB per book on average. Large scanned PDFs often exceed this,
so check the total size of your collection first. Also check your host's inode (file count) limit and backups.

## Update: audiobooks (re-upload these three files)

Audiobook chapters (MP3 / M4A) use the same scripts. If you already deployed the scripts, replace
`common.php`, `upload.php` and `download.php` in `public_html/library-api/` with the new versions.
Chapters are stored under `library_files/audio/…`. For long chapters, keep `max_execution_time`
high enough (or unlimited for downloads) so listeners can stream a full chapter.
