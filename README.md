# Harbor

A small, private messaging app: email sign-up with verification, usernames, display names, profile photos, dark mode, unread markers, GIFs, and real-time one-to-one messaging.

Built with **Next.js** (App Router) and **Supabase** (auth, database, storage, realtime). Both have free tiers that comfortably cover a personal project — you won't need a credit card to get this live.

---

## What you'll set up

1. A **Supabase** project — your database, logins, and photo storage.
2. A **Vercel** deploy — hosts the website.

Total time: about 10 minutes. You'll copy two keys and run one SQL file. That's the whole "backend."

---

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. **New project** → give it a name and a database password (save the password somewhere).
3. Wait ~2 minutes for it to finish provisioning.

## 2. Set up the database

1. In your project, open **SQL Editor** (left sidebar).
2. Open the file [`supabase-schema.sql`](./supabase-schema.sql) from this project, copy all of it, paste it in, and click **Run**.

That creates the profiles and messages tables, the security rules, the avatar storage bucket, and turns on real-time delivery. It's safe to re-run if you ever need to.

> **Upgrading an existing Harbor database?** Re-run the same file. It adds the
> `display_name` column to `profiles`, the `conversation_reads` table, and the
> GIF columns on `messages` without touching your existing rows — everyone
> keeps going by their username until they set a display name, every thread
> starts out marked read, and existing messages are all `kind = 'text'`.

## 3. Get your API keys

1. In Supabase, open **Project Settings → API Keys** (or **Data API**).
2. Copy two values:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`)
   - **anon public** key
3. In this project, copy `.env.local.example` to `.env.local` and paste them in:

   ```bash
   cp .env.local.example .env.local
   ```

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcdxyz.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```

The anon key is safe to expose in the browser — the database security rules (set up in step 2) are what protect your data.

## 4. Turn on email confirmation

1. In Supabase, open **Authentication → Sign In / Providers → Email**.
2. Make sure **Confirm email** is enabled. (It's on by default.)

That's the email verification. Supabase sends the confirmation email for you.

> The built-in email service is rate-limited (a few messages per hour) — fine for testing. For real use, add your own SMTP under **Authentication → Emails → SMTP Settings** (Resend, Postmark, and SendGrid all have free tiers).

## 5. Run it locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Create an account, click the link in the confirmation email, pick a username and photo, and you're in. To test messaging, sign up a second account in a private window and search for the first user by username.

---

## 6. Deploy to Vercel (free)

1. Push this folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com), **Add New → Project**, and import the repo.
3. Under **Environment Variables**, add the same two values from your `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**. You'll get a URL like `https://harbor-yourname.vercel.app`.

### One required step after deploying

Tell Supabase about your live URL so confirmation links work:

1. Supabase → **Authentication → URL Configuration**.
2. Set **Site URL** to your Vercel URL (`https://harbor-yourname.vercel.app`).
3. Under **Redirect URLs**, add both of these:
   - `https://harbor-yourname.vercel.app/**`
   - `http://localhost:3000/**`

Save. Now email links resolve to your site both locally and in production.

---

## Display names

Alongside the `@username` people sign up with — which stays unique and is how
they're found — everyone can set an optional **display name**: a free-form
name, up to 40 characters, shown wherever they appear. Set it during
onboarding or later under **Profile → Display name**; clear the field to go
back to the username. Search matches either one.

Anything that shows a person leads with the display name and keeps the
`@username` underneath, so it's always clear who you're talking to. When
someone hasn't set one, the username is used on its own — nothing looks
half-filled.

## Dark mode

Harbor follows your operating system's light/dark setting out of the box, and
you can override it per device: the sun/moon button in the sidebar (and on the
landing and sign-in screens) flips between the two, and **Profile →
Appearance** offers the full Light / Dark / System choice.

The pick is stored in `localStorage` under `harbor-theme` and applied by a tiny
inline script in `app/layout.tsx` before the first paint, so a dark-mode
visitor never sees a white flash on load.

## In the thread

- **Messages send optimistically.** Your bubble appears the instant you hit
  Enter rather than after the round trip. If the insert fails it's marked
  *Not sent — retry* instead of vanishing, and the text is still there to
  resend — previously a failed send dropped the message with no indication.
