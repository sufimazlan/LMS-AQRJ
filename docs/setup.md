# Setup: from this repository to a live site

You do these steps in your own accounts. Nobody else needs your passwords.

## 1. Supabase (database and sign-in)

1. Create a project at supabase.com. Region: **Southeast Asia (Singapore)**.
2. SQL Editor: paste and run each file in `supabase/migrations/`, oldest first.
   (Or with the CLI: `npx supabase link` then `npx supabase db push`.)
   Then run `supabase/seed.sql` once to load the draft syllabus. Never run anything from `demo/`.
3. Project Settings, API Keys: copy the **Project URL** and the **publishable key**.
   The publishable key is safe in the browser. Never use the secret key in this app's browser code.
4. Authentication, URL Configuration:
   - Site URL: your site address, for example `https://aqrj.example`
   - Redirect URLs: `https://<your-site>/masuk/selesai` and `http://localhost:5173/masuk/selesai`
     Authentication, Email Templates: in both **Magic Link** and **Confirm signup**, add the
     line `Kod anda: {{ .Token }}`. On an iPhone the link opens Safari instead of the
     installed app, so people type this code in the app.
     Supabase's own e-mail service is only for testing. Use Google sign-in for staff, or
     connect an SMTP service (Resend has a free plan) before students join.
5. Authentication, Providers, Google: follow Supabase's guide. In Google Cloud, the
   redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.

## 2. Cloudflare (hosting)

1. Workers & Pages, Create, import this GitHub repository.
2. Build command `npm run build`, deploy command `npx wrangler deploy`.
3. Build variables: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY` and
   `PUBLIC_VAPID_KEY` (next section). They are read at build time, so redeploy after
   changing them.
4. Check `https://<worker-address>/api/health` returns `{"ok":true,...}`.

### Phone notifications

The in-app list works without this. To make phones ring:

1. On any computer with this repository, run `npm run vapid` once. It prints a public
   and a private key. Keep the private one secret.
2. Worker, Settings, Build variables: `PUBLIC_VAPID_KEY` = the public key.
3. Worker, Settings, Variables and Secrets, add these as **secrets**:

   | Name                  | Value                                                               |
   | --------------------- | ------------------------------------------------------------------- |
   | `SUPABASE_URL`        | the project URL                                                     |
   | `SUPABASE_SECRET_KEY` | Supabase, API Keys, **secret key**. Only here, never in the browser |
   | `VAPID_PUBLIC_KEY`    | the public key again                                                |
   | `VAPID_PRIVATE_KEY`   | the private key                                                     |
   | `VAPID_SUBJECT`       | `mailto:` and an address you read                                   |

4. Redeploy. On each phone open **Lagi**, **Hidupkan notifikasi**. An iPhone must have
   the app on its home screen first (iOS 16.4 or newer).

`wrangler.jsonc` also runs a timer every 5 minutes. It sends tomorrow's bookings at 8 am,
late invoices at 9 am and the day's summary at 9 pm, Malaysian time.

## 3. Your domain

1. Buy the domain anywhere. Add it to Cloudflare (free plan) and change the
   nameservers at the registrar to the two Cloudflare gives you.
2. In the Worker: Settings, Domains & Routes, add the custom domain.
3. Update the Supabase Site URL and Redirect URLs to the new address.

## 4. Local development

Copy `.env.example` to `.env`, fill in the two values, run `npm run dev`.

## Replacing the logo or the ustazah photo

- Logo: `static/icons/logo.webp` (192 px, clear background) is shown in the page header.
  The app icons beside it are the same emblem on white: `icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png` (emblem inside the middle 60%) and `apple-touch-icon.png` (180 px).
- Ustazah photo: `static/images/ustazah.webp`, square, about 450 px. Her name and
  details are in `src/lib/content/site.ts`.
- Home page video: see `scripts/hero-video/README.md`.

## Adding lessons and videos

Until the admin screens are built, content is edited in the Supabase Table Editor.

- **A video:** upload it to YouTube as Unlisted. Copy the 11-character ID from its
  address (`youtu.be/<ID>`). In `lesson_media`, insert a row: the lesson's `id`,
  provider `youtube`, and the ID as `ref`.
- **A lesson or level:** add a row in `lessons` or `levels` and tick `published`.
  `plan` on a level decides who may open it: `percuma`, `asas` or `penuh`.
- **A quiz:** add rows in `quiz_questions`. `options` is a list such as
  `["Alif", "Ba", "Ta"]` and `correct_index` counts from 0. A lesson with a quiz
  is completed by scoring 80% or more.

The home page syllabus is separate: it comes from `src/lib/content/site.ts`.

## Making yourself the super admin

Sign in to the app once. Then in the SQL Editor run, with your own e-mail address:

```sql
insert into public.user_roles (account_id, role)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

Open the app again and it goes straight to **Urus**. From there:

1. **Lagi, Butiran perniagaan dan bank:** fill in the phone, bank and terms for AQRJ and
   for Servis Cuci Rumah. They are printed on every quotation and invoice.
2. **Lagi, Staf:** add ustazah's e-mail as Admin. She becomes staff at her first sign-in.

| Role        | Can do                                                              |
| ----------- | ------------------------------------------------------------------- |
| Super admin | Everything: check transactions, bank details, staff, change history |
| Admin       | Record money, scan receipts, quotations and invoices, announcements |
| Student     | Lessons, progress and own notifications. Sees nothing in Urus       |
