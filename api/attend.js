/* 묵상홈피 · 출석 체크 API (Vercel 서버리스 함수, 저장소는 나눔 게시판과 같은 Upstash Redis)
 *
 * 저장하는 것
 *   mh:att:roster        관리자가 넣은 명단 { classes: [{ n: 반, m: [{ id, n: 이름 }] }] }. 400일 동안 고치지 않으면 자동 삭제
 *   mh:att:d:날짜        그날 온 사람 { 명단 id: { t: 누른 시각, r: 성경 읽음, a: 선생님이 표시 } }. 이름은 없음. 90일 뒤 자동 삭제
 *   mh:att:x:날짜        명단과 맞지 않은 이름 { c, n, t }. 14일 뒤 자동 삭제
 * 명단과 이름은 관리자에게만 보냅니다. 학생에게는 반 이름만 보내고, 적은 이름이 명단에 있는지도 알려 주지 않아요.
 * 명단이나 이름을 이 저장소(코드)에 적지 마세요. 저장소가 공개예요.
 *
 * GET  /api/attend                                   { open, classes: [반 이름] } (누구나)
 * POST /api/attend  {code, cls, name, read, agree}   오늘 왔어요 (입장 코드 필요)
 * GET  /api/attend?week=YYYY-MM-DD + x-admin-key     그 주(일~토) 출석과 명단 (관리자)
 * POST /api/attend  {roster: '반: 이름, 이름\n...'} + x-admin-key     명단 저장
 * POST /api/attend  {mark: {date, id, on}} + x-admin-key              선생님이 직접 표시하거나 지우기
 * DELETE /api/attend?x=...&date=... + x-admin-key    명단에 없는 이름 하나 지우기
 * DELETE /api/attend?all=1 + x-admin-key             명단과 출석 기록 모두 지우기
 *
 * 다른 화면과 달리 시연용 관리자 키로는 열리지 않습니다. Vercel에 ADMIN_KEY(10자 이상)를 정하기 전에는 아무것도 저장하지 않아요.
 */
const crypto = require('crypto');