- **Unread markers.** The sidebar bolds a conversation and shows a dot when
  the other person's latest message arrived after you last read the thread.
  Opening it marks it read; the position is stored per person in
  `conversation_reads`.
- **The search box is keyboard-driven.** ↑/↓ move through results, Enter opens
  the highlighted one, Escape clears.

## GIFs

The composer has a **GIF** button that opens a tray: what's trending until you
type, then search results. Picking one sends it immediately — a GIF is the whole
message rather than an attachment to your draft.

It needs a free Giphy key:

1. Make an app at [developers.giphy.com](https://developers.giphy.com) and copy
   the API key.
2. Put it in `.env.local` as `GIPHY_API_KEY` (and in your Vercel project's
   environment variables when you deploy).

Two deliberate choices worth knowing about:

- **The key is not `NEXT_PUBLIC_`.** Anything with that prefix is inlined into
  the JavaScript every visitor downloads, so the key would be there for the
  taking and Giphy rate-limits per key. Requests go through `/api/giphy`
  instead, which holds the key server-side and requires a signed-in session so
  the route can't be used as an open Giphy relay.
- **Without the key, the GIF button doesn't appear at all** — the server tells
  the composer whether Giphy is configured, so nobody is offered a button that
  can't work.

Results are rated `pg-13`; change `rating` in `app/api/giphy/route.ts` if you
want that stricter or looser. Giphy's terms require their attribution to stay
visible, which is the "Powered by GIPHY" line at the bottom of the tray.

## Making it yours

- **Rename the app:** change "Harbor" in `components/Wordmark.tsx` and the titles in `app/layout.tsx`. The mark (the little glyph) is inline SVG in the same file.
- **Change the colors:** the palette lives in `app/globals.css` as CSS variables — `:root` holds the light theme and `.dark` holds the dark one. Values are space-separated RGB channels (`27 29 24`) so Tailwind's opacity modifiers keep working. `tailwind.config.ts` just maps names like `bg-accent` onto those variables, so editing the two blocks in `globals.css` reskins the whole app. Use `accent-fg` for text sitting on an accent fill — it's white in light mode and near-black in dark, which is what keeps buttons readable in both.
- **Fonts:** loaded via the `<link>` in `app/layout.tsx` (Fraunces for headings, Hanken Grotesk for UI).

## How it works, briefly

- **Auth & verification** are handled by Supabase. The middleware (`middleware.ts`) keeps sessions fresh and guards `/app`.
- **Profiles** (`profiles` table) hold your username, optional display name, and avatar URL; photos live in the `avatars` storage bucket.
- **Messages** (`messages` table) are one row per message. Each conversation is just the messages between two people. Realtime pushes new messages to the other person instantly, and the sidebar folds each one into its list in place rather than re-reading your whole mailbox.
- **Read state** (`conversation_reads` table) is one row per pair of people, holding how far you've read. Unread is derived from it at render time, so it stays correct as you move between threads.
- **GIFs** are ordinary message rows with `kind = 'gif'`, holding the Giphy URL and its dimensions. Storing the size lets a bubble reserve the right space before the image loads, so a thread doesn't jump around while GIFs arrive. The row's `content` holds the GIF's title and becomes its alt text.
- **Security** is enforced in the database with Row Level Security: you can only read messages you're part of, and only post as yourself. Nothing sensitive is trusted to the browser.

## Free-tier notes

Supabase's free tier pauses a project after a week of no activity — just open the dashboard to wake it. It includes plenty of database rows, auth users, and storage for a personal app. Vercel's Hobby tier hosts the site free for non-commercial use.

## Troubleshooting

- **Confirmation link says it expired / lands on an error** — you skipped the Redirect URLs step above, or the Site URL doesn't match where you're browsing. Re-check step 6.
- **"That username is taken"** on your first sign-in but you're sure it's free — you may have a half-created account; usernames are unique across everyone.
- **Messages don't appear in real time** — re-run `supabase-schema.sql`; the realtime step at the bottom may not have applied.
- **Photos don't upload** — confirm the `avatars` bucket exists (Supabase → Storage) and that you ran the full SQL file, which adds the storage rules.
- **Saving a display name fails, or names never show** — your database predates the feature. Re-run `supabase-schema.sql`; it adds the `display_name` column.
- **The theme resets every reload** — the choice lives in `localStorage`, so a browser blocking site data (or a strict private-browsing mode) will fall back to following your system setting.
