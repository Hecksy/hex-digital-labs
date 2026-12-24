# HEX Digital Labs — Auto-Deploy Repo

## Folder Layout
- `public/` — Live website files deployed to Cloudflare Pages (`site.css` and `site.js` for every page, `app.js` for the home page, `site-config.json` for settings).
- `.github/workflows/main.yml` — GitHub Action that auto-deploys `public/` to Cloudflare Pages on push, manual trigger, or API dispatch from your own app.
- `scripts/google-apps-script.gs` — Optional free Google Sheets backend for quote inbox + email alerts.
  - Set `ADMIN_PIN` in Apps Script **Project Settings → Script Properties** (never in code), run `setup()` once, deploy as Web App (Execute as: Me, Access: Anyone), then paste the `/exec` URL into `WEBHOOK_URL` in `public/app.js`.
  - After editing the script: **Deploy → Manage deployments → Edit → New version** (the URL stays the same).

## Look and Fonts
All colours live at the top of `public/site.css`: dark first, then light. The typeface is Barlow (SIL Open Font License, in `public/fonts/`).
Custom apps have no price on the site. The `starter`, `scratch`, `addon` and `care` numbers in `site-config.json` aren't shown anywhere now, but the Google Sheet still expects them, so leave them in.

## Founding Deals
The banner, deal cards and deal prices on every page are switched by `deals` in `public/site-config.json`.
When a deal's spots are gone, set it to `false` and commit. It disappears from the whole site:
```json
"deals": { "solo": false, "wrenchflow": true, "pawflow": true, "salonhub": true }
```

## Trigger From Your Own Program (Single POST)
Send a `POST` request to:
`https://api.github.com/repos/Hecksy/hex-digital-labs/dispatches`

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
