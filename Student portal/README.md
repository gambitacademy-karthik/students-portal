# Gambit Chess Academy Student Portal

## Run locally

From this directory:

```sh
npm ci
npm run dev
```

## Publish on GitHub Pages

The GitHub Actions workflow at `../.github/workflows/deploy-pages.yml` builds this app and deploys it whenever `dev` or `main` receives a push.

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
3. In Wix, add a CNAME DNS record with host `app` and value `gambitacademy-karthik.github.io`.
4. Open **Actions** and wait for **Deploy Student Portal to GitHub Pages** to finish.

The GitHub Pages URL is `https://gambitacademy-karthik.github.io/students-portal/`. To use `https://app.gambitchessacademy.com/`, set that custom domain in **Settings → Pages** and add a Wix CNAME record with host `app` and value `gambitacademy-karthik.github.io`. The `www.gambitchessacademy.com` Wix site remains unchanged.

To publish changes, commit and push them to `dev` or `main`.

## Student authentication backend

The React sign-in calls the `verify-student` Edge Function. Before using it:

1. Apply `../supabase/migrations/20261214120000_student_auth_and_rls.sql` in the Supabase SQL Editor.
2. Set a random, server-only `PORTAL_AUTH_SECRET` of at least 32 characters in Supabase Edge Function secrets. Keep it stable; changing it invalidates the portal's generated Auth credentials. Never put it in Vite variables or commit it.
3. From the repository root, deploy the function with `supabase functions deploy verify-student --project-ref jchcpqbekeimcdpjlmvi`.

The function uses Supabase's built-in `SUPABASE_URL` and supports both legacy `SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY` variables and the newer `SUPABASE_PUBLISHABLE_KEYS`/`SUPABASE_SECRET_KEYS` key rings. Add any custom site origins to `PORTAL_ALLOWED_ORIGINS` if needed. The migration replaces existing RLS policies on its listed portal tables. Student/activity rows become student-scoped; learning content is readable only to authenticated portal sessions. Review that change before applying it, especially if other clients depend on the old policies. The browser only contains a public key; the secret key remains server-side.

## Security notes

- The production build injects a `Content-Security-Policy` meta tag (see `vite.config.js`) that restricts scripts, frames, workers and network calls to the portal origin, the pinned CDN hosts and the Supabase project. GitHub Pages cannot send custom response headers, so the meta tag is the only way to ship a CSP.
- Every third-party script and stylesheet in the legacy pages is pinned to an exact version and, wherever the CDN serves CORS headers, carries a Subresource Integrity hash. The Tailwind Play CDN script is version-pinned but cannot use SRI because `cdn.tailwindcss.com` does not send `Access-Control-Allow-Origin`; it is still restricted by the CSP `script-src` allowlist.
- All legacy-page `RESTORE_STUDENT` / bridge messages verify `event.source` and `event.origin`, and the React shell posts messages back to `window.location.origin` only.
- Portal iframes stay sandboxed (`allow-forms allow-modals allow-popups allow-same-origin allow-scripts`). Student identity always comes from the Supabase RPC `portal_current_student_id` / RLS, never from `localStorage` values alone.
- The PDF to PGN/FEN admin uploader calls staff-only `portal_pdf_*` RPCs and requires a Supabase Auth staff session; apply `../supabase/migrations/20261220000000_pdf_to_pgn_fen_staff_import.sql` (it revokes any earlier `anon` grants) and `../supabase/migrations/20261220010000_online_games_hardening.sql`.

## Shared chess board kit

All interactive boards in the portal pages use the reusable kit in `../Shared Libraries/chess-board/`. The React shell injects `academy-board.js` and `academy-board.css` into each page iframe, so the pages themselves only supply their game rules and UI. See `../Shared Libraries/chess-board/README.md` for the API, options, and `demo.html` for a standalone example that can be copied into future projects.

## Shared chess engine

The Computer, Practice, and Online game-review pages use **Stockfish 10.0.2** from `../Shared Libraries/engine/stockfish.js` (GPLv3 — see `../Shared Libraries/engine/LICENSE` and `../Shared Libraries/engine/README.md`). The React shell passes its bundled URL to the pages through `window.__GAMBIT_ENGINE_URL__`; pages opened directly from `legacy-reference/` still fall back to the original CDN copy.

## Install as an app

The portal includes a web app manifest and a service worker. Open the deployed site over HTTPS, then use the browser's **Install app** or **Add to Home Screen** option. The service worker caches the app shell and built assets after an online visit; Supabase data and third-party chess resources still require an internet connection.
