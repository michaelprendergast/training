// Training app: static assets (public/) plus a small token-protected JSON API on D1.
// Every /api/* route except /api/health needs: Authorization: Bearer <API_TOKEN>

import { feedKey, buildIcs, localToday } from './ics.js';
import { vapidKeys, validSubscription, subId } from './push.js';
import { REMINDERS, prefsFrom, buildMessage, runReminders, sendNow, saveSub, listSubs, dropSub } from './reminders.js';
import { quickSession } from '../public/app/quick.js';

const COLLECTIONS = new Set(['sessions', 'tests', 'goals', 'notes', 'config']);
const MAX_BODY = 64 * 1024;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const err = (status, message) => json({ error: message }, status);

function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a), y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function authorized(req, env) {
  if (!env.API_TOKEN || env.API_TOKEN.length < 24) return false; // refuse until a real secret is set
  const h = req.headers.get('authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  return !!m && safeEqual(m[1].trim(), env.API_TOKEN);
}

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new Error('Body too large');
  const data = JSON.parse(text || '{}');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Body must be a JSON object');
  return data;
}

const row = r => ({ id: r.id, ...JSON.parse(r.data), _updated: r.updated_at });
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);

async function list(env, col, url) {
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '500', 10) || 500, 1), 2000);
  const since = url.searchParams.get('since'); // YYYY-MM-DD, compares against data.date
  const type = url.searchParams.get('type');
  let sql = 'SELECT id, data, updated_at FROM docs WHERE collection = ?';
  const args = [col];
  if (since) { sql += " AND json_extract(data, '$.date') >= ?"; args.push(since); }
  if (type) { sql += " AND json_extract(data, '$.type') = ?"; args.push(type); }
  sql += ' ORDER BY ts DESC LIMIT ?';
  args.push(limit);
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  return results.map(row);
}

async function get(env, col, id) {
  return env.DB.prepare('SELECT id, data, updated_at FROM docs WHERE collection = ? AND id = ?').bind(col, id).first();
}

