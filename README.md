# Wasla — digital business cards that follow up for you

- `web/` — static site (Netlify): landing `index.html`, public card `c.html` (`/c/<slug>`), dashboard `app.html` (`/app`, `/join/<code>`).
- `supabase/migrations/` — run in order in the Supabase SQL editor.
- `supabase/functions/` — edge functions (source); `supabase/bundled/` — single-file versions for the dashboard editor.
- `supabase/tests/run.sh` — database tests on a local Postgres.
