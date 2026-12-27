{
const LINK = window.claude?.use ? 'https://claude.ai/artifact/HR8F19uDg3bnjxfsFGfPW5' : location.origin + location.pathname; // 마이크가 막힌 곳에서 브라우저로 열 주소
const NAMES = '창세기 출애굽기 레위기 민수기 신명기 여호수아 사사기 룻기 사무엘상 사무엘하 열왕기상 열왕기하 역대상 역대하 에스라 느헤미야 에스더 욥기 시편 잠언 전도서 아가 이사야 예레미야 예레미야애가 에스겔 다니엘 호세아 요엘 아모스 오바댜 요나 미가 나훔 하박국 스바냐 학개 스가랴 말라기 마태복음 마가복음 누가복음 요한복음 사도행전 로마서 고린도전서 고린도후서 갈라디아서 에베소서 빌립보서 골로새서 데살로니가전서 데살로니가후서 디모데전서 디모데후서 디도서 빌레몬서 히브리서 야고보서 베드로전서 베드로후서 요한일서 요한이서 요한삼서 유다서 요한계시록'.split(' ');
const CH = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
// 읽기표는 plan.json: [날짜, [[책, 첫 장, 끝 장], ...]]. PDF 읽기표와 같은 일정이고, 빈 목록은 따라잡기 날
let PLAN = [];
const FIRST = 40; // 마태복음부터 시작해 요한계시록 다음에 창세기로 간다
// 번역본. dir에 books와 같은 형식의 폴더 이름을 넣으면 그 본문을 화면에 보여 준다.
// 새번역 본문은 공개 저장소에 두지 않고 관리자가 서버에 올린다(api/bible.js). 올라오면 dir이 'api'가 되고 개역한글 대신 새번역이 나온다
const TEXTS = { sae: { name: '새번역', dir: '', credit: '성경전서 새번역 · 대한성서공회' }, krv: { name: '개역한글', dir: 'books', credit: '성경전서 개역한글판 · 대한성서공회' },
  // 아래 셋은 본인 계정에 비공개로 넣어 둔 본문이 있을 때만 보인다
  both: { name: '함께 보기', mine: 1, img: 1, dir: 'mine', credit: '표준새번역 · 대한성서공회, 메시지 신약 · 복 있는 사람' }, pyo: { name: '표준새번역', mine: 1, dir: 'mine', credit: '성경전서 표준새번역 · 대한성서공회' }, msg: { name: '메시지', mine: 1, img: 1, dir: 'mine', credit: '메시지 신약 · 복 있는 사람' } };
const verList = () => (TEXTS.sae.dir ? ['both', 'pyo', 'msg', 'sae'] : ['both', 'pyo', 'msg', 'krv', 'sae']).filter(k => !TEXTS[k].mine || Store.mine && !(TEXTS[k].img && pos.b < 40)); // 메시지는 신약만 있다
const cur = () => { const l = verList(); return l.includes(ver) ? ver : l.includes('pyo') && TEXTS[ver]?.img ? 'pyo' : l.includes('krv') ? 'krv' : 'sae'; };
const BSK = { 40: 'mat', 41: 'mrk', 46: '1co' }; // 장까지 바로 열리는지 확인한 책
const yvUrl = (b, c) => `https://www.bible.com/ko/bible/142/${USFM[b - 1].toUpperCase()}.${c}.RNKSV`; // 유버전 새번역
const saeUrl = (b, c) => 'https://www.bskorea.or.kr/bible/korbibReadpage.php' + (BSK[b] ? `?version=SAENEW&book=${BSK[b]}&chap=${c}` : '');
const GOAL = 10 * 60; // 하루 10분이면 해가 다 뜬다
const credit = () => TEXTS[text()].credit;
const text = () => TEXTS[cur()].dir ? cur() : 'krv'; // 실제로 화면에 나오는 본문
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem('ms.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ms.' + k, JSON.stringify(v)); } catch {} } };
const pad = n => String(n).padStart(2, '0');
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };
const human = s => s < 60 ? Math.round(s) + '초' : s < 3600 ? Math.floor(s / 60) + '분' : Math.floor(s / 3600) + '시간 ' + Math.floor(s % 3600 / 60) + '분';
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const when = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`; };
const unit = b => b === 19 ? '편' : '장';
const ref = (b, c) => `${NAMES[b - 1]} ${c}${unit(b)}`;
const vref = (b, c, v, e) => `${NAMES[b - 1]} ${c}:${v}${e ? '-' + e : ''}`;
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

let tab = 'home', range = 'week', pos = ls.get('pos', { b: FIRST, c: 1 }), planM = '', planTab = 'plan', ver = ls.get('ver', 'krv');
if (!ls.get('plan1', 0)) { pos = { b: FIRST, c: 1 }; ls.set('pos', pos); ls.set('plan1', 1); } // 읽기표가 생기면서 시작을 마태복음으로
const IN = !!window.claude?.use; // Claude 안에서 열렸는지, 따로 올린 주소인지
let downloads = IN ? null : { save({ filename, data }) { const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } };
const loadPlan = () => fetch('plan.json').then(r => r.json()).then(p => { PLAN = p; }).catch(() => {});
if (IN) claude.use('downloads').then(d => { downloads = d; }).catch(() => {});

/* 묵상홈피와 같은 모습: 설정(밝게·어둡게, 글자 크기)과 교회력 테마를 똑같이 따른다 (js/app.js 의 applySettings) */
const HOMPY = (() => { try { return JSON.parse(localStorage.getItem('mukhompy:v1')) || {}; } catch { return {}; } })();
const LOOK = window.MH_SEASONS?.newYear((window.MH_CHURCH || {}).newYear), SEASON = window.MH_SEASONS?.current((window.MH_CHURCH || {}).season || 'auto');
{
  const r = document.documentElement, st = HOMPY.settings || {}, set = (k, v) => v ? r.setAttribute(k, v) : r.removeAttribute(k);
  set('data-theme', st.theme && st.theme !== 'auto' && st.theme); set('data-fs', st.fs && st.fs !== 'm' && st.fs);
  if (SEASON) { set('data-season', SEASON.id); set('data-lit', SEASON.id === 'advent' && (window.MH_CHURCH || {}).adventLook === 'christmas' ? 'christmas' : SEASON.lit); }
  if (LOOK) { set('data-season', 'newyear'); set('data-lit', LOOK.look); const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = getComputedStyle(r).getPropertyValue('--sky-top').trim() || tc.content; }
}
const seasonPill = () => LOOK ? `<a class="season-pill" href="/#/season">${LOOK.look === 'snow' ? '☃️' : '🌅'} ${LOOK.dday ? `새해 D-${LOOK.dday}` : `${LOOK.year} 새해`}</a>` : SEASON ? `<a class="season-pill" href="/#/season">${SEASON.ico} ${SEASON.id === 'advent' ? `대림절 ${SEASON.adventWeek}주` : SEASON.name}</a>` : '';
const SITE = [['home', '홈', '🏠'], ['church', 'Youth 소식', '📢'], ['message', 'Message', '🕯️'], ['read', '성경통독', '📚'], ['qt', '카이로스QT', '⏳'], ['diary', '마음일기', '📅'], ['share', '은혜나눔', '📝'], ['praise', '찬양플리', '🎵'], ['guest', '방명록', '💌'], ['settings', '설정', '⚙️']]; // js/app.js 의 TABS 와 같게
const ALIAS = { samuel: 'daniel', joseph: 'paul', john: 'david', barnabas: 'esther' };
function profile() { // 묵상홈피에 만들어 둔 프로필. 잠금을 걸어 두었거나 아직 없으면 넣지 않는다
  const p = HOMPY.profile, st = HOMPY.settings || {}; if (!p || !p.nick || st.pinHash) return '';
  const a = ALIAS[p.avatar] || String(p.avatar || ''), n = doneSet().size;
  return `<aside class="profile" aria-label="프로필"><div class="today-is">TODAY IS <span>📖 말씀 읽는 날</span></div>