async function put(env, col, id, data) {
  delete data.id; delete data._updated;
  if (typeof data.ts !== 'number') data.ts = Date.now();
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO docs (collection, id, data, ts, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, ts = excluded.ts, updated_at = excluded.updated_at`
  ).bind(col, id, JSON.stringify(data), data.ts, now, now).run();
  return { id, ...data, _updated: now };
}

async function api(req, env, url) {
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);

  if (parts[0] === 'health' && req.method === 'GET') return json({ ok: true });
  if (!authorized(req, env)) return err(401, 'Missing or wrong token');

  if (parts[0] === 'export' && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT collection, id, data, updated_at FROM docs ORDER BY collection, ts DESC').all();
    const out = {};
    // Only the API's own collections: '_sys' (push keys) and '_push' (phones) stay private.
    for (const r of results) if (COLLECTIONS.has(r.collection)) (out[r.collection] ||= []).push(row(r));
    return json({ exported: new Date().toISOString(), ...out });
  }

  if (parts[0] === 'feed-url' && req.method === 'GET') {
    const key = await feedKey(env.API_TOKEN);
    const url2 = `${publicOrigin(url)}/cal/${key}.ics`;
    return json({ url: url2, webcal: url2.replace(/^https?:/, 'webcal:') });
  }

  if (parts[0] === 'push') return push(req, env, url, parts[1]);
  if (parts[0] === 'quick') return quick(req, env);

  const [col, id, extra] = parts;
  if (!col || !COLLECTIONS.has(col) || extra) return err(404, 'Unknown route. Collections: ' + [...COLLECTIONS].join(', '));
  if (id && !/^[\w.-]{1,64}$/.test(id)) return err(400, 'Bad id');

  try {
    if (!id) {
      if (req.method === 'GET') return json(await list(env, col, url));
      if (req.method === 'POST') return json(await put(env, col, newId(), await readBody(req)), 201);
      return err(405, 'Use GET or POST');
    }
    if (req.method === 'GET') {
      const r = await get(env, col, id);
      return r ? json(row(r)) : err(404, 'Not found');
    }
    if (req.method === 'PUT') return json(await put(env, col, id, await readBody(req)));
    if (req.method === 'PATCH') {
      const r = await get(env, col, id);
      if (!r) return err(404, 'Not found');
      const merged = { ...JSON.parse(r.data), ...(await readBody(req)) };
      return json(await put(env, col, id, merged));
    }
    if (req.method === 'DELETE') {
      const res = await env.DB.prepare('DELETE FROM docs WHERE collection = ? AND id = ?').bind(col, id).run();
      return res.meta.changes ? json({ deleted: id }) : err(404, 'Not found');
    }
    return err(405, 'Use GET, PUT, PATCH or DELETE');
  } catch (e) {
    if (e instanceof SyntaxError || /Body/.test(e.message)) return err(400, e.message);
    throw e;
  }
}

// ---- phone reminders (Web Push) ----
//   GET  /api/push/key                 VAPID public key for pushManager.subscribe()
//   POST /api/push/subscribe           { subscription, tz }  (re-sent on every app open)
//   POST /api/push/unsubscribe         { endpoint }
//   GET  /api/push/status?endpoint=    { on }
//   POST /api/push/test                { endpoint? }  sends one notification now
//   GET  /api/push/preview?type=&date= the message a reminder would send (no push)
// What to send and when is config 'reminders'; see src/reminders.js.
// Local dev and tests only (.dev.vars): accept http://localhost push endpoints from a mock service.
const allowLocalPush = env => env.ALLOW_LOCAL_PUSH === '1';
const validTz = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; } };

async function push(req, env, url, action) {
  try {
    if (action === 'key' && req.method === 'GET') return json({ key: (await vapidKeys(env)).publicKey });
    if (action === 'status' && req.method === 'GET') {
      const ep = url.searchParams.get('endpoint') || '';
      const r = ep ? await env.DB.prepare("SELECT id FROM docs WHERE collection = '_push' AND id = ?").bind(await subId(ep)).first() : null;
      return json({ on: !!r, reminders: prefsFrom((await getConfig(env, 'reminders')) || {}), types: REMINDERS });
    }
    if (action === 'preview' && req.method === 'GET') {
      const type = url.searchParams.get('type') || 'morning';
      if (!REMINDERS.some(r => r.id === type)) return err(400, 'type must be one of ' + REMINDERS.map(r => r.id).join(', '));
      const cfg = await getConfig(env, 'schedule');
      const date = url.searchParams.get('date') || localToday(await homeTz(env, cfg));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return err(400, 'Bad date');
      const since = new Date(Date.parse(date) - 28 * 864e5).toISOString().slice(0, 10);
      const { results } = await env.DB.prepare("SELECT id, data FROM docs WHERE collection = 'sessions' AND json_extract(data, '$.date') >= ?").bind(since).all();
      return json({ type, date, message: buildMessage(type, date, cfg, results.map(r => ({ id: r.id, ...JSON.parse(r.data) }))) });
    }
    if (req.method !== 'POST') return err(405, 'Use POST');
    const body = await readBody(req);
    if (action === 'subscribe') {
      const sub = body.subscription;
      if (!validSubscription(sub, { allowLocal: allowLocalPush(env) })) return err(400, 'Bad subscription');
      const id = await subId(sub.endpoint);
      const old = await env.DB.prepare("SELECT data FROM docs WHERE collection = '_push' AND id = ?").bind(id).first();
      const prev = old ? JSON.parse(old.data) : {};
      const tz = typeof body.tz === 'string' && validTz(body.tz) ? body.tz : prev.tz || 'America/New_York';
      await saveSub(env, id, {
        sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
        tz, ua: String(body.ua || '').slice(0, 120), created: prev.created || new Date().toISOString(),
        // Reminders only fire within 90 minutes of their time, so a phone that turns them on
        // in the evening doesn't get the morning one.
        sent: prev.sent || {},
      });
      return json({ id, on: true });
    }
    if (action === 'unsubscribe') {
      if (typeof body.endpoint !== 'string') return err(400, 'Missing endpoint');
      await dropSub(env, await subId(body.endpoint));
      return json({ on: false });
    }
    if (action === 'test') {
      const subs = await listSubs(env);
      if (!subs.length) return err(404, 'No phone has reminders turned on');
      const sent = await sendNow(env, { title: 'Reminders are on', body: 'This is how your training reminders will look.', url: '/#guide', tag: 'test' },
        { endpoint: typeof body.endpoint === 'string' ? body.endpoint : undefined });
      return json({ sent });
    }
    return err(404, 'Unknown push route');
  } catch (e) {
    if (e instanceof SyntaxError || /Body/.test(e.message)) return err(400, e.message);
    throw e;
  }
}

// The phone's time zone: the schedule's if set, else the first phone with reminders on.
async function homeTz(env, cfg) {
  if (cfg && cfg.tz && validTz(cfg.tz)) return cfg.tz;
  const r = await env.DB.prepare("SELECT data FROM docs WHERE collection = '_push' ORDER BY ts DESC LIMIT 1").first();
  const tz = r && JSON.parse(r.data).tz;
  return tz && validTz(tz) ? tz : 'America/New_York';
}

async function getConfig(env, id) {
  const r = await env.DB.prepare("SELECT data FROM docs WHERE collection = 'config' AND id = ?").bind(id).first();
  return r ? JSON.parse(r.data) : null;
}

// POST /api/quick { type: 'soccer'|'ride'|'run', date?: 'today'|'yesterday'|'YYYY-MM-DD', <fields>, feel?, notes? }
// Logs a cardio session in one call (for Siri Shortcuts). Returns the session and a sentence to read back.
async function quick(req, env) {
  if (req.method !== 'POST') return err(405, 'Use POST');
  let input;
  try { input = await readBody(req); } catch (e) { return err(400, e.message); }
  const cfg = await getConfig(env, 'schedule');
  const r = quickSession(input, localToday(await homeTz(env, cfg)));
  if (r.error) return err(400, r.error);
  const saved = await put(env, 'sessions', newId(), r.body);
  return json({ ...saved, say: r.say }, 201);
}

// Links handed out (feed URL, links inside events) always use https outside local dev.
const publicOrigin = url => (/^(localhost|127\.0\.0\.1)$/.test(url.hostname) ? url.origin : 'https://' + url.host);

// GET /cal/<feedKey>.ics : read-only calendar feed of planned workouts. The key is derived
// from API_TOKEN, so the URL is unguessable without needing a second secret.
async function calendar(req, env, url) {
  const m = url.pathname.match(/^\/cal\/([0-9a-f]{32})\.ics$/);
  if (!m || req.method !== 'GET' || !env.API_TOKEN || env.API_TOKEN.length < 24) return new Response('Not found', { status: 404 });
  if (!safeEqual(m[1], await feedKey(env.API_TOKEN))) return new Response('Not found', { status: 404 });
  const cfgRow = await env.DB.prepare("SELECT data FROM docs WHERE collection = 'config' AND id = 'schedule'").first();
  const cfg = cfgRow ? JSON.parse(cfgRow.data) : null;
  const today = localToday(cfg && cfg.tz);
  const since = new Date(Date.parse(today) - 21 * 864e5).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare(
    "SELECT id, data FROM docs WHERE collection = 'sessions' AND json_extract(data, '$.date') >= ?"
  ).bind(since).all();
  const sessions = results.map(r => ({ id: r.id, ...JSON.parse(r.data) }));
  const body = buildIcs({ cfg, sessions, today, origin: publicOrigin(url) });
  return new Response(body, {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'private, max-age=900', 'x-robots-tag': 'noindex' },
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/cal/')) {
      try { return await calendar(req, env, url); }
      catch (e) { return new Response('Server error', { status: 500 }); }
    }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { return err(500, 'Server error'); }
    }
    return env.ASSETS.fetch(req);
  },
  // Cron (wrangler.jsonc triggers): send any phone reminders that are due.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env, new Date(event.scheduledTime)).catch(e => console.error('reminders', e)));
  },
};
