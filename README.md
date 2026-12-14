# Narriva Read

African ebook and audiobook library: public marketplace, member library with audio player, contributor studio, and admin dashboard.

**Stack:** React 19 + TanStack Start (SSR) + Tailwind 4, Supabase (auth, database, cover storage), Vercel (hosting), cPanel (book and audio files).

## 1. Database (Supabase)

1. Create a Supabase project.
2. Open **SQL Editor**, paste the whole `narrivaread_database.sql` file (delivered separately from this zip) and run it once.
3. The SQL file creates the first admin account: `adminhere3@gmail.com` (the starting password is written in section 3 of the SQL file). Sign in, then immediately set a strong password with "Forgot password?" and don't share the SQL file.
4. **Authentication > Providers:** keep Email on. Turn on Google if you want "Continue with Google" (needs a Google OAuth client ID and secret).
5. **Authentication > URL Configuration:** set the Site URL to your live address and add these redirect URLs:
   `https://YOUR-DOMAIN/auth`, `https://YOUR-DOMAIN/reset-password`, `http://localhost:3000/auth`, `http://localhost:3000/reset-password`.

## 2. Book file storage (cPanel)

Follow `cpanel/README.md`. In `config.php`, list your site's address under `allowed_origins`.

## 3. Environment variables

Copy `.env.example` to `.env.local` for local work. On Vercel add the same names under **Settings > Environment Variables**.
`SUPABASE_SERVICE_ROLE_KEY` and `CPANEL_SIGNING_SECRET` are secrets: never prefix them with `VITE_`.

## 4. Homepage videos

Follow `public/videos/README.txt` to add the four video files (they are not in this zip).

## 5. Run locally

```sh
npm install
npm run dev
```

## 6. Deploy on Vercel

Push this folder to GitHub, import the repository in Vercel (framework preset: Other, build command `npm run build`), add the environment variables, deploy.

## Optional AI recommendations

Set `AI_API_KEY` (and optionally `AI_BASE_URL`, `AI_MODEL`) for any OpenAI-compatible service. Without a key, the "Find me something" box shows a friendly "not connected yet" message.

See `roadmap.md` for what is finished and what still needs building.
