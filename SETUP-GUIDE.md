# Narriva Read: setup guide

Everything you need to get the site running, in order. Allow about an hour the first time.

You have two files:

- **narrivaread-app.zip**: the website code (unzip it, open the folder in VS Code).
- **narrivaread_database.sql**: the database (kept separate; you paste it into Supabase).

You will use four free-to-start services: **Supabase** (accounts and database), **Vercel** (hosts the website), **GitHub** (connects the code to Vercel) and your **cPanel hosting** (stores the book and audio files). You also need **Node.js 22 or newer** on your computer (nodejs.org).

---

## Step 1. Create the database (Supabase)

1. Go to supabase.com, sign in, and click **New project**. Pick a region close to your readers and save the database password somewhere safe.
2. When the project is ready, open **SQL Editor > New query**.
3. Open `narrivaread_database.sql` in VS Code, copy everything, paste it into the editor and click **Run**. Run it **once**. It should finish with "Success".
4. Check it worked: open **Table Editor**. You should see 13 tables (books, profiles, memberships, and so on).
5. Open **Project Settings > API** and keep this page open. You need the **Project URL**, the **publishable (anon) key** and the **service_role key**.

## Step 2. Sign-in settings (Supabase)

1. **Authentication > Providers:** Email is on by default. Leave it on. To offer "Continue with Google", turn Google on and paste in a Google OAuth client ID and secret (made in Google Cloud Console).
2. **Authentication > URL Configuration:**
   - Site URL: your live address (for now `http://localhost:3000`; change it after you deploy).
   - Redirect URLs, add all four (swap in your real domain after deploying):
     - `http://localhost:3000/auth`
     - `http://localhost:3000/reset-password`
     - `https://YOUR-DOMAIN/auth`
     - `https://YOUR-DOMAIN/reset-password`
3. Sign-up and reset emails: Supabase's built-in email sender allows only a few emails an hour. Before real readers sign up, set up your own sender under **Authentication > Emails > SMTP Settings**.

## Step 3. Run the website on your computer

1. Unzip `narrivaread-app.zip` and open the `narrivaread` folder in VS Code.
2. Make a copy of `.env.example` named `.env.local` and fill in these values:
   - `VITE_SUPABASE_URL` and `SUPABASE_URL`: the Project URL from Step 1.
   - `VITE_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_PUBLISHABLE_KEY`: the publishable (anon) key.
   - `SUPABASE_SERVICE_ROLE_KEY`: the service_role key. **Secret. Never share it or put "VITE\_" in front of it.**
   - `CPANEL_LIBRARY_URL` and `CPANEL_SIGNING_SECRET`: from Step 5 (you can leave them for now; only book uploads need them).
   - `AI_API_KEY`: optional. Fill it in later if you want the "Find me something" box to work.
3. In the VS Code terminal run:
   ```
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000`. You should see the homepage.

## Step 4. Add the homepage videos

Save four video files into the `public/videos` folder with exactly these names:
`narriva-intro.mp4`, `narriva-intro.webm`, `narriva-brand-loop.mp4`, `narriva-brand-loop.webm`.
Without them the site works but the two videos don't play.

## Step 5. Book file storage (your cPanel hosting)

Book PDFs, EPUBs and audio files are stored on your cPanel hosting, not in Supabase. The full checklist is in the `cpanel` folder (`cpanel/README.md`). Summary:

1. In cPanel, check PHP is 8.0 or newer and HTTPS (SSL) is active.
2. In File Manager create two folders **outside** `public_html`: `library_files` (permissions 750) and `library_private` (permissions 700).
3. Upload `cpanel/library_private/config.sample.php` into `library_private` and rename it `config.php`. Fill it in: a long random secret, your storage folder path, and your website address under `allowed_origins`.
4. Upload everything in `cpanel/public_html/library-api/` into `public_html/library-api/`.
5. Test: visit `https://YOUR-DOMAIN/library-api/upload.php?action=status`. It must say `{"error":"Missing token"}`.
6. Put the same secret in `CPANEL_SIGNING_SECRET`, and `https://YOUR-DOMAIN/library-api` in `CPANEL_LIBRARY_URL`.

## Step 6. Put the code on GitHub

Create a new private repository on github.com, then in the project folder run:

```
git init
git add .
git commit -m "Narriva Read"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

(`.env.local` is ignored by git on purpose, so your secrets are not uploaded.)

## Step 7. Deploy on Vercel

1. Go to vercel.com, sign in with GitHub, click **Add New > Project** and import your repository.
2. Build settings: Framework Preset **Other**, Build Command `npm run build`. Leave Output Directory empty.
3. Under **Settings > General**, set Node.js Version to **22.x**.
4. Under **Settings > Environment Variables** add every value from your `.env.local` (same names).
5. Click **Deploy**. When it finishes, open the address Vercel gives you.
6. To use your own domain: **Settings > Domains > Add**, and follow the DNS steps.
7. Go back to Supabase **URL Configuration** and put your real address in the Site URL and redirect URLs (Step 2). Also put it in `allowed_origins` in cPanel (Step 5).

## Step 8. First sign-in and quick test

1. Open your site, go to the sign-in page and sign in as `adminhere3@gmail.com`. The starting password is written in section 3 of `narrivaread_database.sql`.
2. **Change the password straight away** with "Forgot password?" and pick a long random one. Do not share the SQL file.
3. Check these:
   - The Admin dashboard opens (Reports, Users, Admins, Plans, Homepage, Payments).
   - Admin > Plans: create a plan, for example "Monthly".
   - Studio > New ebook: upload a small PDF (needs Step 5), submit it, approve it under Books, uploads & approvals.
   - The Library shows the approved book and it opens.
   - Sign up a second test account in a private window and confirm it sees "Members only" until you grant it a membership in Admin > Users.

## If something goes wrong

| What you see                         | Likely cause                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Page says Supabase isn't configured  | An environment variable is missing or misspelled. Restart `npm run dev` after editing `.env.local`.                        |
| Signed in but no admin buttons       | The SQL didn't finish, or the account was made another way. Run the "make admin" query in section 3 of the SQL file.       |
| Sign-up or reset email never arrives | Supabase's built-in email limit. Set up SMTP (Step 2) and check spam.                                                      |
| Google button errors                 | Google isn't enabled in Supabase, or the redirect URL isn't listed.                                                        |
| Uploads fail                         | cPanel test URL (Step 5) doesn't return `Missing token`, secrets differ, or your domain is missing from `allowed_origins`. |
| Videos don't play                    | The four files aren't in `public/videos` with the exact names.                                                             |
| Build fails on Vercel                | Copy the error text and send it to me.                                                                                     |

## What is and isn't included

- Included: the full site as it exists today (public pages, accounts, library, audiobook player, studio, admin dashboard) and the full database.
- Not included: your old data (accounts, books, plans) and payments. See `roadmap.md` for everything still to build.
