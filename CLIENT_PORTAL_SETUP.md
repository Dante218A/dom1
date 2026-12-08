# Client portal — setup notes

The /cabinet route currently contains the approved client-portal UI preview only. Its visible project, messages, files and payment amounts are sample content and are not connected to a live customer database.

## Supabase project

The Supabase project for this site is:
- Project URL: https://cuauctrgpalmxuopywzj.supabase.co
- Project reference: cuauctrgpalmxuopywzj

The public publishable key is intentionally not committed to this repository. Configure these variables in Vercel (Production, Preview and Development as needed), then redeploy:

- `NEXT_PUBLIC_SUPABASE_URL` = `https://cuauctrgpalmxuopywzj.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the project's `sb_publishable_...` key from Supabase Connect / API Keys
- `NEXT_PUBLIC_SITE_URL` = the exact Production domain assigned to this Vercel project, including `https://` (do not assume the default `*.vercel.app` alias)

For local development, copy `.env.example` to `.env.local` and fill in the same values. Never commit `.env.local`. Never put an `sb_secret_...` key or database password in a `NEXT_PUBLIC_` variable or browser code.

**Important URL alignment:** the Vercel Production domain, `NEXT_PUBLIC_SITE_URL`, Supabase Authentication → URL Configuration → Site URL, and the allowed Redirect URLs must all use the same live production hostname. Add `https://YOUR-PRODUCTION-DOMAIN/auth/confirm` to Supabase Redirect URLs. The invite confirmation route now uses the incoming host as a safe fallback instead of redirecting to a hard-coded, potentially stale Vercel alias.

## Secure backend foundation

1. In the Supabase Dashboard, open SQL Editor and run `supabase/migrations/20261204_client_portal.sql`, then `supabase/migrations/202612041200_client_profiles_grants.sql`. Without the second file signed-in users cannot read their profile, and the admin sign-in fails with a "profile unavailable" error.
2. Keep the `client-project-files` storage bucket private.
3. In Authentication settings, disable public sign-ups and use email invitations only.
4. Do not invite real clients yet. The migration creates the data model and initial RLS policies, but these policies still need a production security review and test with separate client/staff accounts.
5. Create the first staff/admin profile only through a trusted server-side provisioning process. Never let a browser request choose its own role.
6. Complete the application integration: Supabase SSR cookie/session handling, server-side role checks for /admin, invite-only login, project membership enforcement, signed private file URLs, and staff-only management actions.

## Modules planned

- Project overview and progress
- Project stages and milestone dates
- Private document and visualization library
- Project comments
- Payment ledger and receipts
- Staff/admin workspace for clients, projects, stages, files and payments

## Important

The current /cabinet page is explicitly marked as a preview. Comment entry is local UI state only, file download controls are disabled, and payment values are illustrative. The Supabase project URL and publishable key have been supplied, but this alone does not activate authentication or connect the portal. Do not enter real client information until the application integration, RLS policies and private file delivery are implemented and tested.

## First administrator account

The application includes an invite-only sign-in at `/login` and a server-rendered protected entry at `/admin`. No public sign-up route exists.

To provision the first administrator safely:

1. In Supabase Dashboard, open Authentication → Users and use **Invite user** for the administrator's own email address. Complete the invitation and set a password using the Supabase email flow.
2. In SQL Editor, run the following statement after replacing the email and display name with the invited account's exact details:

```sql
insert into public.client_profiles (id, full_name, role)
select id, 'Studio Administrator', 'admin'
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (id) do update
set full_name = excluded.full_name,
    role = 'admin';
```

3. Sign in at `/login`. The account will reach `/admin` only if its profile role is `admin` or `staff`.

Run this SQL only for a trusted staff account from the Supabase SQL Editor. Never expose a database password or secret key in the browser, repository, or chat. Keep public sign-ups disabled.

The admin page is currently a protected entry/dashboard shell, not yet the complete client-management interface. Access tokens are stored in an HttpOnly, Secure-in-production, SameSite=Lax cookie and are not exposed to client JavaScript. This first iteration does not yet implement refresh-token rotation; users may need to sign in again when the access token expires. Before using real client data, complete security review of the existing RLS/storage policies and add automated tests for role isolation.

## Invitation email template

For the custom confirmation handler, configure the Supabase invite email template to link to the application with the token hash, for example:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite">Accept invitation</a>
```

Ensure the Supabase Site URL is the same production hostname as `NEXT_PUBLIC_SITE_URL`, and that the confirmation URL is allowed in Redirect URLs.

## Google sign-in

`/login` offers "Увійти через Google". The button opens `/auth/google`, which starts the Supabase OAuth flow with PKCE; Supabase returns to `/auth/callback`, which exchanges the code for a session and sets the same HttpOnly cookie as password sign-in.

Supabase configuration:

1. Authentication → Sign In / Providers → Google: enabled, with the Client ID and Client Secret from Google Cloud. In Google Cloud the authorized redirect URI is `https://cuauctrgpalmxuopywzj.supabase.co/auth/v1/callback`.
2. Authentication → URL Configuration → Redirect URLs: add `https://YOUR-PRODUCTION-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback` for local development).
3. Keep public sign-ups disabled. A Google account then signs in only when a user with the same email already exists (for example, one invited by the studio); Supabase links the Google identity to that user. Unknown Google accounts get a "no access" message.

Access is still decided by `client_profiles.role`: Google sign-in only proves who the user is.

## Visit counter and sign-in log

Run `supabase/migrations/202612081200_site_analytics.sql` in the SQL Editor. It creates `page_views` and `login_events`, lets visitors and signed-in users only insert rows, and adds `admin_visit_stats()` and `admin_login_stats()`, which only staff can call.

- Every page a visitor opens is recorded by `/api/track` with a random visitor id kept in the `dom1_vid` cookie. No names, emails or IP addresses are stored for anonymous visitors.
- Password, Google and invite sign-ins add a row to `login_events`.
- `/admin` shows visitors and page views for today, 7 days, 30 days and all time, the top pages, and each signed-in user's sign-in count, last sign-in and method.

## Client self sign-up

Anyone can now open a personal cabinet by signing in with Google. Run `supabase/migrations/202612081300_client_self_signup.sql`: a trigger gives every new auth user a `client` profile (staff and admin roles are still set by hand), existing users without a profile become clients, and clients get read access to their projects through the existing RLS policies.

Settings to change:

1. Supabase → Authentication → Sign In / Providers → turn on **Allow new users to sign up**. Keep **Confirm email** on.
2. Google Cloud → Google Auth Platform → Audience → **Publish app**. In testing mode only listed test users can sign in with Google.

`/cabinet` shows the signed-in user's own cabinet: account details, their projects with progress and stages, or an empty state with links to booking and contact until the studio adds a project. Visitors who are not signed in still see the demo. Email/password self sign-up is not offered: Supabase's built-in mailer only delivers to project team addresses, so it needs a custom SMTP provider first.

## Form requests («Заявки»)

1. Run `supabase/migrations/202612081400_contact_requests.sql` in the SQL Editor.
2. Every request from the consultation and booking forms is stored in `contact_requests` and shown in `/admin` → «Заявки», where staff mark it as handled.
3. Optional email copy: set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `CONTACT_EMAIL` in Vercel. Without a verified domain, use `huge world of design <onboarding@resend.dev>` as the sender; Resend then delivers only to the address the Resend account was created with.
