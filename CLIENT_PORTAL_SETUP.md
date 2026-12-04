# Client portal — setup notes

The /cabinet route currently contains the approved client-portal UI preview only. Its visible project, messages, files and payment amounts are sample content and are not connected to a live customer database.

## Secure backend foundation
1. Create a Supabase project.
2. Run supabase/migrations/20261204_client_portal.sql in the Supabase SQL Editor.
3. Keep the client-project-files storage bucket private.
4. Configure Supabase Auth for email invitations only; disable public sign-ups.
5. Create the first staff/admin profile through a trusted server-side setup process. Never expose the Supabase service-role key in browser code.
6. Connect server-side session verification, project membership checks, signed file URLs and staff-only project management before inviting real customers.

## Modules
- Project overview and progress
- Project stages and milestone dates
- Private document and visualization library
- Project comments
- Payment ledger and receipts

## Important
The current /cabinet page is explicitly marked as a preview. Comment entry is local UI state only, file download controls are disabled, and payment values are illustrative. Do not enter real client information until authentication, database access and private file delivery are connected and tested.
