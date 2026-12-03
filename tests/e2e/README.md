# Browser test (local)

Runs the whole flow in Chrome against the real app with in-memory Google stand-ins (no Google account touched).

```
npm run build:web
npx tsx apps/api/tests/e2e-server.ts &      # app on :10777, test peek on :10778
python3 tests/e2e/browser_flow.py           # needs Python Playwright + Google Chrome; test media in /tmp/e2e
```
Test media can be made with ffmpeg (see the commands in the script's header).
