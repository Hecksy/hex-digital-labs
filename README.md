# HEX Digital Labs — Auto-Deploy Repo

## Folder Layout
- `public/` — Live website files deployed to Cloudflare Pages (`index.html`, `styles.css`, `app.js`, `site-config.json`).
- `.github/workflows/deploy.yml` — GitHub Action that auto-deploys `public/` to Cloudflare Pages on push, manual trigger, or API dispatch from your own app.
- `scripts/google-apps-script.gs` — Optional free Google Sheets backend for quote inbox + email alerts.

## Trigger From Your Own Program (Single POST)
Send a `POST` request to:
`https://api.github.com/repos/YOUR_USERNAME/hex-digital-labs/dispatches`

Headers:
- `Authorization: Bearer YOUR_GITHUB_PAT`
- `Accept: application/vnd.github+json`

JSON Body (updates only the fields you send, commits them, and deploys in ~15s):
```json
{
  "event_type": "update-config",
  "client_payload": {
    "paused": true,
    "starterMin": 400,
    "starterMax": 550
  }
}
```