<div class="avatar-box" aria-hidden="true">${/^[a-z]+$/.test(a) ? `<img class="char-img" src="/img/chars/${st.charStyle === 'clay' ? 'clay/' : ''}${a}.webp" width="96" height="96" alt="">` : esc(a || '🙂')}</div>
<div><div class="nick">${esc(p.nick)}</div><div class="intro">${esc(p.intro || '오늘도 말씀 한 걸음 🌱')}</div><div class="mini-stats">${ban ? `<span class="pill">🙋 ${esc(ban)}</span>` : ''}<span class="pill">📖 읽은 장 ${n}</span><span class="pill">🎙️ 녹음 ${Store.list('rec').length}</span></div></div></aside>`;
}

let toastT;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 3800); }

/* 시트 */
let back = null;
function sheet(html) {
  if ($('veil').hidden) back = document.activeElement;
  const [, title = '', rest = html] = /^<h2>(.*?)<\/h2>([^]*)$/.exec(html) || [];
  $('sheet').innerHTML = `<div class="m-head"><h2>${title}</h2><button data-a="close" aria-label="닫기">✕</button></div><div class="m-body">${rest}</div>`;
  document.documentElement.classList.add('focus-lock');
  $('veil').hidden = false; $('sheet').scrollTop = 0; $('sheet').focus();
}
function closeSheet() { $('veil').hidden = true; document.documentElement.classList.toggle('focus-lock', !!R); $('sheet').innerHTML = ''; back?.focus?.(); }
$('veil').addEventListener('click', e => { if (e.target === $('veil')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('veil').hidden) closeSheet(); });

/* 집계 */
function secsByDay() { const m = {}; for (const s of Store.list('ses')) m[dayKey(s.at)] = (m[dayKey(s.at)] || 0) + s.sec; return m; }
function doneSet() { const d = new Set(); for (const s of Store.list('ses')) (s.done || []).forEach(x => d.add(x)); (R?.done || []).forEach(x => d.add(x)); return d; }

/* 읽기표 */
const md = iso => { const [, m, d] = iso.split('-').map(Number); return `${m}월 ${d}일`; };
const chsOf = day => day[1].flatMap(([b, a, z]) => [...Array(z - a + 1)].map((_, i) => b + '.' + (a + i)));
const label = day => day[1].length ? day[1].map(([b, a, z]) => `${NAMES[b - 1]} ${a}${z > a ? '-' + z : ''}${unit(b)}`).join(', ') : '따라잡기 날';
function doneAt() { const m = {}; for (const s of Store.list('ses')) for (const k of s.done || []) if (!m[k] || s.at < m[k]) m[k] = s.at; (R?.done || []).forEach(k => m[k] ??= R.at); return m; }
const recSet = () => new Set(Store.list('rec').map(x => x.b + '.' + x.c));
function planNow() {
  const now = dayKey(Date.now()), d = doneAt();
  return { now, d, today: PLAN.find(x => x[0] === now), late: PLAN.filter(x => x[0] < now).flatMap(chsOf).filter(k => !d[k]) };
}
const kref = k => ref(...k.split('.').map(Number));
const kattr = k => { const [b, c] = k.split('.'); return `data-b="${b}" data-c="${c}"`; };

/* 화면 */
const TABS = [['home', '오늘'], ['plan', '읽기표'], ['recs', '녹음'], ['vers', '구절'], ['log', '기록']];
function go(t) { tab = t; stopAudio(); render(); scrollTo(0, 0); }
function render() {
  const p = profile(), min = Math.floor((secsByDay()[dayKey(Date.now())] || 0) / 60);
  $('app').innerHTML = `<div class="hompy"><div class="topbar"><div class="counter">${seasonPill()}<span>TODAY <b>${min}</b>분</span><span>TOTAL <b>${doneSet().size}</b>장</span>${ban ? `<span class="ban">🙋 ${esc(ban)}</span>` : ''}</div><div class="hompy-title">사랑하는교회 청소년 홈피</div></div>
