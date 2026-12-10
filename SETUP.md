# StreamForge + Supabase: setup

Why not the claude.ai link? Pages hosted there cannot call other websites, so Supabase cannot work in them.
Host `StreamForge_Supabase.html` on any static host instead (steps 5 and 6).

## 1. Create the project
supabase.com > New project. Save the database password somewhere safe.

## 2. Create your admin user and run the SQL
Authentication > Users > Add user > Create new user. Enter your email and a password, and tick **Auto Confirm User**.

Open `setup.sql` in this folder and make sure the email on its final line matches the admin user you created. Then open **SQL Editor > New query**, paste the complete SQL file, and run it.

If you already ran an earlier version of `setup.sql`, do not rerun the full file (the table and policy creation statements are one-time setup). Run these permission updates by themselves in SQL Editor:

    grant select on public.profiles to authenticated;
    grant select, insert, update, delete on public.kv to authenticated;
    grant insert on public.kv to anon;
    grant select, insert, update, delete on public.profiles, public.kv to service_role;

## 3. Turn off open sign-ups
Authentication > Sign In / Providers > Email > switch **Allow new users to sign up** OFF.
(People get access through "Create an account" requests, which an admin approves.)

## 4. Deploy the admin function
Install the CLI (`npm i -g supabase`), then from this folder:

    supabase login
    supabase link --project-ref YOUR_PROJECT_REF
    supabase functions deploy admin-user

(Project ref = the part before .supabase.co in your project URL.)

## 5. Configure the browser app
Project Settings > API. Open `supabase-config.js` and set your project URL and **anon/public** key:

    url: 'https://YOUR_PROJECT_REF.supabase.co',
    anonKey: 'YOUR_ANON_PUBLIC_KEY'

The project reference is the part before `.supabase.co` in your project URL. This file is loaded by the browser and its values are public. Use the anon/publishable key only; never put the `service_role` key in this file.

## 6. Host the app files
Upload both `StreamForge_Supabase.html` and `supabase-config.js` to the same folder on Netlify, Vercel, Cloudflare Pages or GitHub Pages. Rename the HTML to `index.html` if the host asks.

## 7. Allow the reset link to come back to your site
Authentication > URL Configuration:
- Site URL: your hosted address, e.g. https://streamforge.netlify.app
- Redirect URLs: add the same address.

## 8. Email delivery (important)
Supabase's built-in email is limited to a few messages per hour. Before real use, add your own SMTP
under Project Settings > Authentication > SMTP Settings (Resend, Brevo, SendGrid, etc.).

## How it works now
- **Login:** Supabase Auth, email + password.
- **Forgot password:** Supabase emails a reset link. It opens the page on a "New password" screen.
- **Admin panel:** Add person, Reset password (you type the password) and Delete go through the `admin-user` function. Only admins can use it.
- **Create an account:** stores a request that admins see in the panel. Approving it lets the admin set that person's password.
- **Flows, comments and tasks:** stored in the `kv` table with realtime updates.
- Data from the old claude.ai version does not carry over automatically.