const ROSTER = 'mh:att:roster';
const ROSTER_TTL = String(400 * 86400);
const DAY_TTL = String(90 * 86400);
const X_TTL = String(14 * 86400);
const LIM = { cls: 12, name: 12, classes: 30, people: 300, unknown: 60, keyMin: 10 };
const DEMO_ADMIN_KEY = 'TEACHER2026';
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
function adminKey() { // 제대로 정한 관리자 키만. 없거나 시연용이거나 짧으면 null
  const k = String(process.env.ADMIN_KEY || '');
  return k.length >= LIM.keyMin && k.toUpperCase() !== DEMO_ADMIN_KEY ? k : null;
}
function codeOk(code) {
  const norm = String(code || '').trim().toUpperCase();
  return !!norm && safeEq(sha('mukhompy:' + norm), process.env.ENTRY_CODE_HASH || DEMO_ENTRY_HASH);
}
const clip = (s, n) => Array.from(String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ')).slice(0, n).join('').trim();
const nameKey = s => String(s).normalize('NFC').replace(/\s+/g, '').toLowerCase();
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
const kstToday = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
function addDays(ymd, n) { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(new Date(s + 'T00:00:00Z'));
function weekOf(ymd) { const sun = addDays(ymd, -new Date(ymd + 'T00:00:00Z').getUTCDay()); return Array.from({ length: 7 }, (_, i) => addDays(sun, i)); }
const dayKey = d => `mh:att:d:${d}`;
const xKey = d => `mh:att:x:${d}`;
function parseHash(raw) {
  const out = {}; const arr = Array.isArray(raw) ? raw : Object.entries(raw || {}).flat();
  for (let i = 0; i + 1 < arr.length; i += 2) { try { out[arr[i]] = typeof arr[i + 1] === 'string' ? JSON.parse(arr[i + 1]) : arr[i + 1]; } catch (e) { /* skip */ } }
  return out;
}
async function getRoster() {
  const raw = await redis(['GET', ROSTER]);
  try { const r = typeof raw === 'string' ? JSON.parse(raw) : raw; return r && Array.isArray(r.classes) ? r : { classes: [] }; } catch (e) { return { classes: [] }; }
}
const ipOf = req => String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim() || 'unknown';
async function overLimit(kind, req, max, sec) {
  const k = `mh:att:rl:${kind}:` + sha('a:' + ipOf(req)).slice(0, 16);
  const n = await redis(['INCR', k]);
  if (n === 1) await redis(['EXPIRE', k, String(sec)]);
  return n > max;
}

// '중2 남: 홍길동, 김철수' 한 줄에 한 반. 이미 있던 사람은 id를 그대로 두어 지난 출석이 이어지게 한다.
function parseRoster(text, old) {
  const ids = new Map();
  old.classes.forEach(c => c.m.forEach(p => ids.set(c.n + '\n' + nameKey(p.n), p.id)));
  const classes = []; let total = 0;
  for (const line of String(text || '').normalize('NFC').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = /^([^:：]+)[:：](.*)$/.exec(line);
    if (!m) return { error: `반 이름 뒤에 : 를 넣어 주세요. (${clip(line, 20)})` };
    if (Array.from(m[1].trim()).length > LIM.cls) return { error: `반 이름은 ${LIM.cls}자까지예요. (${clip(m[1], 20)})` };
    const n = clip(m[1], LIM.cls);
    if (!n) return { error: '반 이름이 비어 있는 줄이 있어요.' };
    let c = classes.find(x => x.n === n);
    if (!c) { c = { n, m: [] }; classes.push(c); }
    for (const part of m[2].split(/[,，、\/]/)) {
      const name = clip(part, 40); if (!name) continue;
      if (Array.from(name).length > LIM.name) return { error: `이름은 ${LIM.name}자까지예요. 이름 사이에 쉼표를 넣어 주세요. (${clip(name, 20)})` };
      if (c.m.some(p => nameKey(p.n) === nameKey(name))) return { error: `${n} 반에 ${name} 이름이 두 번 있어요. 이름이 같은 친구는 '${name}A', '${name}B'처럼 구분해 주세요.` };
      c.m.push({ id: ids.get(n + '\n' + nameKey(name)) || crypto.randomBytes(5).toString('hex'), n: name });
      total++;
    }
  }
  if (classes.length > LIM.classes || total > LIM.people) return { error: `명단은 ${LIM.classes}개 반, ${LIM.people}명까지 넣을 수 있어요.` };
  return { classes };
}
function findPerson(roster, cls, name) {
  const k = nameKey(name);
  const c = roster.classes.find(x => x.n === cls);
  const own = c && c.m.find(p => nameKey(p.n) === k);
  if (own) return own;
  const all = roster.classes.flatMap(x => x.m).filter(p => nameKey(p.n) === k); // 반을 잘못 골랐어도 한 명뿐이면 그 사람
  return all.length === 1 ? all[0] : null;
}

async function checkIn(req, res, b) {
  if (!codeOk(b.code)) return send(res, 403, { error: 'code', message: '입장 코드가 맞지 않아요.' });
  // 교회 와이파이에서는 여러 명이 같은 주소를 쓰므로 넉넉하게
  if (await overLimit('in', req, 60, 60)) return send(res, 429, { error: 'rate', message: '잠깐 뒤에 다시 눌러 줘.' });
  const roster = await getRoster();
  if (!roster.classes.length) return send(res, 409, { error: 'closed', message: '아직 출석 체크를 열지 않았어.' });
  const cls = clip(b.cls, LIM.cls); const name = clip(b.name, LIM.name);
  if (!name || !roster.classes.some(c => c.n === cls)) return send(res, 400, { error: 'empty', message: '반을 고르고 이름을 적어 줘.' });
  if (b.agree !== true) return send(res, 400, { error: 'agree', message: '안내를 읽고 체크해 줘.' });
  const date = kstToday(); const read = b.read === true;
  const p = findPerson(roster, cls, name);
  const key = p ? dayKey(date) : xKey(date);
  const field = p ? p.id : sha(cls + '\n' + nameKey(name)).slice(0, 16);
  const had = await redis(['HGET', key, field]);
  let old = null; try { old = had ? (typeof had === 'string' ? JSON.parse(had) : had) : null; } catch (e) { /* 새로 저장 */ }
  if (p || old || (await redis(['HLEN', key])) < LIM.unknown) {
    const v = { t: (old && old.t) || Date.now(), r: !!(read || (old && old.r)) };
    if (!p) { v.c = cls; v.n = name; }
    await redis(['HSET', key, field, JSON.stringify(v)]);
    await redis(['EXPIRE', key, p ? DAY_TTL : X_TTL]);
  }
  // 명단에 있든 없든 답은 똑같다 (명단을 짐작하지 못하게)
  return send(res, 200, { ok: true, date });
}

async function adminView(res, date) {
  const today = kstToday(); const days = weekOf(isYmd(date) ? date : today);
  const roster = await getRoster();
  const got = await Promise.all(days.flatMap(d => (d > today ? [{}, {}] : [redis(['HGETALL', dayKey(d)]), redis(['HGETALL', xKey(d)])])));
  const present = {}; const unknown = {};
  days.forEach((d, i) => {
    present[d] = parseHash(got[i * 2]);
    unknown[d] = Object.entries(parseHash(got[i * 2 + 1])).map(([id, v]) => ({ id, c: v.c, n: v.n, t: v.t, r: !!v.r }));
  });
  return send(res, 200, { today, days, classes: roster.classes, present, unknown });
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, 'http://x'); const q = url.searchParams;
  const ready = !!(redisConf() && adminKey());
  try {
    const sent = String(req.headers['x-admin-key'] || '');
    if (!sent && req.method === 'GET' && !q.has('week')) {
      const roster = ready ? await getRoster() : { classes: [] };
      return send(res, 200, { open: roster.classes.length > 0, classes: roster.classes.map(c => c.n) });
    }
    if (!redisConf()) return send(res, 503, { error: 'no_store', message: '저장소가 아직 연결되지 않았어요.' });
    if (!ready) return send(res, 503, { error: 'no_key', message: `출석 체크는 Vercel에 새 관리자 키(ADMIN_KEY, ${LIM.keyMin}자 이상)를 정한 다음에 쓸 수 있어요. 아이들 이름을 지키기 위해 시연용 키로는 열리지 않아요.` });

    if (!sent && req.method === 'POST') {
      const b = await readBody(req);
      if (!b.roster && !b.mark) return await checkIn(req, res, b);
    }

    // 여기부터 관리자. 키를 10번 틀리면 그 주소는 10분 동안 막는다.
    const fk = 'mh:att:rl:key:' + sha('a:' + ipOf(req)).slice(0, 16);
    if (Number(await redis(['GET', fk])) >= 10) return send(res, 429, { error: 'rate', message: '관리자 키를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.' });
    if (!safeEq(sha(sent), sha(adminKey()))) {
      if (sent) await overLimit('key', req, 10, 600);
      return send(res, 401, { error: 'admin', message: '관리자 키가 맞지 않아요.' });
    }

    if (req.method === 'GET') return await adminView(res, q.get('week'));
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (typeof b.roster === 'string') {
        const r = parseRoster(b.roster, await getRoster());
        if (r.error) return send(res, 400, { error: 'roster', message: r.error });
        if (r.classes.length) await redis(['SET', ROSTER, JSON.stringify({ classes: r.classes, updatedAt: Date.now() }), 'EX', ROSTER_TTL]);
        else await redis(['DEL', ROSTER]);
        return send(res, 200, { ok: true, classes: r.classes });
      }
      if (b.mark) {
        const { date, id, on } = b.mark; const today = kstToday();
        if (!isYmd(date) || date > today || date < addDays(today, -89)) return send(res, 400, { error: 'date', message: '지난 90일 안의 날짜만 고칠 수 있어요.' });
        if (!(await getRoster()).classes.some(c => c.m.some(p => p.id === id))) return send(res, 404, { error: 'not_found', message: '명단에 없는 사람이에요.' });
        if (on) await redis(['HSET', dayKey(date), id, JSON.stringify({ t: Date.now(), r: false, a: 1 })]);
        else await redis(['HDEL', dayKey(date), id]);
        // 지난 날짜를 고쳐도 보관 기간은 그날부터 90일
        if (on) await redis(['EXPIREAT', dayKey(date), String(Math.floor(new Date(addDays(date, 90) + 'T00:00:00+09:00') / 1000))]);
        return send(res, 200, { ok: true });
      }
      return send(res, 400, { error: 'bad' });
    }
    if (req.method === 'DELETE') {
      if (q.get('all') === '1') {
        const today = kstToday(); const keys = [ROSTER];
        for (let i = 0; i <= 91; i++) keys.push(dayKey(addDays(today, -i)), xKey(addDays(today, -i)));
        await redis(['DEL', ...keys]);
        return send(res, 200, { ok: true });
      }
      if (!isYmd(q.get('date')) || !q.get('x')) return send(res, 400, { error: 'bad' });
      await redis(['HDEL', xKey(q.get('date')), q.get('x')]);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: '잠깐 문제가 생겼어요. 조금 뒤에 다시 해 줘.' });
  }
};
