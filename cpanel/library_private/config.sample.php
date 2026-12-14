<?php
// Copy to /home/YOUR_CPANEL_USER/library_private/config.php (OUTSIDE public_html).
// Permissions: 600. Never commit the real file.
return [
    // Same long random value saved as CPANEL_SIGNING_SECRET in the website's secret settings.
    'secret' => 'REPLACE_WITH_THE_SAME_SIGNING_SECRET',
    // Folder OUTSIDE public_html where book files live. Must exist, permissions 750.
    'storage_root' => '/home/YOUR_CPANEL_USER/library_files',
    // Exact website addresses allowed to upload (no trailing slash).
    'allowed_origins' => [
        'https://YOUR-VERCEL-OR-CUSTOM-DOMAIN',  // e.g. https://narrivaread.com
    ],
];
