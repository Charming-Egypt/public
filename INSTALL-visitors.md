# Live visitors page (super admin)
1. Copy the files over the project (same paths).
2. Supabase -> SQL Editor: run supabase/migrations/20261209000100_live_visitors.sql
3. Supabase -> Edge Functions -> Deploy a new function, name it exactly `track-visit`, paste supabase/functions/track-visit/index.ts,
   then in the function's settings turn OFF "Verify JWT" (the public sites call it without a login). CLI: supabase functions deploy track-visit --no-verify-jwt
4. npm run build + deploy. Open Super Admin -> "الزوار المباشرون".
Visitors appear after www / app are redeployed with the new shared/frontend.js. Anonymous: country only (cf-ipcountry), no IP, no cookie; Do-Not-Track and localhost are skipped.
