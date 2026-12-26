/* 묵상홈피 · 청소년부 묵상 나눔 게시판 API (Vercel 서버리스 함수)
 *
 * 저장소: Upstash Redis (Vercel → Storage → Upstash for Redis 를 이 프로젝트에 Connect 하면
 *         KV_REST_API_URL / KV_REST_API_TOKEN 환경변수가 자동으로 들어옵니다)
 *
 * GET    /api/posts                       공개글 목록 (누구나)
 * GET    /api/posts?all=1   + x-admin-key  공개글 + 비밀글 (관리자)
 * POST   /api/posts         {code, nick, avatar, ref, text, vis}  글 올리기 (입장 코드 필요)
 * DELETE /api/posts?id=...  + x-admin-key  글 지우기 (관리자)
 *
 * 관리자 키: 환경변수 ADMIN_KEY(10자 이상). 정하지 않으면 관리자 기능은 열리지 않습니다.
 * 입장 코드: 환경변수 ENTRY_CODE_HASH (없으면 js/church.js 와 같은 값)
 */
const crypto = require('crypto');

const LIST = 'mh:posts';
const MAX_POSTS = 1000;
const MAX = { nick: 12, text: 800, ref: 60 };
const DEMO_ENTRY_HASH = 'ec75ebeecd5a0aee4f8786c3461cec2f6e69782bc3c386d0bdec8587ea044a66';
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
function adminKey() { // 제대로 정한 관리자 키만. 없거나 짧거나 예전 시연용이면 null (api/attend.js 와 같은 기준)
  const k = String(process.env.ADMIN_KEY || '');
  return k.length >= ADMIN_KEY_MIN && !safeEq(sha('mukhompy-admin:' + k.toUpperCase()), OLD_DEMO_HASH) ? k : null;
}
function isAdmin(req) {
  const key = String(req.headers['x-admin-key'] || '');
  const want = adminKey();
  return !!key && !!want && safeEq(sha(key), sha(want));
}
function codeOk(code) {
  const norm = String(code || '').trim().toUpperCase();
  return !!norm && safeEq(sha('mukhompy:' + norm), process.env.ENTRY_CODE_HASH || DEMO_ENTRY_HASH);
}
const clip = (s, n) => Array.from(String(s || '').replace(/\r/g, '')).slice(0, n).join('').trim();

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
async function allPosts() {
  const raw = await redis(['LRANGE', LIST, '0', String(MAX_POSTS - 1)]);
  return (raw || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
}

function denyAdmin(res) {
  return send(res, 401, { error: 'admin', message: adminKey() ? '관리자 키가 맞지 않아요.' : `Vercel에 관리자 키(ADMIN_KEY, ${ADMIN_KEY_MIN}자 이상)를 먼저 정해 주세요.` });
}

module.exports = async function handler(req, res) {
  if (!redisConf()) return send(res, 503, { error: 'no_store', message: '게시판 저장소가 아직 연결되지 않았어요.' });
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET') {
      const posts = await allPosts();
      if (url.searchParams.get('all')) {
        if (!isAdmin(req)) return denyAdmin(res);
        return send(res, 200, { posts });
      }
      return send(res, 200, { posts: posts.filter(p => p.vis === 'public').slice(0, 200) });
    }

    if (req.method === 'POST') {
      const b = await readBody(req);
      if (!codeOk(b.code)) return send(res, 403, { error: 'code', message: '입장 코드가 맞지 않아요.' });
      const text = clip(b.text, MAX.text);
      const nick = clip(b.nick, MAX.nick);
      if (!nick || (!text && b.kind !== 'read')) return send(res, 400, { error: 'empty', message: '닉네임과 글을 적어 주세요.' });
      // 같은 주소에서 1분에 5개까지
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      const rk = 'mh:rl:' + sha(ip).slice(0, 16);
      const n = await redis(['INCR', rk]);
      if (n === 1) await redis(['EXPIRE', rk, '60']);
      if (n > 5) return send(res, 429, { error: 'rate', message: '잠깐 쉬었다가 다시 올려 줘.' });
      const post = {
        id: crypto.randomBytes(8).toString('hex'),
        at: Date.now(),
        nick,
        avatar: /^[a-z]{2,12}$/.test(String(b.avatar || '')) ? b.avatar : 'noah',
        mbti: /^[EI][SN][TF][JP]$/.test(String(b.mbti || '')) ? b.mbti : undefined,
        ref: clip(b.ref, MAX.ref),
        text,
        vis: b.vis === 'secret' ? 'secret' : 'public'
      };
      // 은혜나눔: 어느 주일 설교를 다시 생각한 글인지
      if (b.kind !== 'read' && /^20\d{2}-\d{2}-\d{2}$/.test(String(b.sermon || ''))) post.sermon = b.sermon;
      // 성경통독 인증 글: 읽은 책·장
      if (b.kind === 'read' && b.read && /^[1-3a-z]{3}$/.test(String(b.read.b || ''))) {
        const f = Math.max(1, Math.min(150, parseInt(b.read.from, 10) || 1));
        const t = Math.max(f, Math.min(150, parseInt(b.read.to, 10) || f));
        post.kind = 'read'; post.read = { b: b.read.b, n: clip(b.read.n, 10), from: f, to: t };
      }
      await redis(['LPUSH', LIST, JSON.stringify(post)]);
      await redis(['LTRIM', LIST, '0', String(MAX_POSTS - 1)]);
      return send(res, 201, { post });
    }

    if (req.method === 'DELETE') {
      if (!isAdmin(req)) return denyAdmin(res);
      const id = url.searchParams.get('id');
      const raw = await redis(['LRANGE', LIST, '0', String(MAX_POSTS - 1)]);
      const hit = (raw || []).find(s => { try { return JSON.parse(s).id === id; } catch (e) { return false; } });
      if (!hit) return send(res, 404, { error: 'not_found' });
      await redis(['LREM', LIST, '1', hit]);
      return send(res, 200, { ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 500, { error: 'server', message: '잠시 뒤에 다시 해 줘.' });
  }
};