<div class="book ${p ? '' : 'solo'} ${tab === 'home' ? '' : 'ms-in'}"${p ? '' : ' style="grid-template-columns:minmax(0,1fr)"'}><nav class="tabs" aria-label="묵상홈피 메뉴">${SITE.map(([k, n, i]) => `<a class="tab" href="/#/${k}" ${k === 'read' ? 'aria-current="page"' : ''}><span class="t-ico" aria-hidden="true">${i}</span>${n}</a>`).join('')}</nav>${p}
<main class="main" id="main"><h2 class="sec-title">🎙️ 말씀읽기 <small>2027 성경 1독</small></h2><div class="subtabs" id="nav" role="navigation" aria-label="말씀읽기 메뉴">${TABS.map(([k, n]) => `<button data-a="tab" data-k="${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</div>${VIEW[tab]()}</main></div></div>
<p class="footer-note">🔒 기록과 녹음은 이 기기에만 · <a href="/#/privacy">개인정보 안내</a> · <a href="/#/help">도움이 필요할 때</a><br>폰트: 갈무리(OFL)</p>`;
}
const VIEW = {
  home() {
    const days = secsByDay(), now = new Date(), today = days[dayKey(now)] || 0, k = Math.min(1, today / GOAL);
    const wk = [...Array(7)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i); return { n: '일월화수목금토'[i], s: days[dayKey(d)] || 0, now: i === now.getDay() }; });
    return `<div class="stack" id="homeB">${/KAKAOTALK/i.test(navigator.userAgent) ? `<div class="card pink stack small"><p>카카오톡 안에서는 녹음이 안 되거나 기록이 사라질 수 있어요. 사파리나 크롬으로 열어 주세요.</p><a class="btn primary" href="kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}">브라우저로 열기</a></div>` : ''}${homePlan()}
<section class="kairos" aria-label="오늘 읽은 시간"><div class="k-head"><b>⏳ 오늘 말씀과 함께한 시간</b><span class="tiny">하루 10분</span></div><div class="k-body"><div class="k-clock">${clock(today)}</div><div class="read-bar"><span style="width:${k * 100}%"></span></div><p class="small">${k >= 1 ? '오늘 10분을 다 채웠어요 🎉' : today ? `${human(GOAL - today)} 더 읽으면 10분이에요` : '10분만 읽어 볼까요?'}</p>
<div class="k-week" aria-label="이번 주 읽은 시간">${wk.map(d => `<div class="kw ${d.now ? 'now' : ''}"><div class="kw-bar" title="${human(d.s)}"><i style="height:${Math.min(100, d.s / GOAL * 100)}%"></i></div><span>${d.n}</span></div>`).join('')}</div></div></section></div>`;
  },
  plan() {
    if (planTab === 'shelf') return VIEW.shelf();
    if (!PLAN.length) return `<div class="stack">${planSeg()}<p>읽기표를 불러오지 못했어요.</p><button class="btn primary" data-a="planLoad">다시 시도</button></div>`;
    const { now, d, late } = planNow(), recs = recSet(), months = [...new Set(PLAN.map(x => x[0].slice(0, 7)))];
    const m = planM || (months.includes(now.slice(0, 7)) ? now.slice(0, 7) : now < PLAN[0][0] ? months[0] : months.at(-1)), at = months.indexOf(m), days = PLAN.filter(x => x[0].startsWith(m)), all = days.flatMap(chsOf);
    const [Y, M] = m.split('-').map(Number), blank = new Date(Y, M - 1, +days[0][0].slice(8)).getDay();
    const cells = days.map(x => {
      const ks = chsOf(x), n = ks.filter(k => d[k]).length, full = ks.length && n === ks.length, mic = ks.some(k => recs.has(k));
      const st = full ? 'done' : !ks.length ? 'rest' : x[0] < now ? 'late' : '';
      return `<button class="day ${st} ${x[0] === now ? 'today' : ''}" style="--h:${ks.length ? n / ks.length * 100 : 0}%" data-a="day" data-d="${x[0]}" aria-label="${md(x[0])} ${label(x)}, ${ks.length ? `${ks.length}장 중 ${n}장 읽음` : ''}${mic ? ', 녹음 있음' : ''}"><span class="d-top"><b>${+x[0].slice(8)}</b><i>${mic ? '🎙️' : ''}</i></span><span class="em">${full ? '✅' : ''}</span><span class="d-min">${full ? '' : ks.length ? n + '/' + ks.length : '쉼'}</span></button>`;
    }).join('');
    const nav = (k, a, p) => `<button class="btn small" data-a="planGo" data-m="${months[k] || ''}" aria-label="${a}" ${months[k] ? '' : 'disabled'}>${p}</button>`;
    const stat = (n, v) => `<div class="stat"><b class="num">${v}</b><span>${n}</span></div>`;
    return `<div class="stack">${planSeg()}<div class="stat-grid">${stat('이달 읽음', `${all.filter(k => d[k]).length}/${all.length}`)}${stat('이달 녹음', all.filter(k => recs.has(k)).length)}${stat('밀린 장', late.length)}</div>
<div><div class="cal-head">${nav(at - 1, '지난달', '◀')}<b>${Y}년 ${M}월</b>${nav(at + 1, '다음 달', '▶')}</div>
<div class="cal"><div class="dow">일</div><div class="dow">월</div><div class="dow">화</div><div class="dow">수</div><div class="dow">목</div><div class="dow">금</div><div class="dow">토</div>${'<div class="day empty"></div>'.repeat(blank)}${cells}</div></div>
<p class="tiny muted">✅ 다 읽음 · 🎙️ 녹음 있음 · 점선은 밀린 날. 날짜를 누르면 그날 말씀을 보고 체크할 수 있어요.</p><button class="btn" data-a="share">📤 내 진도 보내기</button>${saveNote()}</div>`;
  },
  shelf() {
    const d = doneSet(), n = Array(67).fill(0); d.forEach(x => n[+x.split('.')[0]]++);
    const row = (a, z) => `<div class="shelf">${NAMES.slice(a, z).map((x, i) => { const b = a + i + 1; return `<button class="bk" data-a="book" data-b="${b}" style="--h:${n[b] / CH[b - 1] * 100}%" aria-label="${x}, ${CH[b - 1]}${unit(b)} 중 ${n[b]}${unit(b)} 읽음"><span>${x}</span></button>`; }).join('')}</div>`;
    return `<div class="stack">${planSeg()}<div class="card mint small stack"><span>내 통독 진도 <b>${d.size}</b> / 1189장 (${(d.size / 11.89).toFixed(1)}%)</span><div class="read-bar"><span style="width:${Math.min(100, d.size / 11.89)}%"></span></div><span>읽은 만큼 책이 차올라요.</span></div><h3 class="sec-title">구약 <small>39권</small></h3>${row(0, 39)}<h3 class="sec-title">신약 <small>27권</small></h3>${row(39, 66)}<p class="tiny muted">본문: ${credit()}</p></div>`;
  },
  recs() {
    const l = Store.list('rec');
    return `<div class="stack">${l.length ? `<div class="row between"><span class="small muted">${l.length}개 · ${human(l.reduce((a, x) => a + x.dur, 0))}</span><button class="btn small" data-a="import">📂 파일 가져오기</button></div>` + l.map(recItem).join('') : `<div class="card paper stack"><b>아직 녹음이 없어요</b><p class="small">말씀을 펴고 아래쪽 녹음 버튼을 누르면 소리 내어 읽은 목소리가 여기에 모여요.</p><button class="btn primary block" data-a="start">🎙️ ${ref(pos.b, pos.c)} 읽으며 녹음하기</button><button class="btn" data-a="import">📂 녹음 파일 가져오기</button></div>`}${saveNote()}</div>`;
  },
  vers() {
    const l = Store.list('ver');
    return `<div class="stack">${l.length ? l.map(x => `<div class="card stack"><div class="hd"><b>🔖 ${vref(x.b, x.c, x.v, x.e)}</b><span class="tiny muted">${when(x.at)}</span></div><q class="verse">${esc(x.t)}</q><div class="row"><button class="btn small primary" data-a="card" data-id="${esc(x.id)}">카드 만들기</button><button class="btn small" data-a="open" data-b="${+x.b}" data-c="${+x.c}">펼치기</button><button class="btn small danger" data-a="del" data-id="${esc(x.id)}">삭제</button></div></div>`).join('') : `<div class="card paper stack"><b>마음에 남은 구절을 모아 보세요</b><p class="small">읽다가 구절을 누르면 여기에 담거나 카드로 만들 수 있어요.</p><button class="btn primary block" data-a="start">📖 읽으러 가기</button></div>`}</div>`;
  },
  log() {
    const ses = Store.list('ses'), n = new Date(), Y = n.getFullYear(), M = n.getMonth(), D = n.getDate();
    let from, bins, idx;
    if (range === 'week') { from = new Date(Y, M, D - n.getDay()); bins = [...'일월화수목금토']; idx = d => d.getDay(); }
    else if (range === 'month') { from = new Date(Y, M, 1); bins = [...Array(new Date(Y, M + 1, 0).getDate())].map((_, i) => i % 7 ? '' : String(i + 1)); idx = d => d.getDate() - 1; }
    else { from = new Date(Y, 0, 1); bins = [...Array(12)].map((_, i) => String(i + 1)); idx = d => d.getMonth(); }
    const inR = ses.filter(s => s.at >= +from), v = bins.map(() => 0); inR.forEach(s => v[idx(new Date(s.at))] += s.sec);
    const max = Math.max(...v, 60), days = new Set(inR.map(s => dayKey(s.at))).size, chs = new Set(inR.flatMap(s => s.done || [])).size;
    const name = { week: '이번 주', month: '이번 달', year: '올해' };
    const stat = (n, v) => `<div class="stat"><b class="num">${v}</b><span>${n}</span></div>`;
    return `<div class="stack"><div class="chips">${Object.entries(name).map(([k, x]) => `<button class="chip" data-a="range" data-k="${k}" aria-pressed="${k === range}">${x}</button>`).join('')}</div>
<div class="stat-grid">${stat('읽은 시간', human(v.reduce((a, b) => a + b, 0)))}${stat('읽은 날', days + '일')}${stat('읽은 장', chs + '장')}</div>
<div class="card"><div class="bars" role="img" aria-label="${name[range]} 읽은 시간 그래프">${v.map((s, i) => `<div title="${human(s)}"><i style="--h:${s / max * 84}%"></i><span>${bins[i]}</span></div>`).join('')}</div></div>
${ses.length ? ses.slice(0, 60).map(s => `<div class="card stack"><div class="hd"><b>${s.done?.length ? s.done.map(x => ref(...x.split('.').map(Number))).join(', ') : ref(s.b, s.c)}</b><span class="small">${s.sec ? human(s.sec) : '직접 체크'}</span></div><div class="row between"><span class="tiny muted">${when(s.at)}${s.done?.length ? '' : ' · 읽는 중'}</span><button class="btn small danger" data-a="del" data-id="${esc(s.id)}">삭제</button></div></div>`).join('') : '<p class="small muted center">읽기를 마치면 시간과 읽은 장이 여기에 쌓여요.</p>'}${saveNote()}</div>`;
  }
};
const planSeg = () => `<div class="chips"><button class="chip" data-a="planTab" data-k="plan" aria-pressed="${planTab === 'plan'}">🗓️ 읽기표</button><button class="chip" data-a="planTab" data-k="shelf" aria-pressed="${planTab === 'shelf'}">📚 책장</button></div>`;
function homePlan() {
  const { now, d, late, today } = planNow();
  const box = (small, big, btns, bar) => `<article class="word-card"><div class="wc-head"><span>📖 ${small}</span><span>${md(now)} (${'일월화수목금토'[new Date().getDay()]})</span></div><div class="wc-body"><div class="wc-title">${big}</div>${bar || ''}${btns}<button class="btn ghost small" data-a="pick">다른 말씀 고르기</button></div></article>`;
  const cont = t => `<button class="btn primary block big" data-a="start">${ref(pos.b, pos.c)} ${t}</button>`;
  if (!PLAN.length) return box('이어서 읽기', ref(pos.b, pos.c), cont('읽기'));
  if (now < PLAN[0][0]) { const left = Math.round((Date.parse(PLAN[0][0]) - Date.parse(now)) / 864e5); return box(`${md(PLAN[0][0])}부터 성경 1독`, `${NAMES[FIRST - 1]} 시작까지 ${left}일`, cont('미리 읽기')); }
  const left = today ? chsOf(today).filter(k => !d[k]) : [], n = today ? chsOf(today).length : 0;
  const lateB = late.length ? `<button class="btn block" data-a="open" ${kattr(late[0])}>밀린 말씀 ${late.length}장, ${kref(late[0])}부터 읽기</button>` : '';
  const bar = n ? `<div class="small muted">${n}장 중 <b>${n - left.length}장</b> 읽음</div><div class="read-bar"><span style="width:${(n - left.length) / n * 100}%"></span></div>` : '';
  if (left.length) return box('오늘의 말씀', label(today), `<button class="btn primary block big" data-a="open" ${kattr(left[0])}>🎙️ ${kref(left[0])} 읽기</button>` + lateB, bar);
  return box(today ? (n ? label(today) : '따라잡기 날') : '1년 읽기표를 끝까지 왔어요', n ? '오늘 말씀을 다 읽었어요 🎉' : late.length ? '밀린 말씀을 읽는 날이에요' : '밀린 말씀이 없어요', lateB + cont('이어서 읽기'), bar);
}
function daySheet(iso) {
  const x = PLAN.find(p => p[0] === iso), d = doneAt(), recs = recSet(), ks = chsOf(x);
  sheet(`<h2>${md(iso)} ${ks.length ? '말씀' : '따라잡기 날'}</h2><p>${ks.length ? label(x) : '새로 읽을 말씀이 없는 날이에요. 밀린 말씀을 읽어 보세요.'}</p>${ks.map(k => `<div class="chk"><button class="tick" role="checkbox" aria-checked="${!!d[k]}" data-a="${d[k] ? 'uncheck' : 'check'}" data-k="${k}" data-d="${iso}" aria-label="${kref(k)} 읽음">${d[k] ? '✓' : ''}</button><div><b>${kref(k)}</b><p class="tiny muted">${d[k] ? when(d[k]) + '에 읽음' : '아직 안 읽음'}${recs.has(k) ? ', 녹음 있음' : ''}</p></div><button class="btn small ${d[k] ? '' : 'primary'}" data-a="open" ${kattr(k)}>${d[k] ? '다시 읽기' : '읽기'}</button></div>`).join('')}`);
}
async function sharePlan() {
  const { now, d, late } = planNow(), read = Object.keys(d).length, t = `성경 1독 ${md(now)} 진도\n전체 1,189장 중 ${read}장 읽음, 녹음 ${Store.list('rec').length}개\n${late.length ? `밀린 말씀 ${late.length}장` : '밀린 말씀 없음'}`;
  if (navigator.share && !IN) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(t); toast('진도를 복사했어요. 카톡에 붙여 넣어 보내세요.'); } catch { sheet(`<h2>내 진도</h2><p style="white-space:pre-line;user-select:text">${t}</p>`); }
}
const saveNote = () => `<p class="tiny muted">${{ cloud: '내 계정에 저장돼 있어서 다른 기기에서도 볼 수 있어요. 나만 볼 수 있어요.', local: IN ? '지금은 이 기기에만 저장돼요. 브라우저 데이터를 지우면 함께 사라져요.' : '기록과 녹음은 이 기기에만 저장되고 다른 사람은 볼 수 없어요. 아이폰은 공유 버튼에서 ‘홈 화면에 추가’한 뒤 그 아이콘으로 열어야 기록이 오래 남아요.', partial: '일부는 아직 이 기기에만 있어요. 연결되면 계정에 저장할게요.', full: '계정 저장 공간이 가득 찼어요. 오래된 녹음을 지우면 새 녹음도 계정에 저장돼요.' }[Store.status]}</p>`;
const recItem = x => `<div class="card stack item"><div class="hd"><b>🎙️ ${ref(x.b, x.c)}</b><span class="tiny muted">${when(x.at)}</span></div>
<div class="play" data-rec="${esc(x.id)}" data-dur="${+x.dur}"><button class="pp btn" data-a="play" data-id="${esc(x.id)}" aria-label="재생">${PLAY}</button><input type="range" min="0" max="${+x.dur}" step="0.1" value="0" aria-label="재생 위치"><span class="time tiny muted num">${clock(x.dur)}</span></div>
<div class="row">${canSend ? `<button class="btn small primary" data-a="send" data-id="${esc(x.id)}">카톡으로 보내기</button>` : ''}<button class="btn small" data-a="open" data-b="${+x.b}" data-c="${+x.c}" data-listen="${esc(x.id)}">본문 보며 듣기</button><button class="btn small" data-a="speed">${rate}배속</button>${downloads ? `<button class="btn small" data-a="file" data-id="${esc(x.id)}">파일로 저장</button>` : ''}<button class="btn small danger" data-a="del" data-id="${esc(x.id)}">삭제</button></div></div>`;

