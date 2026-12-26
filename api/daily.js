/* 묵상홈피 · Jesus Calling API (Vercel 서버리스 함수)
 *
 * 관리자가 날짜별로 올린 큐티 메시지를 Upstash Redis에 저장합니다. 미리 올린 글은 그 날짜(한국 시간)가 되어야 보입니다.
 * 책 글은 하루치 전문까지 받습니다. 『지저스 콜링』은 담당자가 허락을 받았다고 확인했어요(2026-12-27). 다른 책은 허락을 먼저 확인해 주세요.
 *
 * GET    /api/daily                     오늘까지의 최근 메시지 { days: { 'YYYY-MM-DD': {...} } } (누구나)
 * GET    /api/daily?all=1 + x-admin-key  예약한 글까지 전부 (관리자)
 * POST   /api/daily  {day} + x-admin-key   저장 (관리자)
 * DELETE /api/daily?date=YYYY-MM-DD + x-admin-key   지우기 (관리자)
 *
 * 관리자 키 확인은 api/sermon.js 와 같습니다 (환경변수 ADMIN_KEY, 없으면 열리지 않음).
 */
const crypto = require('crypto');

const KEY = 'mh:daily';
const OLD_DEMO_HASH = 'b970286fc72a28bfcc74ca29d280e7cf63ac9056d8db8de292299e1224a1a1d7'; // 예전에 공개됐던 시연용 키. ADMIN_KEY로 정해도 받지 않습니다
const ADMIN_KEY_MIN = 10;
const LIM = { ref: 40, verse: 400, quote: 2000, question: 200, book: 40, author: 30, publisher: 30 };

function redisConf() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}
async function redis(cmd) {
  const c = redisConf();
  const r = await fetch(c.url, { method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `redis ${r.status}`);
  return j.result;
}
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function safeEq(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function adminKey() { // 제대로 정한 관리자 키만. 없거나 짧거나 예전 시연용이면 null (api/attend.js 와 같은 기준)
  const k = String(process.env.ADMIN_KEY || '');
  return k.length >= ADMIN_KEY_MIN && !safeEq(sha('mukhompy-admin:' + k.toUpperCase()), OLD_DEMO_HASH) ? k : null;
}
function isAdmin(req) {
  const key = String(req.headers['x-admin-key'] || '');
  const want = adminKey();
  return !!key && !!want && safeEq(sha(key), sha(want));
}
const clip = (s, n) => Array.from(String(s == null ? '' : s).replace(/\r/g, '')).slice(0, n).join('').trim();
const krToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 한국 날짜
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = []; for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
// 관리자가 보낸 메시지를 정해진 칸으로만 정리한다.
function clean(d) {
  if (!d || !isDate(d.date)) return null;
  const out = { date: d.date, updatedAt: Date.now() };
  ['ref', 'verse', 'quote', 'question', 'book', 'author', 'publisher'].forEach(k => { out[k] = clip(d[k], LIM[k]); });
  out.ver = d.ver === 'krv' ? 'krv' : '';
  return out.verse || out.quote ? out : null;
}

function denyAdmin(res) {
  return send(res, 401, { error: 'admin', message: adminKey() ? '관리자 키가 맞지 않아요.' : `Vercel에 관리자 키(ADMIN_KEY, ${ADMIN_KEY_MIN}자 이상)를 먼저 정해 주세요.` });
}

module.exports = async function handler(req, res) {
  if (!redisConf()) return send(res, 503, { error: 'no_store', message: '저장소가 아직 연결되지 않았어요.' });
  const url = new URL(req.url, 'http://x');
  try {
    const all = url.searchParams.get('all') === '1';
    if ((req.method !== 'GET' || all) && !isAdmin(req)) return denyAdmin(res);
    if (req.method === 'GET') {
      const raw = await redis(['HGETALL', KEY]) || [];
      const pairs = Array.isArray(raw) ? raw.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []) : Object.entries(raw);
      const today = krToday(); const days = {};
      pairs.sort((a, b) => b[0].localeCompare(a[0])).filter(([k]) => all || k <= today).slice(0, all ? 400 : 7)
        .forEach(([k, v]) => { try { days[k] = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { /* skip */ } });
      return send(res, 200, { days });
    }
    if (req.method === 'POST') {
      const body = await readBody(req);
      if (body.day && Array.from(String(body.day.quote || '').trim()).length > LIM.quote) return send(res, 400, { error: 'long', message: `책 글은 ${LIM.quote}자까지만 올릴 수 있어요.` });
      const d = clean(body.day);
      if (!d) return send(res, 400, { error: 'bad', message: '날짜와 말씀(또는 책 문장)은 꼭 있어야 해요.' });
      await redis(['HSET', KEY, d.date, JSON.stringify(d)]);
      return send(res, 200, { ok: true, day: d });
    }
    if (req.method === 'DELETE') {
      const d = url.searchParams.get('date');
      if (!isDate(d)) return send(res, 400, { error: 'bad', message: '날짜가 필요해요.' });
      await redis(['HDEL', KEY, d]);
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: '저장소에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' });
  }
};
