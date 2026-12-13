# Nitro Flow

A professional console for your own n8n server. Electron desktop app + PWA from one codebase,
Arabic/English with full RTL, and an AI studio that turns a sentence into a real n8n workflow.

It talks to n8n's public REST API v1 (`X-N8N-API-KEY`). It is not a fork and does not modify n8n.

## Run
```bash
npm install
npm run dev        # Vite dev server
npm run build      # dist/ (app + PWA manifest + service worker)
npm start          # Electron, loading dist/
npm run mock       # fake n8n API on :5678 for local testing
npm run dist:win   # Windows installer + portable (needs Windows or CI)
```

Connect with your server URL + an n8n API key (Settings → n8n API), or press
"Explore demo mode" for sample data with no server.

## What it does
- Workflows: list, search, activate/deactivate, create, delete, archive, import/export JSON, run.
- Executions: status log, filters, per-node timing and output, error detail, retry/stop/delete.
- AI Studio: builds a workflow from a sentence (local engine with no key, or any OpenAI-compatible
  endpoint), shows the plan + JSON before saving, then saves via the API.
- Failure notifications: polls error executions, in-app drawer + native notifications.
- Server kit: docker-compose + Caddy + install script for a clean VPS.

## Honest limits
- `POST /workflows/{id}/run` exists from n8n 2.50; older instances answer 404 and the app tells you
  to use the webhook URL instead.
- Credentials are still created inside n8n; the console saves workflows without them.
- The PWA is CORS-free when served from the same origin as n8n (that is what `server-kit/` sets up).
