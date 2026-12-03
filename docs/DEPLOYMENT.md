# Deployment (free tiers only)

| Part | Where | Address | Deploys |
|---|---|---|---|
| Tenant website | Cloudflare Workers static assets (free) | https://property-inspection-system.vatsalharkhani5911.workers.dev | Every push to `main` |
| API + admin | Render web service, Docker, **Free** plan | https://property-inspection-system.onrender.com | Every push to `main` |

Commits with `[skip render]` in the message do not redeploy Render.

## Cloudflare build settings
- Build command: `npm ci && npm run build -w apps/web`
- Deploy command: `npx wrangler deploy` (reads `wrangler.jsonc`)

## Render settings
- Runtime: Docker (`Dockerfile`), plan Free, health check path `/health`.
- Environment variables: see `.env.example`. `SESSION_SECRET`, `ENCRYPTION_KEY`, `SETUP_KEY` are random values generated in the Render dashboard. `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN` are pasted by the owner only.

## Google OAuth redirect URIs
- Admin sign-in: `https://property-inspection-system.onrender.com/api/v1/auth/google/callback`
- One-time Drive/Gmail connection: `https://property-inspection-system.onrender.com/api/v1/setup/google/callback`

## Free-tier notes
- Render Free sleeps after 15 minutes without traffic and takes up to about a minute to wake. The tenant page loads from Cloudflare instantly and wakes the server in the background.
- No billing account is linked to the Google Cloud project.
