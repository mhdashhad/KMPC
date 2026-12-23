// KMPC Player Card API — Node.js 18+
const http = require('node:http');

const PORT = Number(process.env.PORT || 3000);
const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

// Simple in-memory rate limit: max 5 submissions per IP per 10 minutes.
const requests = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(body));
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGIN === '*' || !origin || origin === ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN === '*' ? '*' : ALLOWED_ORIGIN);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 4096) {
        reject(new Error('Request too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}

const server = http.createServer(async (req, res) => {
  cors(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return send(res, 200, { ok: true, service: 'KMPC Player Card API' });
  }

  if (req.method !== 'POST' || url.pathname !== '/api/player-cards') {
    return send(res, 404, { error: 'Not found' });
  }

  if (ALLOWED_ORIGIN !== '*' && req.headers.origin && req.headers.origin !== ALLOWED_ORIGIN) {
    return send(res, 403, { error: 'Origin not allowed' });
  }

  if (!WEBHOOK_URL || !WEBHOOK_URL.startsWith('https://discord.com/api/webhooks/')) {
    return send(res, 503, { error: 'Discord webhook is not configured on the server.' });
  }

  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').toString().split(',')[0].trim();
  const now = Date.now();
  const recent = (requests.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    return send(res, 429, { error: 'Too many submissions. Please try again later.' });
  }
  recent.push(now);
  requests.set(ip, recent);

  try {
    const data = await readJson(req);
    const ign = typeof data.ign === 'string' ? data.ign.trim() : '';
    const mode = typeof data.mode === 'string' ? data.mode.trim() : '';
    const device = typeof data.device === 'string' ? data.device.trim() : '';

    if (!/^[A-Za-z0-9_ .-]{2,24}$/.test(ign)) {
      return send(res, 400, { error: 'Invalid Minecraft in-game name.' });
    }
    if (!['BedWars', 'SkyWars', 'Duels', 'Survival PvP'].includes(mode)) {
      return send(res, 400, { error: 'Invalid game mode.' });
    }
    if (!['Mobile', 'PC', 'Console'].includes(device)) {
      return send(res, 400, { error: 'Invalid device.' });
    }

    const discordResponse = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'KMPC Player Cards',
        allowed_mentions: { parse: [] },
        embeds: [{
          title: '⚔️ New KMPC Player Card',
          color: 0x39ff14,
          fields: [
            { name: 'In-game name', value: ign, inline: true },
            { name: 'Favourite mode', value: mode, inline: true },
            { name: 'Device', value: device, inline: true }
          ],
          footer: { text: 'Submitted from the KMPC website' },
          timestamp: new Date().toISOString()
        }]
      })
    });

    if (!discordResponse.ok) {
      const details = await discordResponse.text().catch(() => '');
      console.error('Discord webhook error:', discordResponse.status, details.slice(0, 500));
      return send(res, 502, { error: 'Discord did not accept the player card.' });
    }

    return send(res, 200, { ok: true, message: 'Player card sent to Discord.' });
  } catch (error) {
    console.error('Request error:', error.message);
    return send(res, 400, { error: error.message === 'Request too large' ? error.message : 'Could not process player card.' });
  }
});

server.listen(PORT, () => console.log(`KMPC Player Card API listening on ${PORT}`));
