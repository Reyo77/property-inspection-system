# Property Inspection System

Move-in inspection system for **B. Chanda Realty Inc** (Montreal): bilingual (English / French), invite-only tenant form with walkthrough video, photos and on-screen signature, filled into the company's own PDF, with a private admin dashboard for the landlord.

Built on free tiers only: Google Drive + Sheets + Gmail (owned by the client account), Render (API + admin), Cloudflare Pages (tenant form), GitHub.

## Status
Foundation deployed: tenant website shell (EN/FR, privacy, terms, contact) on Cloudflare and the API on Render with health checks. Inspection form, uploads, PDFs and the admin dashboard come next. The current working version (Google Apps Script) is in `legacy/apps-script/` and stays in use until this system passes a real end-to-end test.

## Layout
- `apps/api`: Node.js + Express + TypeScript server (Render, Docker). Also serves the admin pages from the same origin.
- `apps/web`: React + Vite + Tailwind website (Cloudflare static assets).
- `Dockerfile`: Render build. `wrangler.jsonc`: Cloudflare build. `deployment/render.yaml`: reference Render settings.

## Commands
```
npm install          # install everything
npm run dev:api      # API on http://localhost:3000
npm run dev:web      # website on http://localhost:5173
npm run typecheck
npm test
npm run build
```

## Docs
- `docs/PROJECT_BRIEF.md`: full requirements
- `docs/DECISIONS.md`: client decisions that override the brief
- `docs/GOOGLE_SETUP.md`: one-time Google Cloud setup

## Assets
- `assets/pdf-templates/`: the company's English and French move-in forms
- `assets/brand/`: logo
