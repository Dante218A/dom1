# Client portal — setup notes

The /cabinet route currently contains the approved client-portal UI preview only. Its visible project, messages, files and payment amounts are sample content and are not connected to a live customer database.

## Supabase project

The Supabase project for this site is:
- Project URL: https://cuauctrgpalmxuopywzj.supabase.co
- Project reference: cuauctrgpalmxuopywzj

The public publishable key is intentionally not committed to this repository. Configure these variables in Vercel (Production, Preview and Development as needed), then redeploy:

- `NEXT_PUBLIC_SUPABASE_URL` = `https://cuauctrgpalmxuopywzj.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the project's `sb_publishable_...` key from Supabase Connect / API Keys

For local development, copy `.env.example` to `.env.local` and fill in the same values. Never commit `.env.local`. Never put an `sb_secret_...` key or database password in a `NEXT_PUBLIC_` variable or browser code.

## Secure backend foundation

1. In the Supabase Dashboard, open SQL Editor and run `supabase/migrations/20261204_client_portal.sql`.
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
