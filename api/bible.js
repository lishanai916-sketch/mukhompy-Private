/* 묵상홈피 · 말씀읽기 본문 API (Vercel 서버리스 함수, 저장소는 나눔 게시판과 같은 Upstash Redis)
 *
 * 이 저장소(코드)는 공개라서 새번역 본문을 파일로 넣지 않습니다. 관리자가 관리자 화면에서 본문 파일을 고르면 여기로 올라와
 * 서버 저장소에만 남고, 열쇠가 든 반 링크로 연 기기에만 한 권씩 보냅니다. 열쇠는 서버가 만들고 관리자 화면에서만 볼 수 있어요. 본문을 이 저장소에 커밋하지 마세요.
 * 올리는 본문은 2001년판 새번역이에요(1993년 표준새번역 아님). 저작권은 대한성서공회에 있으니 허락받은 범위에서만 써 주세요.
 *
 *   mh:bible:<책 1~66>   그 책의 본문 (gzip + base64)
 *   mh:bible:key         반 링크에 붙는 열쇠
 *   mh:bible:meta        { ed, at } 66권이 다 올라온 뒤에만 생김. 이것이 없으면 아이들 화면은 바뀌지 않음
 *
 * GET    /api/bible                                 { ready, name, credit, at } (누구나, 본문 없음)
 * GET    /api/bible?b=40 + x-read-key               { rows: [[장, 절, 본문, 끝 절, 소제목, 각주], ...] }
 * GET    /api/bible?key=1 + x-admin-key            { key } (관리자)
 * POST   /api/bible  {b, rows} + x-admin-key        한 권 올리기 (관리자)
 * POST   /api/bible  {finish: 'sae'} + x-admin-key   66권을 확인하고 아이들 화면에 열기 (관리자)
 * DELETE /api/bible + x-admin-key                   본문 모두 지우기 (관리자)
 */
const crypto = require('crypto');
const zlib = require('zlib');

const KEY = b => `mh:bible:${b}`;
const META = 'mh:bible:meta';
const READ = 'mh:bible:key';
const EDITIONS = {
  sae: { name: '새번역', credit: '성경전서 새번역 · 저작권 대한성서공회' }
};
const BOOKS = Array.from({ length: 66 }, (_, i) => i + 1);
const OLD_DEMO_HASH = 'b970286fc72a28bfcc74ca29d280e7cf63ac9056d8db8de292299e1224a1a1d7'; // 예전에 공개됐던 시연용 키. ADMIN_KEY로 정해도 받지 않습니다
const ADMIN_KEY_MIN = 10;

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
function adminKey() { // api/daily.js 와 같은 기준
  const k = String(process.env.ADMIN_KEY || '');
  return k.length >= ADMIN_KEY_MIN && !safeEq(sha('mukhompy-admin:' + k.toUpperCase()), OLD_DEMO_HASH) ? k : null;
}
function isAdmin(req) {
  const key = String(req.headers['x-admin-key'] || ''); const want = adminKey();
  return !!key && !!want && safeEq(sha(key), sha(want));
}
async function readKey() { // 없으면 새로 만든다
  await redis(['SET', READ, crypto.randomBytes(9).toString('hex'), 'NX']);
  return String(await redis(['GET', READ]) || '');
}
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
  res.setHeader('X-Robots-Tag', 'noindex');
  res.end(JSON.stringify(obj));
}
const isBook = b => Number.isInteger(b) && b >= 1 && b <= 66;
const num = n => Number.isInteger(n) && n >= 1 && n <= 200;
const str = (s, n) => String(s == null ? '' : s).slice(0, n);
// 정해진 칸만 남긴다. 하나라도 이상하면 그 책은 받지 않는다
function cleanRows(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 3000) return null;
  const out = [];
  for (const r of rows) {
    if (!Array.isArray(r) || !num(r[0]) || !num(r[1]) || typeof r[2] !== 'string') return null;
    const x = [r[0], r[1], str(r[2], 2000), num(r[3]) ? r[3] : 0, str(r[4], 200), str(r[5], 1500)];
    while (x.length > 3 && !x[x.length - 1]) x.pop();
    out.push(x);
  }
  return out;
}

module.exports = async function handler(req, res) {
  if (!redisConf()) return send(res, 503, { error: 'no_store', message: '저장소가 아직 연결되지 않았어요.' });
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET') {
      const raw = await redis(['GET', META]); let meta = null;
      try { meta = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { /* 없는 것으로 봄 */ }
      const ed = meta && EDITIONS[meta.ed];
      if (url.searchParams.has('key')) return isAdmin(req) ? send(res, 200, { key: await readKey() }) : send(res, 401, { error: 'admin', message: '관리자 키가 맞지 않아요.' });
      if (!url.searchParams.has('b')) return send(res, 200, ed ? { ready: true, ed: meta.ed, name: ed.name, credit: ed.credit, at: meta.at } : { ready: false });
      const b = Number(url.searchParams.get('b'));
      if (!isBook(b)) return send(res, 400, { error: 'bad' });
      const want = String(await redis(['GET', READ]) || '');
      if (!want || !safeEq(sha(String(req.headers['x-read-key'] || '')), sha(want))) return send(res, 403, { error: 'key', message: '반 링크로 열어 주세요.' });
      if (!ed) return send(res, 404, { error: 'none', message: '본문이 아직 올라오지 않았어요.' });
      const s = await redis(['GET', KEY(b)]);
      if (!s) return send(res, 404, { error: 'none', message: '본문이 아직 올라오지 않았어요.' });
      return send(res, 200, { rows: JSON.parse(zlib.gunzipSync(Buffer.from(s, 'base64')).toString('utf8')) });
    }
    if (!isAdmin(req)) return send(res, 401, { error: 'admin', message: adminKey() ? '관리자 키가 맞지 않아요.' : `Vercel에 관리자 키(ADMIN_KEY, ${ADMIN_KEY_MIN}자 이상)를 먼저 정해 주세요.` });
    if (req.method === 'POST') {
      const body = await readBody(req);
      if (body.finish) {
        if (!EDITIONS[body.finish]) return send(res, 400, { error: 'bad', message: '번역본을 골라 주세요.' });
        const n = Number(await redis(['EXISTS', ...BOOKS.map(KEY)]));
        if (n !== 66) return send(res, 409, { error: 'part', message: `66권 가운데 ${n}권만 올라왔어요. 다시 올려 주세요.` });
        const meta = { ed: body.finish, at: Date.now() };
        await redis(['SET', META, JSON.stringify(meta)]);
        return send(res, 200, { ok: true, ready: true, ...meta, ...EDITIONS[body.finish] });
      }
      const rows = isBook(body.b) ? cleanRows(body.rows) : null;
      if (!rows) return send(res, 400, { error: 'bad', message: '본문 형식을 읽지 못했어요.' });
      await redis(['SET', KEY(body.b), zlib.gzipSync(Buffer.from(JSON.stringify(rows), 'utf8')).toString('base64')]);
      return send(res, 200, { ok: true, n: rows.length });
    }
    if (req.method === 'DELETE') {
      await redis(['DEL', META, READ, ...BOOKS.map(KEY)]);
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: '저장소에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.' });
  }
};
