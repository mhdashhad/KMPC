# KMPC Player Card System

This package adds:
- Save Player Card button.
- Saved Cards section in the website menu.
- Local saved-card storage in the visitor's browser.
- Automatic Discord channel post through a private backend.

## 1. Create the Discord webhook
1. Open your KMPC Discord server.
2. Open the channel where player cards should be posted.
3. Open **Edit Channel → Integrations → Webhooks → New Webhook**.
4. Name it `KMPC Player Cards`, choose the correct channel, then copy the webhook URL.
5. Keep that URL private. Never paste it into `index.html` or a public GitHub repository.

## 2. Deploy the backend
Deploy this folder as a Node.js web service on a host that supports Node.js (for example Render).
- Build command: leave blank (no dependencies required).
- Start command: `npm start`
- Add environment variables in the host dashboard:
  - `DISCORD_WEBHOOK_URL` = the private Discord webhook URL
  - `ALLOWED_ORIGIN` = `https://mhdashhad.github.io`
- Node version: 18 or newer.

After deployment, test `https://YOUR-BACKEND-URL/health`. It should return JSON with `ok: true`.

## 3. Connect the website
Open `index.html` and find:
`const API_BASE = 'https://YOUR-KMPC-BACKEND-URL';`

Replace it with your deployed backend URL, without a trailing slash, for example:
`const API_BASE = 'https://kmpc-card-api.onrender.com';`

Upload this `index.html` to your GitHub repository and replace the existing `index.html`.

## How saved cards work
Saved cards are stored in the visitor's browser using localStorage. They appear in the **Saved cards** menu on that same browser/device. They are not a shared account database and will not automatically appear on another phone or browser. Every successful save also sends the card to the configured Discord channel.

## Security notes
- The Discord webhook stays on the backend as an environment variable; it is not exposed in website source.
- The API validates the IGN, mode and device and limits submissions to 5 per IP per 10 minutes (per running server instance).
- The API does not collect passwords, email addresses, Discord IDs or IP addresses for display. The hosting provider may still keep standard request logs.
- Since this is a public website, a public submission endpoint can still attract spam. If that becomes a problem, add Cloudflare Turnstile or a Discord bot-based approval queue.
