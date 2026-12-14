/* 묵상홈피 · 카이로스 청소년부 랭킹 API (Vercel 서버리스 함수, 저장소는 나눔 게시판과 같은 Upstash Redis)
 *
 * 참여한 학생만 올라가요. 저장하는 것: 닉네임, 캐릭터, 날짜별 하나님 앞에 머문 시간(초), 지금 머무는 중인지.
 * 일기 내용은 올라가지 않아요. 기록은 40일 뒤 자동으로 지워져요.
 *
 * GET  /api/rank?range=day|week&date=YYYY-MM-DD&pid=...   오늘 / 이번 주(일~토) 순위
 * POST /api/rank  {code, pid, nick, avatar, date, sec, live}   내 오늘 기록 올리기 (입장 코드 필요)
 * POST /api/rank  {code, pid, leave: true, date}               랭킹에서 빠지기 (최근 기록 지움)
 */
const crypto = require('crypto');

const DAY_CAP = 6 * 3600;           // 하루 최대 6시간까지만 인정
const TTL = String(40 * 86400);     // 40일 뒤 자동 삭제
const LIVE_MS = 3 * 60 * 1000;      // 3분 안에 신호가 있으면 '지금 머무는 중'
const DEMO_ENTRY_HASH = 'ec75ebeecd5a0aee4f8786c3461cec2f6e69782bc3c386d0bdec8587ea044a66';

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
function codeOk(code) {
  const norm = String(code || '').trim().toUpperCase();
  return !!norm && safeEq(sha('mukhompy:' + norm), process.env.ENTRY_CODE_HASH || DEMO_ENTRY_HASH);
}
const clip = (s, n) => Array.from(String(s || '').replace(/[\r\n]/g, ' ')).slice(0, n).join('').trim();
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
// 한국 시간 기준 날짜
function kstToday() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
function addDays(ymd, n) { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const key = d => `mh:k:${d}`;
function weekOf(ymd) { const d = new Date(ymd + 'T00:00:00Z'); const sun = addDays(ymd, -d.getUTCDay()); return Array.from({ length: 7 }, (_, i) => addDays(sun, i)); }
function parseHash(arr) { // HGETALL 결과 [f1, v1, f2, v2, ...]
  const out = []; for (let i = 0; i + 1 < (arr || []).length; i += 2) { try { out.push([arr[i], JSON.parse(arr[i + 1])]); } catch (e) { /* skip */ } }
  return out;
}

module.exports = async function handler(req, res) {
  if (!redisConf()) return send(res, 503, { error: 'no_store', message: '랭킹 저장소가 아직 연결되지 않았어요.' });
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET') {
      const today = kstToday();
      let date = url.searchParams.get('date'); if (!isYmd(date) || Math.abs((new Date(date) - new Date(today)) / 86400000) > 1) date = today;
      const range = url.searchParams.get('range') === 'week' ? 'week' : 'day';
      const me = String(url.searchParams.get('pid') || '');
      const days = range === 'week' ? weekOf(date) : [date];
      const sums = new Map(); const now = Date.now();
      for (const d of days) {
        for (const [pid, v] of parseHash(await redis(['HGETALL', key(d)]))) {
          const cur = sums.get(pid) || { n: v.n, a: v.a, s: 0, t: 0, live: false };
          cur.s += Math.max(0, Math.min(DAY_CAP, Number(v.s) || 0));
          if ((v.t || 0) >= cur.t) { cur.n = v.n; cur.a = v.a; cur.t = v.t || 0; }
          if (d === date && v.live && now - (v.t || 0) < LIVE_MS) cur.live = true;
          if (pid === me) cur.mine = true;
          sums.set(pid, cur);
        }
      }
      const list = [...sums.values()].filter(x => x.s >= 60 || x.live).sort((a, b) => b.s - a.s);
      const myRank = list.findIndex(x => x.mine) + 1;
      return send(res, 200, {
        range, date, total: list.length, liveCount: list.filter(x => x.live).length, myRank,
        list: list.slice(0, 30).map(x => ({ n: x.n, a: x.a, s: x.s, live: x.live, mine: !!x.mine }))
      });
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (!codeOk(b.code)) return send(res, 403, { error: 'code', message: '입장 코드가 맞지 않아요.' });
      const pid = String(b.pid || '');
      if (!/^[a-z0-9]{8,24}$/.test(pid)) return send(res, 400, { error: 'pid' });
      const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      const rk = 'mh:krate:' + sha('k:' + ip).slice(0, 16);
      const n = await redis(['INCR', rk]);
      if (n === 1) await redis(['EXPIRE', rk, '60']);
      if (n > 20) return send(res, 429, { error: 'rate', message: '잠깐 뒤에 다시 해 줘.' });
      const today = kstToday();
      if (b.leave) {
        for (let i = -7; i <= 1; i++) await redis(['HDEL', key(addDays(today, i)), pid]);
        return send(res, 200, { ok: true });
      }
      const date = isYmd(b.date) && Math.abs((new Date(b.date) - new Date(today)) / 86400000) <= 1 ? b.date : today;
      const nick = clip(b.nick, 12) || '익명';
      const avatar = /^[a-z]{2,12}$/.test(String(b.avatar || '')) ? b.avatar : 'noah';
      const sec = Math.max(0, Math.min(DAY_CAP, Math.floor(Number(b.sec) || 0)));
      await redis(['HSET', key(date), pid, JSON.stringify({ n: nick, a: avatar, s: sec, live: !!b.live, t: Date.now() })]);
      await redis(['EXPIRE', key(date), TTL]);
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: '잠깐 문제가 생겼어요. 조금 뒤에 다시 해 줘.' });
  }
};
