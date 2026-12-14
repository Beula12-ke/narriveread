# Narriva Read: status and gaps

## Done (working in the code)

- Public marketplace: Home, Explore, Authors, Pricing, Contact, landing animation, sample catalog (clearly labelled as reference data).
- Accounts: email sign-in and sign-up, password reset, Google sign-in, profile (name, avatar URL, preferred voice), automatic profile creation.
- Roles: admin, contributor, member (via `has_role` and `is_active_member`), suspension that cuts access everywhere.
- Member library: members-only, search, ebook/audiobook filters, personal reading lists, AI "Find me something".
- Audiobooks: MP3/M4A chapters, player (15s skip, 0.75x to 2x speed, sleep timer, resume, lock-screen controls).
- Contributor studio: drafts, covers, categories, copyright confirmation, submit for review, admin approval.
- Admin dashboard: reports, users, roles and audit history, subscription plans, manual memberships, homepage featuring, contributor requests, bulk upload (PDF/EPUB up to 1 GB, duplicate detection, resumable), storage meter.

## Not built yet / needs work

1. **Payments**: no checkout, receipts, renewals or revenue reports (deferred; admin can grant memberships by hand). Payments tab and revenue report are placeholders.
2. **Subscription plans**: none created yet. Create them in Admin > Plans, otherwise there is nothing to grant or sell.
3. **Library is members-only**: until plans can be bought, only admins and manually granted members can open books.
4. **In-browser EPUB/PDF reader**: ebooks open as a file; themes, font size, bookmarks, highlights, notes and search are not built.
5. **Text-to-speech**: the homepage describes upload, convert and narrate, but narration is not built. Audiobooks are uploaded as ready-made MP3/M4A files.
6. **Per-book pricing and author royalties (70/30, M-Pesa payouts)**: shown as copy only, not implemented. The Pricing page and the home page show reference plans.
7. **Accounts**: profile photo upload (avatar is a URL only), reading history, bookmarks inside audio, author following.
8. **Discovery**: ratings and reviews, popular and new lists driven by real data (Trending and Newly Published still use sample titles).
9. **Copyright complaint process**, analytics, email notifications.
10. **Sample catalog on the public pages** is demo data; "2 audiobooks" per category is fixed text.
11. **Book storage is cPanel**: a separate PHP host must be set up and its two secrets added.
12. **Verified**: `npm install`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` all pass on a clean install (lint has fast-refresh warnings only). Commit `package-lock.json` so installs are reproducible. Homepage videos are still placeholders until the four files in `public/videos/` are added.