/* 재생 */
const audio = new Audio(); audio.preload = 'auto';
let playing = null, rate = ls.get('rate', 1), aurl = null, token = 0;
const box = () => playing && document.querySelector(`[data-rec="${CSS.escape(playing)}"]`);
function stopAudio() { token++; audio.pause(); playing = null; }
async function play(id) {
  if (playing === id && audio.src) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  stopAudio(); paint(); const my = token;
  let b = null; try { b = await Store.blob(id); } catch {}
  if (my !== token) return;
  if (!b) return toast('녹음을 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
  if (aurl) URL.revokeObjectURL(aurl);
  playing = id; audio.src = aurl = URL.createObjectURL(b); audio.playbackRate = audio.defaultPlaybackRate = rate;
  audio.play().catch(e => { if (e.name === 'NotAllowedError') toast('준비됐어요. 재생 버튼을 한 번 더 눌러 주세요.'); else if (e.name !== 'AbortError') toast('이 브라우저에서는 이 녹음 형식을 재생할 수 없어요.'); });
}
function paint() {
  document.querySelectorAll('[data-rec]').forEach(el => {
    const on = el.dataset.rec === playing, p = el.querySelector('.pp'), live = on && !audio.paused, d = +el.dataset.dur;
    p.innerHTML = live ? PAUSE : PLAY; p.setAttribute('aria-label', live ? '일시정지' : '재생');
    if (on) { el.querySelector('input').value = audio.currentTime; el.querySelector('.time').textContent = clock(audio.currentTime) + ' / ' + clock(d); }
  });
}
['play', 'pause', 'timeupdate', 'ended'].forEach(e => audio.addEventListener(e, paint));
document.addEventListener('input', e => { const el = e.target.closest?.('[data-rec]'); if (el && el === box()) audio.currentTime = +e.target.value; });

/* 본문 */
const cache = {};
const bible = fetch('/api/bible', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).then(x => { if (x.ready) Object.assign(TEXTS.sae, { name: x.name, credit: x.credit, dir: 'api' }); }).catch(() => {});
const entry = () => { try { return (HOMPY.joined || {}).code || ls.get('code', ''); } catch { return ''; } }; // 묵상홈피에 들어올 때 쓴 입장 코드
async function saeBook(b) {
  const r = await fetch('/api/bible?b=' + b, { cache: 'no-store', headers: { 'x-entry-code': encodeURIComponent(ls.get('code', '') || entry()) } });
  if (r.status === 403) throw 'code'; if (!r.ok) throw r.status; return (await r.json()).rows;
}
async function book(b) {
  const dir = TEXTS[text()].dir, id = dir + b;
  if (!cache[id]) cache[id] = (dir === 'mine' ? Store.mineBook(b) : dir === 'api' ? saeBook(b) : fetch(`${dir}/${b}.json`).then(r => { if (!r.ok) throw r.status; return r.json(); })).catch(e => { delete cache[id]; throw e; });
  return cache[id];
}

/* 읽기 + 타이머. R = 진행 중인 읽기 */
let R = null, listen = null;
const live = () => R && R.t0 != null ? (performance.now() - R.t0) / 1000 : 0;
const secs = () => R ? R.sec + live() : 0;
function pauseT() { if (R && R.t0 != null) { R.sec += live(); R.t0 = null; } draft(); tick(); }
function runT() { if (R && R.t0 == null && !R.off && !document.hidden) R.t0 = performance.now(); tick(); }
function draft() { ls.set('draft', R ? { at: R.at, sec: secs(), done: R.done, b: pos.b, c: pos.c, ts: Date.now() } : null); }
function tick() { if (!R) return; $('clock').textContent = clock(secs()) + (R.t0 == null ? ' 멈춤' : ''); $('clock').className = R.t0 == null ? 'off' : ''; if (rec) recPaint(); }
let beat = 0; setInterval(() => { if (R) { tick(); if (++beat % 8 === 0) draft(); } }, 500);
let lock = null;
async function awake() { try { if (R && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => {
  if (!R) return;
  if (document.hidden) { R.away = R.t0 != null; pauseT(); R.out = R.away && Date.now() - (R.link || 0) < 5000 ? Date.now() : 0; if (rec?.mr.state === 'recording' && !R.out) { rec.auto = true; recPause(); } }
  else { awake(); recBack(); if (R.away) { R.away = false; const out = R.out ? Math.min(3600, (Date.now() - R.out) / 1000) : 0; R.sec += out; R.out = R.link = 0; runT(); toast(rec?.cut ? '이 휴대폰은 다른 화면에서 녹음이 멈춰요. 지금부터 이어서 녹음할게요.' : out ? `새번역을 읽은 ${human(out)}을 더했어요.${rec ? ' 녹음도 이어졌어요.' : ''}` : rec ? '자리를 비운 동안 시간과 녹음을 멈춰 뒀어요.' : '자리를 비운 동안 시간을 멈춰 뒀어요.'); } if (rec) { rec.cut = false; if (rec.auto) { rec.auto = false; recResume(); } } }
});
addEventListener('pagehide', draft);

function openReader(b, c, opt = {}) {
  stopAudio(); closeSheet();
  if (!R) { const d = opt.draft; R = { at: d?.at || Date.now(), sec: d?.sec || 0, done: d?.done || [], t0: null, off: !!opt.listen }; }
  listen = opt.listen || null;
  $('reader').hidden = false; $('app').inert = true; document.documentElement.classList.add('focus-lock'); awake(); runT(); load(b, c);
}
async function load(b, c) {
  pos = { b, c }; ls.set('pos', pos); $('rScroll').scrollTop = 0;
  await Promise.race([bible, new Promise(ok => setTimeout(ok, 4000))]);
  if (!R || pos.b !== b || pos.c !== c) return;
  if (!TEXTS[cur()].dir && !listen) { shown = []; layout(); return drawSae(); }
  $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(b, c)}</h1><p class="small muted">본문을 불러오는 중이에요.</p>`;
  layout();
  if (cur() === 'msg' && !listen) { shown = []; return drawMsg(); }
  let rows, why; try { rows = await book(b); } catch (e) { rows = null; why = e; }
  if (!R || pos.b !== b || pos.c !== c) return;
  if (!rows && why === 'code') { shown = []; return drawCode(); }
  if (!rows) { $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(b, c)}</h1><p>본문을 불러오지 못했어요.</p><button class="btn primary" data-a="reload" style="margin-top:14px">다시 시도</button>`; return; }
  if (cur() !== 'msg') book(next(b, c)?.b || b).catch(() => {});
  drawText(rows.filter(r => r[0] === c));
}
const next = (b, c) => c < CH[b - 1] ? { b, c: c + 1 } : b === FIRST - 1 ? null : { b: b % 66 + 1, c: 1 };
const prev = (b, c) => { if (c > 1) return { b, c: c - 1 }; if (b === FIRST) return null; const p = b > 1 ? b - 1 : 66; return { b: p, c: CH[p - 1] }; };
const lastToday = () => { const { d, today } = planNow(), k = pos.b + '.' + pos.c, ks = today ? chsOf(today) : []; return ks.includes(k) && !d[k] && ks.every(x => x === k || d[x]); };
let shown = [];
function drawText(rows) {
  if (!TEXTS[cur()].dir && !listen) return drawSae();
  if (cur() === 'msg' && !listen) return drawMsg();
  shown = rows; const { b, c } = pos, sv = new Set(Store.list('ver').filter(x => x.b === b && x.c === c).map(x => x.v)), p = prev(b, c), x = listen && Store.list('rec').find(r => r.id === listen);
  $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(b, c)}</h1>${x ? '' : verSeg()}${x ? recItem(x).replace(/<div class="row">.*$/s, `<div class="row"><button class="btn small" data-a="speed">${rate}배속</button></div></div>`) : ''}` + rows.map(([, v, t, e, h, n]) => `${h ? `<h3>${esc(h)}</h3>` : ''}<div class="v${sv.has(v) ? ' saved' : ''}" role="button" tabindex="0" data-a="verse" data-v="${v}"><sup>${v}${e ? '-' + e : ''}</sup><span>${vtext(t)}${n ? `<small>${esc(n)}</small>` : ''}</span></div>`).join('')
    + `<div id="rEnd"></div>`;
  drawEnd();
}
const verSeg = () => { const l = verList(); return l.length < 2 ? '' : `<div class="chips" style="margin-bottom:14px">${l.map(k => `<button class="chip" data-a="ver" data-k="${k}" aria-pressed="${k === cur()}">${TEXTS[k].name}</button>`).join('')}</div>`; };
/* 메시지 쪽 그림. 그 장이 걸친 쪽을 모두 보여 준다 */
let pageRun = 0;
async function drawPages(el) {
  const { b, c } = pos, my = ++pageRun, list = Store.mine.msg.filter(x => x[1] === b && x[2] <= c && c <= x[3]);
  el.innerHTML = `<p class="tiny muted">메시지 ${ref(b, c)}이 있는 ${list.length}쪽이에요. 앞뒤 장이 함께 보일 수 있어요.</p>` + list.map(x => `<img class="pg" alt="메시지 신약 ${x[0] - 3}쪽" width="760" height="1270" data-p="${x[0]}">`).join('');
  for (const x of list) {
    let u = ''; try { u = await Store.minePage(x[0], x[4]); } catch {}
    if (my !== pageRun) { if (u) URL.revokeObjectURL(u); return; }
    const im = el.querySelector(`[data-p="${x[0]}"]`); if (!im) return;
    if (u) { im.onload = () => { URL.revokeObjectURL(u); im.removeAttribute('width'); im.removeAttribute('height'); }; im.src = u; } else im.replaceWith(Object.assign(document.createElement('p'), { textContent: '이 쪽을 불러오지 못했어요. 장을 다시 열어 주세요.' }));
  }
}
function layout() { // 함께 보기는 위아래(넓은 화면은 좌우)로 나눠 따로 넘긴다
  const both = cur() === 'both' && !listen;
  $('rBody').classList.toggle('two', both); $('mScroll').hidden = !both;
  if (both) { $('mScroll').scrollTop = 0; drawPages($('mText')); }
}
const vtext = t => esc(t).replace(/&#60;([^&]*?)(?:;[^&]*)?&#62;/g, '<strong class="hd2">$1</strong>');
function drawMsg() {
  $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(pos.b, pos.c)}</h1>${verSeg()}<div id="pgs"></div><div id="rEnd"></div>`;
  drawPages($('pgs')); drawEnd();
}
function drawSae() {
  const { b, c } = pos;
  $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(b, c)}</h1>${verSeg()}<div class="card yellow stack"><b>새번역 성경을 펴고 읽어 주세요</b><p class="small">갖고 있는 새번역 성경책을 보며 읽으면 시간과 녹음이 함께 남아요.</p><a class="btn primary sae" href="${yvUrl(b, c)}" target="_blank" rel="noopener">유버전에서 새번역 ${ref(b, c)} 보기</a><p class="tiny muted">유버전 앱이 있으면 앱으로, 없으면 웹으로 열려요. 녹음하기를 먼저 누르고 다녀오세요. 읽는 동안 시간은 계속 재요. 녹음은 휴대폰에 따라 멈출 수 있어요.</p><a class="small sae" href="${saeUrl(b, c)}" target="_blank" rel="noopener">대한성서공회에서 보기</a></div><div id="rEnd"></div>`;
  drawEnd();
}
function drawCode() { // 새번역 본문은 입장 코드를 아는 사람에게만
  const { b, c } = pos;
  $('rText').innerHTML = `<h1 class="sec-title">📖 ${ref(b, c)}</h1><form class="card yellow stack" id="codeF"><b>입장 코드를 한 번만 적어 주세요</b><p class="small">묵상홈피에 들어올 때 쓰는 청소년부 코드예요. 이 기기에 기억해 둘게요.</p><input class="input" type="text" id="code" autocomplete="off" autocapitalize="characters" maxlength="40" aria-label="입장 코드"><button class="btn primary block">본문 보기</button><p class="small" id="codeMsg" role="status">${ls.get('code', '') ? '코드가 맞지 않아요. 다시 적어 주세요.' : ''}</p></form><p class="small" style="margin-top:12px">코드를 모르면 <a class="sae" href="${yvUrl(b, c)}" target="_blank" rel="noopener">유버전에서 새번역 보기</a></p><div id="rEnd"></div>`;
  $('codeF').onsubmit = e => { e.preventDefault(); const v = $('code').value.trim(); if (!v) return; ls.set('code', v); load(b, c); };
  drawEnd();
}
function drawEnd() {
  if (!$('rEnd')) return;
  const { b, c } = pos, n = next(b, c), p = prev(b, c), did = doneSet().has(b + '.' + c), mine = Store.list('rec').filter(x => x.b === b && x.c === c && x.id !== listen);
  $('rEnd').innerHTML = `<button class="btn primary block big" data-a="done">${lastToday() ? '오늘 말씀을 다 읽었어요' : n ? `다 읽었어요, ${ref(n.b, n.c)}으로` : '다 읽었어요'}</button><div class="row"><button class="btn" data-a="finish">오늘은 여기까지</button>${p ? `<button class="btn" data-a="to" data-b="${p.b}" data-c="${p.c}">${ref(p.b, p.c)}</button>` : ''}</div>${did ? '<p class="tiny muted">읽은 적이 있는 장이에요.</p>' : ''}${mine.length ? '<h2 class="sec-title" style="margin:10px 0 0">이 장을 읽은 내 목소리</h2>' + mine.map(recItem).join('') : ''}${TEXTS[cur()].dir || listen ? `<p class="tiny muted">${credit()}</p>` : ''}`;
}
function markDone() { const k = pos.b + '.' + pos.c; if (!R.done.includes(k)) R.done.push(k); draft(); }
async function finish() {
  if (rec) await recStop();
  const sent = fresh; fresh = null;
  pauseT(); stopAudio();
  const s = R, n = s.done.length; R = null; ls.set('draft', null);
  try { lock?.release(); } catch {} lock = null;
  $('reader').hidden = true; $('app').inert = false; document.documentElement.classList.remove('focus-lock');
  const kept = await commit(s);
  tab = 'home'; render();
  if (kept) sheet(`<h2>${human(s.sec)} 동안 말씀과 함께했어요</h2><p>${n ? s.done.map(x => ref(...x.split('.').map(Number))).join(', ') + '을 읽었어요.' : `${ref(pos.b, pos.c)}부터 이어서 읽을 수 있어요.`}</p>${sent && canSend ? `<button class="btn primary block big" data-a="send" data-id="${esc(sent)}">녹음을 카톡으로 보내기</button><button class="btn" data-a="close">확인</button>` : '<button class="btn primary block big" data-a="close">확인</button>'}${n ? `<a class="btn" href="${proofUrl(s.done)}">통독 인증 글 올리기</a>` : ''}`);
}
async function commit(s) {
  if (s.sec < 5 && !s.done.length) return false;
  await Store.add('ses', { at: s.at, sec: Math.round(s.sec), done: s.done, b: pos.b, c: pos.c }); return true;
}

/* 녹음 */
let rec = null, starting = false;
const MIMES = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']; // 아이폰에서도 재생되는 형식 먼저
async function recStart() {
  if (starting || rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return noMic('NotSupported');
  starting = true; stopAudio(); ls.set('ask', Date.now());
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { starting = false; setTimeout(() => noMic(e.name), 900); return; } // 허용하면 페이지가 새로 열리므로 잠깐 기다린다
  starting = false; ls.set('ask', 0);
  if (!R) { stream.getTracks().forEach(t => t.stop()); return; }
  try {
    const mime = MIMES.find(m => MediaRecorder.isTypeSupported(m));
    const mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 40000 });
    const my = rec = { mr, stream, chunks: [], at: Date.now(), dur: 0, t0: performance.now(), b: pos.b, c: pos.c };
    mr.ondataavailable = e => { if (e.data.size) { my.chunks.push(e.data); my.last = performance.now(); } };
    stream.getAudioTracks()[0].onmute = () => { if (rec === my && document.hidden && mr.state === 'recording') { my.auto = my.cut = true; recPause(); } };
    my.end = new Promise(ok => mr.onstop = ok);
    mr.onerror = () => recStop();
    stream.getAudioTracks()[0].onended = () => { if (rec === my) { toast('마이크 연결이 끊겨서 여기까지 저장할게요.'); recStop(); } };
    mr.start(1000);
  } catch { stream.getTracks().forEach(t => t.stop()); rec = null; return noMic('NotSupported'); }
  R.off = false; runT(); meter(); recPaint();
}
const recSecs = () => rec ? rec.dur + (rec.t0 != null ? (performance.now() - rec.t0) / 1000 : 0) : 0;
function recPause() { if (rec?.mr.state !== 'recording') return; rec.dur = recSecs(); rec.t0 = null; rec.mr.pause(); recPaint(); }
function recResume() { if (rec?.mr.state !== 'paused') return; rec.mr.resume(); rec.t0 = performance.now(); recPaint(); }
function recBack() { // 새번역을 보고 돌아왔을 때: 휴대폰이 녹음을 멈췄다면 그 시간은 뺀다
  if (!rec || rec.t0 == null) return;
  const gap = performance.now() - (rec.last ?? rec.t0);
  if (gap > 3000) { rec.t0 += gap; rec.cut = true; }
}
async function recStop() {
  const r = rec; if (!r) return;
  const dur = recSecs(); rec = null;
  if (r.mr.state !== 'inactive') r.mr.stop();
  await r.end; r.stream.getTracks().forEach(t => t.stop()); r.ctx?.close().catch(() => {}); recPaint();
  const mime = (r.mr.mimeType || r.chunks[0]?.type || 'audio/mp4').split(';')[0], blob = new Blob(r.chunks, { type: mime });
  if (!blob.size || dur < 0.5) return toast('녹음된 소리가 없어요. 다시 눌러 녹음해 주세요.');
  const { ok, id } = await Store.add('rec', { b: r.b, c: r.c, at: r.at, dur: Math.round(dur * 10) / 10, mime, size: blob.size, ...(/opus|webm/.test(r.mr.mimeType) ? { opus: 1 } : {}) }, blob);
  toast(ok ? `${ref(r.b, r.c)} 녹음을 저장했어요.` : '이 브라우저가 저장을 막고 있어요. 이 화면을 닫으면 녹음이 사라져요.');
  if (ok) fresh = id;
  drawEnd();
}
function recPaint() {
  const on = !!rec, run = on && rec.t0 != null;
  $('recB').classList.toggle('on', on); $('recB').lastElementChild.textContent = on ? `${clock(recSecs())} 저장하기` : '녹음하기';
  $('recP').hidden = !on; $('recP').textContent = run ? '잠깐 멈춤' : '이어서 녹음'; $('lvl').hidden = !on;
}
function meter() {
  const my = rec, bars = $('lvl').children;
  try {
    const C = window.AudioContext || window.webkitAudioContext; my.ctx = new C(); const an = my.ctx.createAnalyser(); an.fftSize = 512;
    my.ctx.createMediaStreamSource(my.stream).connect(an); const d = new Uint8Array(an.fftSize);
    const id = setInterval(() => {
      if (rec !== my) return clearInterval(id);
      an.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128)); if (my.t0 == null) m = 0;
      [...bars].forEach((b, i) => b.style.height = Math.min(36, 4 + m * [.35, .6, .8, .6, .35][i]) + 'px');
    }, 100);
  } catch {}
}
function noMic(why) {
  if (rec) return;
  const none = why === 'NotFoundError';
  sheet(`<h2>${none ? '마이크를 찾지 못했어요' : '여기서는 마이크를 쓸 수 없어요'}</h2>${none ? '<p>마이크가 연결돼 있는지 확인해 주세요.</p>' : IN ? `<p>Claude 앱 안에서는 마이크가 막혀 있어요. 사파리에서 열면 녹음할 수 있어요.</p><p>주소를 복사한 뒤 사파리 주소창에 붙여 넣고 Claude에 로그인해서 열어 주세요.</p><button class="btn primary" data-a="copy">주소 복사</button><p class="tiny muted">이미 사파리라면 마이크를 거절한 상태예요. 주소창의 페이지 설정에서 마이크를 허용해 주세요.</p>` : '<p>카카오톡이나 인스타그램 안에서 열었다면 사파리나 크롬으로 다시 열어 주세요.</p><p>마이크를 거절했다면 주소창의 페이지 설정에서 허용할 수 있어요.</p>'}<p>아이폰 음성 메모로 녹음했다면 ‘파일에 저장’한 뒤 가져올 수도 있어요.</p><button class="btn" data-a="import">녹음 파일 가져오기</button>`);
}
$('pick').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 30e6) return toast('30MB보다 작은 파일만 가져올 수 있어요.');
  const u = URL.createObjectURL(f), a = new Audio();
  const dur = await new Promise(ok => { a.onloadedmetadata = () => ok(a.duration); a.onerror = () => ok(0); setTimeout(() => ok(0), 8000); a.preload = 'metadata'; a.src = u; });
  URL.revokeObjectURL(u);
  if (!isFinite(dur) || !dur) return toast('이 파일은 재생할 수 없는 형식이에요.');
  const { ok } = await Store.add('rec', { b: pos.b, c: pos.c, at: Date.now(), dur: Math.round(dur * 10) / 10, mime: f.type || 'audio/mp4', size: f.size }, new Blob([f], { type: f.type || 'audio/mp4' }));
  closeSheet(); drawEnd(); toast(ok ? `${ref(pos.b, pos.c)} 녹음으로 저장했어요.` : '이 브라우저가 저장을 막고 있어요. 화면을 닫으면 사라져요.');
});

/* 카톡으로 보내기: 휴대폰의 공유 창을 연다. 녹음마다 본인이 눌러야만 나간다 */
// 반별 링크: /malsseum?ban=m2b 처럼 연다. m1~h3(중1~고3), 뒤에 b(남)·g(여)는 선택. 그 밖의 글자는 반 이름 그대로 쓴다
const BANS = { m23g: '중2·3 여', m3ba: '중3 남 A', m3bb: '중3 남 B', h23b: '고2·3 남', h23g: '고2·3 여' }; // 합반과 A·B반. 출석 명단의 반 이름과 글자가 같아야 한다
const banName = v => { if (BANS[v]) return BANS[v]; const m = /^([mh])([1-3])([bg]?)$/.exec(v); return m ? `${m[1] === 'm' ? '중' : '고'}${m[2]}${m[3] === 'b' ? ' 남' : m[3] === 'g' ? ' 여' : ''}` : v.replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 12); };
{ const v = new URLSearchParams(location.search).get('ban'); if (v) ls.set('ban', banName(v)); }
const ban = ls.get('ban', '');
let sending = null, fresh = null; // fresh: 방금 끝낸 녹음
const canSend = !IN && !!navigator.canShare;
function offerSend() { const id = fresh; fresh = null; if (id && canSend) return prepSend(id, 1); }
const recName = x => { const day = PLAN.find(p => p[1].some(([b, a, z]) => b === x.b && a <= x.c && x.c <= z)); return `${day ? md(day[0]) + ' ' : ''}${ref(x.b, x.c)} 녹음`; };
async function toWav(blob) { // 아이폰에서 안 열릴 수 있는 형식(opus)은 어디서나 열리는 WAV로 바꾼다
  const C = window.AudioContext || window.webkitAudioContext, ac = new C(), src = await ac.decodeAudioData(await blob.arrayBuffer()); ac.close();
  const rateHz = 16000, off = new OfflineAudioContext(1, Math.ceil(src.duration * rateHz), rateHz), n = off.createBufferSource(); n.buffer = src; n.connect(off.destination); n.start();
  const d = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rateHz, true); v.setUint32(28, rateHz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}
async function prepSend(id, now) {
  const x = Store.list('rec').find(r => r.id === id); if (!x) return;
  sheet(`<h2>${recName(x)}</h2><p class="small muted">보낼 파일을 준비하고 있어요.</p>`);
  let b = null; try { b = await Store.blob(id); if (b && (x.opus || /webm/.test(x.mime))) b = await toWav(b); } catch { b = null; }
  if ($('veil').hidden) return;
  if (!b) return sheet('<h2>파일을 준비하지 못했어요</h2><p>녹음을 다시 재생해 본 뒤 한 번 더 눌러 주세요.</p>');
  const wav = b.type === 'audio/wav', mp3 = /mpeg|mp3/.test(b.type), ext = wav ? 'wav' : mp3 ? 'mp3' : 'm4a', name = `${recName(x)}.${ext}`;
  const file = (wav ? ['audio/wav'] : mp3 ? ['audio/mpeg'] : ['audio/x-m4a', 'audio/mp4']).map(type => new File([b], name, { type })).find(f => navigator.canShare({ files: [f] }));
  sending = file || null;
  sheet(file ? `<h2>${now ? '녹음을 저장했어요' : recName(x)}</h2><p>${now ? recName(x) + '을 카톡방에 보낼까요? ' : ''}아래 버튼을 누르고 카카오톡과 대화방을 고르면 녹음 파일이 전송돼요. 보낸 녹음은 그 방에 있는 사람이 모두 들을 수 있어요.</p><label class="small muted" for="who">${ban ? `이름을 적으면 파일 이름 앞에 ‘${esc(ban)}’과 함께 붙어요.` : '반과 이름을 적으면 파일 이름 앞에 붙어요.'} 안 적어도 되고, 이 기기에만 기억해요.</label><input id="who" class="input" type="text" maxlength="20" autocomplete="off" placeholder="${ban ? '예: 은혜' : '예: 중2 은혜'}" value="${esc(ls.get('who', ''))}"><button class="btn primary block big" data-a="sendNow">카톡으로 보내기</button>${now ? '<button class="btn" data-a="close">보내지 않기</button>' : ''}` : `<h2>이 브라우저에서는 바로 보낼 수 없어요</h2><p>파일로 저장한 뒤 카카오톡 대화방에서 파일로 보내 주세요.</p><button class="btn primary" data-a="file" data-id="${esc(id)}">파일로 저장</button>`);
}
async function sendNow() {
  const who = $('who').value.replace(/[\\/:*?"<>|]/g, ' ').trim(); ls.set('who', who);
  const by = [ban, who].filter(Boolean).join(' '), file = by ? new File([sending], `${by} ${sending.name}`, { type: sending.type }) : sending;
  try { await navigator.share({ files: [file] }); closeSheet(); } catch (e) { if (e.name !== 'AbortError') toast('보내지 못했어요. 파일로 저장한 뒤 카카오톡에서 보내 주세요.'); }
}

/* 구절 카드 */
const SKINS = [ // 미니홈피 화면처럼: 바깥 풍경, 틀, 종이
  ['눈밭', { sky: '#7fb4e2', bg: '#eaf4fc', frame: '#3f6fa8', dark: '#22406b', tab: '#2f5f9a', paper: '#ffffff', ink: '#24364d', dim: '#5c7088', scene: 'snow' }],
  ['해돋이', { sky: '#4b3f8f', bg: '#fdeee6', frame: '#f3a88c', dark: '#5a3f86', tab: '#4b3f8f', paper: '#ffffff', ink: '#33264d', dim: '#75688c', scene: 'sunrise' }],
  ['밤', { sky: '#0e1930', bg: '#142136', frame: '#2f5282', dark: '#0a1424', tab: '#35639c', paper: '#18243a', ink: '#e8f1fb', dim: '#a3b4c9', scene: 'snow-dark' }]];
let card = null;
const pic = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => window.MH_PICS ? MH_PICS.bitmap(src).then(ok, () => ok(null)) : ok(null); i.src = src; });
async function drawCard() {
  const { x, skin } = card, W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), k = SKINS[skin][1], F = "'Galmuri11','Apple SD Gothic Neo',sans-serif", at = vref(x.b, x.c, x.v, x.e);
  const box = (l, t, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(l + r, t); g.arcTo(l + w, t, l + w, t + h, r); g.arcTo(l + w, t + h, l, t + h, r); g.arcTo(l, t + h, l, t, r); g.arcTo(l, t, l + w, t, r); g.fill(); };
  const [im] = await Promise.all([pic(`scene-${k.scene}.png`), document.fonts.load("400 60px 'Galmuri11'", x.t), document.fonts.load("700 40px 'Galmuri11'", at)].map(p => p.catch(() => null)));
  g.fillStyle = k.bg; g.fillRect(0, 0, W, H); g.fillStyle = k.sky; g.fillRect(0, 0, W, 120);
  if (im) { g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, W, 264); }
  box(58, 238, W - 104, H - 290, 40, k.dark); box(48, 228, W - 104, H - 290, 40, k.dark); box(54, 234, W - 116, H - 302, 36, k.frame);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.setLineDash([14, 10]); g.strokeRect(74, 254, W - 156, H - 342); g.setLineDash([]);
  box(92, 272, W - 192, H - 378, 24, k.paper); g.save(); g.beginPath(); g.rect(92, 272, W - 192, 84); g.clip(); box(92, 272, W - 192, 140, 24, k.tab); g.restore();
  g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = `700 36px ${F}`; g.fillText('오늘의 말씀', 128, 328); g.textAlign = 'right'; g.fillText('묵상홈피', W - 136, 328); g.textAlign = 'left';
  g.fillStyle = k.ink; let fs = 66, lines; const maxH = 640;
  for (; fs > 24; fs -= 3) { g.font = `400 ${fs}px ${F}`; lines = []; let l = ''; for (const w of x.t.split(' ')) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > W - 270 && l) { lines.push(l); l = w; } else l = t; } lines.push(l); if (lines.length * fs * 1.65 <= maxH) break; }
  lines.forEach((l, i) => g.fillText(l, 132, 420 + fs * .7 + i * fs * 1.65));
  g.font = `700 44px ${F}`; g.fillStyle = skin === 2 ? '#9ccbf5' : k.tab; g.fillText(at, 132, 420 + lines.length * fs * 1.65 + 70);
  g.font = `400 25px ${F}`; g.fillStyle = k.dim; g.fillText(x.by || TEXTS.krv.credit, 132, H - 142);
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
async function showCard(x, skin = 0) {
  card = { x, skin }; const my = card, b = await drawCard(); if (card !== my) return;
  my.blob = b; if (my.url) URL.revokeObjectURL(my.url); my.url = URL.createObjectURL(b);
  sheet(`<h2>말씀 카드</h2><img src="${my.url}" alt="${esc(vref(x.b, x.c, x.v, x.e))} 카드"><div class="chips">${SKINS.map((s, i) => `<button class="chip" data-a="skin" data-i="${i}" aria-pressed="${i === skin}">${s[0]}</button>`).join('')}</div>${downloads ? '<button class="btn primary block big" data-a="saveCard">이미지 저장</button>' : '<p>이미지를 길게 누르면 저장할 수 있어요.</p>'}`);
  const im = $('sheet').querySelector('img'); // <img>가 막힌 기기에서는 캔버스로 보여 준다
  if (im) im.onerror = () => createImageBitmap(b).then(bm => { const cv = MH_PICS.canvasOf(bm, 'card-cv'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', im.alt); im.replaceWith(cv); }).catch(() => {});
}
async function save(filename, data) {
  try { await downloads.save({ filename, data }); toast('저장했어요.'); }
  catch (e) { if (e?.code !== 'declined') toast(e?.code === 'rate_limited' ? '잠시 뒤에 다시 눌러 주세요.' : '여기서는 저장할 수 없어요. 브라우저에서 열어 주세요.'); }
}

/* 책·장 고르기 */
function pickBook() { sheet(`<h2>어디를 읽을까요?</h2><div class="chs bks">${NAMES.map((n, i) => `<button data-a="book" data-b="${i + 1}" class="${i + 1 === pos.b ? 'at' : ''}">${n}</button>`).join('')}</div>`); $('sheet').querySelector('.at')?.scrollIntoView({ block: 'center' }); }
function pickCh(b) { const d = doneSet(); sheet(`<h2>${NAMES[b - 1]}</h2><p class="small muted">색이 칠해진 곳은 읽은 ${unit(b)}이에요.</p><div class="chs">${[...Array(CH[b - 1])].map((_, i) => `<button data-a="open" data-b="${b}" data-c="${i + 1}" class="${d.has(b + '.' + (i + 1)) ? 'done' : ''} ${b === pos.b && i + 1 === pos.c ? 'at' : ''}">${i + 1}</button>`).join('')}</div><button class="btn" data-a="pick">다른 책</button>`); }
async function move(b, c) { if (rec) await recStop(); listen = null; load(b, c); }

const ACT = {
  tab: d => { planM = ''; go(d.k); }, planTab: d => { planTab = d.k; render(); }, planGo: d => { planM = d.m; render(); }, day: d => daySheet(d.d), planLoad: async () => { await loadPlan(); render(); }, share: sharePlan,
  check: async d => { const [b, c] = d.k.split('.').map(Number); await Store.add('ses', { at: Date.now(), sec: 0, done: [d.k], b, c }); render(); daySheet(d.d); },
  uncheck: async d => { for (const s of Store.list('ses').filter(s => s.done?.includes(d.k))) { const done = s.done.filter(x => x !== d.k); s.sec || done.length ? await Store.edit(s.id, { done }) : await Store.remove(s.id); } render(); daySheet(d.d); },
  ver: async d => { if (d.k === cur() && !listen) return; ver = d.k; ls.set('ver', ver); load(pos.b, pos.c); }, close: closeSheet, start: () => openReader(pos.b, pos.c), pick: pickBook, book: d => pickCh(+d.b),
  open: d => { if (R) { closeSheet(); move(+d.b, +d.c); } else openReader(+d.b, +d.c, { listen: d.listen }); },
  to: d => move(+d.b, +d.c), reload: () => load(pos.b, pos.c), range: d => { range = d.k; render(); },
  done: async () => { if (rec) await recStop(); if (lastToday()) return ACT.finDone(); markDone(); const n = next(pos.b, pos.c); if (n) { await move(n.b, n.c); offerSend(); } else finish(); },
  finish: () => sheet(`<h2>읽기를 마칠까요?</h2><p>${ref(pos.b, pos.c)}을 끝까지 읽었나요?</p><button class="btn primary block big" data-a="finDone">네, 다 읽었어요</button><button class="btn" data-a="finPart">읽는 중이에요</button>`),
  finDone: async () => { closeSheet(); if (rec) await recStop(); markDone(); const n = next(pos.b, pos.c); await finish(); if (n) { pos = n; ls.set('pos', pos); render(); } },
  finPart: () => { closeSheet(); finish(); },
  play: d => play(d.id), speed: () => { rate = { 1: 1.25, 1.25: 1.5, 1.5: 0.75, 0.75: 1 }[rate] || 1; ls.set('rate', rate); audio.playbackRate = audio.defaultPlaybackRate = rate; document.querySelectorAll('[data-a=speed]').forEach(b => b.textContent = rate + '배속'); },
  send: d => prepSend(d.id), sendNow,
  import: () => $('pick').click(),
  file: async d => { const x = Store.list('rec').find(r => r.id === d.id); let b = null; try { b = await Store.blob(d.id); } catch {} if (!b) return toast('녹음을 불러오지 못했어요.'); const m = x.mime; save(`${ref(x.b, x.c)} ${dayKey(x.at)}.${/webm/.test(m) ? 'webm' : /mpeg|mp3/.test(m) ? 'mp3' : 'm4a'}`, b); },
  del: d => sheet(`<h2>삭제할까요?</h2><p>삭제하면 되돌릴 수 없어요.</p><button class="btn danger block" data-a="delOk" data-id="${esc(d.id)}">삭제</button><button class="btn" data-a="close">그대로 두기</button>`),
  delOk: async d => { closeSheet(); if (playing === d.id) stopAudio(); if (listen === d.id) listen = null; await Store.remove(d.id); if (R) drawText(shown); else render(); toast('삭제했어요.'); },
  verse: d => { const r = shown.find(x => x[1] === +d.v), x = { b: pos.b, c: pos.c, v: r[1], t: r[2].replace(/<[^>]*>\s*/g, '').replace(/(^|\s)[a-z]\)\s/g, '$1'), by: credit(), ...(r[3] ? { e: r[3] } : {}) }, had = Store.list('ver').find(y => y.b === x.b && y.c === x.c && y.v === x.v); card = { x }; sheet(`<h2>${vref(x.b, x.c, x.v, x.e)}</h2><q class="verse">${esc(x.t)}</q><button class="btn primary block big" data-a="${had ? 'unver' : 'keep'}" data-id="${esc(had?.id || '')}">${had ? '모은 구절에서 빼기' : '구절 모으기'}</button><button class="btn" data-a="cardNow">카드 만들기</button>`); },
  keep: async () => { const x = card.x; closeSheet(); await Store.add('ver', { ...x, at: Date.now() }); document.querySelector(`.v[data-v="${x.v}"]`)?.classList.add('saved'); toast('구절에 담았어요.'); },
  unver: async d => { const v = card.x.v; closeSheet(); await Store.remove(d.id); document.querySelector(`.v[data-v="${v}"]`)?.classList.remove('saved'); toast('모은 구절에서 뺐어요.'); },
  cardNow: () => showCard(card.x), card: d => { const x = Store.list('ver').find(y => y.id === d.id); if (x) showCard(x); }, skin: d => showCard(card.x, +d.i),
  saveCard: () => save(vref(card.x.b, card.x.c, card.x.v).replace(':', '장 ') + '절.png', card.blob),
  copy: async () => { try { await navigator.clipboard.writeText(LINK); toast('주소를 복사했어요. 사파리 주소창에 붙여 넣어 주세요.'); } catch { toast(LINK); } }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) ACT[t.dataset.a]?.(t.dataset); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.v')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('click', e => { if (R && e.target.closest('.sae')) R.link = Date.now(); });
$('rClose').onclick = () => secs() < 5 && !R.done.length && !rec ? finish() : ACT.finish();
$('clock').onclick = () => { if (R.t0 != null) { R.off = true; pauseT(); } else { R.off = false; runT(); } };
$('rPick').onclick = () => pickCh(pos.b);
$('recB').onclick = async () => { if (!rec) return recStart(); await recStop(); offerSend(); };
$('recP').onclick = () => rec?.t0 != null ? recPause() : recResume();
let fs = ls.get('fs', 20); const setFs = n => { fs = Math.max(16, Math.min(34, n)); ls.set('fs', fs); document.documentElement.style.setProperty('--vfs', fs + 'px'); };
setFs(fs); $('fMinus').onclick = () => setFs(fs - 2); $('fPlus').onclick = () => setFs(fs + 2);

let later = 0; // 듣는 중에는 목록을 다시 그리지 않아 재생 위치가 튀지 않는다
Store.onchange = () => { shareRead(); clearTimeout(later); later = setTimeout(() => { if (R) { if (!playing) drawEnd(); } else if (!playing || tab !== 'recs') { const y = scrollY; render(); scrollTo(0, y); } }, 60); };
Store.onmine = () => { if (!ls.get('mine1', 0)) { ver = 'both'; ls.set('ver', ver); ls.set('mine1', 1); } if (R && !rec) load(pos.b, pos.c); };
const USFM = 'gen exo lev num deu jos jdg rut 1sa 2sa 1ki 2ki 1ch 2ch ezr neh est job psa pro ecc sng isa jer lam ezk dan hos jol amo oba jon mic nam hab zep hag zec mal mat mrk luk jhn act rom 1co 2co gal eph php col 1th 2th 1ti 2ti tit phm heb jas 1pe 2pe 1jn 2jn 3jn jud rev'.split(' ');
function shareRead() { // 묵상홈피 '성경통독' 진도가 이 목록을 함께 센다
  const o = {}; for (const k of doneSet()) { const [b, c] = k.split('.').map(Number); (o[USFM[b - 1]] ||= []).push(c); }
  try { localStorage.setItem('malsseum:read', JSON.stringify(o)); } catch {}
}
function proofUrl(done) { // 방금 읽은 장을 통독 인증 글에 미리 채운다
  const l = done.map(x => x.split('.').map(Number)), b = l.at(-1)[0], c = l.filter(x => x[0] === b).map(x => x[1]);
  return `/#/read?b=${USFM[b - 1]}&f=${Math.min(...c)}&t=${Math.max(...c)}`;
}
render();
Promise.all([Store.init(), loadPlan()]).then(async () => {
  const d = ls.get('draft', null), asked = Date.now() - ls.get('ask', 0) < 60000;
  if (d && Date.now() - d.ts < 10 * 60000) { pos = { b: d.b, c: d.c }; openReader(d.b, d.c, { draft: d }); if (asked) toast('마이크를 허용했다면 녹음하기를 한 번 더 눌러 주세요.'); }
  else if (d) { pos = { b: d.b, c: d.c }; ls.set('draft', null); await commit(d); }
  ls.set('ask', 0); shareRead(); render();
});
}
