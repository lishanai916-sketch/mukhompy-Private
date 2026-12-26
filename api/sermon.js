/* 묵상홈피 · 주일 설교 고치기 API (Vercel 서버리스 함수)
 *
 * 관리자가 앱의 관리자 화면에서 고친 설교를 Upstash Redis에 저장합니다.
 * 저장된 값이 없으면 앱은 js/sermons.js 의 기본 원고를 씁니다.
 *
 * GET    /api/sermon                    고친 설교 목록 { sermons: { 'YYYY-MM-DD': {...} } } (누구나 · 설교는 공개 내용)
 * POST   /api/sermon  {sermon} + x-admin-key   설교 저장 (관리자)
 * DELETE /api/sermon?date=YYYY-MM-DD + x-admin-key   기본 원고로 되돌리기 (관리자)
 *
 * 관리자 키 확인은 api/posts.js 와 같습니다 (환경변수 ADMIN_KEY, 없으면 열리지 않음).
 */
const crypto = require('crypto');

const KEY = 'mh:sermons';
const OLD_DEMO_HASH = 'b970286fc72a28bfcc74ca29d280e7cf63ac9056d8db8de292299e1224a1a1d7'; // 예전에 공개됐던 시연용 키. ADMIN_KEY로 정해도 받지 않습니다
const ADMIN_KEY_MIN = 10;
const LIM = { week: 30, candle: 30, title: 80, passage: 120, linked: 120, key: 400, line: 400, card: 400, joy: 500, para: 3000 };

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
const lines = (a, n, max) => (Array.isArray(a) ? a : []).map(x => clip(x, max)).filter(Boolean).slice(0, n);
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
// 관리자가 보낸 설교를 정해진 칸과 길이로만 정리한다.
function clean(s) {
  if (!s || !isDate(s.date)) return null;
  const out = {
    date: s.date,
    week: clip(s.week, LIM.week), candle: clip(s.candle, LIM.candle),
    title: clip(s.title, LIM.title), passage: clip(s.passage, LIM.passage), linked: clip(s.linked, LIM.linked),
    key: clip(s.key, LIM.key), card: clip(s.card, LIM.card), joy: clip(s.joy, LIM.joy),
    points: lines(s.points, 6, LIM.line), study: lines(s.study, 6, LIM.line), questions: lines(s.questions, 8, LIM.line),
    body: (Array.isArray(s.body) ? s.body : []).filter(b => Array.isArray(b) && ['h', 'p', 'q'].includes(b[0]))
      .map(([k, t]) => [k, clip(t, LIM.para)]).filter(b => b[1]).slice(0, 200),
    updatedAt: Date.now()
  };
  if (!out.title) return null;
  return out;
}

function denyAdmin(res) {
  return send(res, 401, { error: 'admin', message: adminKey() ? '관리자 키가 맞지 않아요.' : `Vercel에 관리자 키(ADMIN_KEY, ${ADMIN_KEY_MIN}자 이상)를 먼저 정해 주세요.` });
}

module.exports = async function handler(req, res) {
  if (!redisConf()) return send(res, 503, { error: 'no_store', message: '저장소가 아직 연결되지 않았어요.' });
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET') {
      const raw = await redis(['HGETALL', KEY]) || [];
      const sermons = {};
      if (Array.isArray(raw)) for (let i = 0; i + 1 < raw.length; i += 2) { try { sermons[raw[i]] = JSON.parse(raw[i + 1]); } catch (e) { /* skip */ } }
      else Object.entries(raw).forEach(([k, v]) => { try { sermons[k] = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { /* skip */ } });
      return send(res, 200, { sermons });
    }
    if (!isAdmin(req)) return denyAdmin(res);
    if (req.method === 'POST') {
      const body = await readBody(req);
      const s = clean(body.sermon);
      if (!s) return send(res, 400, { error: 'bad', message: '날짜와 제목은 꼭 있어야 해요.' });
      await redis(['HSET', KEY, s.date, JSON.stringify(s)]);
      return send(res, 200, { ok: true, sermon: s });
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
