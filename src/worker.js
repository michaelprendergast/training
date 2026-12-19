// Training app: static assets (public/) plus a small token-protected JSON API on D1.
// Every /api/* route except /api/health needs: Authorization: Bearer <API_TOKEN>

import { feedKey, buildIcs, localToday } from './ics.js';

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
    for (const r of results) (out[r.collection] ||= []).push(row(r));
    return json({ exported: new Date().toISOString(), ...out });
  }

  if (parts[0] === 'feed-url' && req.method === 'GET') {
    const key = await feedKey(env.API_TOKEN);
    const url2 = `${publicOrigin(url)}/cal/${key}.ics`;
    return json({ url: url2, webcal: url2.replace(/^https?:/, 'webcal:') });
  }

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
};
