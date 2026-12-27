/* 묵상홈피 · 사랑하는교회 청소년부 QT 미니홈피
 * 서버 없이 동작하는 정적 웹앱. 모든 기록은 이 기기의 localStorage에만 저장됩니다.
 */
(function () {
  'use strict';
  const D = window.MH_DATA;
  const KEY = 'mukhompy:v1';
  const VERSION = '1.11.0';
  const MAX = { nick: 10, title: 24, intro: 60, answer: 500, apply: 100, prayer: 500 };

  /* ---------------- 저장소 ---------------- */
  let storageOk = true;
  function defaultState() {
    return {
      v: 1, profile: null, entries: {}, guestbook: [], draft: null, sample: false,
      kairos: {}, timer: null, walk: {}, secrets: [], joined: null, myPosts: [], reading: {}, att: null,
      settings: { theme: 'auto', fs: 'm', pinHash: null, pinSalt: null, charStyle: 'art' }
    };
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaultState();
      const s = JSON.parse(raw);
      const d = defaultState();
      return Object.assign(d, s, { settings: Object.assign(d.settings, s.settings || {}) });
    } catch (e) {
      storageOk = false;
      return defaultState();
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
      return true;
    } catch (e) {
      storageOk = false;
      toast('이 브라우저에서는 저장이 안 돼요. 시크릿 모드라면 일반 모드로 열어 줘.');
      return false;
    }
  }
  let S = load();
  let unlocked = !S.settings.pinHash;

  /* ---------------- 유틸 ---------------- */
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return ymd(new Date()); }
  function parseYmd(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function diffDays(a, b) { // b - a (일)
    const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number);
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  }
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function prettyDate(s) { const d = parseYmd(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; }
  function uid() { return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
  function clip(s, n) { s = String(s || ''); return Array.from(s).slice(0, n).join(''); }
  function len(s) { return Array.from(String(s || '')).length; }

  function planStart() { return (S.settings && S.settings.planStart) || D.PLAN_START; }
  function planIndex(dateStr) {
    const n = diffDays(planStart(), dateStr);
    return ((n % D.PLAN.length) + D.PLAN.length) % D.PLAN.length;
  }
  function planByDay(day) { const i = ((day - 1) % D.PLAN.length + D.PLAN.length) % D.PLAN.length; return Object.assign({ day: i + 1 }, D.PLAN[i]); }
  function planFor(dateStr) { return planByDay(planIndex(dateStr) + 1); }
  function bibleUrl(book, ch) {
    // YouVersion(bible.com) 새번역(142, RNKSV). 휴대폰에 성경 앱이 있으면 앱으로 열려
    return `https://www.bible.com/ko/bible/142/${encodeURIComponent(String(book).toUpperCase())}.${encodeURIComponent(ch)}.RNKSV`;
  }
  // '막 10:13-16; 요 1:14' 같은 장절을 새번역 장 링크로
  const REF_CODE = { 창: 'GEN', 시: 'PSA', 사: 'ISA', 렘: 'JER', 습: 'ZEP', 말: 'MAL', 마: 'MAT', 막: 'MRK', 눅: 'LUK', 요: 'JHN', 롬: 'ROM', 고후: '2CO', 엡: 'EPH', 빌: 'PHP', 딤후: '2TI', 벧전: '1PE', 계: 'REV' };
  function refLinks(ref) {
    return String(ref || '').split(/;\s*/).map(r => {
      const m = r.match(/^(\S+)\s+(\d+)/); const code = m && REF_CODE[m[1]];
      return code ? `<a href="${bibleUrl(code, m[2])}" target="_blank" rel="noopener">${esc(r)} ↗</a>` : esc(r);
    }).join(' · ');
  }
  const FIG_NAME = {}; Object.values(D.MBTI_FIGURES).forEach(f => { FIG_NAME[f.avatar] = f.name; });
  // 성경인물 캐릭터 그림 (img/chars/키.webp). 예전 캐릭터 키는 비슷한 인물로 바꿔서 보여 줌
  const CHAR_ALIAS = { samuel: 'daniel', joseph: 'paul', john: 'david', barnabas: 'esther' };
  function charKey(a) { const k = CHAR_ALIAS[a] || a; return D.AVATARS.includes(k) ? k : null; }
  // 그림체: 'art' = 일러스트, 'clay' = 점토 인형 (설정·캐릭터 고르기에서 바꿈)
  const CHAR_STYLES = [['art', '🎨 일러스트'], ['clay', '🧸 점토 인형']];
  function charSrc(k) { return S.settings.charStyle === 'clay' ? `img/chars/clay/${k}.webp` : `img/chars/${k}.webp`; }
  function charStylePick() {
    return `<div class="char-style" role="group" aria-label="캐릭터 그림체">${CHAR_STYLES.map(([v, l]) => `<button type="button" class="chip" data-cs="${v}" aria-pressed="${(S.settings.charStyle || 'art') === v}">${l}</button>`).join('')}</div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-cs]'); if (!b) return;
    S.settings.charStyle = b.dataset.cs; save();
    $$('[data-cs]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cs === S.settings.charStyle)));
    $$('.char-img[data-k]').forEach(im => { if (im.tagName === 'IMG') im.src = charSrc(im.dataset.k); else im.outerHTML = charImg(im.dataset.k, +im.dataset.w || 96); });
    $$('image[data-k]').forEach(im => im.setAttribute('href', charSrc(im.dataset.k)));
  });
  function charImg(a, size) { const k = charKey(a) || D.AVATARS[0]; return `<img class="char-img" data-k="${k}" src="${charSrc(k)}" width="${size}" height="${size}" alt="" draggable="false">`; }
  // 캐릭터 그리기: 성경인물 키면 그림, 예전 이모지면 그대로
  function avatarHtml(a, size) { return charKey(a) ? charImg(a, size) : `<span style="font-size:${Math.round(size * 0.8)}px;line-height:1">${esc(a || '🙂')}</span>`; }
  function avatarName(a) { return FIG_NAME[a] || '캐릭터'; }
  function avatarPick(id, cur) {
    return `${charStylePick()}<div class="avatar-pick" id="${id}">${D.AVATARS.map(a => `<button type="button" aria-pressed="${a === cur}" data-av="${a}" aria-label="${esc(avatarName(a))}" title="${esc(avatarName(a))}">${charImg(a, 64)}<span>${esc(avatarName(a))}</span></button>`).join('')}</div>`;
  }
  function moodOf(id) { return D.MOODS.find(m => m.id === id); }
  function concernOf(id) { return D.CONCERNS.find(c => c.id === id); }
  function stickerOf(id) { return D.CHEER_STICKERS.find(s => s.id === id); }

  function b64urlEncode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    const bin = atob(str);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function baseUrl() { return location.origin + location.pathname; }

  async function hashPin(pin, salt) {
    const data = new TextEncoder().encode(salt + ':' + pin);
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; data.forEach(b => { h = (h * 31 + b) | 0; }); return 'x' + h;
  }

  function findCrisis(texts) {
    const all = texts.join(' ').replace(/\s+/g, ' ');
    const compact = all.replace(/\s/g, '');
    return D.CRISIS_WORDS.some(w => all.includes(w) || compact.includes(w.replace(/\s/g, '')));
  }

  /* ---------------- 기록 통계 ---------------- */
  // 묵상한 날 = QT 일기를 저장했거나 카이로스 시간이 1분 이상인 날
  function doneDates() {
    const set = new Set(Object.keys(S.entries));
    Object.keys(S.kairos || {}).forEach(d => { if ((S.kairos[d].sec || 0) >= 60) set.add(d); });
    return Array.from(set).sort();
  }
  function isDone(d) { return !!S.entries[d] || ((S.kairos[d] && S.kairos[d].sec) || 0) >= 60; }
  function stats() {
    const dates = doneDates();
    const set = new Set(dates);
    const today = todayStr();
    let cur = 0;
    let cursor = set.has(today) ? today : addDays(today, -1);
    while (set.has(cursor)) { cur++; cursor = addDays(cursor, -1); }
    let best = 0, run = 0, prev = null;
    dates.forEach(d => {
      run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = d;
    });
    const ym = today.slice(0, 7);
    const month = dates.filter(d => d.startsWith(ym)).length;
    return { total: dates.length, cur, best, month, todayDone: set.has(today), last: dates[dates.length - 1] || null };
  }
  function encouragement(st) {
    if (st.todayDone) return st.cur > 1 ? `오늘 묵상 완료! ${st.cur}일째 이어 가는 중이야 🌱` : '오늘 묵상 완료! 오늘 한 걸음, 충분히 잘했어 🌱';
    if (st.cur > 0) return `어제까지 ${st.cur}일 이어 왔어. 오늘도 5분만 같이 해 볼까?`;
    if (st.total > 0) return '쉬어 가도 괜찮아. 오늘이 다시 시작하기 딱 좋은 날이야. 새로운 1일째!';
    return '첫 묵상을 시작해 볼까? 5분이면 충분해.';
  }

  /* ---------------- 테마 ---------------- */
  function applySettings() {
    const r = document.documentElement;
    if (S.settings.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.settings.theme);
    if (S.settings.fs === 'm') r.removeAttribute('data-fs'); else r.setAttribute('data-fs', S.settings.fs);
    if (SEASON) { r.setAttribute('data-season', SEASON.id); r.setAttribute('data-lit', SEASON.id === 'advent' && (window.MH_CHURCH || {}).adventLook === 'christmas' ? 'christmas' : SEASON.lit); } else { r.removeAttribute('data-season'); r.removeAttribute('data-lit'); }
    if (LOOK) { r.setAttribute('data-season', 'newyear'); r.setAttribute('data-lit', LOOK.look); }
    const tc = $('meta[name="theme-color"]'); if (tc && LOOK) tc.content = getComputedStyle(r).getPropertyValue('--sky-top').trim();
  }
  // 교회력 절기: js/church.js 의 season 한 줄로 자동/고정/끄기 (js/seasons.js)
  const SEASON = window.MH_SEASONS ? window.MH_SEASONS.current(new URLSearchParams(location.search).get('season') || (window.MH_CHURCH || {}).season || 'auto') : null;
  // 새해 테마: js/church.js 의 newYear (절기를 주소로 고정해 볼 때는 쉬어요)
  const LOOK = window.MH_SEASONS && !new URLSearchParams(location.search).get('season') ? window.MH_SEASONS.newYear((window.MH_CHURCH || {}).newYear, new URLSearchParams(location.search).get('look')) : null;
  function xmasDday() {
    const now = new Date(); const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((new Date(now.getFullYear(), 11, 25) - t) / 86400000);
  }
  function seasonLabel() {
    if (!SEASON) return '';
    if (SEASON.id === 'advent') return `대림절 ${SEASON.adventWeek}주`;
    return SEASON.name;
  }
  function seasonPill() {
    if (LOOK) return `<a class="season-pill" href="#/season" title="교회력 절기 안내">${LOOK.look === 'snow' ? '☃️' : '🌅'} ${LOOK.dday ? `새해 D-${LOOK.dday}` : `${LOOK.year} 새해`}</a>`;
    if (!SEASON) return '';
    const dd = SEASON.id === 'advent' ? ` · 성탄 D-${xmasDday()}` : SEASON.id === 'christmas' && xmasDday() === 0 ? ' · Merry Christmas' : '';
    return `<a class="season-pill" href="#/season" title="교회력 절기 안내">${SEASON.ico} ${esc(seasonLabel())}${dd}</a>`;
  }

  /* ---------------- 토스트 / 모달 ---------------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function modal(title, bodyHtml, onMount) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-bg" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal"><div class="m-head"><span>${esc(title)}</span><button type="button" data-close aria-label="닫기">✕</button></div>
      <div class="m-body">${bodyHtml}</div></div></div>`;
    const bg = $('.modal-bg', root);
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
    if (onMount) onMount($('.m-body', root), close);
    const f = $('.m-body button, .m-body input, .m-body a', root); if (f) f.focus();
    return close;
  }
  function confirmBox(title, msg, okLabel, danger) {
    return new Promise(resolve => {
      let done = false;
      const close = modal(title, `<p style="margin:0">${msg}</p>
        <div class="row end"><button class="btn ghost" data-no>취소</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel || '확인')}</button></div>`,
      (body, close) => {
        $('[data-no]', body).onclick = () => { done = true; close(); resolve(false); };
        $('[data-yes]', body).onclick = () => { done = true; close(); resolve(true); };
      });
      const obs = new MutationObserver(() => { if (!$('#modal-root').children.length) { obs.disconnect(); if (!done) resolve(false); } });
      obs.observe($('#modal-root'), { childList: true });
      void close;
    });
  }
  function helpHtml() {
    return `<div class="card help-card stack">
      <b>지금 많이 힘들다면, 혼자 견디지 않아도 돼.</b>
      <span class="small">네 마음을 들어 줄 어른들이 24시간 기다리고 있어. 전화나 문자로 바로 이야기할 수 있어.</span>
      <div class="help-call">
        <a class="btn primary" href="tel:109">📞 109<br><span class="tiny">자살예방상담</span></a>
        <a class="btn primary" href="tel:1388">📞 1388<br><span class="tiny">청소년상담</span></a>
      </div>
      <a class="btn" href="sms:%231388">💬 문자로 상담하기 (#1388)</a>
      <span class="tiny">카카오톡에서 '청소년상담1388' 채널을 찾아 채팅으로도 상담할 수 있어. 지금 위험한 상황이면 112나 119에 바로 연락해 줘.</span>
      <span class="tiny">묵상홈피는 네 글을 누구에게도 보내지 않아. 그래서 믿을 수 있는 선생님이나 부모님께 네가 직접 "이야기하고 싶어요"라고 말해 주면 좋겠어. 너는 정말 소중한 사람이야.</span>
    </div>`;
  }
  function showHelp() { modal('도움이 필요할 때', helpHtml()); }

  /* ---------------- 미니룸 SVG ---------------- */
  function plantSvg(total) {
    const stage = total >= 28 ? 5 : total >= 14 ? 4 : total >= 7 ? 3 : total >= 3 ? 2 : total >= 1 ? 1 : 0;
    let g = '<rect x="262" y="132" width="26" height="22" fill="#b8693b"/><rect x="258" y="128" width="34" height="7" fill="#d07d4a"/>';
    if (stage >= 1) g += '<rect x="274" y="118" width="3" height="10" fill="#3d9a52"/><rect x="268" y="116" width="7" height="4" fill="#5cc26f"/><rect x="276" y="113" width="7" height="4" fill="#5cc26f"/>';
    if (stage >= 2) g += '<rect x="274" y="100" width="3" height="18" fill="#3d9a52"/><rect x="264" y="104" width="10" height="5" fill="#5cc26f"/><rect x="277" y="98" width="10" height="5" fill="#5cc26f"/>';
    if (stage >= 3) g += '<rect x="274" y="84" width="3" height="16" fill="#3d9a52"/><rect x="262" y="88" width="12" height="6" fill="#4cb563"/><rect x="277" y="82" width="12" height="6" fill="#4cb563"/>';
    if (stage >= 4) g += '<rect x="270" y="74" width="11" height="10" fill="#ffd166"/>';
    if (stage >= 5) g += '<rect x="266" y="70" width="6" height="6" fill="#ff8fab"/><rect x="279" y="70" width="6" height="6" fill="#ff8fab"/><rect x="272" y="64" width="7" height="6" fill="#ff8fab"/><rect x="272" y="76" width="7" height="6" fill="#ff8fab"/><rect x="273" y="71" width="5" height="5" fill="#ffd166"/>';
    const names = ['씨앗', '새싹', '떡잎', '어린 나무', '꽃봉오리', '꽃 활짝'];
    return { svg: g, name: names[stage], stage };
  }
  // 절기 미니룸: 벽 십자가 아래 절기 색 휘장 + 절기 상징 (대림절은 대림초 화환, 성탄은 트리)
  const LIT_CLOTH = { purple: '#6b4fa0', christmas: '#fbf7ea', white: '#fbf7ea', gold: '#e2b33c', green: '#2e7d4f', red: '#c8322b', black: '#262626', passion: '#7d2a5e' };
  // 새해 미니룸: 창밖 풍경 + 새해 달력 + 해돋이는 아기 양, 눈밭은 담요 상과 귤
  function newYearRoomSvg(night) {
    const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    const sill = r(34, 68, 66, 6, '#fff') + r(40, 65, 14, 3, '#fff') + r(76, 65, 18, 3, '#fff');
    const frame = r(66, 26, 2, 48, '#7a5532') + r(34, 49, 66, 2, '#7a5532');
    const cal = r(262, 26, 36, 38, '#fff') + r(262, 26, 36, 10, LOOK.look === 'snow' ? '#d9482f' : '#4b3f8f') + r(268, 22, 3, 7, '#7a5532') + r(289, 22, 3, 7, '#7a5532')
      + `<text x="280" y="34" font-size="8" fill="#fff" text-anchor="middle">${LOOK.year}</text><text x="280" y="56" font-size="18" font-weight="700" fill="#33465c" text-anchor="middle">1</text>`;
    if (LOOK.look === 'snow') {
      const flakes = [[38, 30], [52, 38], [88, 30], [46, 56], [80, 56], [94, 44], [60, 32], [74, 40]].map(([x, y]) => r(x, y, 3, 3, '#fff')).join('');
      const man = r(80, 58, 12, 10, '#fff') + r(82, 50, 8, 8, '#fff') + r(81, 57, 10, 2, '#d9482f') + r(83, 53, 1, 2, '#2c3f63') + r(87, 53, 1, 2, '#2c3f63') + r(82, 47, 8, 3, '#2c3f63');
      const orange = (x, y) => r(x + 1, y, 6, 7, '#f59331') + r(x, y + 1, 8, 5, '#f59331') + r(x + 3, y - 1, 2, 2, '#3d9a52') + r(x + 2, y + 1, 2, 1, '#ffc27a');
      const quilt = r(14, 138, 92, 24, '#3f6fa8') + r(10, 154, 100, 10, '#345d90') + [20, 40, 60, 80].map(x => r(x, 144, 6, 6, '#fff') + r(x + 10, 154, 6, 6, '#d9482f')).join('');
      return flakes + man + sill + frame + cal + quilt + r(18, 132, 84, 7, '#94653a') + r(18, 132, 84, 2, '#b8814f')
        + r(40, 126, 32, 6, '#7a5532') + orange(41, 120) + orange(50, 120) + orange(59, 120) + orange(46, 113) + orange(55, 113)
        + r(82, 122, 10, 10, '#d9482f') + r(92, 124, 3, 5, '#d9482f') + r(85, 116, 2, 4, '#e6eef6') + r(88, 113, 2, 4, '#e6eef6');
    }
    const view = night ? '' : r(34, 26, 66, 12, '#8f7cc4') + r(34, 38, 66, 11, '#f0a3ae') + r(34, 49, 66, 10, '#ffc79c') + r(34, 59, 66, 9, '#ffe0a6')
      + r(52, 57, 30, 11, '#ffd05a') + r(55, 53, 24, 15, '#ffd05a') + r(60, 50, 14, 18, '#ffd05a') + r(56, 58, 22, 10, '#fff1b8') + r(61, 54, 12, 14, '#fff1b8') + r(40, 42, 12, 3, '#ffd9c8') + r(82, 36, 12, 3, '#ffd9c8') + r(34, 63, 24, 5, '#9a78b4') + r(76, 61, 24, 7, '#9a78b4');
    const wool = '#fffdf8', shade = '#e9deef', face = '#5a4670';
    const sheep = r(32, 164, 60, 4, '#a87d50') + r(38, 156, 6, 9, face) + r(50, 156, 6, 9, face) + r(62, 156, 6, 9, face) + r(70, 156, 6, 9, face)
      + r(34, 128, 42, 28, wool) + r(30, 134, 50, 18, wool) + r(40, 124, 28, 6, wool) + r(34, 150, 42, 6, shade) + r(38, 134, 6, 3, shade) + r(50, 140, 6, 3, shade) + r(40, 144, 6, 3, shade)
      + r(70, 122, 20, 22, face) + r(68, 118, 22, 8, wool) + r(72, 115, 14, 4, wool) + r(64, 126, 6, 5, face) + r(90, 126, 6, 5, face) + r(75, 130, 3, 4, '#fff') + r(84, 130, 3, 4, '#fff') + r(76, 131, 2, 3, '#1d1430') + r(85, 131, 2, 3, '#1d1430') + r(72, 136, 3, 2, '#f7a3b0') + r(86, 136, 3, 2, '#f7a3b0')
      + r(68, 144, 20, 4, '#f08a3c') + r(76, 147, 5, 5, '#ffd05a');
    return view + (night ? '' : frame) + sill + cal + sheep;
  }
  function seasonRoomSvg(night) {
    if (LOOK) return `<g aria-hidden="true">${newYearRoomSvg(night)}</g>`;
    if (!SEASON) return '';
    const cloth = LIT_CLOTH[SEASON.lit] || '#fbf7ea';
    const trim = SEASON.lit === 'black' ? '#777' : '#d4a017';
    const banner = `<path d="M142 56 h24 v26 l-12 -6 l-12 6 z" fill="${cloth}" stroke="${trim}" stroke-width="2"/><rect x="152" y="62" width="4" height="10" fill="${trim}"/><rect x="149" y="65" width="10" height="3" fill="${trim}"/>`;
    const snow = [[38, 30], [52, 40], [88, 30], [46, 62], [80, 58], [94, 66], [60, 70], [72, 38]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3" fill="#fff"/>`).join('') + '<rect x="34" y="70" width="66" height="4" fill="#fff"/>';
    const flame = (x, y) => `<rect x="${x}" y="${y - 7}" width="4" height="6" fill="#ffb703"/><rect x="${x + 1}" y="${y - 5}" width="2" height="3" fill="#fff3b0"/>`;
    let deco = '';
    if (SEASON.id === 'advent' || SEASON.id === 'kingdom') {
      // 대림초: 소망·평화·기쁨·사랑 4개(기쁨은 분홍), 가운데 흰 그리스도의 초는 성탄에 켜요. 지난 주일 수만큼 불이 켜짐
      const lit = SEASON.id === 'advent' ? SEASON.adventWeek : 0;
      const cs = [[30, 128, '#6b4fa0'], [46, 124, '#6b4fa0'], [78, 124, '#e58fb5'], [94, 128, '#6b4fa0']];
      deco = `<g aria-hidden="true">${snow}
        <rect x="20" y="146" width="96" height="6" rx="2" fill="#7a5532"/><rect x="28" y="152" width="6" height="8" fill="#5a3b1f"/><rect x="102" y="152" width="6" height="8" fill="#5a3b1f"/>
        <ellipse cx="66" cy="142" rx="44" ry="8" fill="#2e7d4f"/><ellipse cx="66" cy="141" rx="30" ry="4" fill="#1f5e3a"/>
        ${[[32, 140], [50, 146], [84, 146], [100, 140], [66, 148]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="4" fill="#c0392b"/>`).join('')}
        <rect x="62" y="112" width="8" height="28" fill="#fffdf5" stroke="#d4a017" stroke-width="1"/>
        ${cs.map(([x, y, c], i) => `<rect x="${x}" y="${y}" width="7" height="${140 - y}" fill="${c}"/>${i < lit ? flame(x + 1, y) : ''}`).join('')}
      </g>`;
    } else if (SEASON.id === 'christmas') {
      const bulbs = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db'];
      const lights = Array.from({ length: 15 }, (_, i) => `<rect x="${i * 21 + 8}" y="${i % 2 ? 13 : 11}" width="5" height="6" rx="1" fill="${bulbs[i % 4]}"/>`).join('');
      const tree = [[44, 70, 32, 14], [38, 84, 44, 16], [32, 100, 56, 18], [26, 118, 68, 20]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1f7a4d"/><rect x="${x}" y="${y + h - 4}" width="${w}" height="4" fill="#176040"/>`).join('');
      const orn = [[52, 80, '#e74c3c'], [66, 94, '#f1c40f'], [44, 108, '#3498db'], [74, 112, '#e74c3c'], [56, 126, '#f1c40f'], [36, 130, '#e74c3c'], [80, 130, '#3498db']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="5" height="5" fill="${c}"/>`).join('');
      deco = `<g aria-hidden="true">${snow}
        <path d="M0 10 Q 80 22 160 10 T 320 10" stroke="#2e7d4f" stroke-width="3" fill="none"/>${lights}
        <rect x="54" y="138" width="12" height="12" fill="#7a5532"/>${tree}${orn}
        <rect x="55" y="58" width="10" height="10" fill="#f9d342"/><rect x="58" y="55" width="4" height="16" fill="#f9d342"/><rect x="52" y="61" width="16" height="4" fill="#f9d342"/>
        <rect x="10" y="140" width="20" height="16" fill="#c0392b"/><rect x="18" y="140" width="4" height="16" fill="#f1c40f"/><rect x="10" y="146" width="20" height="3" fill="#f1c40f"/>
        <rect x="84" y="146" width="16" height="12" fill="#2e86de"/><rect x="90" y="146" width="4" height="12" fill="#fff"/>
      </g>`;
    } else {
      deco = `<g aria-hidden="true"><text x="62" y="150" font-size="30" text-anchor="middle">${SEASON.ico}</text></g>`;
    }
    return `<g aria-hidden="true">${banner}</g>${deco}`;
  }
  function miniroomSvg(avatar, moodEmoji, total) {
    const h = new Date().getHours();
    const night = h >= 19 || h < 6;
    const plant = plantSvg(total);
    const sky = night ? '#2b3a67' : '#9fd3ff';
    const extra = night
      ? '<rect x="58" y="30" width="9" height="9" fill="#fff4bf"/><rect x="42" y="44" width="2" height="2" fill="#fff"/><rect x="78" y="52" width="2" height="2" fill="#fff"/><rect x="88" y="34" width="2" height="2" fill="#fff"/>'
      : '<rect x="44" y="40" width="22" height="7" fill="#fff"/><rect x="50" y="35" width="12" height="6" fill="#fff"/><rect x="74" y="54" width="16" height="5" fill="#fff"/>';
    const bubble = moodEmoji
      ? `<rect x="168" y="62" width="34" height="28" rx="4" fill="#fff" stroke="#33465c" stroke-width="2"/><rect x="170" y="88" width="6" height="6" fill="#fff"/><text x="185" y="83" font-size="18" text-anchor="middle">${moodEmoji}</text>`
      : '';
    return `<svg viewBox="0 0 320 180" role="img" aria-label="나의 미니룸: 책상 위 성경, 창문, 화분(${plant.name})">
      <rect width="320" height="118" fill="#fdf1d8"/>
      <rect y="0" width="320" height="8" fill="#e9d2a7"/>
      ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 20 + 9}" y="8" width="2" height="110" fill="#f3e2c0"/>`).join('')}
      <rect x="30" y="22" width="74" height="56" fill="#7a5532"/><rect x="34" y="26" width="66" height="48" fill="${sky}"/>${extra}
      <rect x="66" y="26" width="2" height="48" fill="#7a5532"/><rect x="34" y="49" width="66" height="2" fill="#7a5532"/>
      <rect x="132" y="22" width="44" height="34" fill="#94653a"/><rect x="136" y="26" width="36" height="26" fill="#fff8e7"/>
      <rect x="152" y="29" width="4" height="20" fill="#d9534f"/><rect x="145" y="34" width="18" height="4" fill="#d9534f"/>
      <rect x="0" y="118" width="320" height="62" fill="#c99a6b"/>
      ${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 36}" y="118" width="2" height="62" fill="#b58658"/>`).join('')}
      <rect x="0" y="116" width="320" height="4" fill="#a9784b"/>
      <rect x="96" y="150" width="128" height="24" rx="3" fill="#7fa7d1"/><rect x="102" y="154" width="116" height="16" rx="2" fill="#a9c8ea"/>
      <rect x="200" y="96" width="50" height="8" fill="#94653a"/><rect x="204" y="104" width="5" height="34" fill="#7a5532"/><rect x="241" y="104" width="5" height="34" fill="#7a5532"/>
      <rect x="208" y="88" width="16" height="8" fill="#fff"/><rect x="224" y="88" width="16" height="8" fill="#fffbe8"/><rect x="223" y="88" width="2" height="8" fill="#5a3b1f"/>
      <rect x="229" y="72" width="3" height="16" fill="#555"/><rect x="223" y="68" width="14" height="6" fill="#ffd166"/>
      ${seasonRoomSvg(night)}
      ${plant.svg}
      ${bubble}
      <g class="bob">${charKey(avatar) ? `<image data-k="${charKey(avatar)}" href="${charSrc(charKey(avatar))}" x="122" y="78" width="80" height="80"/>` : `<text x="160" y="148" font-size="40" text-anchor="middle">${esc(avatar)}</text>`}</g>
    </svg>`;
  }

  /* ---------------- 라우터 ---------------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = new URLSearchParams(query || '');
    return { name: parts[0] || 'home', arg: parts[1], params };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  const TABS = [
    { id: 'home', label: '홈', ico: '🏠' },
    { id: 'church', label: 'Youth 소식', ico: '📢' },
    { id: 'message', label: 'Message', ico: '🕯️' },
    { id: 'read', label: '성경통독', ico: '📚' },
    { id: 'qt', label: '카이로스QT', ico: '⏳' },
    { id: 'diary', label: '마음일기', ico: '📅' },
    { id: 'share', label: '은혜나눔', ico: '📝' },
    { id: 'praise', label: '찬양플리', ico: '🎵' },
    { id: 'guest', label: '방명록', ico: '💌' },
    { id: 'settings', label: '설정', ico: '⚙️' }
  ];

  function render() {
    applySettings();
    const r = route();
    const app = $('#app');
    window.scrollTo(0, 0);

    // 친구가 방문한 화면은 잠금·프로필과 무관하게 열림
    if (r.name === 'visit') { app.innerHTML = frameOnly(viewVisit(r.params)); mountVisit(r.params); return; }
    if (!unlocked) { app.innerHTML = viewLock(); mountLock(); return; }
    if (r.name === 'join' || (!S.joined && !['help', 'privacy'].includes(r.name))) {
      if (S.joined && r.name === 'join') { go('#/home'); return; }
      if (r.name === 'cheer') pendingHash = location.hash;
      app.innerHTML = frameOnly(viewJoin(r.name === 'join' ? r.params : null)); mountJoin(r.name === 'join' ? r.params : null); return;
    }
    if (r.name === 'cheer') { app.innerHTML = frameOnly(viewCheer(r.params)); mountCheer(r.params); return; }
    if (r.name === 'help' && !S.profile) { app.innerHTML = frameOnly(`<h2 class="sec-title">도움이 필요할 때</h2>${helpHtml()}<p class="center"><a class="btn" href="#/home">돌아가기</a></p>`); return; }
    if (r.name === 'privacy' && !S.profile) { app.innerHTML = frameOnly(viewPrivacy() + '<p class="center"><a class="btn" href="#/home">돌아가기</a></p>'); return; }
    if (!S.profile) { app.innerHTML = frameOnly(viewOnboard()); mountOnboard(); return; }

    const views = {
      home: [viewHome, mountHome], qt: [viewQt, mountQt], diary: [viewDiary, mountDiary],
      guest: [viewGuest, mountGuest], settings: [viewSettings, mountSettings], share: [r => { shareKind = 'qt'; return viewShare(r); }, mountShare], read: [r => { shareKind = 'read'; return viewShare(r); }, mountShare], message: [viewMessage, null], praise: [viewPraise, mountChurch], admin: [viewAdmin, mountAdmin], sermon: [viewSermon, null], comic: [viewComic, mountComic], walk: [viewWalk, mountWalk], church: [viewChurch, mountChurch],
      help: [() => `<h2 class="sec-title">도움이 필요할 때</h2>${helpHtml()}`, null],
      privacy: [viewPrivacy, null], season: [viewSeason, null]
    };
    const v = views[r.name] || views.home;
    app.innerHTML = shell(r.name === 'walk' ? 'diary' : r.name === 'admin' ? 'settings' : r.name === 'sermon' || r.name === 'comic' ? 'message' : r.name === 'season' ? 'home' : r.name, v[0](r));
    mountShell();
    if (v[1]) v[1]($('#main'), r);
  }

  function frameOnly(inner) {
    return `<div class="hompy"><div class="topbar"><div class="counter">${seasonPill()}<span>묵상홈피</span></div><div class="hompy-title">사랑하는교회 청소년 홈피</div></div>
      <div class="book solo" style="grid-template-columns:1fr"><main class="main" id="main">${inner}</main></div></div>
      <p class="footer-note">일기는 이 기기에만, 나눔 글과 출석 체크만 청소년부 서버에 · <a href="#/privacy">개인정보 안내</a> · <a href="#/help">도움이 필요할 때</a></p>`;
  }

  function shell(active, inner) {
    const st = stats();
    const p = S.profile;
    const te = S.entries[todayStr()];
    const todayMood = te ? moodOf(te.mood) : (S.draft && S.draft.date === todayStr() && S.draft.mood ? moodOf(S.draft.mood) : null);
    return `<div class="hompy">
      <div class="topbar">
        <div class="counter">${seasonPill()}${bgmPill()}<span>TODAY <b>${st.todayDone ? 1 : 0}</b></span><span>TOTAL <b>${st.total}</b></span>${S.timer && active !== 'qt' ? `<a class="k-pill" href="#/qt">⏳ <span data-kclock>${fmtClock(kElapsed())}</span></a>` : ''}</div>
        <div class="hompy-title">사랑하는교회 청소년 홈피</div>
      </div>
      <div class="book">
        <nav class="tabs" aria-label="메뉴">${TABS.map(t => `<a class="tab" href="#/${t.id}" ${t.id === active ? 'aria-current="page"' : ''}><span class="t-ico" aria-hidden="true">${t.ico}</span>${t.label}</a>`).join('')}</nav>
        <aside class="profile" aria-label="프로필">
          <div class="today-is">TODAY IS ${todayMood ? `<span>${todayMood.emoji} ${esc(todayMood.label)}</span>` : '<span>마음 체크 전</span>'}</div>
          <div class="avatar-box" aria-hidden="true">${avatarHtml(p.avatar, 96)}</div>
          <div>
            <div class="nick">${esc(p.nick)} ${S.sample ? '<span class="sample-badge">샘플</span>' : ''}</div>
            <div class="intro">${esc(p.intro || '오늘도 말씀 한 걸음 🌱')}</div>
            ${p.mbti && D.MBTI_FIGURES[p.mbti] ? `<div class="tiny muted">📖 ${esc(p.mbti)} · ${esc(D.MBTI_FIGURES[p.mbti].name)} 타입</div>` : ''}
            <div class="mini-stats"><span class="pill">🔥 연속 ${st.cur}일</span><span class="pill">🌱 총 ${st.total}회</span><span class="pill">👣 방문 ${S.guestbook.filter(g => g.k === 'v').length}</span></div>
          </div>
          <div class="p-links">
            <button class="btn small" data-share-hompy>💌 응원받기 링크 보내기</button>
            <a class="btn small ghost" href="#/help">🆘 도움이 필요할 때</a>
          </div>
          ${active === 'home' ? miniCalHtml() : ''}
        </aside>
        <main class="main" id="main">${S.sample ? `<div class="card pink small" style="margin-bottom:10px">지금은 <b>샘플 데이터</b>로 둘러보는 중이야. <button class="btn small" data-clear-sample>샘플 지우고 시작</button></div>` : ''}${inner}</main>
      </div>
    </div>
    <p class="footer-note">🔒 일기는 이 기기에만, 나눔 글과 출석 체크만 청소년부 서버에 · <a href="#/privacy">개인정보 안내</a> · <a href="#/help">도움이 필요할 때</a><br>묵상 플랜: YouVersion '${esc(D.TOGETHER_NAME)}' · 폰트: 갈무리(OFL)</p>`;
  }
  function mountShell() {
    $$('[data-share-hompy]').forEach(b => { b.onclick = shareHompy; });
    $$('[data-clear-sample]').forEach(b => {
      b.onclick = async () => {
        if (!(await confirmBox('샘플 지우기', '샘플 기록과 방명록을 모두 지우고 처음부터 시작할까?', '지우고 시작'))) return;
        const joined = S.joined; S = defaultState(); S.joined = joined; save(); go('#/home');
      };
    });
  }

  async function shareHompy() {
    const p = S.profile;
    const url = `${baseUrl()}#/visit?n=${encodeURIComponent(p.nick)}&a=${encodeURIComponent(p.avatar)}&t=${encodeURIComponent(p.title)}`;
    const text = `사랑하는교회 청소년 홈피에서 ${p.nick}에게 응원 한마디 남겨 줘! 🙏`;
    if (navigator.share) {
      try { await navigator.share({ title: '묵상홈피', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    modal('응원받기 링크', `<p class="small" style="margin:0">이 링크를 친구에게 보내 줘. 친구는 내 일기를 볼 수 없고, 응원 스티커만 남길 수 있어.</p>
      <div class="link-box"><input readonly value="${esc(url)}" aria-label="응원받기 링크"><button class="btn small primary" data-copy>복사</button></div>
      <div class="qr-box center">${qrSvg(url, 4)}</div><p class="tiny muted center" style="margin:0">옆에 있는 친구는 이 QR을 찍어도 돼.</p>`,
    body => { $('[data-copy]', body).onclick = () => copyText(url, $('input', body)); });
  }
  async function copyText(text, inputEl) {
    try { await navigator.clipboard.writeText(text); toast('복사했어! 카톡이나 문자에 붙여 넣어 줘.'); }
    catch (e) { if (inputEl) { inputEl.select(); document.execCommand && document.execCommand('copy'); } toast('링크를 길게 눌러 복사해 줘.'); }
  }

  /* ---------------- 이번 주 설교 (js/sermons.js) ---------------- */
  const SM = window.MH_SERMONS || { sermons: [] };
  function sermonFor(ds) {
    const list = (SM.sermons || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    const past = list.filter(s => s.date <= ds);
    return past.length ? past[past.length - 1] : list[0];
  }
  /* ---------- 관리자가 고친 설교 (서버 api/sermon) — 없으면 js/sermons.js 기본 원고 ---------- */
  const SM_BASE = (SM.sermons || []).map(x => JSON.parse(JSON.stringify(x)));
  let smOv = {}; try { smOv = JSON.parse(localStorage.getItem('mh-sermon-ov') || '{}') || {}; } catch (e) { smOv = {}; }
  function applySermonOverrides() {
    const list = SM_BASE.map(x => JSON.parse(JSON.stringify(x)));
    Object.values(smOv || {}).forEach(o => {
      if (!o || !/^\d{4}-\d{2}-\d{2}$/.test(o.date || '')) return;
      let x = list.find(y => y.date === o.date);
      if (!x) { x = { date: o.date }; list.push(x); }
      ['week', 'candle', 'title', 'passage', 'linked', 'key', 'card'].forEach(k => { x[k] = o[k] || ''; });
      x.points = o.points || []; x.questions = o.questions || []; x.body = o.body || [];
      x.preached = Object.assign({ title: '', passages: [], recap: '', points: [], close: [] }, x.preached || {}, { joy: o.joy || '', study: (o.study || []).length ? o.study : null });
      x.edited = true;
    });
    list.sort((a, b) => a.date.localeCompare(b.date));
    SM.sermons = list;
  }
  applySermonOverrides();
  async function loadSermonOverrides() {
    const res = await api('GET', '/api/sermon');
    if (!res.ok || !res.data || typeof res.data.sermons !== 'object') return;
    const txt = JSON.stringify(res.data.sermons);
    if (txt === JSON.stringify(smOv)) return;
    smOv = res.data.sermons; try { localStorage.setItem('mh-sermon-ov', txt); } catch (e) { /* 저장 공간 부족 */ }
    applySermonOverrides();
    if (unlocked && ['home', 'message', 'sermon'].includes(route().name)) render();
  }
  function sermonCard(s, full) {
    if (!s) return '';
    const pts = s.points || (s.body || []).filter(([k, t]) => k === 'h' && /^(첫째|둘째|셋째)/.test(t)).map(([, t]) => t);
    return `<div class="card sermon-card">
      <div class="row between"><span class="tiny"><b>🕯️ 이번 주 설교</b> · ${esc(s.week)} ${esc(s.candle)}</span><span class="tiny muted">${prettyDate(s.date)}</span></div>
      <div class="sermon-title">${esc(s.title)}</div>
      <div class="small">📖 ${esc(s.passage || '')}${s.linked ? ` · ${esc(s.linked)}` : ''}</div>
      <div class="sermon-key">${esc(s.key || '')}</div>
      ${full && pts.length ? `<div class="small"><b>📌 설교 핵심</b><ol class="sermon-points">${pts.map(t => { const [h, ...r] = t.replace(/^(첫째|둘째|셋째),\s*/, '').split(' — '); return `<li><b>${esc(h)}</b>${r.length ? `<br><span class="muted">${esc(r.join(' — '))}</span>` : ''}</li>`; }).join('')}</ol></div>` : ''}
      ${full && s.preached && s.preached.joy ? `<div class="small">💡 ${esc(s.preached.joy.replace(/^한 줄 요약:\s*/, ''))}</div>` : ''}
      ${full && s.preached && s.preached.study ? `<details class="word-study small"><summary><b>📚 joy와 enjoy, 한 걸음 더</b></summary><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">${s.preached.study.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
      ${s.card ? `<div class="small">✅ <b>이번 주 실천</b> ${esc(s.card)}</div>` : ''}
      ${full ? '' : `<a class="btn small" href="#/message" style="align-self:flex-start">${s.brief ? '🕯️ Message에서 본문과 나눔 보기 →' : '🕯️ Message에서 설교 핵심 보기 →'}</a>`}
    </div>`;
  }
  /* ---------------- 설교 만화 (js/comics.js) ---------------- */
  const COMICS = (window.MH_COMICS || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const comicsSoFar = () => COMICS.filter(c => c.date <= todayStr());
  const comicImg = (c, p, alt, lazy) => `<img data-comic="img/sermon/${c.date}/${esc(p.file)}" src="img/sermon/${c.date}/${esc(p.file)}" width="${p.w}" height="${p.h}" style="aspect-ratio:${p.w}/${p.h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>`;
  // <img>가 그림을 못 띄우는 휴대폰이 있어서(파일은 받아짐), 그때는 파일을 직접 받아 글자(data:)로 바꿔 넣고, 그래도 안 되면 까닭을 보여 줌
  const comicData = {};
  const comicGet = src => comicData[src] || (comicData[src] = fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => new Promise((ok, no) => {
    const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => no(new Error('read')); fr.readAsDataURL(b);
  })).catch(x => { delete comicData[src]; throw x; }));
  function comicRescue(im) {
    const src = im.dataset.comic; im.dataset.step = 'data';
    comicGet(src).then(u => { im.loading = 'eager'; im.src = u; }).catch(x => comicFail(im, '받기 ' + x.message));
  }
  function comicFail(im, why) {
    const box = im.closest('.comic'); if (!box || $('.comic-fail', box.parentNode)) return;
    const n = document.createElement('div'); n.className = 'card yellow small stack comic-fail';
    const other = $$('img.char-img'); const seen = other.filter(x => x.naturalWidth).length;
    n.innerHTML = `<span>그림을 불러오지 못했어. <span class="tiny">(${esc(why)} · 캐릭터 ${seen}/${other.length} · v${VERSION})</span></span><button type="button" class="btn small primary">다시 불러오기</button>`;
    $('button', n).onclick = () => { n.remove(); $$('img[data-comic]', box).forEach(x => { if (!x.naturalWidth) comicRescue(x); }); };
    box.before(n);
  }
  document.addEventListener('error', e => {
    const im = e.target; if (!(im instanceof HTMLImageElement) || !im.dataset.comic) return;
    if (im.dataset.step !== 'data') { comicRescue(im); return; }
    if (im.dataset.drawn) return; im.dataset.drawn = '1'; // 마지막으로 캔버스에 직접 그려 봄
    const head = im.src.slice(0, 15) + ' ' + im.src.length;
    fetch(im.dataset.comic).then(r => r.blob()).then(b => createImageBitmap(b)).then(bm => {
      const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; cv.className = 'comic-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', im.alt);
      cv.getContext('2d').drawImage(bm, 0, 0); im.replaceWith(cv);
    }).catch(x => comicFail(im, '그리기 ' + head + ' ' + x.message));
  }, true);
  function comicCard(c) {
    const p = c.panels[0];
    return `<a class="card comic-card" href="#/comic?d=${c.date}">${comicImg(c, p, '', true)}
      <span class="tiny muted">💬 설교 만화 · ${prettyDate(c.date)}</span><b>${esc(c.title)}</b><span class="btn small primary">만화 보기</span></a>`;
  }
  function homeComic() { // 설교한 주일부터 일주일 동안
    const c = comicsSoFar()[0];
    return c && diffDays(c.date, todayStr()) < 7 ? comicCard(c) : '';
  }
  function viewComic(r) {
    const c = comicsSoFar().find(x => x.date === r.params.get('d'));
    if (!c) return '<div class="stack"><p>만화를 찾지 못했어요.</p><a class="btn small" href="#/message">← Message 목록</a></div>';
    const s = (SM.sermons || []).find(x => x.date === c.date);
    return `<div class="stack">
      <a class="small" href="#/message">← Message 목록</a>
      <h2 class="sec-title">💬 ${esc(c.title)} <small>${prettyDate(c.date)} 주일 설교</small></h2>
      <p class="tiny muted" style="margin:0">그림을 누르면 크게 볼 수 있어.</p>
      <div class="comic">${c.panels.map((p, i) => `<button type="button" data-panel="${i}"${p.join ? ' class="join"' : ''}>${comicImg(c, p, p.alt, i > 1)}</button>`).join('')}</div>
      ${(c.pages || []).length ? `<div class="row small"><span>원본으로 보기</span>${c.pages.map((p, i) => `<button type="button" class="btn small" data-page="${i}">${i + 1}쪽</button>`).join('')}</div>` : ''}
      ${s ? `<a class="btn small" href="#/sermon?d=${s.date}" style="align-self:flex-start">${sermonLabel(s)}</a>` : ''}
      <a class="btn small primary" href="#/share?s=${c.date}" style="align-self:flex-start">📝 이 말씀으로 은혜나눔 하기</a>
    </div>`;
  }
  function mountComic(main, r) {
    const c = COMICS.find(x => x.date === r.params.get('d'));
    const zoom = (p, alt) => modal('크게 보기', `<div class="comic-zoom" tabindex="0">${comicImg(c, p, alt)}</div>`);
    $$('[data-panel]', main).forEach(b => b.onclick = () => { const p = c.panels[Number(b.dataset.panel)]; zoom(p, p.alt); });
    $$('[data-page]', main).forEach(b => b.onclick = () => { const i = Number(b.dataset.page); zoom(c.pages[i], `${c.title} 원본 ${i + 1}쪽`); });
  }
  const sermonLabel = s => s.brief ? '📖 본문과 나눔 보기' : '📜 설교 전문 보기';
  function viewSermon(r) {
    const s = (SM.sermons || []).find(x => x.date === r.params.get('d')) || sermonFor(todayStr());
    if (!s) return '<p>설교가 아직 없어요.</p>';
    const body = (s.body || []).map(([k, t]) => k === 'h' ? `<h3 class="sermon-h">${esc(t)}</h3>` : k === 'q' ? `<blockquote class="sermon-q">${esc(t)}</blockquote>` : `<p class="sermon-p">${esc(t)}</p>`).join('');
    const sl = s.slides; const pr = s.preached;
    return `<div class="stack">
      <a class="small" href="#/message">← Message 목록</a>
      <div class="tiny muted">${esc(s.series || SM.series || '')}</div>
      <h2 class="sec-title">🕯️ ${esc([s.week, s.candle].filter(Boolean).join(' · '))} <small>${prettyDate(s.date)}</small></h2>
      <div class="card yellow stack">
        <div class="sermon-title">${esc(s.title)}</div>
        <div class="small">📖 본문 ${esc(s.passage || '')}${s.linked ? `<br>🔗 연결 본문 ${esc(s.linked)}` : ''}</div>
        <div class="sermon-key">${esc(s.key || '')}</div>
        <span class="tiny muted">${esc(SM.preacher || '')} · 주중에 주일 말씀을 다시 떠올려 봐</span>
      </div>
      ${pr && pr.title ? `<div class="card sky stack small"><b>⛪ ${esc(pr.title)}</b><span>함께 읽은 본문: ${pr.passages.map(esc).join(', ')}</span><span>${esc(pr.recap)}</span><ol style="margin:0;padding-left:18px;display:grid;gap:4px">${pr.points.map(p => `<li>${esc(p)}</li>`).join('')}</ol><span>💡 ${esc(pr.joy)}</span>${pr.study ? `<details class="word-study"><summary><b>📚 joy와 enjoy, 한 걸음 더</b></summary><ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:4px">${pr.study.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}<span>${pr.close.map(c => `<b>${esc(c)}</b>`).join('<br>')}</span></div>` : ''}
      ${sl ? `<div class="card sky stack small"><b>🖼️ ${esc(sl.title)}</b><span>함께 읽은 본문: ${sl.passages.map(esc).join(', ')}</span><ol style="margin:0;padding-left:18px">${sl.points.map(p => `<li>${esc(p)}</li>`).join('')}</ol><span>${sl.close.map(c => `<b>${esc(c)}</b>`).join('<br>')}</span></div>` : ''}
      ${comicsSoFar().some(c => c.date === s.date) ? `<a class="btn primary block" href="#/comic?d=${s.date}">💬 이 설교를 만화로 보기</a>` : ''}
      <h3 class="sermon-h">${s.brief ? '📖 본문 말씀' : '📝 설교 원고'}</h3>
      <div class="sermon-body">${body}</div>
      ${(s.words || []).length ? `<details class="card paper small"><summary><b>원어 포인트</b></summary><ul style="margin:6px 0 0;padding-left:18px">${s.words.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
      ${(s.questions || []).length ? `<div class="card mint stack"><b>💬 나눔 질문</b><ol style="margin:0;padding-left:18px">${s.questions.map(q => `<li class="small">${esc(q)}</li>`).join('')}</ol>
        <a class="btn small primary" href="#/share?s=${s.date}" style="align-self:flex-start">📝 이 말씀으로 은혜나눔 하기</a></div>` : ''}
      ${s.card ? `<div class="card yellow small">✅ <b>이번 주 실천 카드</b><br>${esc(s.card)}</div>` : ''}
      <h3 class="sermon-h">시리즈 설교</h3>
      <div class="chips">${(SM.sermons || []).slice().sort((a, b) => b.date.localeCompare(a.date)).map(x => `<a class="chip" href="#/sermon?d=${x.date}" aria-pressed="${x.date === s.date}">${esc(x.week.replace('대림절 ', ''))} · ${esc(x.title)}</a>`).join('')}</div>
    </div>`;
  }

  /* ---------------- Jesus Calling (서버 api/daily, 없으면 js/church.js 의 daily) ---------------- */
  const QUOTE_MAX = 2000;
  let dailyOv = {}; try { dailyOv = JSON.parse(localStorage.getItem('mh-daily') || '{}') || {}; } catch (e) { dailyOv = {}; }
  function dailyFor(ds) { return dailyOv[ds] || (window.MH_CHURCH.daily || []).find(x => x.date === ds) || null; }
  async function loadDaily() {
    const res = await api('GET', '/api/daily');
    if (!res.ok || !res.data || !res.data.days || typeof res.data.days !== 'object') return;
    const before = JSON.stringify(dailyFor(todayStr()));
    dailyOv = res.data.days; try { localStorage.setItem('mh-daily', JSON.stringify(dailyOv)); } catch (e) { /* 저장 공간 부족 */ }
    if (unlocked && route().name === 'home' && JSON.stringify(dailyFor(todayStr())) !== before) render();
  }
  function dailyCard(m) { // 메시지가 없는 날은 카드 자체가 없다
    if (!m) return '';
    return `<article class="daily-card" aria-label="Jesus Calling">
      <div class="dc-head"><b>🌿 Jesus Calling</b><span>${prettyDate(m.date)}</span></div>
      ${m.verse ? `<p class="dc-verse">${esc(m.verse)}</p>` : ''}
      ${m.ref ? `<div class="dc-ref">${esc(m.ref)}${m.ver === 'krv' ? ' <span class="muted">개역한글</span>' : ''}</div>` : ''}
      ${m.quote ? `<blockquote class="dc-quote">${String(m.quote).split(/\n\s*\n/).map(t => `<p>${esc(t.trim())}</p>`).join('')}<cite>${[m.author, m.book ? `『${m.book}』${m.publisher ? ` (${m.publisher})` : ''}` : ''].filter(Boolean).map(esc).join(', ')}</cite></blockquote>` : ''}
      ${m.question ? `<div class="dc-q"><b>💭 생각해 보기</b> ${esc(m.question)}</div>` : ''}
    </article>`;
  }
  // 장절 읽기: '사 64:4', '이사야 64:4-5' → 개역한글 본문
  const BOOK_ABBR = '창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계'.split(' ');
  function findRef(txt) {
    const re = /([가-힣]+)\s*(\d+)\s*[:：]\s*(\d+)(?:\s*[-–~]\s*(\d+))?/g; let x;
    while ((x = re.exec(String(txt || '')))) {
      const w = x[1]; const b = BOOK_ABBR.indexOf(w) + 1 || D.BIBLE_BOOKS.findIndex(y => y[1] === w || (w === '시' && y[1] === '시편')) + 1;
      if (b) { const v1 = Number(x[3]); const v2 = Math.max(v1, Number(x[4]) || v1); return { b, ch: Number(x[2]), v1, v2, at: x.index, end: re.lastIndex, label: `${D.BIBLE_BOOKS[b - 1][1]} ${x[2]}:${x[3]}${v2 > v1 ? '–' + v2 : ''}` }; }
    }
    return null;
  }
  async function verseText(ref) {
    try {
      const r = await fetch(`malsseum/books/${ref.b}.json`); if (!r.ok) return '';
      return (await r.json()).filter(([c, v]) => c === ref.ch && v >= ref.v1 && v <= ref.v2).map(x => x[2]).join(' ');
    } catch (e) { return ''; }
  }
  // 붙여 넣은 글에서 성경 구절 부분을 빼고 책 글만 남긴다
  function pasteBody(txt) {
    const r = findRef(txt); let t = String(txt || '').replace(/\r/g, '');
    if (r) { const rest = t.slice(r.end).replace(/^[\s)\].,]+/, ''); t = rest.length > 10 ? rest : t.slice(0, r.at).replace(/[\s([]+$/, ''); }
    return t.trim();
  }
  // 관리자: 날짜별 Jesus Calling 올리기
  async function drawDailyEditor(box, key) {
    const res = await api('GET', '/api/daily?all=1', null, key);
    const days = res.ok && res.data.days ? res.data.days : {};
    const get = ds => days[ds] || (window.MH_CHURCH.daily || []).find(x => x.date === ds);
    const nextEmpty = () => { let d = todayStr(); while (get(d)) d = addDays(d, 1); return d; };
    const fill = date => {
      const cur = get(date); const last = Object.values(days).sort((a, b) => b.updatedAt - a.updatedAt)[0] || (window.MH_CHURCH.daily || [])[0] || {};
      const m = cur || { book: last.book, author: last.author, publisher: last.publisher }; let ver = m.ver || '';
      const coming = Object.keys(days).filter(d => d >= todayStr()).sort();
      box.innerHTML = `<h2 class="sec-title">🌿 Jesus Calling 올리기 <small>그 날짜가 되면 홈 맨 위에 보여요</small></h2>
        <div class="card stack">
          ${res.ok ? '' : `<p class="small" style="margin:0">${esc(res.data.message || '불러오지 못했어요')}</p>`}
          <label class="field">보여 줄 날짜<input class="input" type="date" id="dq-date" value="${date}"></label>
          <label class="field">책에서 옮긴 글 붙여넣기 <span class="tiny muted">붙여 넣으면 아래 칸이 저절로 채워져요</span><textarea class="input" id="dq-paste" rows="4" placeholder="오늘 옮겨 적은 글을 통째로 붙여 넣으세요"></textarea></label>
          <label class="field">말씀 장절<input class="input" type="text" id="dq-ref" maxlength="40" value="${esc(m.ref || '')}" placeholder="예: 사 64:4"></label>
          <label class="field">말씀 본문 <span class="tiny muted">장절을 적으면 개역한글로 채워져요</span><textarea class="input" id="dq-verse" rows="3" maxlength="400">${esc(m.verse || '')}</textarea></label>
          <label class="field">메시지 <span class="tiny muted" id="dq-count"></span><textarea class="input" id="dq-quote" rows="8" maxlength="${QUOTE_MAX}">${esc(m.quote || '')}</textarea></label>
          <label class="field">생각해 보기 질문 (선택) <span class="tiny muted">책 글 말고 직접 쓴 질문</span><input class="input" type="text" id="dq-question" maxlength="200" value="${esc(m.question || '')}"></label>
          <label class="field">책 제목<input class="input" type="text" id="dq-book" maxlength="40" value="${esc(m.book || '')}"></label>
          <label class="field">지은이<input class="input" type="text" id="dq-author" maxlength="30" value="${esc(m.author || '')}"></label>
          <label class="field">출판사<input class="input" type="text" id="dq-publisher" maxlength="30" value="${esc(m.publisher || '')}"></label>
          <div class="row"><button class="btn primary" id="dq-save">💾 ${cur ? '고쳐서 저장' : '저장'}</button>${days[date] ? '<button class="btn danger small" id="dq-del">이 날 메시지 지우기</button>' : ''}</div>
          ${coming.length ? `<div class="small"><b>올려 둔 메시지</b><div class="chips" style="margin-top:6px">${coming.map(d => `<button type="button" class="chip" data-day="${d}" aria-pressed="${d === date}">${prettyDate(d)}</button>`).join('')}</div></div>` : ''}
        </div>`;
      const el = id => $(id, box);
      const count = () => { el('#dq-count').textContent = `${len(el('#dq-quote').value)}/${QUOTE_MAX}`; }; count();
      const lookup = async () => {
        const r = findRef(el('#dq-ref').value); if (!r) return;
        el('#dq-ref').value = r.label; const t = await verseText(r);
        if (t) { el('#dq-verse').value = t; ver = 'krv'; } else toast('본문을 찾지 못했어요. 장절을 확인해 주세요');
      };
      el('#dq-date').onchange = e => { if (e.target.value) fill(e.target.value); };
      el('#dq-ref').onchange = lookup;
      el('#dq-verse').oninput = () => { ver = ''; };
      el('#dq-quote').oninput = count;
      el('#dq-paste').oninput = () => {
        const txt = el('#dq-paste').value; const r = findRef(txt);
        if (r && r.label !== el('#dq-ref').value) { el('#dq-ref').value = r.label; lookup(); }
        el('#dq-quote').value = pasteBody(txt).slice(0, QUOTE_MAX); count();
      };
      $$('[data-day]', box).forEach(b => b.onclick = () => fill(b.dataset.day));
      el('#dq-save').onclick = async () => {
        const v = id => el(id).value.trim();
        const day = { date, ref: v('#dq-ref'), verse: v('#dq-verse'), ver, quote: v('#dq-quote'), question: v('#dq-question'), book: v('#dq-book'), author: v('#dq-author'), publisher: v('#dq-publisher') };
        if (!day.verse && !day.quote) { toast('말씀이나 메시지를 넣어 주세요'); return; }
        if (day.quote && !day.book) { toast('책 제목을 넣어 주세요'); return; }
        const r = await api('POST', '/api/daily', { day }, key);
        if (!r.ok) { toast(r.data.message || '저장하지 못했어요'); return; }
        days[date] = r.data.day; if (date <= todayStr()) dailyOv[date] = r.data.day;
        toast(date === todayStr() ? '저장했어요. 홈에 바로 보여요' : `저장했어요. ${prettyDate(date)}에 보여요`); fill(nextEmpty());
      };
      const del = el('#dq-del');
      if (del) del.onclick = async () => {
        if (!(await confirmBox('Jesus Calling 지우기', `${prettyDate(date)} 메시지를 지울까요?`, '지우기', true))) return;
        const r = await api('DELETE', `/api/daily?date=${date}`, null, key);
        if (!r.ok) { toast(r.data.message || '지우지 못했어요'); return; }
        delete days[date]; delete dailyOv[date]; toast('지웠어요'); fill(date);
      };
    };
    fill(nextEmpty());
  }

  /* ---------------- 청소년부 묵상 나눔 (서버 게시판) ---------------- */
  // 올린 글만 서버에 저장된다. 개인 일기는 계속 이 기기에만 있다.
  const SHARE_MAX = 800;
  async function api(method, path, body, adminKey) {
    const headers = { 'Content-Type': 'application/json' };
    if (adminKey) headers['x-admin-key'] = adminKey;
    let r;
    try { r = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch (e) { return { ok: false, status: 0, data: { message: '인터넷 연결을 확인해 줘.' } }; }
    let data = {}; try { data = await r.json(); } catch (e) { data = { message: '게시판 서버가 아직 준비되지 않았어.' }; }
    return { ok: r.ok, status: r.status, data };
  }
  function timeAgo(ms) {
    const m = Math.floor((Date.now() - ms) / 60000);
    if (m < 1) return '방금'; if (m < 60) return `${m}분 전`;
    const h = Math.floor(m / 60); if (h < 24) return `${h}시간 전`;
    const d = new Date(ms); return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }
  function postHtml(p, opts) {
    opts = opts || {};
    const fig = p.mbti && D.MBTI_FIGURES[p.mbti];
    return `<article class="post ${p.vis === 'secret' ? 'secret' : ''}">
      <div class="post-head"><span class="post-av" aria-hidden="true">${avatarHtml(p.avatar, 36)}</span>
        <div><b>${esc(p.nick)}</b>${fig ? ` <span class="tiny muted">${esc(fig.name)} 타입</span>` : ''}<div class="tiny muted">${timeAgo(Number(p.at) || 0)}${p.ref && p.kind !== 'read' && !(opts.here && p.sermon) ? ' · 📖 ' + esc(p.ref) : ''}</div>${p.sermon && !opts.here && sermonOf(p.sermon) ? `<a class="tiny" href="#/share?s=${p.sermon}">🕯️ ${esc(sermonOf(p.sermon).title)}</a>` : ''}</div>
        ${p.vis === 'secret' ? '<span class="pill secret-pill">🔒 비밀글</span>' : ''}${opts.mine ? '<span class="pill">내 글</span>' : ''}</div>
      ${p.kind === 'read' && p.read ? `<div class="read-badge">📚 <a href="${bibleUrl(p.read.b, p.read.from)}" target="_blank" rel="noopener">${esc(readLabel(p.read))}</a> 통독 완료!</div>` : ''}
      ${p.text ? `<div class="post-text">${esc(p.text)}</div>` : ''}
      ${opts.admin ? `<div class="post-who small">${p.who ? `🙋 <b>${esc(p.who.c)} ${esc(p.who.n)}</b>` : '<span class="muted">이름을 남기지 않은 글이에요</span>'}</div>` : ''}
      ${opts.del ? `<div class="row end"><button class="btn small danger" data-del="${esc(p.id)}">삭제</button></div>` : ''}
    </article>`;
  }
  /* 은혜나눔 글쓴이: 친구들에게는 닉네임만, 반과 이름은 관리자 화면에서만 보인다 (api/posts.js 의 who).
   * 이 기기에는 S.who = { c: 반, n: 이름 } 으로 남아 한 번만 적으면 된다. */
  const CLASSES = ['중1 여', '중1 남', '중2 남', '중2·3 여', '중3 남 A', '중3 남 B', '고1', '고2·3 남', '고2·3 여']; // 출석 명단이 없을 때
  let whoOff = false; // 이번 글만 이름 없이
  async function mountWho(box) {
    if (!attInfo) { const r = await api('GET', '/api/attend'); if (r.ok) attInfo = r.data; }
    if (box.isConnected) drawWho(box);
  }
  function drawWho(box, edit) {
    const classes = attInfo && attInfo.classes && attInfo.classes.length ? attInfo.classes : CLASSES;
    const w = S.who && classes.includes(S.who.c) ? S.who : null;
    const offBtn = '<label class="att-check small"><input type="checkbox" id="who-off"> 이번 글은 이름 없이 올릴래</label>';
    const bindOff = () => { const o = $('#who-off', box); o.checked = whoOff; o.onchange = () => { whoOff = o.checked; const f = $('#who-form', box); if (f) f.hidden = whoOff; }; o.onchange(); };
    if (w && !edit) {
      box.innerHTML = `<div class="who-box small"><div class="row between"><span>👩‍🏫 선생님만 보는 이름<br><b>${esc(w.c)} ${esc(w.n)}</b></span><button type="button" class="att-link" id="who-edit">바꾸기</button></div>
        <span class="tiny muted">친구들에게는 닉네임 <b>${esc(S.profile.nick)}</b>만 보여.</span>${offBtn}</div>`;
      $('#who-edit', box).onclick = () => { whoOff = false; drawWho(box, true); }; bindOff();
      return;
    }
    const pre = w || (S.att && classes.includes(S.att.c) ? S.att : null);
    let cls = (pre && pre.c) || linkClass(classes);
    box.innerHTML = `<div class="who-box small"><b>👩‍🏫 선생님께 누가 썼는지 알려 줘</b>
      <span class="tiny muted">친구들에게는 닉네임 <b>${esc(S.profile.nick)}</b>만 보여. 반과 이름은 <b>담당 선생님만</b> 볼 수 있어.</span>
      <div id="who-form"><div class="field small">우리 반</div><div class="chips">${classes.map(c => `<button type="button" class="chip" data-who-c="${esc(c)}" aria-pressed="${c === cls}">${esc(c)}</button>`).join('')}</div>
        <label class="field">이름 <span class="tiny muted">별명 말고 진짜 이름으로</span><input class="input" type="text" id="who-n" maxlength="12" autocomplete="off" value="${esc((pre && pre.n) || '')}"></label>
        <label class="att-check tiny" style="margin-top:8px"><input type="checkbox" id="who-ok"> 읽었어. 앞으로 올리는 글에 내 반과 이름을 붙여 선생님께 보일게. 이름은 90일 뒤 지워져.</label></div>
      ${offBtn}</div>`;
    $$('[data-who-c]', box).forEach(b => b.onclick = () => { cls = b.dataset.whoC; $$('[data-who-c]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    box.whoRead = () => ({ c: cls, n: $('#who-n', box).value.trim(), ok: $('#who-ok', box).checked });
    bindOff();
  }
  // 올리기 직전에 부른다. { who } 또는 { stop: 안내 문구 }
  function takeWho(box) {
    if (whoOff) return { who: undefined };
    const f = $('#who-form', box);
    if (f) {
      const v = box.whoRead();
      if (!v.c) return { stop: '우리 반을 골라 줘' };
      if (!v.n) return { stop: '이름을 적어 줘. 선생님만 볼 수 있어' };
      if (!v.ok) return { stop: '이름 안내를 읽고 체크해 줘' };
      S.who = { c: v.c, n: v.n }; save(); drawWho(box);
    }
    return S.who ? { who: { c: S.who.c, n: S.who.n, agree: true } } : { stop: '잠깐 뒤에 다시 눌러 줘' };
  }
  function entryToText(e) {
    if (!e) return '';
    const parts = [];
    if (e.see) parts.push('👀 ' + e.see);
    if (e.feel) parts.push('💗 ' + e.feel);
    if (e.live) parts.push('🚶 ' + e.live);
    if (e.apply) parts.push('📝 ' + e.apply);
    if (e.prayer) parts.push('🙏 ' + e.prayer);
    return clip(parts.join('\n'), SHARE_MAX);
  }
  const BOOK = {}; D.BIBLE_BOOKS.forEach(([c, n, k]) => { BOOK[c] = { n, k }; });
  let shareKind = 'qt', shareFilter = 'all', shDraft = '';
  /* 은혜나눔: 주일 설교를 다시 생각하고 나누는 자리. 글에 sermon(설교 날짜)이 붙어 설교별로 모인다.
   * 묵상 일기에서 넘어온 글(#/share?from=날짜)과 예전 글에는 설교가 붙지 않는다 */
  const sermonsSoFar = () => (SM.sermons || []).filter(x => x.date <= todayStr()).sort((a, b) => b.date.localeCompare(a.date));
  const sermonOf = d => (SM.sermons || []).find(x => x.date === d);
  const shareSermon = r => shareKind !== 'qt' || r.params.get('from') ? null : sermonsSoFar().find(x => x.date === r.params.get('s')) || sermonsSoFar()[0] || null;
  function shareSermonCard(s) {
    const list = sermonsSoFar();
    return `<div class="card yellow stack share-sermon">
      ${list.length > 1 ? `<label class="field small">어느 주일 말씀을 다시 생각해 볼까?<select class="input" id="sh-sermon">${list.map((x, i) => `<option value="${x.date}" data-label="${esc(`${prettyDate(x.date)} ${x.title}`)}" ${x === s ? 'selected' : ''}>${esc(`${prettyDate(x.date)} ${x.title}`)}</option>`).join('')}</select></label>` : ''}
      <div><div class="sermon-title">${esc(s.title)}</div><div class="small">📖 ${esc(s.passage || '')}</div></div>
      ${s.key ? `<div class="sermon-key">${esc(s.key)}</div>` : ''}
      <details class="small" id="sh-pass"><summary><b>본문 말씀 펴 보기</b></summary><div class="stack" style="margin-top:6px"><p class="tiny muted" style="margin:0">불러오는 중…</p></div></details>
      <div class="row"><a class="btn small" href="#/sermon?d=${s.date}">🕯️ 설교 다시 보기</a>${comicsSoFar().some(c => c.date === s.date) ? `<a class="btn small" href="#/comic?d=${s.date}">💬 만화 보기</a>` : ''}</div>
    </div>
    ${(s.questions || []).length ? `<div class="card mint stack small"><span><b>💬 나눔 질문</b> <span class="tiny">누르면 아래 글에 질문이 들어가</span></span>${s.questions.map((q, i) => `<button type="button" class="sh-q" data-shq="${i}">${esc(q)}</button>`).join('')}</div>` : ''}`;
  }
  // '이사야 40:1–2, 27–31' → 개역한글 [절, 글] 목록
  async function passageVerses(txt) {
    const ref = findRef(txt); if (!ref) return [];
    const more = String(txt).slice(ref.end).match(/^(?:\s*,\s*\d+(?:\s*[-–~]\s*\d+)?(?!\s*[:：\d]))+/);
    const spans = [[ref.v1, ref.v2]].concat(more ? more[0].split(',').slice(1).map(x => { const m = x.match(/\d+/g).map(Number); return [m[0], m[1] || m[0]]; }) : []);
    try {
      const res = await fetch(`malsseum/books/${ref.b}.json`); if (!res.ok) return [];
      return (await res.json()).filter(([c, v]) => c === ref.ch && spans.some(([a, z]) => v >= a && v <= z)).map(x => [x[1], x[2]]);
    } catch (e) { return []; }
  }
  function readLabel(rd) { const b = BOOK[rd.b]; return `${b ? b.n : rd.n} ${rd.from}${rd.to > rd.from ? '–' + rd.to : ''}장`; }
  function readTotal() { // 여기서 인증한 장 + 말씀읽기(/malsseum)에서 체크한 장, 겹치면 한 번만
    let ext = {}; try { ext = JSON.parse(localStorage.getItem('malsseum:read') || '{}') || {}; } catch (e) { ext = {}; }
    return Object.keys(BOOK).reduce((a, b) => a + new Set([].concat((S.reading || {})[b] || [], Array.isArray(ext[b]) ? ext[b] : [])).size, 0);
  }
  function markRead(code, from, to) {
    S.reading = S.reading || {};
    const set = new Set(S.reading[code] || []);
    for (let c = from; c <= to; c++) set.add(c);
    S.reading[code] = [...set].sort((a, b) => a - b);
  }
  function nextRead() { // 이어 읽을 곳: 마지막으로 읽은 책의 다음 장
    const last = (S.myPosts || []).find(p => p.kind === 'read' && p.read && BOOK[p.read.b]);
    if (!last) return { b: 'mat', ch: 1 };
    const k = BOOK[last.read.b].k;
    if (last.read.to < k) return { b: last.read.b, ch: last.read.to + 1 };
    const i = D.BIBLE_BOOKS.findIndex(x => x[0] === last.read.b);
    return { b: D.BIBLE_BOOKS[(i + 1) % 66][0], ch: 1 };
  }
  /* ---------- 말씀읽기 (/malsseum): 2027 성경 1독 읽기표, 타이머, 녹음 ---------- */
  let mPlan = null;
  function malsseumRange() {
    if (!mPlan) return '';
    const t = todayStr(); const day = mPlan.find(x => x[0] === t);
    if (t < mPlan[0][0]) return `${prettyDate(mPlan[0][0])}에 마태복음부터 시작해!`;
    if (!day) return '';
    return day[1].length ? '오늘 말씀: ' + day[1].map(([b, a, z]) => readLabel({ b: D.BIBLE_BOOKS[b - 1][0], from: a, to: z })).join(', ') : '오늘은 밀린 말씀을 읽는 날이야.';
  }
  function malsseumCard() {
    if (!mPlan) fetch('/malsseum/plan.json').then(x => x.json()).then(x => { mPlan = x; $$('[data-mrange]').forEach(el => { el.textContent = malsseumRange(); }); }).catch(() => {});
    return `<div class="card yellow small stack"><span>🎙️ <b>2027 성경 1독 · 말씀읽기</b></span><span data-mrange>${esc(malsseumRange())}</span>
      <a class="btn primary block" href="/malsseum">오늘 말씀 읽고 녹음하기</a></div>`;
  }
  function viewShare(r) {
    const from = r.params.get('from');
    const e = S.entries[from] || S.entries[todayStr()];
    const plan = planFor(from && e ? e.date : todayStr());
    const sm = shareSermon(r);
    return `<div class="stack">
      <h2 class="sec-title">${shareKind === 'read' ? '📚 성경통독' : '📝 은혜나눔'} 게시판</h2>
      <div class="chips kind-pick" role="tablist">
        <a class="chip" href="#/share" aria-pressed="${shareKind === 'qt'}">✍️ 은혜나눔</a>
        <a class="chip" href="#/read" aria-pressed="${shareKind === 'read'}">📚 성경통독 인증</a>
      </div>
      ${shareKind === 'read' ? malsseumCard() : ''}
      ${sm ? shareSermonCard(sm) : shareKind === 'qt'
        ? `<div class="card paper small">오늘 말씀 <b>${esc(plan.ref)}</b> · ${esc(plan.title)}<br>묵상을 올리고 친구들의 나눔을 읽어 봐. <b>공개글</b>은 청소년부 친구들 모두에게, <b>비밀글</b>은 선생님(관리자)에게만 보여.</div>`
        : (() => { const nx = nextRead(); const tot = readTotal(); return `<div class="card mint small stack"><span>📚 <b>성경통독</b> · 오늘 읽은 범위를 올리고 친구들과 서로 응원해. ‘이어 읽기’를 누르면 성경 앱(YouVersion)에서 그 장이 열려. 읽고 돌아와서 인증해 줘.</span>
          <span>내 통독 진도 <b>${tot}</b> / 1189장 (${(tot / 11.89).toFixed(1)}%)</span><div class="read-bar"><span style="width:${Math.min(100, tot / 11.89)}%"></span></div>
          <a class="btn small" href="${bibleUrl(nx.b, nx.ch)}" target="_blank" rel="noopener" style="align-self:flex-start">📖 이어 읽기: ${esc(BOOK[nx.b].n)} ${nx.ch}장 ↗</a></div>`; })()}
      <div class="card">
        ${shareKind === 'read' ? (() => { const pre = BOOK[r.params.get('b')] ? { b: r.params.get('b'), ch: Number(r.params.get('f')) || 1, to: Number(r.params.get('t')) || 1 } : null; const nx = pre || nextRead(); return `<div class="read-pick">
          <label class="field">읽은 책<select class="input" id="rd-book">${D.BIBLE_BOOKS.map(([c, n]) => `<option value="${c}" ${c === nx.b ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
          <label class="field">시작 장<input class="input" type="number" inputmode="numeric" id="rd-from" min="1" value="${nx.ch}"></label>
          <label class="field">끝 장<input class="input" type="number" inputmode="numeric" id="rd-to" min="1" value="${nx.to || nx.ch}"></label>
        </div>`; })() : ''}
        <label class="field">${shareKind === 'read' ? '한 줄 느낀 점 (선택)' : sm ? '말씀을 다시 생각하며' : '오늘의 묵상 나눔'} <span class="tiny muted" id="sh-count">0/${SHARE_MAX}</span>
          <textarea class="input" id="sh-text" rows="${shareKind === 'read' ? 3 : 6}" maxlength="${SHARE_MAX}" placeholder="${shareKind === 'read' ? '읽으면서 마음에 남은 장면이나 구절을 적어 줘.' : sm ? '설교에서 마음에 남은 말씀, 이번 주에 살아 볼 일, 기도 제목을 나눠 줘.' : '오늘 말씀에서 받은 마음, 다짐, 기도 제목을 나눠 줘.'}">${esc(shareKind === 'qt' && from && e ? entryToText(e) : sm ? shDraft : '')}</textarea></label>
        ${sm && e ? `<a class="small" href="#/share?from=${e.date}">매일 묵상 일기를 올리려면 여기 →</a>` : ''}
        ${shareKind === 'qt' && !sm && e ? `<button type="button" class="btn ghost small" id="sh-import">📖 ${e.date === todayStr() ? '오늘' : prettyDate(e.date)} 묵상 일기에서 가져오기</button>` : ''}
        <div class="field small" style="margin-top:8px">누구에게 보여 줄까?</div>
        <div class="vis-pick" role="radiogroup" aria-label="공개 범위">
          <button type="button" class="chip" role="radio" data-vis="public" aria-checked="true" aria-pressed="true">🌏 공개글<br><span class="tiny">청소년부 친구들과 나눔</span></button>
          <button type="button" class="chip" role="radio" data-vis="secret" aria-checked="false" aria-pressed="false">🔒 비밀글<br><span class="tiny">선생님(관리자)만 보기</span></button>
        </div>
        <p class="tiny muted" style="margin:8px 0">올린 글은 청소년부 게시판 서버에 저장돼. 글 안에는 실명·학교·연락처 같은 개인정보를 쓰지 마. 지우고 싶으면 선생님께 말해 줘. <a href="#/privacy">자세히</a></p>
        <div id="sh-who"></div>
        <button class="btn primary block" id="sh-post">올리기</button>
      </div>
      ${sm ? `<h2 class="sec-title">이 말씀의 나눔 <small id="sh-n"></small></h2><div id="sh-here" class="stack"><p class="small muted center">불러오는 중…</p></div>` : ''}
      <h2 class="sec-title">${sm ? '그 밖의 나눔' : '친구들의 나눔'}</h2>
      <div class="chips"><button type="button" class="chip" data-sf="all" aria-pressed="${shareFilter === 'all'}">전체</button><button type="button" class="chip" data-sf="qt" aria-pressed="${shareFilter === 'qt'}">✍️ 묵상</button><button type="button" class="chip" data-sf="read" aria-pressed="${shareFilter === 'read'}">📚 통독</button></div>
      <div id="sh-read-sum" class="tiny muted"></div>
      <div id="sh-mine"></div>
      <div id="sh-list" class="stack"><p class="small muted center">불러오는 중…</p></div>
    </div>`;
  }
  function mountShare(main, r) {
    const ta = $('#sh-text', main);
    const cnt = () => { $('#sh-count', main).textContent = `${len(ta.value)}/${SHARE_MAX}`; };
    const sm = shareSermon(r);
    ta.oninput = () => { cnt(); if (sm) shDraft = ta.value; }; cnt();
    const pick = $('#sh-sermon', main); if (pick) pick.onchange = () => go('#/share?s=' + pick.value);
    $$('[data-shq]', main).forEach(b => b.onclick = () => {
      const q = `Q. ${sm.questions[Number(b.dataset.shq)]}\n`;
      if (!ta.value.includes(q.trim())) ta.value = clip((ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n\n' : '') + q, SHARE_MAX);
      cnt(); shDraft = ta.value; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    const pass = $('#sh-pass', main); if (pass) pass.ontoggle = async () => {
      if (!pass.open || pass.dataset.done) return;
      const vs = await passageVerses(sm.passage); if (vs.length) pass.dataset.done = '1';
      $('div', pass).innerHTML = vs.length ? vs.map(([v, t]) => `<p class="sermon-p" style="margin:0"><sup>${v}</sup> ${esc(t)}</p>`).join('') + '<span class="tiny muted">성경전서 개역한글판, 대한성서공회</span>' : '<p class="tiny muted" style="margin:0">본문을 불러오지 못했어. ‘설교 다시 보기’에서 확인해 줘.</p>';
    };
    const from = r.params.get('from');
    const e = S.entries[from] || S.entries[todayStr()];
    const imp = $('#sh-import', main); if (imp) imp.onclick = () => { ta.value = entryToText(e); cnt(); };
    $$('[data-kind]', main).forEach(b => b.onclick = () => { shareKind = b.dataset.kind; render(); });
    $$('[data-sf]', main).forEach(b => b.onclick = () => { shareFilter = b.dataset.sf; render(); });
    const bookSel = $('#rd-book', main);
    if (bookSel) {
      const fix = () => { const k = BOOK[bookSel.value].k; ['#rd-from', '#rd-to'].forEach(id => { const el = $(id, main); el.max = k; if (Number(el.value) > k) el.value = k; }); };
      bookSel.onchange = () => { $('#rd-from', main).value = 1; $('#rd-to', main).value = 1; fix(); }; fix();
    }
    const whoBox = $('#sh-who', main); mountWho(whoBox); // '이름 없이'는 화면을 다시 그려도 그대로 두고, 올린 뒤에만 풀린다
    let vis = 'public';
    $$('[data-vis]', main).forEach(b => b.onclick = () => {
      vis = b.dataset.vis;
      $$('[data-vis]', main).forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); });
    });
    S.myPosts = S.myPosts || [];
    const myIds = new Set(S.myPosts.map(p => p.id));
    const mySecrets = () => {
      const sec = S.myPosts.filter(p => p.vis === 'secret').slice(0, 5);
      $('#sh-mine', main).innerHTML = sec.length ? `<details class="card paper small"><summary>🔒 내가 보낸 비밀글 ${sec.length}개 (이 기기에서만 보여)</summary><div class="stack" style="margin-top:6px">${sec.map(p => postHtml(p, { mine: true })).join('')}</div></details>` : '';
    };
    mySecrets();
    const load = async () => {
      const res = await api('GET', '/api/posts');
      const box = $('#sh-list', main); if (!box) return;
      if (!res.ok) { box.innerHTML = `<p class="small muted center">${esc(res.data.message || '게시판을 불러오지 못했어.')}</p>`; return; }
      const all = res.data.posts || [];
      if (sm) {
        const here = all.filter(p => p.sermon === sm.date);
        $('#sh-n', main).textContent = here.length ? `${here.length}개` : '';
        $('#sh-here', main).innerHTML = here.length ? here.map(p => postHtml(p, { mine: myIds.has(p.id), here: true })).join('') : '<p class="small muted center">아직 올라온 글이 없어. 첫 번째로 나눠 볼래? 🌱</p>';
        $$('#sh-sermon option', main).forEach(o => { const n = all.filter(p => p.sermon === o.value).length; o.textContent = o.dataset.label + (n ? ` (나눔 ${n})` : ''); });
      }
      const posts = all.filter(p => !(sm && p.sermon === sm.date)).filter(p => shareFilter === 'all' || (shareFilter === 'read' ? p.kind === 'read' : p.kind !== 'read'));
      const wk = addDays(todayStr(), -6);
      const readers = all.filter(p => p.kind === 'read' && p.read && new Date(Number(p.at)).toISOString().slice(0, 10) >= wk);
      const chs = readers.reduce((a, p) => a + (p.read.to - p.read.from + 1), 0);
      const sum = $('#sh-read-sum', main); if (sum) sum.textContent = chs ? `📚 이번 주 청소년부가 함께 읽은 성경: ${chs}장 (인증 ${readers.length}번)` : '';
      box.innerHTML = posts.length ? posts.map(p => postHtml(p, { mine: myIds.has(p.id) })).join('') : `<p class="small muted center">${sm ? '아직 다른 글이 없어.' : '아직 올라온 글이 없어. 첫 번째로 올려 볼래? 🌱'}</p>`;
    };
    load();
    const askCode = () => new Promise(resolve => {
      let done = false;
      modal('입장 코드 확인', `<p class="small" style="margin:0">청소년부 친구만 글을 올릴 수 있게 입장 코드를 한 번만 확인할게.</p>
        <div class="link-box"><input class="input" type="text" id="ac-code" autocomplete="off" autocapitalize="characters" placeholder="입장 코드"><button class="btn primary small" id="ac-ok">확인</button></div>`,
      (body, close) => {
        $('#ac-ok', body).onclick = async () => {
          const c = $('#ac-code', body).value;
          if (!(await checkCode(c))) { toast('코드가 맞지 않아'); return; }
          done = true; S.joined = Object.assign({}, S.joined, { code: c.trim().toUpperCase() }); save(); close(); resolve(true);
        };
        const obs = new MutationObserver(() => { if (!$('#modal-root').children.length) { obs.disconnect(); if (!done) resolve(false); } });
        obs.observe($('#modal-root'), { childList: true });
      });
    });
    $('#sh-post', main).onclick = async () => {
      const text = ta.value.trim();
      let read = null;
      if (shareKind === 'read') {
        const bc = $('#rd-book', main).value; const k = BOOK[bc].k;
        const f = Math.max(1, Math.min(k, parseInt($('#rd-from', main).value, 10) || 1));
        const t = Math.max(f, Math.min(k, parseInt($('#rd-to', main).value, 10) || f));
        read = { b: bc, n: BOOK[bc].n, from: f, to: t };
      } else if (!text) { toast('나눌 내용을 적어 줘'); ta.focus(); return; }
      if (S.sample) { toast('샘플 둘러보기 중에는 올릴 수 없어. 샘플을 지우고 시작해 줘.'); return; }
      const tw = takeWho(whoBox); if (tw.stop) { toast(tw.stop); whoBox.scrollIntoView({ block: 'center' }); return; }
      if (!(S.joined && S.joined.code) && !(await askCode())) return;
      const btn = $('#sh-post', main); btn.disabled = true; btn.textContent = '올리는 중…';
      const p = S.profile;
      const res = await api('POST', '/api/posts', read
        ? { code: S.joined.code, nick: p.nick, avatar: p.avatar, mbti: p.mbti, kind: 'read', read, ref: readLabel(read), text, vis, who: tw.who }
        : { code: S.joined.code, nick: p.nick, avatar: p.avatar, mbti: p.mbti, ref: sm ? sm.passage : planFor(from && e ? e.date : todayStr()).ref, sermon: sm ? sm.date : undefined, text, vis, who: tw.who });
      btn.disabled = false; btn.textContent = '올리기';
      if (!res.ok) {
        if (res.data.error === 'code') { S.joined.code = null; save(); }
        toast(res.data.message || '올리지 못했어. 잠시 뒤에 다시 해 줘.'); return;
      }
      S.myPosts.unshift(res.data.post); S.myPosts = S.myPosts.slice(0, 100); myIds.add(res.data.post.id); save();
      ta.value = ''; shDraft = ''; cnt(); whoOff = false; drawWho(whoBox);
      if (read) { markRead(read.b, read.from, read.to); save(); toast(`📚 ${readLabel(read)} 통독 인증 완료!`); render(); return; }
      toast(vis === 'secret' ? '🔒 선생님께만 보냈어' : '🌏 친구들과 나눴어!');
      mySecrets(); load();
      if (findCrisis([text])) setTimeout(() => modal('잠깐, 네 마음이 걱정돼', `<p class="small" style="margin:0">글에서 많이 힘든 마음이 느껴졌어. 그 마음을 꺼내 줘서 고마워.</p>${helpHtml()}`), 300);
    };
  }

  /* ---------------- 출석 체크 ---------------- */
  // 반과 이름은 이 기기(S.att)와 출석 서버에만 남는다. 명단은 관리자 화면에서만 받아 온다 (api/attend.js)
  let attInfo = null; // { open, classes } 홈을 열 때 한 번만 확인
  const attDone = () => (S.att && S.att.last && S.att.last.date === todayStr() ? S.att.last : null);
  function linkClass(classes) { // 말씀읽기 반별 링크(?ban=m2b)로 들어온 적이 있으면 그 반을 먼저 골라 둔다
    let b = ''; try { b = JSON.parse(localStorage.getItem('ms.ban')) || ''; } catch (e) { /* */ }
    return classes.includes(b) ? b : '';
  }
  async function mountAttend(box) {
    if (!box || S.sample) return;
    if (!attInfo) { const r = await api('GET', '/api/attend'); if (!r.ok) return; attInfo = r.data; }
    if (attInfo.open && box.isConnected) drawAttend(box);
  }
  function drawAttend(box, edit) {
    const done = attDone(); const a = S.att && attInfo.classes.includes(S.att.c) ? S.att : null;
    if (done && a && !edit) {
      box.innerHTML = `<div class="card mint att"><b>✅ 오늘 출석했어! ${esc(a.n)}, 와 줘서 고마워</b>
        <div class="row between"><span class="small">${done.r ? '📖 성경 읽기도 표시했어' : '오늘 성경도 읽었으면 눌러 줘'}</span>${done.r ? '' : '<button class="btn small" id="att-read">📖 성경도 읽었어요</button>'}</div></div>`;
      const rd = $('#att-read', box); if (rd) rd.onclick = () => sendAttend(box, a.c, a.n, true, rd);
      return;
    }
    if (a && !edit) {
      box.innerHTML = `<div class="card yellow att"><b>🙋 ${esc(a.n)}, 오늘 왔구나!</b>
        <button class="btn primary block" id="att-go">오늘 왔어요</button>
        <div class="row between"><label class="att-check small"><input type="checkbox" id="att-r"> 오늘 성경도 읽었어요</label><button class="att-link" id="att-edit">${esc(a.c)} ${esc(a.n)} 바꾸기</button></div></div>`;
      $('#att-go', box).onclick = e => sendAttend(box, a.c, a.n, $('#att-r', box).checked, e.currentTarget);
      $('#att-edit', box).onclick = () => drawAttend(box, true);
      return;
    }
    const pre = a || (S.who && attInfo.classes.includes(S.who.c) ? S.who : null); // 은혜나눔에서 적은 이름이 있으면 미리 채움
    let cls = (pre && pre.c) || linkClass(attInfo.classes);
    box.innerHTML = `<div class="card yellow att"><b>🙋 출석 체크</b>
      <div class="field small">우리 반</div><div class="chips">${attInfo.classes.map(c => `<button type="button" class="chip" data-att-c="${esc(c)}" aria-pressed="${c === cls}">${esc(c)}</button>`).join('')}</div>
      <label class="field">이름 <span class="tiny muted">별명 말고 진짜 이름으로</span><input class="input" type="text" id="att-n" maxlength="12" autocomplete="off" value="${esc((pre && pre.n) || '')}"></label>
      <label class="att-check small"><input type="checkbox" id="att-r"> 오늘 성경도 읽었어요</label>
      <div class="att-note tiny">반, 이름, 온 날짜와 시각, 성경 읽기 표시가 청소년부 서버에 90일 동안 저장되고 <b>담당 선생님만</b> 볼 수 있어. 안 해도 홈피는 그대로 쓸 수 있어. <a href="#/privacy">자세히</a>
        <label class="att-check"><input type="checkbox" id="att-ok"> 읽었어. 내 출석을 남길게.</label></div>
      <button class="btn primary block" id="att-go">오늘 왔어요</button>${a ? '<button class="att-link" id="att-back">취소</button>' : ''}</div>`;
    $$('[data-att-c]', box).forEach(b => b.onclick = () => { cls = b.dataset.attC; $$('[data-att-c]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $('#att-go', box).onclick = e => {
      const n = $('#att-n', box).value.trim();
      if (!cls) { toast('반을 골라 줘'); return; }
      if (!n) { toast('이름을 적어 줘'); $('#att-n', box).focus(); return; }
      if (!$('#att-ok', box).checked) { toast('안내를 읽고 체크해 줘'); return; }
      sendAttend(box, cls, n, $('#att-r', box).checked, e.currentTarget);
    };
    const back = $('#att-back', box); if (back) back.onclick = () => drawAttend(box);
  }
  async function sendAttend(box, c, n, read, btn) {
    btn.disabled = true;
    const r = await api('POST', '/api/attend', { code: S.joined && S.joined.code, cls: c, name: n, read, agree: true });
    if (!r.ok) {
      btn.disabled = false;
      toast(r.data.error === 'code' ? '입장 코드가 바뀌었어. 선생님께 새 코드를 받아 다시 들어와 줘' : r.data.message || '출석을 보내지 못했어. 다시 눌러 줘');
      return;
    }
    const d = attDone();
    S.att = { c, n, last: { date: r.data.date, r: read || !!(d && S.att.n === n && d.r) } };
    save(); toast(read ? '출석과 성경 읽기를 표시했어!' : '출석했어! 🙌'); drawAttend(box);
  }

  // 관리자: 날짜별·반별 출석, 명단 넣기
  function drawAttendAdmin(box, key) {
    let v = null, date = todayStr(), mode = 'day';
    const hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const head = '<h2 class="sec-title">🙋 출석 <small>선생님만 볼 수 있어요</small></h2>';
    const load = async () => {
      const r = await api('GET', `/api/attend?week=${date}`, null, key);
      if (!r.ok) { box.innerHTML = `${head}<div class="card pink small">${esc(r.data.message || '출석을 불러오지 못했어요.')}</div>`; return; }
      v = r.data; if (date > v.today) date = v.today; draw();
    };
    const move = async d => { if (d > v.today) return; date = d; if (v.days.includes(d)) draw(); else await load(); };
    const rosterForm = () => {
      const txt = v.classes.map(c => `${c.n}: ${c.m.map(p => p.n).join(', ')}`).join('\n');
      return `<details class="card att-roster" ${v.classes.length ? '' : 'open'}><summary><b>📋 명단 ${v.classes.length ? '고치기' : '넣기'}</b></summary><div class="stack">
        <p class="small" style="margin:0">한 줄에 한 반씩, 반 이름 뒤에 <b>:</b> 를 넣고 이름을 쉼표로 나눠 적어 주세요. 저장하면 아이들 홈에 출석 체크가 나타나요.</p>
        <textarea class="input" id="at-roster" rows="7" placeholder="중2 남: 홍길동, 김철수&#10;중2 여: 김영희">${esc(txt)}</textarea>
        <p class="tiny muted" style="margin:0">아이들에게는 <b>반 이름만</b> 보이고 명단은 보이지 않아요. 그래서 반 이름에 선생님이나 아이 이름은 쓰지 마세요. 본인이나 보호자가 원하지 않는 아이는 빼 주세요. 명단에서 뺀 아이의 지난 출석은 더 보이지 않아요.</p>
        <div class="row"><button class="btn primary" id="at-save">💾 명단 저장</button><button class="btn danger small" id="at-wipe">명단과 출석 모두 지우기</button></div></div></details>`;
    };
    const dayHtml = () => v.classes.map(c => {
      const got = v.present[date] || {}; const n = c.m.filter(p => got[p.id]).length;
      const row = p => { const x = got[p.id]; return `<button type="button" class="at-p${x ? ' on' : ''}" data-at="${p.id}" aria-pressed="${!!x}"><span>${x ? '✅' : '⬜'} ${esc(p.n)}</span><span class="tiny">${x ? `${x.a ? '선생님 표시' : hm(x.t)}${x.r ? ' · 📖' : ''}` : '아직'}</span></button>`; };
      return `<div class="card"><div class="row between"><b>${esc(c.n)}</b><span class="pill">${n} / ${c.m.length}명</span></div><div class="at-list">${c.m.filter(p => !got[p.id]).concat(c.m.filter(p => got[p.id])).map(row).join('') || '<span class="small muted">아직 이름이 없어요.</span>'}</div></div>`;
    }).join('');
    const weekHtml = () => v.classes.map(c => `<div class="card"><b>${esc(c.n)}</b><div class="table-wrap"><table class="at-week"><thead><tr><th>이름</th>${v.days.map(d => `<th>${DOW[parseYmd(d).getDay()]}<br>${parseYmd(d).getDate()}</th>`).join('')}<th>합</th></tr></thead>
      <tbody>${c.m.map(p => { const xs = v.days.map(d => (v.present[d] || {})[p.id]); return `<tr><td>${esc(p.n)}</td>${xs.map((x, i) => `<td>${x ? (x.r ? '📖' : '✅') : v.days[i] > v.today ? '' : '·'}</td>`).join('')}<td><b>${xs.filter(Boolean).length}</b></td></tr>`; }).join('')}</tbody></table></div></div>`).join('');
    const draw = () => {
      const all = v.classes.flatMap(c => c.m); const got = v.present[date] || {}; const here = all.filter(p => got[p.id]);
      const wk = mode === 'week'; const step = wk ? 7 : 1;
      const unk = (wk ? v.days : [date]).flatMap(d => (v.unknown[d] || []).map(x => ({ ...x, d })));
      const next = addDays(date, step) > v.today && !(wk && v.days[6] < v.today);
      box.innerHTML = head + (v.classes.length ? `
        <div class="row between"><div class="row"><button class="btn small" id="at-prev" aria-label="이전">◀</button><b>${wk ? [v.days[0], v.days[6]].map(d => prettyDate(d).replace(/ \(.*/, '')).join(' ~ ') : prettyDate(date) + (date === v.today ? ' 오늘' : '')}</b><button class="btn small" id="at-next" aria-label="다음" ${next ? 'disabled' : ''}>▶</button></div>
          <div class="chips"><button type="button" class="chip" data-m="day" aria-pressed="${!wk}">하루</button><button type="button" class="chip" data-m="week" aria-pressed="${wk}">한 주</button><button type="button" class="chip" id="at-re">새로고침</button></div></div>
        ${wk ? '<p class="tiny muted" style="margin:0">✅ 왔어요 · 📖 오고 성경도 읽었어요 · 점은 기록 없음</p>' : `<div class="stat-grid"><div class="stat"><b>${here.length}</b><span>왔어요</span></div><div class="stat"><b>${all.length - here.length}</b><span>아직</span></div><div class="stat"><b>${here.filter(p => got[p.id].r).length}</b><span>성경 읽음</span></div></div>`}
        ${wk ? weekHtml() : dayHtml()}
        ${unk.length ? `<div class="card pink"><b>명단에 없는 이름</b><p class="tiny" style="margin:4px 0">이름을 잘못 적었거나 새로 온 친구일 수 있어요. 14일 뒤 저절로 지워져요.</p>${unk.map(x => `<div class="row between small"><span>${wk ? prettyDate(x.d) + ' ' : ''}${esc(x.c)} · <b>${esc(x.n)}</b> ${hm(x.t)}${x.r ? ' 📖' : ''}</span><button class="btn small ghost" data-x="${esc(x.id)}" data-xd="${x.d}">지우기</button></div>`).join('')}</div>` : ''}
        ${wk ? '' : '<p class="tiny muted" style="margin:0">이름을 누르면 선생님이 직접 출석을 표시하거나 지울 수 있어요. 로그인이 없어서 친구가 대신 누를 수도 있으니, 이상하면 아이에게 확인해 주세요.</p>'}` : '') + rosterForm();
      const on = (id, f) => { const b = $(id, box); if (b) b.onclick = f; };
      on('#at-prev', () => move(addDays(date, -step)));
      on('#at-next', () => { const d = addDays(date, step); move(d > v.today ? v.today : d); });
      on('#at-re', load);
      $$('[data-m]', box).forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
      $$('[data-at]', box).forEach(b => b.onclick = async () => {
        const id = b.dataset.at; const was = (v.present[date] || {})[id]; const p = all.find(x => x.id === id);
        if (was && !(await confirmBox('출석 지우기', `${prettyDate(date)} ${esc(p.n)} 출석을 지울까요?`, '지우기', true))) return;
        const r = await api('POST', '/api/attend', { mark: { date, id, on: !was } }, key);
        if (!r.ok) { toast(r.data.message || '고치지 못했어요'); return; }
        await load();
      });
      $$('[data-x]', box).forEach(b => b.onclick = async () => {
        const r = await api('DELETE', `/api/attend?date=${b.dataset.xd}&x=${encodeURIComponent(b.dataset.x)}`, null, key);
        if (!r.ok) { toast(r.data.message || '지우지 못했어요'); return; }
        await load();
      });
      on('#at-save', async () => {
        const r = await api('POST', '/api/attend', { roster: $('#at-roster', box).value }, key);
        if (!r.ok) { toast(r.data.message || '저장하지 못했어요'); return; }
        attInfo = null; toast(r.data.classes.length ? '명단을 저장했어요' : '명단을 비웠어요. 출석 체크가 닫혔어요'); await load();
      });
      on('#at-wipe', async () => {
        if (!(await confirmBox('모두 지우기', '명단과 출석 기록을 모두 지울까요? 되돌릴 수 없어요.', '모두 지우기', true))) return;
        const r = await api('DELETE', '/api/attend?all=1', null, key);
        if (!r.ok) { toast(r.data.message || '지우지 못했어요'); return; }
        attInfo = null; toast('모두 지웠어요'); await load();
      });
    };
    load();
  }

  // 관리자: 공개글 + 비밀글 보기, 글 삭제. 관리자 키는 이 탭(sessionStorage)에만 잠깐 기억.
  function viewAdmin() {
    return `<div class="stack">
      <h2 class="sec-title">🔑 관리자 · 출석·Jesus Calling·설교·나눔 글</h2>
      <p class="small muted" style="margin:0">주일 설교 고치기와 비밀글 보기는 이 화면에서만 할 수 있어요. 관리자 키는 이 브라우저 탭을 닫으면 잊혀요.</p>
      <div class="link-box"><input class="input" type="password" id="ad-key" autocomplete="off" placeholder="관리자 키"><button class="btn primary small" id="ad-go">보기</button></div>
      <div class="chips" id="ad-filter" hidden><button type="button" class="chip" data-f="all" aria-pressed="true">전체</button><button type="button" class="chip" data-f="secret" aria-pressed="false">🔒 비밀글만</button><button type="button" class="chip" data-f="public" aria-pressed="false">🌏 공개글만</button></div>
      <div id="ad-attend" class="stack"></div>
      <div id="ad-daily" class="stack"></div>
      <div id="ad-sermon" class="stack"></div>
      <div id="ad-bible" class="stack"></div>
      <div id="ad-list" class="stack"></div>
    </div>`;
  }
  // 관리자: 주일 설교 고치기 (Message·홈 설교 카드에 바로 반영)
  function sermonBodyText(body) { return (body || []).map(([k, t]) => (k === 'h' ? '## ' : k === 'q' ? '> ' : '') + t).join('\n\n'); }
  function sermonBodyParse(txt) {
    return String(txt || '').replace(/\r/g, '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)
      .map(x => /^##\s*/.test(x) ? ['h', x.replace(/^##\s*/, '')] : /^>\s*/.test(x) ? ['q', x.replace(/^>\s*/, '')] : ['p', x]);
  }
  function drawSermonEditor(box, key) {
    const fill = s => {
      const list = (SM.sermons || []).slice().sort((a, b) => b.date.localeCompare(a.date));
      const pr = s.preached || {};
      const f = (id, label, v, rows, hint) => `<label class="field">${label}${hint ? ` <span class="tiny muted">${hint}</span>` : ''}${rows ? `<textarea class="input" id="${id}" rows="${rows}">${esc(v || '')}</textarea>` : `<input class="input" type="text" id="${id}" value="${esc(v || '')}">`}</label>`;
      box.innerHTML = `<h2 class="sec-title">📜 설교 고치기 <small>저장하면 Message와 홈 설교 카드에 바로 보여요</small></h2>
        <div class="card stack">
          <label class="field">고칠 설교<select class="input" id="se-pick">${list.map(x => `<option value="${x.date}" ${x.date === s.date ? 'selected' : ''}>${x.date} · ${esc(x.title)}${smOv[x.date] ? ' (고침)' : ''}</option>`).join('')}<option value="new" ${s.date ? '' : 'selected'}>+ 새 설교 추가</option></select></label>
          <label class="field">설교한 날짜<input class="input" type="date" id="se-date" value="${esc(s.date || '')}"></label>
          ${f('se-week', '주차', s.week)}${f('se-candle', '촛불·부제', s.candle)}${f('se-title', '제목', s.title)}
          ${f('se-passage', '본문', s.passage)}${f('se-linked', '연결 본문', s.linked)}
          ${f('se-key', '중심 문장', s.key, 3)}
          ${f('se-points', '설교 핵심', (s.points || []).join('\n'), 5, '한 줄에 하나씩 · “제목 — 설명”')}
          ${f('se-joy', '한 줄 요약', pr.joy, 3)}
          ${f('se-study', '한 걸음 더', (pr.study || []).join('\n'), 4, '한 줄에 하나씩 (비우면 안 보여요)')}
          ${f('se-card', '이번 주 실천', s.card, 2)}
          ${f('se-questions', '나눔 질문', (s.questions || []).join('\n'), 3, '한 줄에 하나씩')}
          ${f('se-body', '설교 원문', sermonBodyText(s.body), 16, '빈 줄로 문단 나누기 · ## 로 시작하면 소제목 · > 로 시작하면 성경 인용')}
          <div class="row"><button class="btn primary" id="se-save">💾 저장</button>${smOv[s.date] ? '<button class="btn danger small" id="se-reset">처음 원고로 되돌리기</button>' : ''}<a class="btn small ghost" href="#/sermon?d=${esc(s.date || '')}">미리 보기</a></div>
          <p class="tiny muted" style="margin:0">고친 설교는 청소년부 서버에 저장돼요. 학생 이름이나 개인 연락처는 넣지 말아 주세요.</p>
        </div>`;
      $('#se-pick', box).onchange = e => { const v = e.target.value; fill(v === 'new' ? { date: '' } : (SM.sermons.find(x => x.date === v) || { date: '' })); };
      const val = id => $(id, box).value;
      const arr = id => val(id).split('\n').map(x => x.trim()).filter(Boolean);
      $('#se-save', box).onclick = async () => {
        const sermon = { date: val('#se-date'), week: val('#se-week'), candle: val('#se-candle'), title: val('#se-title'), passage: val('#se-passage'), linked: val('#se-linked'),
          key: val('#se-key'), points: arr('#se-points'), joy: val('#se-joy'), study: arr('#se-study'), card: val('#se-card'), questions: arr('#se-questions'), body: sermonBodyParse(val('#se-body')) };
        if (!sermon.date || !sermon.title.trim()) { toast('날짜와 제목은 꼭 넣어 주세요'); return; }
        const res = await api('POST', '/api/sermon', { sermon }, key);
        if (!res.ok) { toast(res.data.message || '저장하지 못했어요'); return; }
        smOv[res.data.sermon.date] = res.data.sermon; try { localStorage.setItem('mh-sermon-ov', JSON.stringify(smOv)); } catch (e) { /* */ }
        applySermonOverrides(); toast('저장했어요. Message와 홈에 바로 보여요');
        fill(SM.sermons.find(x => x.date === sermon.date));
      };
      const rs = $('#se-reset', box);
      if (rs) rs.onclick = async () => {
        if (!(await confirmBox('처음 원고로 되돌리기', '고친 내용을 지우고 js/sermons.js의 처음 원고로 되돌릴까요?', '되돌리기', true))) return;
        const res = await api('DELETE', `/api/sermon?date=${encodeURIComponent(s.date)}`, null, key);
        if (!res.ok) { toast(res.data.message || '되돌리지 못했어요'); return; }
        delete smOv[s.date]; try { localStorage.setItem('mh-sermon-ov', JSON.stringify(smOv)); } catch (e) { /* */ }
        applySermonOverrides(); toast('처음 원고로 되돌렸어요');
        fill(SM.sermons.find(x => x.date === s.date) || sermonFor(todayStr()));
      };
    };
    fill(sermonFor(todayStr()) || { date: '' });
  }
  /* 말씀읽기 본문(새번역) 넣기: 저장소가 공개라 파일로 두지 않고 관리자가 서버에 직접 올린다 (js/bible-file.js, api/bible.js) */
  const OLD_BIBLE = '70e6a70b9ca56b6cf22d435d66ec83e05f403d9acdcd7814c59f88b328fc38f5'; // 1993년 표준새번역 파일. 올릴 본문은 2001년판 새번역
  async function drawBibleEditor(box, key) {
    const res = await api('GET', '/api/bible'); const on = res.ok && res.data.ready;
    let file = null;
    box.innerHTML = `<h2 class="sec-title">📖 말씀읽기 본문 <small>${on ? esc(res.data.name) + ' 보여 주는 중' : '지금은 개역한글'}</small></h2>
      <div class="card stack">
        <p class="small" style="margin:0">새번역(2001) 텍스트 파일을 고르면 책과 장이 맞는지 먼저 확인해요. 올린 본문은 입장 코드를 아는 사람에게만 보여요.</p>
        <label class="btn" for="bb-file">📂 본문 파일 고르기</label><input type="file" id="bb-file" accept=".txt,text/plain" hidden>
        <div id="bb-say" class="small stack" role="status"></div>
        <button class="btn primary" id="bb-go" hidden>⬆️ 이 본문 올리기</button>
        ${on ? '<button class="btn danger small" id="bb-del" style="align-self:flex-start">본문 내리고 개역한글로 되돌리기</button>' : ''}
      </div>`;
    const say = h => { $('#bb-say', box).innerHTML = h; };
    $('#bb-file', box).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; file = null; $('#bb-go', box).hidden = true; say('파일을 읽는 중이에요.');
      const buf = await f.arrayBuffer(); const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(x => x.toString(16).padStart(2, '0')).join('');
      if (hash === OLD_BIBLE) { say('이 파일은 1993년 표준새번역이에요. 2001년판 새번역 파일을 골라 주세요.'); return; }
      const r = window.MH_BIBLE_FILE.parse(window.MH_BIBLE_FILE.decode(buf));
      if (r.problems.length) { say(`<b>이대로는 올릴 수 없어요.</b><span>${r.problems.slice(0, 5).map(esc).join('<br>')}</span>`); return; }
      const v = r.books[40].find(x => x[0] === 1 && x[1] === 1);
      file = r; say(`<span>66권, ${r.verses.toLocaleString()}절을 읽었어요.</span><span>마태복음 1:1 “${esc(v ? v[2] : '')}”</span>`); $('#bb-go', box).hidden = false;
    };
    $('#bb-go', box).onclick = async () => {
      const go = $('#bb-go', box); if (!file || go.disabled) return; go.disabled = true;
      for (let b = 1; b <= 66; b++) {
        say(`올리는 중이에요. ${b}/66권. 이 화면을 닫지 말아 주세요.`);
        let r = await api('POST', '/api/bible', { b, rows: file.books[b] }, key); if (!r.ok && r.status !== 401 && r.status !== 400) r = await api('POST', '/api/bible', { b, rows: file.books[b] }, key);
        if (!r.ok) { say(`${b}번째 책에서 멈췄어요. ${esc(r.data.message || '')} 다시 누르면 처음부터 올려요.`); go.disabled = false; return; }
      }
      const r = await api('POST', '/api/bible', { finish: 'sae' }, key);
      if (!r.ok) { say(esc(r.data.message || '마치지 못했어요.')); go.disabled = false; return; }
      toast('새번역 본문을 올렸어요'); drawBibleEditor(box, key);
    };
    const del = $('#bb-del', box);
    if (del) del.onclick = async () => {
      if (!(await confirmBox('본문 내리기', '서버에 올린 새번역 본문을 지우고 말씀읽기를 개역한글로 되돌릴까요? 아이들의 진도와 녹음은 그대로예요.', '내리기', true))) return;
      const r = await api('DELETE', '/api/bible', null, key); if (!r.ok) { toast(r.data.message || '내리지 못했어요'); return; }
      toast('개역한글로 되돌렸어요'); drawBibleEditor(box, key);
    };
  }
  function mountAdmin(main) {
    let key = sessionStorage.getItem('mh-admin') || '';
    let posts = []; let f = 'all';
    const draw = () => {
      const list = posts.filter(p => f === 'all' || p.vis === f);
      $('#ad-list', main).innerHTML = `<p class="tiny muted" style="margin:0">비밀글 ${posts.filter(p => p.vis === 'secret').length}개 · 공개글 ${posts.filter(p => p.vis === 'public').length}개</p>` +
        (list.length ? list.map(p => postHtml(p, { del: true, admin: true })).join('') : '<p class="small muted center">글이 없어요.</p>');
      $$('[data-del]', main).forEach(b => b.onclick = async () => {
        if (!(await confirmBox('글 삭제', '이 글을 게시판에서 지울까요? 되돌릴 수 없어요.', '삭제', true))) return;
        const res = await api('DELETE', `/api/posts?id=${encodeURIComponent(b.dataset.del)}`, null, key);
        if (!res.ok) { toast(res.data.message || '지우지 못했어요'); return; }
        posts = posts.filter(p => p.id !== b.dataset.del); draw(); toast('지웠어요');
      });
    };
    const load = async () => {
      const res = await api('GET', '/api/posts?all=1', null, key);
      if (!res.ok) { sessionStorage.removeItem('mh-admin'); $('#ad-list', main).innerHTML = `<p class="small center">${esc(res.data.message || '불러오지 못했어요.')}</p>`; return; }
      sessionStorage.setItem('mh-admin', key);
      posts = res.data.posts || []; $('#ad-filter', main).hidden = false; draw();
      drawAttendAdmin($('#ad-attend', main), key);
      drawDailyEditor($('#ad-daily', main), key);
      drawSermonEditor($('#ad-sermon', main), key);
      drawBibleEditor($('#ad-bible', main), key);
    };
    $('#ad-go', main).onclick = () => { key = $('#ad-key', main).value; if (key) load(); };
    $('#ad-key', main).onkeydown = e => { if (e.key === 'Enter') $('#ad-go', main).click(); };
    $$('[data-f]', main).forEach(b => b.onclick = () => { f = b.dataset.f; $$('[data-f]', main).forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
    if (key) load();
  }

  /* ---------------- MBTI 성경인물 테스트 ---------------- */
  const MBTI_TYPES = Object.keys(D.MBTI_FIGURES);
  function mbtiScore(ans) {
    const c = {};
    D.MBTI_QUESTIONS.forEach((q, i) => { const v = ans[i] === 'a' ? q.a[1] : ans[i] === 'b' ? q.b[1] : null; if (v) c[v] = (c[v] || 0) + 1; });
    const pick = (x, y) => ((c[x] || 0) >= (c[y] || 0) ? x : y);
    return pick('E', 'I') + pick('S', 'N') + pick('T', 'F') + pick('J', 'P');
  }
  function figureCard(type) {
    const f = D.MBTI_FIGURES[type];
    return `<div class="card yellow mbti-result">
      <div class="tiny muted">나의 성경인물 유형</div>
      <div class="mbti-avatar bob" aria-hidden="true">${charImg(f.avatar, 140)}</div>
      <div class="mbti-type">${esc(type)}</div>
      <h2 style="margin:2px 0;font-size:1.3rem">${esc(f.name)}</h2>
      <div class="small"><b>${esc(f.title)}</b></div>
      <p class="small" style="margin:8px 0 4px">${esc(f.desc)}</p>
      <div class="tiny muted">📖 읽어 보기: ${esc(f.ref)} · 내 캐릭터: ${esc(f.name)}</div>
    </div>`;
  }
  // box 안에서 테스트를 진행하고 onDone(type)을 부른다. onSkip이 있으면 건너뛰기 버튼을 보여 준다.
  function runMbtiTest(box, onDone, onSkip) {
    let ans = [];
    let i = 0;
    const intro = () => {
      box.innerHTML = `<div class="stack">
        <div class="center">
          <div style="font-size:52px" class="bob" aria-hidden="true">📖</div>
          <h1 style="margin:4px 0;font-size:1.35rem">나는 어떤 성경인물을 닮았을까?</h1>
          <p class="muted small" style="margin:0">청소년 홈피에 들어가기 전에 12문항 MBTI 성경인물 테스트를 해 보자!<br>나와 닮은 성경인물이 내 캐릭터가 돼. (1분이면 끝)</p>
        </div>
        <button class="btn primary block" data-mb-start>테스트 시작하기</button>
        <details class="card paper small"><summary><b>내 MBTI를 이미 알아</b></summary>
          <p class="tiny muted" style="margin:6px 0">유형을 누르면 바로 결과로 넘어가.</p>
          <div class="mbti-types">${MBTI_TYPES.map(t => `<button type="button" class="chip" data-mb-type="${t}">${t}</button>`).join('')}</div>
          <p class="tiny" style="margin:8px 0 0">더 자세히 해 보고 싶으면 <a href="${D.MBTI_IVF_URL}" target="_blank" rel="noopener noreferrer">IVF MBTI 성경인물 테스트 ↗</a>를 하고 와서 나온 유형을 눌러 줘.</p>
        </details>
        ${onSkip ? '<button class="btn ghost block small" data-mb-skip>테스트 없이 캐릭터 고르기</button>' : ''}
        <p class="center tiny muted" style="margin:0">재미로 보는 테스트야. 결과는 이 기기에만 저장돼.</p>
      </div>`;
      $('[data-mb-start]', box).onclick = () => { ans = []; i = 0; question(); };
      $$('[data-mb-type]', box).forEach(b => b.onclick = () => result(b.dataset.mbType));
      const sk = $('[data-mb-skip]', box); if (sk) sk.onclick = onSkip;
    };
    const question = () => {
      const q = D.MBTI_QUESTIONS[i]; const n = D.MBTI_QUESTIONS.length;
      box.innerHTML = `<div class="stack">
        <div class="mbti-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i + 1}" aria-label="진행"><span style="width:${Math.round((i + 1) / n * 100)}%"></span></div>
        <div class="tiny muted center">${i + 1} / ${n}</div>
        <h2 class="center" style="margin:6px 0 10px;font-size:1.15rem">Q${i + 1}. ${esc(q.q)}</h2>
        <button class="btn block mbti-opt" data-mb-ans="a">${esc(q.a[0])}</button>
        <button class="btn block mbti-opt" data-mb-ans="b">${esc(q.b[0])}</button>
        <button class="btn ghost small" data-mb-back>${i > 0 ? '← 이전 문항' : '← 처음으로'}</button>
      </div>`;
      $$('[data-mb-ans]', box).forEach(b => b.onclick = () => {
        ans[i] = b.dataset.mbAns; i++;
        if (i >= n) result(mbtiScore(ans)); else question();
      });
      $('[data-mb-back]', box).onclick = () => { if (i > 0) { i--; question(); } else intro(); };
    };
    const result = type => {
      box.innerHTML = `<div class="stack">${figureCard(type)}
        <button class="btn primary block" data-mb-ok>${esc(D.MBTI_FIGURES[type].name)} 캐릭터로 할래</button>
        <button class="btn ghost block small" data-mb-again>다시 테스트하기</button>
        <p class="center tiny muted" style="margin:0">캐릭터는 나중에 설정에서 언제든 바꿀 수 있어.</p>
      </div>`;
      $('[data-mb-ok]', box).onclick = () => onDone(type);
      $('[data-mb-again]', box).onclick = intro;
    };
    intro();
  }

  /* ---------------- 온보딩 ---------------- */
  // 온보딩 단계: 'test'(MBTI 성경인물 테스트) → 'form'(닉네임·캐릭터)
  let obStep = 'test';
  let obMbti = null;
  function viewOnboard() {
    if (obStep === 'test') return '<div id="ob-mbti"></div>';
    const fig = obMbti ? D.MBTI_FIGURES[obMbti] : null;
    return `<div class="stack">
      <div class="center">
        <div class="bob" aria-hidden="true">${fig ? charImg(fig.avatar, 96) : '<span style="font-size:56px">⛪</span>'}</div>
        <h1 style="margin:4px 0;font-size:1.4rem">사랑하는교회 청소년 홈피</h1>
        <p class="muted small" style="margin:0">청소년부 친구들이 매일 묵상을 남기고 함께 나누는 미니홈피야.<br>오늘의 말씀 → 마음 체크 → 묵상 일기 → 나눔, 하루 5분이면 돼.</p>
      </div>
      <div class="card sky small">
        🔒 <b>내 묵상 일기는 내 폰에만 저장돼.</b> 내가 <b>📝 나눔</b>에 직접 올린 글만 청소년부 게시판에 올라가. 공개글은 친구들이, 비밀글은 선생님만 볼 수 있어.<br>
        대신 브라우저 데이터를 지우거나 폰을 바꾸면 사라지니까, 가끔 <b>설정 → 백업</b>을 해 줘.<br>
        실명 말고 <b>닉네임</b>을 써 줘. 진짜 이름은 <b>출석 체크</b>와 <b>은혜나눔</b>에서만 받고 선생님만 볼 수 있어.
      </div>
      <label class="field">홈피에서 쓸 닉네임 (최대 ${MAX.nick}자)
        <input class="input" type="text" id="ob-nick" maxlength="${MAX.nick}" placeholder="예: 말씀새싹" autocomplete="off"></label>
      <div class="field">내 성경인물 캐릭터
        ${fig ? `<div class="card yellow small">📖 테스트 결과 <b>${esc(obMbti)} · ${esc(fig.name)}</b> 타입! ${esc(fig.name)} 캐릭터가 골라져 있어. 다른 성경인물로 바꿔도 돼.</div>` : ''}
        ${avatarPick('ob-avatar', fig ? fig.avatar : D.AVATARS[0])}
        <button type="button" class="btn ghost small" id="ob-retest">📖 ${fig ? 'MBTI 성경인물 테스트 다시 하기' : 'MBTI 성경인물 테스트 하러 가기'}</button></div>
      <label class="field">한 줄 소개 (선택)
        <input class="input" type="text" id="ob-intro" maxlength="${MAX.intro}" placeholder="예: 고2, 찬양 좋아함 🎵" autocomplete="off"></label>
      <button class="btn primary block" id="ob-start">⛪ 사랑하는교회 청소년 홈피 입장</button>
      <button class="btn ghost block small" id="ob-sample">샘플 데이터로 먼저 둘러보기</button>
      <p class="center tiny muted" style="margin:0">계속하면 <a href="#/privacy">개인정보 안내</a>에 동의하는 거야.</p>
    </div>`;
  }
  function mountOnboard() {
    if (obStep === 'test') {
      runMbtiTest($('#ob-mbti'), type => { obMbti = type; obStep = 'form'; render(); }, () => { obMbti = null; obStep = 'form'; render(); });
      return;
    }
    $('#ob-retest').onclick = () => { obStep = 'test'; render(); };
    let av = obMbti ? D.MBTI_FIGURES[obMbti].avatar : D.AVATARS[0];
    $$('#ob-avatar button').forEach(b => b.onclick = () => {
      av = b.dataset.av; $$('#ob-avatar button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#ob-start').onclick = () => {
      const nick = clip($('#ob-nick').value.trim(), MAX.nick);
      if (!nick) { toast('닉네임을 적어 줘!'); $('#ob-nick').focus(); return; }
      if (!S.settings.planStart) S.settings.planStart = todayStr();
      S.profile = { nick, avatar: av, title: '사랑하는교회 청소년 홈피', intro: clip($('#ob-intro').value.trim(), MAX.intro), createdAt: new Date().toISOString() };
      if (obMbti) S.profile.mbti = obMbti;
      if (save()) { toast(`${nick}, 청소년 홈피에 온 걸 환영해! 🎉`); go(location.hash.startsWith('#/cheer') ? location.hash : '#/home'); }
    };
    $('#ob-sample').onclick = () => { loadSample(); go('#/home'); };
  }

  function loadSample() {
    const today = todayStr();
    const joined = S.joined;
    S = defaultState();
    S.joined = joined;
    S.sample = true;
    S.settings.planStart = addDays(today, -12);
    S.profile = { nick: '말씀새싹', avatar: 'daniel', mbti: 'INFJ', title: '사랑하는교회 청소년 홈피', intro: '고1 · 찬양팀 🎹\n하루 한 걸음!', createdAt: new Date().toISOString() };
    const answers = [
      ['"함께"라는 단어가 눈에 들어왔어.', '혼자 두지 않으시는 분 같아.', '시험 공부하다 불안할 때 짧게 기도하기.'],
      ['물에 빠지는 베드로 장면.', '바로 손 잡아 주시는 분.', '친구한테 먼저 말 걸기.'],
      ['쉬라고 하신 말씀.', '다정한 분.', '자기 전에 휴대폰 30분 일찍 끄기.']
    ];
    const offsets = [-12, -11, -10, -8, -7, -6, -5, -4, -3, -2, -1];
    offsets.forEach((o, i) => {
      const d = addDays(today, o);
      const a = answers[i % answers.length];
      const tags = [['study'], ['friend', 'anxiety'], ['thanks'], ['self'], ['family']][i % 5];
      S.entries[d] = {
        date: d, mood: [4, 3, 5, 2, 4, 5, 3][i % 7], tags, see: a[0], feel: a[1], live: a[2],
        apply: ['오늘 수학 시간에 이 말씀을 떠올릴게요.', '오늘 민지에게 먼저 인사할게요.', '자기 전에 걱정을 하나님께 맡길게요.'][i % 3],
        prayer: D.PRAYERS[i % D.PRAYERS.length], planDay: planIndex(d) + 1, ref: planFor(d).ref,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
    });
    [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1].forEach((o, i) => {
      const d = addDays(today, o); const sec = [540, 720, 300, 900, 610, 1260, 480, 660, 840, 360, 1020, 780][i];
      S.kairos[d] = { sec, sessions: [{ began: Date.now() - 86400000 * -o, end: Date.now() - 86400000 * -o + sec * 1000, sec }] };
    });
    [-3, -2, -1].forEach((o, i) => {
      const d = addDays(today, o);
      S.walk[d] = { date: d, level: [3, 4, 2][i], moments: [
        { t: '07:40', x: ['등굣길에 오늘 하루 함께해 달라고 기도했어', '아침에 말씀 한 줄 다시 읽었어', '버스에서 찬양 들었어'][i] },
        { t: '12:50', x: ['점심시간에 혼자 있는 친구 옆에 앉았어', '시험 망쳐서 속상했는데 예수님께 털어놨어', '친구랑 다퉜을 때 잠깐 멈췄어'][i] },
        { t: '21:30', x: ['숙제하다 짜증 났지만 다시 마음 잡았어', '엄마한테 먼저 고맙다고 말했어', '자기 전에 감사 세 가지 적었어'][i] }
      ], thanks: ['친구가 먼저 웃어 줘서 감사', '가족이 함께 저녁 먹어서 감사', '오늘도 건강해서 감사'][i],
      confess: ['쉬는 시간에 친구 험담에 같이 웃었어', '', '유튜브 보다가 기도할 시간을 놓쳤어'][i], tomorrow: ['아침에 5분 말씀 읽기', '친구에게 먼저 인사하기', '수업 시간에 집중하기'][i], updatedAt: new Date().toISOString() };
    });
    S.guestbook = [
      { id: 's1', f: '은혜', fa: 'ruth', s: 'pray', m: 1, at: Date.now() - 86400000 * 2, savedAt: Date.now() },
      { id: 's2', f: '하준', fa: 'peter', s: 'fire', m: 9, at: Date.now() - 86400000 * 4, savedAt: Date.now() },
      { id: 's3', f: '김쌤', fa: 'esther', s: 'star', m: 3, at: Date.now() - 86400000 * 6, savedAt: Date.now() },
      { id: 's4', k: 'v', f: '서윤', fa: 'miriam', s: 'pray', m: 0, at: Date.now() - 3600000 * 5, savedAt: Date.now() - 1 },
      { id: 's5', k: 'v', f: '도현', fa: 'david', s: 'pray', m: 0, at: Date.now() - 86400000, savedAt: Date.now() - 2 }
    ];
    S.secrets = [{ id: 's6', text: '@김선생님 다음 주 시험이라 기도 부탁드려요!', at: Date.now() - 86400000 }];

    save();
    toast('샘플 데이터로 둘러보는 중이야.');
  }

  /* ---------------- 잠금 ---------------- */
  function viewLock() {
    return `<div class="lock"><div class="card stack">
      <div style="font-size:40px">🔒</div><b>묵상홈피 잠금</b><span class="small muted">4자리 비밀번호를 눌러 줘</span>
      <div class="pin-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="btn" data-n="${n}">${n}</button>`).join('')}<button class="btn ghost" data-del aria-label="지우기">⌫</button><button class="btn" data-n="0">0</button><span></span></div>
      <button class="btn ghost small" id="forgot">비밀번호를 잊었어요</button>
    </div></div>`;
  }
  function mountLock() {
    let pin = '';
    const dots = $$('.pin-dots i');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    async function check() {
      const h = await hashPin(pin, S.settings.pinSalt);
      if (h === S.settings.pinHash) { unlocked = true; render(); if (S.timer) renderFocus(); }
      else { toast('비밀번호가 달라요'); pin = ''; paint(); }
    }
    $$('.pinpad [data-n]').forEach(b => b.onclick = () => { if (pin.length < 4) { pin += b.dataset.n; paint(); if (pin.length === 4) check(); } });
    $('.pinpad [data-del]').onclick = () => { pin = pin.slice(0, -1); paint(); };
    $('#forgot').onclick = async () => {
      const ok = await confirmBox('비밀번호를 잊었어요', '비밀번호는 이 기기에만 있어서 되찾을 수 없어. 백업 파일이 있다면, 모든 기록을 지우고 새로 시작한 뒤 설정에서 백업을 불러오면 돼.<br><br><b>정말 모든 기록을 지울까?</b>', '모두 지우고 새로 시작', true);
      if (ok) { S = defaultState(); save(); unlocked = true; go('#/home'); }
    };
  }

  /* ---------------- 홈 ---------------- */
  function wordCard(dateStr, compact) {
    const p = planFor(dateStr);
    return `<article class="word-card" aria-label="오늘의 말씀 카드">
      <div class="wc-head"><span>📖 오늘의 말씀</span><span>${prettyDate(dateStr)}</span></div>
      <div class="wc-body">
        <div class="wc-title">${esc(p.title)}</div>
        <div class="wc-ref">📜 ${refLinks(p.ref)}</div>
        <div class="wc-key">${esc(p.key)}</div>
        ${compact ? '' : `<div class="wc-note">${esc(p.note)}</div>`}
        <a class="btn small" href="${esc(D.TOGETHER_URL)}" target="_blank" rel="noopener">📖 YouVersion ‘태초부터 영원까지’ 읽기 ↗</a>
        <div class="tiny muted">버튼을 누르면 YouVersion 플랜 '${esc(D.TOGETHER_NAME)}'이 바로 열려. 처음에는 '묵상 계획 시작'을 눌러 줘. 이 카드의 말씀은 플랜의 오늘 말씀과 달라. 카드의 장절을 누르면 성경 앱에서 그 장이 열리고, 핵심 한 줄·해설·질문은 묵상홈피가 쓴 글이야.</div>
      </div>
    </article>`;
  }
  function viewHome() {
    const st = stats();
    const today = todayStr();
    const te = S.entries[today];
    const hasDraft = S.draft && S.draft.date === today;
    const plant = plantSvg(st.total);
    const mood = te ? moodOf(te.mood) : null;
    const recent = S.guestbook.slice().sort((a, b) => b.savedAt - a.savedAt).slice(0, 2);
    return `<div class="stack">
      <div id="att-card"></div>
      ${dailyCard(dailyFor(today))}
      ${sermonCard(sermonFor(today))}
      ${malsseumCard()}
      ${homeComic()}
      ${applyCard()}
      <div class="m-only card">${miniCalHtml()}</div>
      <h2 class="sec-title">${esc(S.profile.nick)}의 미니룸 <small>화분: ${plant.name}</small></h2>
      <div class="miniroom">${miniroomSvg(S.profile.avatar, mood ? mood.emoji : '', st.total)}
        ${LOOK ? `<div class="mr-season"><b>이것이 아침마다 새로우니 주의 성실이 크도소이다</b> <span class="muted">예레미야애가 3:23 · 개역한글</span></div>` : SEASON ? `<a class="mr-season" href="#/season"><b>${SEASON.ico} ${esc(seasonLabel())} · ${esc(SEASON.color)}</b> ${esc(SEASON.meaning)}${SEASON.id === 'advent' ? ` <span class="muted">(대림초 ${SEASON.adventWeek}개 켜짐)</span>` : ''}</a>` : ''}<div class="mr-cap"><span>묵상할수록 화분이 자라요 🌱</span><span>총 ${st.total}회</span></div></div>
      <div class="card yellow small">${esc(encouragement(st))}</div>
      ${wordCard(today, true)}
      <div class="card sky row between"><span class="small">⏳ 오늘 하나님 앞에 머문 시간<br><b data-ktoday style="font-size:1.2rem">${fmtDur(kTodaySec())}</b></span><a class="btn small primary" href="#/qt">${S.timer ? '카이로스 이어가기' : '▶ 카이로스 시작'}</a></div>
      ${te ? `<a class="btn block" href="#/qt">✅ 오늘 묵상 다시 보기</a>` : `<a class="btn primary block" href="#/qt">${hasDraft ? '✏️ 쓰던 묵상 이어서 하기' : '📖 오늘 묵상 시작하기 (5분)'}</a>`}
      <div class="stat-grid">
        <div class="stat"><b>${st.cur}</b><span>연속 기록</span></div>
        <div class="stat"><b>${st.best}</b><span>최고 연속</span></div>
        <div class="stat"><b>${st.month}</b><span>이번 달</span></div>
      </div>
      <a class="btn block" href="#/walk">✝️ 오늘의 예수동행 일기 ${S.walk[today] ? `(순간 ${S.walk[today].moments.length}개)` : '쓰기'}</a>
      <h2 class="sec-title">📢 Youth 소식 <a class="small" href="#/church">전체 보기</a></h2>
      ${(C.praise || []).length ? `<a class="card sky small" href="#/praise" style="text-decoration:none;color:inherit">🎵 이번 주 찬양: <b>${esc(((C.praise[currentPraiseIndex()] || {}).songs || []).map(x => x.title).join(' · '))}</b></a>` : ''}
      ${upcoming(3).map(eventItem).join('')}
      <h2 class="sec-title">최근 방명록 <a class="small" href="#/guest">전체 보기</a></h2>
      ${recent.length ? recent.map(g => gbItem(g)).join('') : `<div class="card paper small center">아직 방명록이 비어 있어.<br><button class="btn small" data-share-hompy style="margin-top:8px">💌 친구에게 응원받기 링크 보내기</button></div>`}
    </div>`;
  }
  function mountHome(main) {
    mountAttend($('#att-card', main));
    mountMiniCal();
    $$('[data-share-hompy]', main).forEach(b => b.onclick = shareHompy);
    $$('[data-ev]', main).forEach(b => b.onclick = () => { const [d, t] = b.dataset.ev.split('|'); eventModal((C.events || []).filter(ev => ev.date === d && ev.title === t), '일정'); });
  }

  /* ---------------- 묵상 (QT) ---------------- */
  const QT_STEPS = ['마음 체크', '말씀', '묵상 질문', '적용·기도'];
  let qt = null; // { date, step, mood, tags, see, feel, live, apply, prayer, editing }

  function startQt(force) {
    const today = todayStr();
    if (qt && qt.date === today && !force) return;
    const e = S.entries[today];
    if (S.draft && S.draft.date === today) qt = Object.assign({}, S.draft);
    else if (e) qt = Object.assign({ step: 'view' }, e);
    else qt = { date: today, step: 0, mood: null, tags: [], see: '', feel: '', live: '', apply: '', prayer: '' };
  }
  function saveDraft() {
    if (!qt || qt.step === 'view' || qt.step === 'done') return;
    S.draft = Object.assign({}, qt); save();
  }

  function viewQt() {
    startQt();
    if (qt.date !== todayStr()) { qt = null; startQt(true); }
    const p = planFor(qt.date);
    const kc = kairosCard();
    if (qt.step === 'view') return kc + '<hr class="dot">' + viewEntry(S.entries[qt.date], true);
    if (qt.step === 'done') return kc + '<hr class="dot">' + viewDone();
    const bar = `<div class="steps" aria-hidden="true">${QT_STEPS.map((_, i) => `<i class="${i <= qt.step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="step-label">${qt.step + 1} / ${QT_STEPS.length} · ${QT_STEPS[qt.step]}</div>`;
    let body = '';
    if (qt.step === 0) {
      body = `<h2 class="sec-title">오늘 마음은 어때?</h2>
        <div class="stickers" role="group" aria-label="기분 스티커">${D.MOODS.map(m => `<button type="button" class="sticker" data-mood="${m.id}" aria-pressed="${qt.mood === m.id}"><span class="em">${m.emoji}</span>${esc(m.label)}</button>`).join('')}</div>
        <div class="field small" style="margin-top:12px">요즘 마음에 걸리는 건? (여러 개 골라도 돼)</div>
        <div class="chips" role="group" aria-label="고민 태그">${D.CONCERNS.map(c => `<button type="button" class="chip" data-tag="${c.id}" aria-pressed="${qt.tags.includes(c.id)}">${c.emoji} ${esc(c.label)}</button>`).join('')}</div>`;
    } else if (qt.step === 1) {
      const cards = qt.tags.map(concernOf).filter(Boolean).slice(0, 2);
      body = `${wordCard(qt.date)}
        ${cards.map(c => `<div class="card mint stack" style="margin-top:10px">
          <b>${c.emoji} 이 말씀이 "${esc(c.label)}" 고민에 말하는 것</b>
          <span class="small">${esc(c.empathy)}</span>
          <span class="small">📖 <a href="${bibleUrl(c.book, c.ch)}" target="_blank" rel="noopener">${esc(c.ref)} ↗</a> ${esc(c.word)}</span>
          <span class="small">👣 작은 한 걸음: ${esc(c.step)}</span></div>`).join('')}
        <p class="tiny muted">위의 장절 링크를 눌러 본문을 천천히 읽고 돌아와 줘. 두 번 읽으면 더 좋아!</p>`;
    } else if (qt.step === 2) {
      const qs = [['see', '보기', p.see], ['feel', '느끼기', p.feel], ['live', '살기', p.live]];
      body = `<h2 class="sec-title">묵상 질문 <small>정답은 없어. 건너뛰어도 괜찮아</small></h2>
        <div class="stack">${qs.map(([k, l, q]) => `<label class="q-box"><span class="q"><em>${l}</em>${esc(q)}</span>
          <textarea class="input" data-f="${k}" maxlength="${MAX.answer}" placeholder="떠오르는 대로 적어 봐">${esc(qt[k])}</textarea>
          <span class="counter-text" data-c="${k}">${len(qt[k])}/${MAX.answer}</span></label>`).join('')}</div>`;
    } else if (qt.step === 3) {
      body = `<h2 class="sec-title">한 줄 적용 다짐</h2>
        <div class="template-list">${D.APPLY_TEMPLATES.map((t, i) => `<button type="button" class="chip" data-tpl="${i}">${esc(t)}</button>`).join('')}</div>
        <label class="q-box" style="margin-top:8px"><span class="sr-only">적용 다짐</span>
          <textarea class="input" data-f="apply" maxlength="${MAX.apply}" style="min-height:60px" placeholder="오늘 실천할 작은 한 가지">${esc(qt.apply)}</textarea>
          <span class="counter-text" data-c="apply">${len(qt.apply)}/${MAX.apply}</span></label>
        <h2 class="sec-title" style="margin-top:14px">짧은 기도</h2>
        <div class="template-list">${D.PRAYERS.map((t, i) => `<button type="button" class="chip" data-pr="${i}">가이드 기도 ${i + 1}</button>`).join('')}</div>
        <label class="q-box" style="margin-top:8px"><span class="sr-only">기도</span>
          <textarea class="input" data-f="prayer" maxlength="${MAX.prayer}" placeholder="하나님께 하고 싶은 말을 편하게 적어 봐">${esc(qt.prayer)}</textarea>
          <span class="counter-text" data-c="prayer">${len(qt.prayer)}/${MAX.prayer}</span></label>
        <div class="card sky tiny" style="margin-top:8px">🔒 <b>나만 보기</b> · 이 일기는 이 기기에만 저장되고 어디에도 전송되지 않아.</div>`;
    }
    const nav = `<div class="row between" style="margin-top:14px">
      ${qt.step > 0 ? '<button class="btn" data-prev>← 이전</button>' : (S.entries[qt.date] ? '<button class="btn ghost" data-cancel-edit>수정 취소</button>' : '<span></span>')}
      ${qt.step < 3 ? `<button class="btn primary" data-next>${qt.step === 2 && !qt.see && !qt.feel && !qt.live ? '건너뛰기 →' : '다음 →'}</button>` : '<button class="btn primary" data-save>💾 묵상 저장</button>'}
    </div>`;
    return `${kc}<hr class="dot"><h2 class="sec-title">오늘의 QT 묵상 일기</h2><div>${bar}${body}${nav}</div>`;
  }
  function mountQt(main) {
    const rerender = () => render();
    mountKairos(main, rerender); loadRank(main);
    const editEntry = main.querySelector('[data-edit-today]');
    if (editEntry) editEntry.onclick = () => { qt = Object.assign({}, S.entries[qt.date], { step: 0 }); rerender(); };
    const del = main.querySelector('[data-del-entry]');
    if (del) del.onclick = () => deleteEntry(del.dataset.delEntry);
    $$('[data-mood]', main).forEach(b => b.onclick = () => { qt.mood = Number(b.dataset.mood); saveDraft(); rerender(); });
    $$('[data-tag]', main).forEach(b => b.onclick = () => {
      const t = b.dataset.tag; qt.tags = qt.tags.includes(t) ? qt.tags.filter(x => x !== t) : qt.tags.concat(t);
      b.setAttribute('aria-pressed', String(qt.tags.includes(t))); saveDraft();
    });
    $$('textarea[data-f]', main).forEach(ta => ta.oninput = () => {
      const k = ta.dataset.f; qt[k] = clip(ta.value, MAX[k] || MAX.answer);
      const c = $(`[data-c="${k}"]`, main); if (c) c.textContent = `${len(qt[k])}/${MAX[k] || MAX.answer}`;
      saveDraft();
    });
    $$('[data-tpl]', main).forEach(b => b.onclick = () => {
      const ta = $('textarea[data-f="apply"]', main); ta.value = D.APPLY_TEMPLATES[Number(b.dataset.tpl)]; ta.dispatchEvent(new Event('input')); ta.focus();
      const i = ta.value.indexOf('___'); if (i >= 0) ta.setSelectionRange(i, i + 3);
    });
    $$('[data-pr]', main).forEach(b => b.onclick = () => {
      const ta = $('textarea[data-f="prayer"]', main); ta.value = D.PRAYERS[Number(b.dataset.pr)]; ta.dispatchEvent(new Event('input'));
    });
    const prev = $('[data-prev]', main); if (prev) prev.onclick = () => { qt.step--; saveDraft(); rerender(); };
    const next = $('[data-next]', main); if (next) next.onclick = () => {
      if (qt.step === 0 && !qt.mood) { toast('오늘 기분 스티커를 하나 골라 줘!'); return; }
      qt.step++; saveDraft(); rerender();
    };
    const cancel = $('[data-cancel-edit]', main); if (cancel) cancel.onclick = () => { S.draft = null; save(); qt = null; startQt(true); rerender(); };
    const sv = $('[data-save]', main); if (sv) sv.onclick = () => {
      const now = new Date().toISOString();
      const prevEntry = S.entries[qt.date];
      const entry = {
        date: qt.date, mood: qt.mood, tags: qt.tags.slice(), see: qt.see.trim(), feel: qt.feel.trim(), live: qt.live.trim(),
        apply: qt.apply.trim(), prayer: qt.prayer.trim(), planDay: planIndex(qt.date) + 1, ref: planFor(qt.date).ref,
        createdAt: prevEntry ? prevEntry.createdAt : now, updatedAt: now
      };
      S.entries[qt.date] = entry; S.draft = null;
      let kmsg = '';
      if (S.timer) { const sec = kEnd(); if (sec >= 10) kmsg = `카이로스 ${fmtDur(sec)}도 함께 기록했어`; }
      if (!save()) return;
      if (kmsg) toast(kmsg);
      const crisis = findCrisis([entry.see, entry.feel, entry.live, entry.apply, entry.prayer]);
      qt = Object.assign({}, entry, { step: 'done' });
      rerender();
      if (crisis) setTimeout(() => modal('잠깐, 네 마음이 걱정돼', `<p class="small" style="margin:0">오늘 쓴 글에서 많이 힘든 마음이 느껴졌어. 그 마음을 꺼내 줘서 고마워.</p>${helpHtml()}`), 300);
    };
  }
  function viewDone() {
    const st = stats();
    const e = S.entries[qt.date];
    const m = moodOf(e.mood);
    return `<div class="stack center">
      <div style="font-size:64px" class="bob">${m ? m.emoji : '📖'}</div>
      <h2 style="margin:0">오늘 묵상 완료!</h2>
      <p class="muted" style="margin:0">${esc(encouragement(st))}</p>
      ${e.apply ? `<div class="card yellow">📝 오늘의 다짐<br><b>${esc(e.apply)}</b></div>` : ''}
      <div class="stat-grid"><div class="stat"><b>${st.cur}</b><span>연속 기록</span></div><div class="stat"><b>${st.total}</b><span>전체 묵상</span></div><div class="stat"><b>${plantSvg(st.total).name}</b><span>내 화분</span></div></div>
      <div class="row" style="justify-content:center"><a class="btn" href="#/diary">📅 달력 보기</a><a class="btn primary" href="#/home">🏠 미니룸 가기</a></div>
      <a class="btn" href="#/share?from=${e.date}">📝 은혜나눔에 올리기</a>
      <button class="btn ghost small" data-share-hompy>💌 친구에게 응원받기 링크 보내기</button>
    </div>`;
  }
  function viewEntry(e, isToday) {
    if (!e) return '<p>기록이 없어요.</p>';
    const m = moodOf(e.mood);
    const tags = (e.tags || []).map(concernOf).filter(Boolean);
    const p = e.planDay ? planByDay(e.planDay) : planFor(e.date);
    const row = (label, v) => v ? `<div><div class="tiny muted">${label}</div><div style="white-space:pre-wrap">${esc(v)}</div></div>` : '';
    return `<div class="stack">
      <h2 class="sec-title">${prettyDate(e.date)} 묵상 <small>${m ? m.emoji + ' ' + esc(m.label) : ''}</small></h2>
      <div class="card paper small">📖 ${p.day}일째 · ${refLinks(e.ref || p.ref)} · ${esc(p.title)}
        ${tags.length ? `<div style="margin-top:4px">${tags.map(t => `<span class="pill">${t.emoji} ${esc(t.label)}</span>`).join(' ')}</div>` : ''}</div>
      ${row('보기 · ' + p.see, e.see)}${row('느끼기 · ' + p.feel, e.feel)}${row('살기 · ' + p.live, e.live)}
      ${e.apply ? `<div class="card yellow">📝 <b>${esc(e.apply)}</b></div>` : ''}
      ${row('🙏 기도', e.prayer)}
      <div class="row between">
        <button class="btn danger small" data-del-entry="${e.date}">기록 삭제</button>
        ${isToday ? '<button class="btn primary small" data-edit-today>✏️ 수정하기</button>' : ''}
      </div>
    </div>`;
  }
  async function deleteEntry(date) {
    if (!(await confirmBox('기록 삭제', `${prettyDate(date)} 묵상 기록을 지울까? 지우면 되돌릴 수 없어.`, '삭제', true))) return;
    delete S.entries[date];
    if (S.draft && S.draft.date === date) S.draft = null;
    save(); qt = null; $('#modal-root').innerHTML = ''; toast('기록을 지웠어'); render();
  }

  /* ---------------- 다이어리 (달력) ---------------- */
  let calMonth = null;
  function viewDiary() {
    const today = todayStr();
    if (!calMonth) calMonth = today.slice(0, 7);
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const daysIn = new Date(y, m, 0).getDate();
    const st = stats();
    let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < first.getDay(); i++) cells += '<div class="day empty"></div>';
    for (let d = 1; d <= daysIn; d++) {
      const ds = `${y}-${pad(m)}-${pad(d)}`;
      const e = S.entries[ds];
      const ks = ds === today ? kTodaySec() : kDaySec(ds);
      const w = S.walk[ds];
      const done = isDone(ds);
      const cls = ['day', done ? 'done' : '', ds === today ? 'today' : '', ds > today ? 'future' : ''].join(' ');
      const mood = e ? moodOf(e.mood) : null;
      const inner = `<span class="d-top"><span>${d}</span>${w ? '<span class="d-walk" title="예수동행 일기">✝</span>' : ''}</span><span class="em">${mood ? mood.emoji : done ? '⏳' : ''}</span><span class="d-min">${fmtShort(ks)}</span>`;
      cells += (e || w || ks >= 60)
        ? `<button class="${cls}" data-day="${ds}" aria-label="${m}월 ${d}일 기록 보기">${inner}</button>`
        : `<div class="${cls}">${inner}</div>`;
    }
    // 잔디: 최근 12주
    const end = parseYmd(today); const start = new Date(end); start.setDate(end.getDate() - end.getDay() - 7 * 11);
    let grass = '';
    for (let i = 0; i < 84; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i); const ds = ymd(d);
      grass += `<i class="${ds > today ? 'future' : S.entries[ds] ? 'on' : ''}" title="${ds}"></i>`;
    }
    const list = Object.values(S.entries).filter(e => e.date.startsWith(calMonth)).sort((a, b) => b.date.localeCompare(a.date));
    const monthSec = Object.keys(S.kairos).filter(d => d.startsWith(calMonth)).reduce((a, d) => a + kDaySec(d), 0) + (S.timer && todayStr().startsWith(calMonth) ? Math.floor(kElapsed() / 1000) : 0);
    return `<div class="stack">
      ${walkTabs('diary')}
      <div class="card yellow small">${esc(encouragement(st))}</div>
      <div class="stat-grid"><div class="stat"><b>${st.cur}</b><span>연속 기록</span></div><div class="stat"><b>${st.best}</b><span>최고 연속</span></div><div class="stat"><b>${st.total}</b><span>전체 묵상</span></div></div>
      <div class="card">
        <div class="cal-head"><button class="btn small" data-mon="-1" aria-label="이전 달">◀</button><b>${y}년 ${m}월</b><button class="btn small" data-mon="1" aria-label="다음 달">▶</button></div>
        <div class="cal">${cells}</div>
        <div class="tiny muted" style="margin-top:6px">스티커 = QT 기분 · ⏳ = 카이로스만 한 날 · 분 = 하나님 앞에 머문 시간 · ✝ = 예수동행 일기<br>${m}월 카이로스 합계 <b>${fmtDur(monthSec)}</b></div>
      </div>
      <div class="card"><div class="small" style="margin-bottom:6px"><b>최근 12주 잔디</b> <span class="muted tiny">초록 칸 = 묵상한 날</span></div><div class="grass" aria-hidden="true">${grass}</div></div>
      <h2 class="sec-title">${m}월 기록 <small>${list.length}개</small></h2>
      ${list.length ? list.map(e => { const md = moodOf(e.mood); return `<button class="entry-item" data-day="${e.date}"><span class="ei-top"><span>${prettyDate(e.date)} · ${esc(e.ref || '')}</span><span>${md ? md.emoji : ''}</span></span><span class="ei-apply">${esc(e.apply || e.live || e.see || '(적용 다짐 없음)')}</span></button>`; }).join('') : '<div class="card paper small center">이 달에는 아직 기록이 없어.</div>'}
    </div>`;
  }
  function mountDiary(main) {
    $$('[data-mon]', main).forEach(b => b.onclick = () => {
      const [y, m] = calMonth.split('-').map(Number); const d = new Date(y, m - 1 + Number(b.dataset.mon), 1);
      calMonth = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; render();
    });
    $$('[data-day]', main).forEach(b => b.onclick = () => {
      const date = b.dataset.day;
      const ks = date === todayStr() ? kTodaySec() : kDaySec(date);
      const w = S.walk[date];
      const extra = `<div class="card paper small">⏳ 카이로스: 하나님 앞에 머문 시간 <b>${fmtDur(ks)}</b>${S.kairos[date] ? ` (${S.kairos[date].sessions.length}번)` : ''}</div>
        ${w ? `<a class="btn small" href="#/walk/${date}" data-close>✝️ 이 날 예수동행 일기 보기 (순간 ${w.moments.length}개)</a>` : ''}`;
      const body = S.entries[date] ? viewEntry(S.entries[date], date === todayStr()) : `<h2 class="sec-title">${prettyDate(date)}</h2><p class="small muted" style="margin:0">이 날은 QT 일기 없이 기록이 남아 있어.</p>`;
      modal('그날의 기록', extra + body, body => {
        const ed = $('[data-edit-today]', body); if (ed) ed.onclick = () => { $('#modal-root').innerHTML = ''; qt = Object.assign({}, S.entries[date], { step: 0 }); location.hash = '#/qt'; };
        const del = $('[data-del-entry]', body); if (del) del.onclick = () => deleteEntry(date);
      });
    });
  }

  /* ---------------- 방명록 ---------------- */
  function gbItem(g, withDelete) {
    if (g.k === 'v') {
      const d = new Date(g.at || g.savedAt);
      return `<div class="foot"><span>👣 <b class="gb-who">${avatarHtml(g.fa, 22)} ${esc(g.f)}</b>님이 다녀갔어요</span><span class="tiny muted">${d.getMonth() + 1}.${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}</span>${withDelete ? `<button class="btn small ghost" data-del-gb="${esc(g.id)}" aria-label="방문 흔적 삭제">✕</button>` : ''}</div>`;
    }
    const st = stickerOf(g.s) || D.CHEER_STICKERS[0];
    const msg = D.CHEER_MESSAGES[g.m] || '';
    const d = new Date(g.at || g.savedAt);
    return `<div class="gb">
      <div class="gb-head"><span><span class="who gb-who">${avatarHtml(g.fa, 22)} ${esc(g.f)}</span> <span class="muted">${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}</span></span>
        ${withDelete ? `<button class="btn small ghost" data-del-gb="${esc(g.id)}" aria-label="이 응원 삭제">삭제</button>` : ''}</div>
      <div class="gb-body"><div class="gb-st" aria-hidden="true">${st.emoji}</div><div><div class="gb-label">${esc(st.label)}</div><div class="gb-msg">${esc(msg)}</div></div></div>
    </div>`;
  }
  function viewGuest() {
    const all = S.guestbook.slice().sort((a, b) => b.savedAt - a.savedAt);
    const list = all.filter(g => g.k !== 'v');
    const foots = all.filter(g => g.k === 'v');
    return `<div class="stack">
      <h2 class="sec-title">친구 응원 방명록 <small>응원 ${list.length} · 방문 ${foots.length}</small></h2>
      <div class="card sky small stack">
        <b>💌 응원받는 방법</b>
        <span>① 아래 버튼으로 <b>응원받기 링크</b>를 친구에게 보내.<br>② 친구가 응원 스티커와 문구를 골라 <b>응원 링크</b>를 만들어 다시 보내 줘.<br>③ 그 링크를 열면 내 방명록에 저장돼.</span>
        <span class="tiny muted">친구는 내 일기를 볼 수 없어. 응원은 정해진 스티커·문구로만 남길 수 있어서 상처 주는 말이 오갈 일이 없어. 응원 내용은 링크 안에만 담겨 오고 서버에는 저장되지 않아.</span>
        <button class="btn primary" data-share-hompy>💌 응원받기 링크 보내기</button>
      </div>
      <details class="card paper small"><summary>링크가 다른 앱(카톡 브라우저 등)에서 열렸다면?</summary>
        <p class="tiny">카톡 안에서 열면 평소 쓰는 브라우저와 저장 공간이 달라서, 응원이 다른 곳에 저장될 수 있어. 이럴 땐 받은 응원 링크를 복사해서 여기에 붙여 넣어 줘.</p>
        <div class="link-box"><input type="text" id="gb-paste" placeholder="응원 링크 붙여넣기" aria-label="응원 링크 붙여넣기"><button class="btn small" id="gb-paste-btn">불러오기</button></div>
      </details>
      ${list.length ? list.map(g => gbItem(g, true)).join('') : '<div class="card paper small center">아직 받은 응원이 없어. 친구에게 링크를 보내 볼까? 🙌</div>'}
      <h2 class="sec-title">👣 방문 흔적 <small>${foots.length}명</small></h2>
      ${foots.length ? `<div class="card stack" style="gap:4px">${foots.map(g => gbItem(g, true)).join('')}</div>` : '<div class="card paper small center">아직 다녀간 친구가 없어.</div>'}
      ${secretSection()}
    </div>`;
  }
  function mountGuest(main) {
    mountSecret(main);
    $$('[data-share-hompy]', main).forEach(b => b.onclick = shareHompy);
    $$('[data-del-gb]', main).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('응원 삭제', '이 응원을 방명록에서 지울까?', '삭제', true))) return;
      S.guestbook = S.guestbook.filter(g => g.id !== b.dataset.delGb); save(); render();
    });
    $('#gb-paste-btn', main).onclick = () => {
      const v = $('#gb-paste', main).value.trim();
      const m = v.match(/[?&]d=([A-Za-z0-9_-]+)/) || v.match(/^([A-Za-z0-9_-]{20,})$/);
      if (!m) { toast('응원 링크가 아닌 것 같아'); return; }
      go('#/cheer?d=' + m[1]);
    };
  }

  // 친구가 방문해서 응원 링크를 만드는 화면
  function viewVisit(params) {
    const n = clip(params.get('n') || '친구', MAX.nick);
    const a = D.AVATARS.includes(params.get('a')) ? params.get('a') : D.AVATARS[0];
    const t = clip(params.get('t') || `${n}의 묵상홈피`, MAX.title);
    const me = S.profile;
    return `<div class="stack">
      <div class="center"><div class="avatar-box" style="margin:0 auto;width:110px;height:110px;font-size:64px">${avatarHtml(a, 88)}</div>
        <h1 style="margin:8px 0 0;font-size:1.2rem">${esc(t)}</h1>
        <p class="muted small" style="margin:0">${esc(n)}에게 응원 한마디 남겨 줘! 🙌</p></div>
      <div class="card sky tiny">일기 내용은 ${esc(n)}의 폰에만 있어서 여기선 보이지 않아. 응원은 정해진 스티커와 문구로만 남길 수 있어.</div>
      <label class="field">내 닉네임 (최대 ${MAX.nick}자)<input class="input" type="text" id="v-from" maxlength="${MAX.nick}" value="${me ? esc(me.nick) : ''}" placeholder="실명 말고 닉네임" autocomplete="off"></label>
      <div class="field">응원 스티커<div class="stickers" id="v-st" style="grid-template-columns:repeat(4,1fr)">${D.CHEER_STICKERS.map((s, i) => `<button type="button" class="sticker" data-st="${s.id}" aria-pressed="${i === 0}"><span class="em">${s.emoji}</span>${esc(s.label)}</button>`).join('')}</div></div>
      <div class="field">응원 문구<div class="chips" id="v-msg">${D.CHEER_MESSAGES.map((m, i) => `<button type="button" class="chip" data-m="${i}" aria-pressed="${i === 0}">${esc(m)}</button>`).join('')}</div></div>
      <button class="btn primary block" id="v-make">✨ 응원 링크 만들기</button>
      <button class="btn block" id="v-foot">👣 응원 없이 '다녀갔어요'만 남기기</button>
      <div id="v-out"></div>
      <a class="btn ghost block small" href="#/home">${me ? '청소년 홈피로 가기' : '나도 청소년 홈피 입장하기'}</a>
    </div>`;
  }
  function mountVisit(params) {
    const n = clip(params.get('n') || '친구', MAX.nick);
    let st = D.CHEER_STICKERS[0].id, m = 0;
    $$('#v-st [data-st]').forEach(b => b.onclick = () => { st = b.dataset.st; $$('#v-st [data-st]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $$('#v-msg [data-m]').forEach(b => b.onclick = () => { m = Number(b.dataset.m); $$('#v-msg [data-m]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    const make = (kind) => {
      const f = clip($('#v-from').value.trim(), MAX.nick);
      if (!f) { toast('내 닉네임을 적어 줘!'); $('#v-from').focus(); return; }
      const payload = { v: 1, k: kind, id: uid(), f, fa: S.profile ? S.profile.avatar : D.AVATARS[0], s: st, m, to: n, at: Date.now() };
      const url = `${baseUrl()}#/cheer?d=${b64urlEncode(payload)}`;
      $('#v-out').innerHTML = `<div class="card yellow stack">
        <b>${kind === 'v' ? '방문 흔적' : '응원'} 링크가 만들어졌어! 이제 ${esc(n)}에게 보내 줘.</b>
        ${gbItem(Object.assign({}, payload, { savedAt: Date.now() }))}
        <div class="link-box"><input readonly value="${esc(url)}" aria-label="응원 링크"><button class="btn small" data-copy>복사</button></div>
        ${navigator.share ? '<button class="btn primary" data-share>📤 바로 보내기</button>' : ''}
      </div>`;
      $('#v-out [data-copy]').onclick = () => copyText(url, $('#v-out input'));
      const sh = $('#v-out [data-share]');
      if (sh) sh.onclick = async () => { try { await navigator.share({ title: '묵상홈피 응원 도착!', text: kind === 'v' ? `${f}이(가) 청소년 홈피에서 너한테 다녀갔어 👣` : `${f}의 응원이 도착했어! 💌`, url }); } catch (e) { /* 취소 */ } };
      $('#v-out').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    $('#v-make').onclick = () => make('c');
    $('#v-foot').onclick = () => make('v');
  }

  // 응원 링크를 받은 사람이 여는 화면
  function parseCheer(params) {
    try {
      const p = b64urlDecode(params.get('d') || '');
      if (!p || typeof p !== 'object') return null;
      const g = {
        k: p.k === 'v' ? 'v' : 'c',
        id: clip(String(p.id || uid()).replace(/[^a-z0-9]/gi, ''), 20) || uid(),
        f: clip(String(p.f || '').trim(), MAX.nick) || '익명 친구',
        fa: D.AVATARS.includes(p.fa) ? p.fa : D.AVATARS[0],
        s: stickerOf(p.s) ? p.s : D.CHEER_STICKERS[0].id,
        m: Number.isInteger(p.m) && p.m >= 0 && p.m < D.CHEER_MESSAGES.length ? p.m : 0,
        to: clip(String(p.to || ''), MAX.nick),
        at: Number(p.at) && Number(p.at) < Date.now() + 86400000 ? Number(p.at) : Date.now()
      };
      return g;
    } catch (e) { return null; }
  }
  function viewCheer(params) {
    const g = parseCheer(params);
    if (!g) return `<div class="stack center"><div style="font-size:48px">😵</div><p>응원 링크가 깨졌어. 친구에게 다시 보내 달라고 해 줘.</p><a class="btn" href="#/home">홈으로</a></div>`;
    const exists = S.guestbook.some(x => x.id === g.id);
    return `<div class="stack">
      <h2 class="sec-title">${g.k === 'v' ? '👣 친구가 다녀갔어!' : '💌 응원이 도착했어!'}</h2>
      ${gbItem(Object.assign({}, g, { savedAt: Date.now() }))}
      ${exists ? '<div class="card paper small center">이미 방명록에 저장된 응원이야.</div><a class="btn primary block" href="#/guest">방명록 보기</a>'
        : `<button class="btn primary block" id="c-save">내 방명록에 저장하기</button>
           <a class="btn ghost block small" href="#/home">저장하지 않기</a>
           <p class="tiny muted center" style="margin:0">저장하면 이 기기의 방명록에만 남아.${S.profile ? '' : ' 아직 청소년 홈피에 안 들어왔다면 저장 후 바로 입장할 수 있어.'}</p>`}
    </div>`;
  }
  function mountCheer(params) {
    const b = $('#c-save'); if (!b) return;
    b.onclick = () => {
      const g = parseCheer(params); if (!g) return;
      if (S.sample) { const joined = S.joined; S = defaultState(); S.joined = joined; }
      g.savedAt = Date.now();
      S.guestbook.push(g);
      if (save()) { toast(g.k === 'v' ? `${g.f}의 방문 흔적을 남겼어 👣` : `${g.f}의 응원을 저장했어! 💛`); go(S.profile ? '#/guest' : '#/home'); }
    };
  }


  /* ---------------- 카이로스 타이머 ---------------- */
  const KAIROS_CAP = 3 * 3600 * 1000; // 한 번에 최대 3시간
  function kElapsed() {
    const t = S.timer; if (!t) return 0;
    return Math.min(KAIROS_CAP, t.acc + (t.startedAt ? Date.now() - t.startedAt : 0));
  }
  function kStart() {
    const now = Date.now();
    if (!S.timer) S.timer = { date: todayStr(), began: now, startedAt: now, acc: 0 };
    else if (!S.timer.startedAt) S.timer.startedAt = now;
    save(); syncRank(true);
  }
  function kPause() {
    const t = S.timer; if (!t || !t.startedAt) return;
    t.acc = Math.min(KAIROS_CAP, t.acc + Date.now() - t.startedAt); t.startedAt = null; save(); syncRank(true);
  }
  function kEnd() {
    const t = S.timer; if (!t) return 0;
    const sec = Math.floor(kElapsed() / 1000);
    S.timer = null;
    if (sec >= 10) {
      const day = S.kairos[t.date] || { sec: 0, sessions: [] };
      day.sec += sec; day.sessions.push({ began: t.began, end: Date.now(), sec });
      S.kairos[t.date] = day;
    }
    save(); syncRank(true);
    return sec;
  }
  function kDaySec(d) { return (S.kairos[d] && S.kairos[d].sec) || 0; }
  function kTodaySec() {
    const t = S.timer; return kDaySec(todayStr()) + (t && t.date === todayStr() ? Math.floor(kElapsed() / 1000) : 0);
  }
  function fmtClock(ms) {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  }
  function fmtDur(sec) {
    if (sec < 60) return sec > 0 ? `${sec}초` : '0분';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? `${h}시간${m ? ' ' + m + '분' : ''}` : `${m}분`;
  }
  function fmtShort(sec) { // 달력 칸용
    if (sec < 60) return '';
    const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? m % 60 : ''}` : `${m}분`;
  }
  function weekDates() { // 이번 주 (일~토)
    const t = parseYmd(todayStr()); const sun = new Date(t); sun.setDate(t.getDate() - t.getDay());
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(sun); d.setDate(sun.getDate() + i); return ymd(d); });
  }
  function kairosCard() {
    const t = S.timer;
    const running = t && t.startedAt; const paused = t && !t.startedAt;
    const week = weekDates(); const today = todayStr();
    const secs = week.map(d => d === today ? kTodaySec() : kDaySec(d));
    const max = Math.max(600, ...secs);
    const weekSum = secs.reduce((a, b) => a + b, 0);
    const p = planFor(today);
    return `<section class="kairos ${running ? 'running' : ''}" aria-label="카이로스 타이머">
      <div class="k-head"><b>⏳ 카이로스</b><span class="tiny">크로노스의 시간에서 카이로스의 시간으로</span></div>
      <div class="k-body">
        <div class="k-light" aria-hidden="true"><i></i></div>
        <div class="k-clock" data-kclock role="timer" aria-live="off">${fmtClock(kElapsed())}</div>
        <div class="k-state small">${running ? '하나님 앞에 머무는 중…' : paused ? '잠깐 멈춤' : '흘러가는 시간 속에서 잠시 멈춰, 하나님 앞에 머물러 볼까?'}</div>
        ${running ? `<div class="k-key small">하나님의 시간 속으로 · God's time</div>` : ''}
        <div class="row" style="justify-content:center">
          ${!t ? '<button class="btn primary" data-k="start">▶ 카이로스 시작</button>' : ''}
          ${running ? '<button class="btn" data-k="pause">❚❚ 잠깐 멈춤</button>' : ''}
          ${paused ? '<button class="btn primary" data-k="start">▶ 계속하기</button>' : ''}
          ${t ? '<button class="btn" data-k="end">■ 끝내기</button>' : ''}
        </div>
        <div class="k-today">오늘 하나님 앞에 머문 시간 <b data-ktoday>${fmtDur(kTodaySec())}</b></div>
        <div class="k-week" aria-label="이번 주 머문 시간">
          ${week.map((d, i) => `<div class="kw ${d === today ? 'now' : ''}"><div class="kw-bar"><i style="height:${Math.round(secs[i] / max * 100)}%"></i></div><span>${DOW[i]}</span></div>`).join('')}
        </div>
        <div class="tiny muted center">이번 주 합계 ${fmtDur(weekSum)}</div>
        <a class="btn small" href="${esc(D.TOGETHER_URL)}" target="_blank" rel="noopener">📖 ‘태초부터 영원까지’ 읽기 ↗</a>
        <a class="btn small ghost" href="#/praise">🎵 찬양플리 들으며 머물기</a>
      </div>
    </section>
    <div id="k-rank">${rankHtml()}</div>`;
  }
  function mountKairos(root, rerender) {
    $$('[data-k]', root).forEach(b => b.onclick = () => {
      const a = b.dataset.k;
      if (a === 'start') { kStart(); enterFocus(); }
      if (a === 'pause') { kPause(); toast('잠깐 멈췄어. 준비되면 계속해.'); }
      if (a === 'end') {
        const sec = kEnd();
        toast(sec >= 10 ? `${fmtDur(sec)} 동안 하나님 앞에 머물렀어 🙏` : '10초보다 짧아서 기록하지 않았어');
      }
      rerender();
    });
  }
  function tickKairos() {
    if (S.timer && kElapsed() >= KAIROS_CAP && S.timer.startedAt) {
      kPause(); toast('3시간이 지나서 카이로스를 잠깐 멈췄어. 끝내기를 눌러 기록해 줘.'); render(); renderFocus(); return;
    }
    $$('[data-kclock]').forEach(el => { el.textContent = fmtClock(kElapsed()); });
    $$('[data-ktoday]').forEach(el => { el.textContent = fmtDur(kTodaySec()); });
  }
  setInterval(tickKairos, 1000);

  /* ---------------- 카이로스 청소년부 랭킹 (참여한 친구만, /api/rank) ---------------- */
  let rankRange = 'day'; let rankData = null; let lastRankSync = 0;
  function rankOn() { return !!(S.rank && S.rank.on && S.rank.pid); }
  async function syncRank(force) {
    if (!rankOn() || S.sample || !(S.joined && S.joined.code)) return;
    if (!force && Date.now() - lastRankSync < 55 * 1000) return;
    lastRankSync = Date.now();
    const p = S.profile;
    await api('POST', '/api/rank', { code: S.joined.code, pid: S.rank.pid, nick: p.nick, avatar: p.avatar, date: todayStr(), sec: kTodaySec(), live: !!(S.timer && S.timer.startedAt) });
    if (force && document.getElementById('k-rank')) loadRank();
  }
  function rankRowHtml(x, i) {
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}`;
    return `<li class="rk-row ${x.mine ? 'mine' : ''}"><span class="rk-no">${medal}</span><span class="rk-av">${avatarHtml(x.a, 30)}</span><span class="rk-nick">${esc(x.n)}${x.mine ? ' <small>(나)</small>' : ''}${x.live ? ' <span class="rk-live">🔥 머무는 중</span>' : ''}</span><b class="rk-time">${fmtDur(x.s)}</b></li>`;
  }
  function rankHtml() {
    const on = rankOn();
    const d = rankData;
    return `<section class="card rank-card stack small" aria-label="청소년부 카이로스 랭킹">
      <div class="row between"><b>🏆 청소년부 카이로스 랭킹</b>
        <span class="subtabs mini" role="tablist"><button role="tab" aria-selected="${rankRange === 'day'}" data-rr="day">오늘</button><button role="tab" aria-selected="${rankRange === 'week'}" data-rr="week">이번 주</button></span></div>
      ${d ? `<div class="tiny muted">참여 ${d.total}명${d.liveCount ? ` · 🔥 지금 ${d.liveCount}명 머무는 중` : ''}${on && d.myRank ? ` · 내 순위 ${d.myRank}위` : ''}</div>` : ''}
      ${d === null ? '<p class="tiny muted">순위를 불러오는 중…</p>' : d.error ? `<p class="tiny muted">${esc(d.error)}</p>` : d.list.length ? `<ol class="rk-list">${d.list.slice(0, 10).map(rankRowHtml).join('')}</ol>` : '<p class="tiny muted">아직 기록이 없어. 오늘 첫 번째로 머물러 볼까?</p>'}
      ${on ? '<button class="btn small ghost" data-rank="leave">랭킹에서 빠지기</button>'
        : `<button class="btn small primary" data-rank="join">🏆 랭킹 참여하기</button><span class="tiny muted">닉네임·캐릭터·머문 시간만 올라가. 일기 내용은 올라가지 않아.</span>`}
      <span class="tiny muted">시간은 경쟁이 아니라 서로의 자리를 응원하는 표시야. 함께 머무는 친구들을 위해 기도해 줘 🙏</span>
    </section>`;
  }
  async function loadRank(root) {
    const box = $('#k-rank', root || document); if (!box) return;
    const res = await api('GET', `/api/rank?range=${rankRange}&date=${todayStr()}${rankOn() ? '&pid=' + S.rank.pid : ''}`);
    rankData = res.ok ? res.data : { error: (res.data && res.data.message) || '지금은 순위를 불러올 수 없어.', list: [] };
    const b2 = $('#k-rank', root || document); if (b2) { b2.innerHTML = rankHtml(); mountRank(b2); }
  }
  function mountRank(box) {
    $$('[data-rr]', box).forEach(b => b.onclick = () => { rankRange = b.dataset.rr; rankData = null; box.innerHTML = rankHtml(); mountRank(box); loadRank(); });
    $$('[data-rank]', box).forEach(b => b.onclick = async () => {
      if (S.sample) { toast('샘플 둘러보기 중에는 참여할 수 없어.'); return; }
      if (b.dataset.rank === 'join') {
        if (!(S.joined && S.joined.code) && !(await askCode())) return;
        S.rank = { on: true, pid: (S.rank && S.rank.pid) || (uid() + uid()).replace(/[^a-z0-9]/g, '').slice(0, 16) }; save();
        await syncRank(true); toast('랭킹에 참여했어! 🏆');
      } else {
        const pid = S.rank.pid; S.rank = { on: false, pid }; save();
        if (S.joined && S.joined.code) await api('POST', '/api/rank', { code: S.joined.code, pid, leave: true, date: todayStr() });
        toast('랭킹에서 빠졌어. 기록은 이 기기에만 남아.');
      }
      loadRank();
    });
  }
  setInterval(() => { if (S.timer && S.timer.startedAt) syncRank(false); }, 60 * 1000);

  /* ---------------- 카이로스 집중 모드 (한 화면에만 머물기) ----------------
   * 카이로스를 시작하면 화면 전체를 덮는 집중 화면이 뜸. 화면이 꺼지지 않게 하고(지원 기기),
   * 다른 앱·탭으로 나가면 타이머가 자동으로 멈춤. 단, 집중 화면의 '태초부터 영원까지 읽기'로 나간 건 멈추지 않음. */
  let focusHidden = false; let wordTripUntil = 0; let wakeLock = null; let leftWhileRunning = false;
  function focusOn() { return !!(S.timer && !focusHidden && unlocked && S.profile); }
  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { wakeLock = null; }
  }
  function focusHtml() {
    const t = S.timer; const running = t && t.startedAt;
    return `<div class="focus ${running ? 'running' : 'paused'}" role="dialog" aria-modal="true" aria-label="카이로스 집중 모드">
      <div class="f-top"><span>⏳ 카이로스 집중 모드</span>${bgmPill()}<button class="btn small ghost" data-f="hide" aria-label="집중 화면 잠깐 내리기">내리기 ▾</button></div>
      <div class="f-mid">
        <div class="k-light" aria-hidden="true"><i></i></div>
        <div class="f-clock" data-kclock role="timer" aria-live="off">${fmtClock(kElapsed())}</div>
        <div class="f-state">${running ? '하나님 앞에 머무는 중…' : '잠깐 멈춤'}</div>
        ${leftWhileRunning && !running ? '<div class="f-note">다른 앱으로 나가서 타이머를 멈췄어. 준비되면 계속해.</div>' : ''}
        <div class="f-key">하나님의 시간 속으로<br><small>God's time</small></div>
        <a class="btn small" data-f="word" href="${esc(D.TOGETHER_URL)}" target="_blank" rel="noopener">📖 ‘태초부터 영원까지’ 읽기 ↗</a>
        <div class="f-today">오늘 머문 시간 <b data-ktoday>${fmtDur(kTodaySec())}</b></div>
      </div>
      <div class="f-btns">
        ${running ? '<button class="btn" data-f="pause">❚❚ 잠깐 멈춤</button>' : '<button class="btn primary" data-f="start">▶ 계속하기</button>'}
        <button class="btn" data-f="end">■ 끝내기</button>
      </div>
      <p class="f-tip">휴대폰을 내려놓고, 이 화면에만 머물러 봐. 다른 앱으로 나가면 타이머가 멈춰.</p>
    </div>`;
  }
  function setFocusLock(on) { document.documentElement.classList.toggle('focus-lock', on); }
  function renderFocus() {
    let root = document.getElementById('focus-root');
    if (!root) { root = document.createElement('div'); root.id = 'focus-root'; document.body.appendChild(root); }
    if (!focusOn()) {
      if (root.innerHTML) { root.innerHTML = ''; setFocusLock(false); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); }
      keepAwake(false); return;
    }
    root.innerHTML = focusHtml(); setFocusLock(true);
    keepAwake(!!S.timer.startedAt);
    $$('[data-f]', root).forEach(b => b.addEventListener('click', e => {
      const a = b.dataset.f;
      if (a === 'word') { wordTripUntil = Date.now() + 30 * 60 * 1000; return; } // 말씀 읽으러 나간 건 멈추지 않음
      e.preventDefault();
      if (a === 'hide') { focusHidden = true; renderFocus(); toast('집중 화면을 내렸어. 위쪽 ⏳ 시계를 누르면 다시 열려.'); render(); return; }
      if (a === 'pause') { kPause(); }
      if (a === 'start') { leftWhileRunning = false; kStart(); }
      if (a === 'end') { const sec = kEnd(); leftWhileRunning = false; focusHidden = false; toast(sec >= 10 ? `${fmtDur(sec)} 동안 하나님 앞에 머물렀어 🙏` : '10초보다 짧아서 기록하지 않았어'); }
      renderFocus(); render();
    }));
  }
  function enterFocus() {
    focusHidden = false; leftWhileRunning = false; renderFocus();
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (!S.timer) return;
    if (document.visibilityState === 'hidden') {
      if (S.timer.startedAt && Date.now() > wordTripUntil) { kPause(); leftWhileRunning = true; }
      keepAwake(false);
    } else {
      wordTripUntil = 0;
      if (leftWhileRunning) focusHidden = false;
      renderFocus(); render();
    }
  });
  // 위쪽 ⏳ 시계를 누르면 집중 화면으로 돌아오기
  document.addEventListener('click', e => { const k = e.target.closest && e.target.closest('.k-pill'); if (k && S.timer) { e.preventDefault(); enterFocus(); } });

  /* ---------------- 예수동행 일기 ---------------- */
  const WALK_LEVELS = [
    { v: 1, label: '거의 잊었어' }, { v: 2, label: '가끔 생각났어' }, { v: 3, label: '반쯤 함께' },
    { v: 4, label: '자주 바라봤어' }, { v: 5, label: '하루 종일 함께' }
  ];
  const WALK_MAX = { moment: 200, text: 400 };
  let walkDate = null;
  function walkOf(d) { return S.walk[d] || { date: d, level: 0, moments: [], thanks: '', confess: '', tomorrow: '' }; }
  function walkTabs(active) {
    return `<div class="subtabs" role="tablist">
      <a href="#/diary" role="tab" aria-selected="${active === 'diary'}">📅 묵상 달력</a>
      <a href="#/walk" role="tab" aria-selected="${active === 'walk'}">✝️ 예수동행 일기</a></div>`;
  }
  function viewWalk(r) {
    const today = todayStr();
    walkDate = r.arg && /^\d{4}-\d{2}-\d{2}$/.test(r.arg) && r.arg <= today ? r.arg : today;
    const w = walkOf(walkDate);
    const dates = Object.keys(S.walk).filter(d => d !== walkDate).sort().reverse().slice(0, 14);
    const area = (k, label, ph) => `<label class="q-box"><span class="w-label">${label}</span>
      <textarea class="input lined" data-w="${k}" maxlength="${WALK_MAX.text}" placeholder="${ph}">${esc(w[k])}</textarea></label>`;
    return `<div class="stack">
      ${walkTabs('walk')}
      <div class="diary-paper">
        <div class="dp-head">
          <a class="btn small ghost" href="#/walk/${addDays(walkDate, -1)}" aria-label="전날">◀</a>
          <div class="center"><b>${prettyDate(walkDate)}</b><div class="tiny muted">예수님과 함께 걸은 하루</div></div>
          ${walkDate < today ? `<a class="btn small ghost" href="#/walk/${addDays(walkDate, 1)}" aria-label="다음날">▶</a>` : '<span style="width:40px"></span>'}
        </div>
        <div class="w-label">오늘 예수님을 얼마나 바라봤어?</div>
        <div class="steps-walk" role="group" aria-label="동행 점검">${WALK_LEVELS.map(l => `<button type="button" class="chip" data-level="${l.v}" aria-pressed="${w.level === l.v}">${'👣'.repeat(1)} ${esc(l.label)}</button>`).join('')}</div>
        <div class="w-label" style="margin-top:12px">예수님과 함께한 순간</div>
        <ul class="moments">${w.moments.length ? w.moments.map((m, i) => `<li><span class="m-time">${esc(m.t)}</span><span class="m-text">${esc(m.x)}</span><button class="btn small ghost" data-del-m="${i}" aria-label="이 순간 삭제">✕</button></li>`).join('') : '<li class="muted small">아직 기록한 순간이 없어. "지금 이 순간"을 남겨 볼까?</li>'}</ul>
        <div class="moment-add">
          <input class="input" type="text" id="w-moment" maxlength="${WALK_MAX.moment}" placeholder="예: 쉬는 시간에 친구 위해 짧게 기도했어" autocomplete="off">
          <button class="btn primary" id="w-add">+ 기록</button>
        </div>
        <div class="tiny muted">하루 중 예수님이 생각난 순간마다 짧게 남겨 봐. 시간은 자동으로 적혀.</div>
        <hr class="dot">
        ${area('thanks', '🌼 오늘의 감사', '오늘 감사했던 일')}
        ${area('confess', '🕊️ 예수님 없이 지나간 순간, 솔직한 고백', '아쉬웠던 순간도 그대로 말씀드려도 돼')}
        ${area('tomorrow', '🌅 내일 예수님과 함께하고 싶은 일', '내일 한 가지')}
        <div class="row between"><span class="tiny muted" id="w-saved">✓ 자동 저장돼 · 이 기기에만</span>${S.walk[walkDate] ? '<button class="btn small danger" id="w-del">이 날 일기 삭제</button>' : ''}</div>
      </div>
      ${dates.length ? `<h2 class="sec-title">지난 마음일기</h2><div class="stack">${dates.map(d => { const x = S.walk[d]; const lv = WALK_LEVELS.find(l => l.v === x.level); return `<a class="entry-item" href="#/walk/${d}" style="text-decoration:none;color:inherit"><span class="ei-top"><span>${prettyDate(d)}</span><span>${lv ? '👣 ' + esc(lv.label) : ''}</span></span><span class="ei-apply">${esc((x.moments[0] && x.moments[0].x) || x.thanks || '(순간 기록 없음)')}</span><span class="tiny muted">순간 ${x.moments.length}개</span></a>`; }).join('')}</div>` : ''}
    </div>`;
  }
  function mountWalk(main) {
    const d = walkDate;
    const persist = (rerender) => {
      const w = S.walk[d];
      const empty = w && !w.level && !w.moments.length && !w.thanks && !w.confess && !w.tomorrow;
      if (empty) delete S.walk[d];
      save();
      if (rerender) render();
    };
    const ensure = () => { if (!S.walk[d]) S.walk[d] = walkOf(d); return S.walk[d]; };
    $$('[data-level]', main).forEach(b => b.onclick = () => { const w = ensure(); const v = Number(b.dataset.level); w.level = w.level === v ? 0 : v; w.updatedAt = new Date().toISOString(); persist(true); });
    const add = () => {
      const inp = $('#w-moment', main); const x = clip(inp.value.trim(), WALK_MAX.moment);
      if (!x) { toast('어떤 순간이었는지 짧게 적어 줘'); inp.focus(); return; }
      const now = new Date(); const w = ensure();
      w.moments.push({ t: d === todayStr() ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : '—', x });
      w.updatedAt = now.toISOString(); persist(true);
      if (findCrisis([x])) setTimeout(showHelp, 200); else toast('함께한 순간을 기록했어 ✝️');
    };
    $('#w-add', main).onclick = add;
    $('#w-moment', main).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } };
    $$('[data-del-m]', main).forEach(b => b.onclick = () => { const w = ensure(); w.moments.splice(Number(b.dataset.delM), 1); persist(true); });
    let timer;
    $$('textarea[data-w]', main).forEach(ta => {
      ta.oninput = () => {
        const w = ensure(); w[ta.dataset.w] = clip(ta.value, WALK_MAX.text); w.updatedAt = new Date().toISOString();
        clearTimeout(timer); timer = setTimeout(() => { persist(false); const s = $('#w-saved'); if (s) s.textContent = '✓ 저장됨 · 이 기기에만'; }, 400);
      };
      ta.onblur = () => { if (findCrisis([ta.value])) showHelp(); };
    });
    const del = $('#w-del', main); if (del) del.onclick = async () => {
      if (!(await confirmBox('마음일기 삭제', `${prettyDate(d)} 예수동행 일기를 지울까?`, '삭제', true))) return;
      delete S.walk[d]; save(); render();
    };
  }


  /* ---------------- 입장 코드 · QR ---------------- */
  const C = window.MH_CHURCH || { teachers: [], events: [], praise: [] };
  async function checkCode(code) {
    const h = await hashPin(String(code || '').trim().toUpperCase(), 'mukhompy').catch(() => '');
    // hashPin은 salt + ':' + pin 형식이라 'mukhompy:CODE'가 됨
    return !!C.entryCodeHash && h === C.entryCodeHash;
  }
  function joinUrl(code) { return `${baseUrl()}#/join?c=${encodeURIComponent(String(code).trim().toUpperCase())}`; }
  function qrSvg(text, cell) {
    try {
      const q = window.qrcode(0, 'M'); q.addData(text); q.make();
      return q.createSvgTag({ cellSize: cell || 5, margin: 2, scalable: true });
    } catch (e) { return '<p class="small">QR을 만들 수 없어요.</p>'; }
  }
  function viewJoin(params) {
    const pre = params && params.get('c') ? esc(params.get('c')) : '';
    return `<div class="stack">
      <div class="center"><div style="font-size:52px" class="bob" aria-hidden="true">⛪</div>
        <h1 style="margin:4px 0;font-size:1.3rem">사랑하는교회 청소년 홈피</h1>
        <p class="muted small" style="margin:0">우리 공동체 친구들만 들어오는 곳이야.<br>교회에 붙은 <b>QR을 찍거나</b>, 선생님께 받은 <b>입장 코드</b>를 넣어 줘.</p></div>
      <label class="field">입장 코드<input class="input" type="text" id="j-code" value="${pre}" autocomplete="off" autocapitalize="characters" placeholder="예: ABCD2026"></label>
      <button class="btn primary block" id="j-go">⛪ 청소년 홈피 입장</button>
      ${C.demoCodeHint ? `<p class="tiny muted center" style="margin:0">${esc(C.demoCodeHint)}</p>` : ''}
    </div>`;
  }
  function mountJoin(params) {
    const go2 = async () => {
      const code = $('#j-code').value;
      if (!code.trim()) { toast('입장 코드를 넣어 줘'); return; }
      if (await checkCode(code)) {
        S.joined = { at: new Date().toISOString(), code: String(code).trim().toUpperCase() }; save(); toast('환영해! 🙌');
        const to = pendingHash || '#/home'; pendingHash = null; location.hash = to;
      } else { toast('코드가 맞지 않아. 선생님께 다시 확인해 줘.'); }
    };
    $('#j-go').onclick = go2;
    $('#j-code').onkeydown = e => { if (e.key === 'Enter') go2(); };
    if (params && params.get('c')) go2();
  }
  function teacherQrModal() {
    modal('입장 QR 만들기 (선생님용)', `<p class="small" style="margin:0">입장 코드를 넣으면 학생들이 찍고 바로 들어올 수 있는 QR이 만들어져요. 화면에 띄우거나 인쇄해 교회에 붙여 주세요.</p>
      <div class="link-box"><input class="input" type="text" id="tq-code" placeholder="입장 코드" autocomplete="off"><button class="btn primary small" id="tq-go">만들기</button></div>
      <div id="tq-out"></div>`, body => {
      $('#tq-go', body).onclick = async () => {
        const code = $('#tq-code', body).value;
        if (!(await checkCode(code))) { toast('등록된 입장 코드와 달라요'); return; }
        const url = joinUrl(code);
        $('#tq-out', body).innerHTML = `<div class="qr-print stack center">
          <b>사랑하는교회 청소년 홈피</b>
          <div class="qr-box">${qrSvg(url, 6)}</div>
          <span class="small">휴대폰 카메라로 찍고 입장하세요</span>
          <span class="tiny muted" style="word-break:break-all">${esc(url)}</span>
          <div class="row" style="justify-content:center"><button class="btn small" id="tq-copy">링크 복사</button><button class="btn small primary" id="tq-print">🖨️ 인쇄</button></div></div>`;
        $('#tq-copy', body).onclick = () => copyText(url);
        $('#tq-print', body).onclick = () => window.print();
      };
    });
  }

  /* ---------------- 선생님께 비밀글 ---------------- */
  function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function smsHref(phone, body) {
    const num = String(phone || '').replace(/[^0-9+]/g, '');
    return `sms:${num}${isIOS() ? '&' : '?'}body=${encodeURIComponent(body)}`;
  }
  function mentionsIn(text) {
    return (C.teachers || []).filter(t => String(text).includes('@' + t.name));
  }
  function secretSection() {
    const list = (S.secrets || []).slice().sort((a, b) => b.at - a.at);
    return `<section class="card pink stack" aria-label="선생님께 비밀글">
      <b>🔒 선생님께 비밀글</b>
      <span class="tiny">이 글은 이 기기에만 저장돼. <b>@선생님 이름</b>을 넣으면 '문자로 보내기' 버튼이 생기고, 누르면 네 폰 문자앱이 선생님 번호로 열려. 전송은 네가 직접 눌러야 해.</span>
      <div class="chips">${(C.teachers || []).map(t => `<button type="button" class="chip" data-mention="${esc(t.name)}">@${esc(t.name)}</button>`).join('')}</div>
      <textarea class="input" id="sec-text" maxlength="500" placeholder="예: @김선생님 요즘 시험 때문에 기도 부탁드려요"></textarea>
      <button class="btn primary" id="sec-save">🔒 비밀글 저장</button>
      ${list.length ? list.map(n => {
        const ts = mentionsIn(n.text); const d = new Date(n.at);
        return `<div class="secret"><div class="tiny muted">🔒 ${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}${n.sentAt ? ' · 📩 문자앱 열었음' : ''}</div>
          <div style="white-space:pre-wrap">${esc(n.text)}</div>
          <div class="row">${ts.map(t => `<a class="btn small primary" data-sms="${esc(n.id)}" href="${esc(smsHref(t.phone, '[묵상홈피 비밀글] ' + n.text))}">📩 ${esc(t.name)}께 문자로 보내기</a>`).join('')}
          <button class="btn small ghost" data-del-sec="${esc(n.id)}">삭제</button></div></div>`;
      }).join('') : ''}
    </section>`;
  }
  function mountSecret(main) {
    const ta = $('#sec-text', main); if (!ta) return;
    $$('[data-mention]', main).forEach(b => b.onclick = () => {
      const tag = '@' + b.dataset.mention + ' ';
      if (!ta.value.includes(tag.trim())) ta.value = tag + ta.value;
      ta.focus();
    });
    $('#sec-save', main).onclick = () => {
      const text = clip(ta.value.trim(), 500);
      if (!text) { toast('하고 싶은 말을 적어 줘'); return; }
      S.secrets = S.secrets || [];
      S.secrets.push({ id: uid(), text, at: Date.now() });
      save(); render();
      if (findCrisis([text])) setTimeout(showHelp, 200);
      else toast(mentionsIn(text).length ? '저장했어. 문자로 보내기 버튼을 눌러 선생님께 보내 줘.' : '비밀글을 저장했어 🔒');
    };
    $$('[data-sms]', main).forEach(a => a.addEventListener('click', () => {
      const n = (S.secrets || []).find(x => x.id === a.dataset.sms); if (n) { n.sentAt = Date.now(); save(); }
    }));
    $$('[data-del-sec]', main).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('비밀글 삭제', '이 비밀글을 지울까? (이미 보낸 문자는 선생님 폰에 남아 있어)', '삭제', true))) return;
      S.secrets = S.secrets.filter(x => x.id !== b.dataset.delSec); save(); render();
    });
  }

  /* ---------------- 공동체: 주간 찬양 · 캘린더 ---------------- */
  function currentPraiseIndex() {
    const t = todayStr(); const P = C.praise || [];
    let idx = P.findIndex(w => w.from <= t && t <= w.to);
    if (idx < 0) { const past = P.map((w, i) => [w, i]).filter(([w]) => w.from <= t); idx = past.length ? past[past.length - 1][1] : 0; }
    return idx;
  }

  /* ---------------- 미니홈피 BGM (이번 주 찬양, ▶를 눌러야 재생) ----------------
   * 화면을 옮겨 다녀도 끊기지 않게 #app 바깥에 작은 플레이어를 띄움.
   * 폰은 자동재생을 막기 때문에 학생이 직접 ▶를 눌러야 시작돼. 누르기 전에는 유튜브로 아무것도 보내지 않아. */
  let bgmOn = false; let bgmMin = false;
  function bgmSong() {
    const w = (C.praise || [])[currentPraiseIndex()];
    return w && (w.songs || []).find(x => x.yt);
  }
  function bgmPill() {
    if (!bgmSong()) return '';
    return `<button type="button" class="bgm-pill" data-bgm="toggle" aria-pressed="${bgmOn}">${bgmOn ? '🎵 BGM 끄기' : '🎵 BGM ▶'}</button>`;
  }
  function renderBgm() {
    let root = document.getElementById('bgm-root');
    if (!root) { root = document.createElement('div'); root.id = 'bgm-root'; document.body.appendChild(root); }
    const song = bgmSong();
    if (!bgmOn || !song) { root.innerHTML = ''; return; }
    if (!root.querySelector('iframe')) {
      root.innerHTML = `<div class="bgm-box"><div class="bgm-head"><span>🎵 ${esc(song.title)}</span><span><button type="button" data-bgm="min" aria-label="작게 보기">▾</button><button type="button" data-bgm="toggle" aria-label="BGM 끄기">✕</button></span></div>
        <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.yt)}?autoplay=1&rel=0&playsinline=1&loop=1${song.list ? '&list=' + encodeURIComponent(song.list) : '&playlist=' + encodeURIComponent(song.yt)}" title="미니홈피 BGM: ${esc(song.title)}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    }
    root.querySelector('.bgm-box').classList.toggle('min', bgmMin);
  }
  function syncBgmPills() { $$('[data-bgm="toggle"].bgm-pill').forEach(b => { b.setAttribute('aria-pressed', String(bgmOn)); b.textContent = bgmOn ? '🎵 BGM 끄기' : '🎵 BGM ▶'; }); }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-bgm]'); if (!b) return;
    e.preventDefault();
    if (b.dataset.bgm === 'toggle') { bgmOn = !bgmOn; bgmMin = false; }
    if (b.dataset.bgm === 'min') bgmMin = !bgmMin;
    renderBgm(); syncBgmPills();
  });
  let pendingHash = null;
  let praiseWeek = null, praiseSong = 0, praisePlaying = false;
  let calMonth2 = null;
  function eventDates(ev) {
    const out = []; let d = ev.date; const end = ev.end || ev.date;
    while (d <= end && out.length < 60) { out.push(d); d = addDays(d, 1); }
    return out;
  }
  function eventsOn(ds) { return (C.events || []).filter(ev => eventDates(ev).includes(ds)); }
  const CAT = { worship: ['🙏', '예배'], retreat: ['⛺', '수련회'], event: ['🎉', '행사'], service: ['🤝', '섬김'], notice: ['📢', '공지'] };
  function catOf(c) { return CAT[c] || ['📌', '일정']; }
  function upcoming(n) {
    const t = todayStr();
    return (C.events || []).filter(ev => (ev.end || ev.date) >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, n);
  }
  function pastEvents() { // 최근에 끝난 일정부터
    const t = todayStr();
    return (C.events || []).filter(ev => (ev.end || ev.date) < t).sort((a, b) => (b.end || b.date).localeCompare(a.end || a.date));
  }
  function eventItem(ev) {
    const [ic, lb] = catOf(ev.cat);
    return `<button class="entry-item" data-ev="${esc(ev.date + '|' + ev.title)}"><span class="ei-top"><span>${prettyDate(ev.date)}${ev.end ? ' ~ ' + prettyDate(ev.end) : ''}</span><span>${ic} ${lb}</span></span><span class="ei-apply">${esc(ev.title)}</span></button>`;
  }
  // 신청 링크 (https 주소만)
  function applyBtn(ev) { return ev.apply && /^https:\/\//.test(ev.apply) ? `<a class="btn small primary" href="${esc(ev.apply)}" target="_blank" rel="noopener noreferrer" style="align-self:flex-start">📝 신청하기 ↗</a>` : ''; }
  function applyCard() {
    const t = todayStr();
    const list = (C.events || []).filter(ev => ev.apply && ev.cat === 'retreat' && (ev.end || ev.date) >= t);
    if (!list.length) return '';
    return `<div class="card sky stack small apply-card"><b>❄️ 청소년부 겨울 수련회 신청</b>
      ${list.map(ev => `<div class="row between" style="gap:8px;align-items:center"><span><b>${esc(ev.title.split(' · ')[0])}</b> ${prettyDate(ev.date)}${ev.end ? ' ~ ' + prettyDate(ev.end) : ''}</span>${applyBtn(ev)}</div>`).join('')}
      <span class="tiny muted">얼리버드 5만원은 12월 31일까지 · 신청서는 구글 설문으로 열려요</span></div>`;
  }
  function eventModal(list, title) {
    modal(title, list.map(ev => { const [ic, lb] = catOf(ev.cat); return `<div class="card paper stack">
      <b>${ic} ${esc(ev.title)}</b>
      <span class="small">📅 ${prettyDate(ev.date)}${ev.end ? ' ~ ' + prettyDate(ev.end) : ''}${ev.time ? ' · ⏰ ' + esc(ev.time) : ''}</span>
      ${ev.place ? `<span class="small">📍 ${esc(ev.place)}</span>` : ''}
      ${ev.desc ? `<span class="small">${esc(ev.desc)}</span>` : ''}
      ${applyBtn(ev)}
      <span class="tiny muted">${lb}</span></div>`; }).join('') || '<p class="small">일정이 없어요.</p>');
  }
  function calCells(ym, today, attr) {
    const [y, m] = ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1); const daysIn = new Date(y, m, 0).getDate();
    let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < first.getDay(); i++) cells += '<div class="day empty"></div>';
    for (let d = 1; d <= daysIn; d++) {
      const ds = `${y}-${pad(m)}-${pad(d)}`; const evs = eventsOn(ds);
      const cls = ['day', evs.length ? 'has-ev' : '', ds === today ? 'today' : '', new Date(y, m - 1, d).getDay() === 0 ? 'sun' : ''].join(' ');
      const inner = `<span>${d}</span><span class="ev-dots">${evs.map(ev => catOf(ev.cat)[0]).join('')}</span>`;
      cells += evs.length ? `<button class="${cls}" ${attr}="${ds}" aria-label="${m}월 ${d}일 일정 ${evs.length}개">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    }
    return { y, m, cells };
  }
  let calMonth3 = null;
  function miniCalHtml() {
    const today = todayStr();
    if (!calMonth3) calMonth3 = today.slice(0, 7);
    const { y, m, cells } = calCells(calMonth3, today, 'data-mcday');
    const up = upcoming(3);
    return `<div class="mini-cal" aria-label="청소년부 활동 캘린더">
      <div class="mc-title">📆 청소년부 활동 캘린더</div>
      ${up.length ? `<div class="mc-up">${up.map(ev => `<button class="mc-item" data-mcev="${esc(ev.date + '|' + ev.title)}"><span class="tiny muted">${esc(ev.date.slice(5).replace('-', '/'))}${ev.end ? '~' + esc(ev.end.slice(5).replace('-', '/')) : ''}</span> ${catOf(ev.cat)[0]} ${esc(ev.title)}</button>`).join('')}</div>` : ''}
      <div class="cal-head"><button class="btn small" data-mon3="-1" aria-label="이전 달">◀</button><b>${y}년 ${m}월</b><button class="btn small" data-mon3="1" aria-label="다음 달">▶</button></div>
      <div class="cal ev-cal mini">${cells}</div>
      ${C.weekly ? `<div class="tiny muted mc-weekly">🙏 ${esc(C.weekly)}</div>` : ''}
      <a class="tiny" href="#/church">전체 일정·공지 보기 →</a>
    </div>`;
  }
  // 앱을 켜 둔 채 날이 바뀌면, 돌아왔을 때 홈과 소식의 일정을 새 날짜로 다시 그림
  let drawnDay = todayStr();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || drawnDay === todayStr()) return;
    drawnDay = todayStr(); calMonth2 = calMonth3 = null;
    if (/^#\/(home|church)\b|^#?\/?$/.test(location.hash) && !$('#modal-root').children.length) render();
  });
  function mountMiniCal() {
    $$('[data-mon3]').forEach(b => b.onclick = () => {
      const [y, m] = calMonth3.split('-').map(Number); const d = new Date(y, m - 1 + Number(b.dataset.mon3), 1);
      calMonth3 = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; render();
    });
    $$('[data-mcday]').forEach(b => b.onclick = () => eventModal(eventsOn(b.dataset.mcday), prettyDate(b.dataset.mcday)));
    $$('[data-mcev]').forEach(b => b.onclick = () => { const [d, t] = b.dataset.mcev.split('|'); eventModal((C.events || []).filter(ev => ev.date === d && ev.title === t), '일정'); });
  }
  function viewChurch() {
    const P = C.praise || [];
    if (praiseWeek === null) praiseWeek = currentPraiseIndex();
    const w = P[praiseWeek];
    const song = w && w.songs[praiseSong];
    const today = todayStr();
    if (!calMonth2) calMonth2 = today.slice(0, 7);
    const { y, m, cells } = calCells(calMonth2, today, 'data-evday');
    const next = upcoming(), past = pastEvents();
    return `<div class="stack">
      <h2 class="sec-title">📢 Youth 소식 <small>사랑하는교회 청소년부</small></h2>
      ${(C.notices || []).length ? `<div class="card yellow small"><b>📢 청소년부 공지</b><ul style="margin:4px 0 0;padding-left:18px">${C.notices.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
      ${(C.events || []).some(ev => ev.apply) ? applyCard() : ''}
      <a class="card sky small" href="#/praise" style="text-decoration:none;color:inherit">🎵 이번 주 찬양플리 듣기 →</a>
      <h2 class="sec-title">📆 청소년부 캘린더 ${C.calendarIsSample ? '<small><span class="sample-badge">예시 일정</span></small>' : ''}</h2>
      <h3 class="sermon-h">다가올 일정</h3>
      ${next.length ? next.map(eventItem).join('') : '<div class="card paper small center">아직 등록된 다음 일정이 없어.</div>'}
      <div class="card">
        <div class="cal-head"><button class="btn small" data-mon2="-1" aria-label="이전 달">◀</button><b>${y}년 ${m}월</b><button class="btn small" data-mon2="1" aria-label="다음 달">▶</button></div>
        <div class="cal ev-cal">${cells}</div>
        <div class="tiny muted" style="margin-top:6px">🙏 예배 · ⛺ 수련회 · 🎉 행사 · 🤝 섬김 · 📢 공지 · 날짜를 누르면 자세히 볼 수 있어</div>
      </div>
      ${C.weekly ? `<div class="card sky small">🙏 ${esc(C.weekly)}</div>` : ''}
      ${past.length ? `<h3 class="sermon-h">지난 일정</h3>${past.map(eventItem).join('')}` : ''}
    </div>`;
  }
  function viewPraise() {
    const P = C.praise || [];
    if (praiseWeek === null) praiseWeek = currentPraiseIndex();
    const w = P[praiseWeek];
    const song = w && w.songs[praiseSong];
    const wp = planFor(todayStr());
    return `<div class="stack">
      <h2 class="sec-title">🎵 찬양플리 · 이번 주 추천 찬양 <small>${w ? `${prettyDate(w.from)} ~ ${prettyDate(w.to)}` : ''}</small></h2>
      ${w ? `<div class="card sky stack">
        <span class="small">이번 주 말씀 주제: <b>${esc(w.theme)}</b><br><span class="tiny muted">오늘의 말씀: ${esc(wp.title)} (${esc(wp.ref)})</span></span>
        <div class="player" id="player">${praisePlaying && song && song.yt
          ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.yt)}?autoplay=1&rel=0&playsinline=1${song.list ? '&list=' + encodeURIComponent(song.list) : ''}" title="${esc(song.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
          : `<button class="player-cover" id="play-btn" aria-label="${song ? esc(song.title) + ' 재생' : '재생'}"><span class="pc-ico">▶</span><span><b>${song ? esc(song.title) : ''}</b><br><span class="small">${song ? esc(song.artist) : ''}</span></span></button>`}</div>
        ${song ? `<div class="row between"><span class="small">${esc(song.note || '')}</span><span class="row">${w.songs.length > 1 ? '<button class="btn small" id="next-song">다음 곡 ⏭</button>' : ''}${song.yt ? `<a class="btn small ghost" href="${song.url && /^https:\/\/(www\.)?youtube\.com\//.test(song.url) ? esc(song.url) : 'https://www.youtube.com/watch?v=' + encodeURIComponent(song.yt)}" target="_blank" rel="noopener">유튜브에서 열기 ↗</a>` : ''}</span></div>` : ''}
        <div class="w-label">📃 이번 주 플레이리스트</div>
        <ol class="playlist">${w.songs.map((sg, i) => `<li><button class="${i === praiseSong ? 'on' : ''}" data-song="${i}">${i === praiseSong && praisePlaying ? '🔊' : '🎵'} ${esc(sg.title)} <span class="muted small">· ${esc(sg.artist)}</span></button></li>`).join('')}</ol>
        ${P.length > 1 ? `<div class="chips">${P.map((x, i) => `<button class="chip" data-week="${i}" aria-pressed="${i === praiseWeek}">${esc(x.from.slice(5).replace('-', '/'))} 주</button>`).join('')}</div>` : ''}
        <span class="tiny muted">▶를 눌러야 유튜브 플레이어가 열려. 위쪽 🎵 BGM ▶을 누르면 다른 페이지에서도 계속 들을 수 있어.</span>
      </div>` : '<div class="card paper small">이번 주 추천 찬양이 아직 없어요.</div>'}
    </div>`;
  }
  /* ---------------- Message: 주일 설교 게시글 ---------------- */
  function viewMessage() {
    const cur = sermonFor(todayStr());
    const list = (SM.sermons || []).filter(x => x.date <= todayStr() || x === cur).sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="stack">
      <h2 class="sec-title">🕯️ Message <small>${esc((cur && cur.series) || SM.series || '주일 설교')}</small></h2>
      ${sermonCard(cur, true)}
      ${cur ? `<a class="btn small" href="#/sermon?d=${cur.date}" style="align-self:flex-start">${sermonLabel(cur)}</a>` : ''}
      ${comicsSoFar().length ? `<h2 class="sec-title">💬 설교 만화</h2>${comicCard(comicsSoFar()[0])}` : ''}
      ${comicsSoFar().length > 1 ? `<div class="card"><ul class="msg-list">${comicsSoFar().slice(1).map(x => `<li><a href="#/comic?d=${x.date}"><b>${esc(x.title)}</b><br><span class="tiny muted">${prettyDate(x.date)}</span></a></li>`).join('')}</ul></div>` : ''}
      ${list.length > 1 ? `<h2 class="sec-title">지난 Message</h2>
      <div class="card"><ul class="msg-list">${list.filter(x => x !== cur).map(x => `<li><a href="#/sermon?d=${x.date}"><b>${esc(x.title)}</b><br><span class="tiny muted">${prettyDate(x.date)} · ${esc(x.week)} · ${esc(x.passage || '')}</span></a></li>`).join('')}</ul></div>` : ''}
    </div>`;
  }
  function mountChurch(main) {
    const play = $('#play-btn', main); if (play) play.onclick = () => { praisePlaying = true; render(); };
    const nx = $('#next-song', main); if (nx) nx.onclick = () => { const w = C.praise[praiseWeek]; praiseSong = (praiseSong + 1) % w.songs.length; praisePlaying = true; render(); };
    $$('[data-song]', main).forEach(b => b.onclick = () => { praiseSong = Number(b.dataset.song); praisePlaying = true; render(); });
    $$('[data-week]', main).forEach(b => b.onclick = () => { praiseWeek = Number(b.dataset.week); praiseSong = 0; praisePlaying = false; render(); });
    $$('[data-mon2]', main).forEach(b => b.onclick = () => {
      const [y, m] = calMonth2.split('-').map(Number); const d = new Date(y, m - 1 + Number(b.dataset.mon2), 1);
      calMonth2 = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; praisePlaying = false; render();
    });
    $$('[data-evday]', main).forEach(b => b.onclick = () => eventModal(eventsOn(b.dataset.evday), prettyDate(b.dataset.evday)));
    $$('[data-ev]', main).forEach(b => b.onclick = () => {
      const [d, t] = b.dataset.ev.split('|'); eventModal((C.events || []).filter(ev => ev.date === d && ev.title === t), '일정');
    });
  }

  /* ---------------- 설정 ---------------- */
  function viewSettings() {
    const p = S.profile; const s = S.settings;
    const opt = (name, val, label, cur) => `<button type="button" class="chip" data-${name}="${val}" aria-pressed="${cur === val}">${label}</button>`;
    return `<div class="stack">
      <h2 class="sec-title">내 프로필</h2>
      <label class="field">닉네임<input class="input" type="text" id="s-nick" maxlength="${MAX.nick}" value="${esc(p.nick)}"></label>
      <label class="field">한 줄 소개<input class="input" type="text" id="s-intro" maxlength="${MAX.intro}" value="${esc(p.intro || '')}"></label>
      <div class="field">내 성경인물 캐릭터${avatarPick('s-avatar', p.avatar)}</div>
      <div class="row"><span class="small">${p.mbti && D.MBTI_FIGURES[p.mbti] ? `📖 내 성경인물: <b>${esc(p.mbti)} · ${esc(D.MBTI_FIGURES[p.mbti].name)}</b>` : '📖 아직 성경인물 테스트를 안 했어'}</span><button type="button" class="btn small" id="s-mbti">${p.mbti ? '테스트 다시 하기' : '테스트 하기'}</button></div>
      <button class="btn primary" id="s-save-profile">저장</button>

      <h2 class="sec-title">화면</h2>
      <div class="field small">테마</div><div class="chips">${opt('theme', 'auto', '기기 설정 따라', s.theme)}${opt('theme', 'light', '☀️ 밝게', s.theme)}${opt('theme', 'dark', '🌙 어둡게', s.theme)}</div>
      <div class="field small">글자 크기</div><div class="chips">${opt('fs', 's', '작게', s.fs)}${opt('fs', 'm', '보통', s.fs)}${opt('fs', 'l', '크게', s.fs)}${opt('fs', 'xl', '아주 크게', s.fs)}</div>

      <h2 class="sec-title">말씀 플랜</h2>
      <p class="small" style="margin:0">말씀 카드는 30일 순서 중 오늘 <b>${planFor(todayStr()).day}일째</b>에 맞춰져 있어. 다르면 바꿔 줘. YouVersion 플랜의 진도는 성경 앱에서 따로 볼 수 있어.</p>
      <div class="link-box"><input class="input" type="number" inputmode="numeric" min="1" max="${D.PLAN.length}" id="s-planday" value="${planFor(todayStr()).day}" aria-label="오늘 읽을 날"><button class="btn small" id="s-planday-save">오늘을 이 날로</button></div>

      <h2 class="sec-title">잠금</h2>
      <p class="small muted" style="margin:0">가족과 같이 쓰는 기기라면 4자리 비밀번호로 가려 둘 수 있어. 가벼운 가림막이라, 기기 자체 잠금도 함께 써 줘.</p>
      ${s.pinHash ? '<div class="row"><button class="btn" id="s-pin-set">비밀번호 바꾸기</button><button class="btn danger" id="s-pin-off">잠금 끄기</button></div>' : '<button class="btn" id="s-pin-set">🔒 잠금 비밀번호 설정</button>'}

      <h2 class="sec-title">내 기록 지키기</h2>
      <p class="small muted" style="margin:0">기록은 이 기기에만 있어. 폰을 바꾸거나 브라우저 데이터를 지우기 전에 백업 파일을 저장해 줘. 백업 파일에는 일기가 들어 있으니 다른 사람에게 보내지 마.</p>
      <div class="row"><button class="btn" id="s-export">⬇️ 백업 파일 저장</button><label class="btn" for="s-import">⬆️ 백업 불러오기</label><input type="file" id="s-import" accept="application/json,.json" class="sr-only"></div>
      <button class="btn danger" id="s-wipe">🗑️ 모든 기록 지우기</button>

      <h2 class="sec-title">선생님용</h2>
      <div class="row"><button class="btn" id="s-teacher-qr">🔳 입장 QR 만들기</button><a class="btn" href="#/admin">🔑 관리자: 출석·나눔 글 보기</a></div>

      <h2 class="sec-title">홈 화면에 추가</h2>
      <p class="small" style="margin:0">아이폰: Safari 공유 버튼 → '홈 화면에 추가'<br>안드로이드: Chrome 메뉴(⋮) → '홈 화면에 추가' 또는 '앱 설치'<br><span class="tiny muted">앱처럼 열리고, 인터넷이 없어도 쓸 수 있어.</span></p>

      <h2 class="sec-title">정보</h2>
      <p class="small" style="margin:0"><a href="#/privacy">개인정보 안내</a> · <a href="#/help">도움이 필요할 때</a><br>
      <span class="tiny muted">묵상홈피 v${VERSION} · 사랑하는교회 청소년부 · 말씀 카드 장절 순서: YouVersion '${esc(D.PLAN_NAME)}' 플랜(The Chosen 제공), 묵상 플랜: YouVersion '${esc(D.TOGETHER_NAME)}'(Love God Greatly 제공), 말씀 카드·고민 카드·성경통독 장절은 YouVersion 성경 앱(새번역) 링크 · QR: qrcode-generator(MIT) · 폰트: 갈무리(Galmuri, SIL OFL 1.1) · 해설과 질문은 교역자 검수 후 수정될 수 있어요.</span></p>
    </div>`;
  }
  function mountSettings(main) {
    let av = S.profile.avatar;
    $$('#s-avatar button', main).forEach(b => b.onclick = () => { av = b.dataset.av; $$('#s-avatar button', main).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    $('#s-mbti', main).onclick = () => modal('MBTI 성경인물 테스트', '<div id="m-mbti"></div>', (body, close) => {
      runMbtiTest($('#m-mbti', body), type => {
        const f = D.MBTI_FIGURES[type];
        S.profile.mbti = type; S.profile.avatar = f.avatar;
        close();
        if (save()) { toast(`${f.name} 타입! 캐릭터를 ${f.name}(으)로 바꿨어`); render(); }
      });
    });
    $('#s-save-profile', main).onclick = () => {
      const nick = clip($('#s-nick', main).value.trim(), MAX.nick);
      if (!nick) { toast('닉네임은 비워 둘 수 없어'); return; }
      Object.assign(S.profile, { nick, avatar: av, intro: clip($('#s-intro', main).value.trim(), MAX.intro) });
      if (save()) { toast('저장했어!'); render(); }
    };
    $$('[data-theme]', main).forEach(b => b.onclick = () => { S.settings.theme = b.dataset.theme; save(); render(); });
    $$('[data-fs]', main).forEach(b => b.onclick = () => { S.settings.fs = b.dataset.fs; save(); render(); });
    $('#s-pin-set', main).onclick = setPin;
    const off = $('#s-pin-off', main); if (off) off.onclick = async () => {
      if (!(await confirmBox('잠금 끄기', '잠금 비밀번호를 끌까?', '끄기'))) return;
      S.settings.pinHash = null; S.settings.pinSalt = null; save(); toast('잠금을 껐어'); render();
    };
    $('#s-export', main).onclick = exportBackup;
    $('#s-teacher-qr', main).onclick = teacherQrModal;
    $('#s-planday-save', main).onclick = () => {
      const n = Math.round(Number($('#s-planday', main).value));
      if (!(n >= 1 && n <= D.PLAN.length)) { toast(`1~${D.PLAN.length} 사이로 적어 줘`); return; }
      S.settings.planStart = addDays(todayStr(), -(n - 1)); save(); toast(`오늘을 ${n}일째로 맞췄어`); render();
    };
    $('#s-import', main).onchange = e => importBackup(e.target.files[0]);
    $('#s-wipe', main).onclick = () => {
      modal('모든 기록 지우기', `<p class="small" style="margin:0">묵상 일기, 방명록, 프로필, 설정이 이 기기에서 <b>모두 지워지고 되돌릴 수 없어.</b> 계속하려면 아래에 <b>삭제</b>라고 적어 줘.</p>
        <input class="input" type="text" id="w-confirm" autocomplete="off" aria-label="삭제 확인">
        <div class="row end"><button class="btn ghost" data-close>취소</button><button class="btn danger" id="w-go">모두 지우기</button></div>`,
      (body, close) => {
        $('#w-go', body).onclick = () => {
          if ($('#w-confirm', body).value.trim() !== '삭제') { toast("'삭제'라고 적어 줘"); return; }
          try { localStorage.removeItem(KEY); } catch (e) { /* noop */ }
          S = defaultState(); qt = null; unlocked = true; close(); toast('모든 기록을 지웠어'); go('#/home');
        };
      });
    };
  }
  function setPin() {
    modal('잠금 비밀번호', `<p class="small" style="margin:0">숫자 4자리를 두 번 입력해 줘. 잊어버리면 되찾을 수 없으니 백업도 해 두자.</p>
      <input class="input" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" id="p1" placeholder="새 비밀번호 4자리" autocomplete="new-password">
      <input class="input" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" id="p2" placeholder="한 번 더" autocomplete="new-password">
      <div class="row end"><button class="btn ghost" data-close>취소</button><button class="btn primary" id="p-ok">설정</button></div>`,
    (body, close) => {
      $('#p-ok', body).onclick = async () => {
        const a = $('#p1', body).value, b = $('#p2', body).value;
        if (!/^\d{4}$/.test(a)) { toast('숫자 4자리로 적어 줘'); return; }
        if (a !== b) { toast('두 번 입력한 비밀번호가 달라'); return; }
        const salt = uid();
        S.settings.pinSalt = salt; S.settings.pinHash = await hashPin(a, salt);
        if (save()) { close(); toast('잠금을 설정했어. 다음에 열 때부터 물어볼게.'); render(); }
      };
    });
  }
  function exportBackup() {
    const data = { app: 'mukhompy', version: 1, exportedAt: new Date().toISOString(), profile: S.profile, entries: S.entries, guestbook: S.guestbook, kairos: S.kairos, walk: S.walk, secrets: S.secrets, planStart: S.settings.planStart };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `묵상홈피-백업-${todayStr()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('백업 파일을 저장했어');
  }
  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      let data;
      try { data = JSON.parse(reader.result); } catch (e) { toast('백업 파일을 읽을 수 없어'); return; }
      if (!data || data.app !== 'mukhompy' || typeof data.entries !== 'object') { toast('묵상홈피 백업 파일이 아니야'); return; }
      const n = Object.keys(data.entries).length;
      if (!(await confirmBox('백업 불러오기', `QT 기록 ${n}개, 예수동행 일기 ${Object.keys(data.walk || {}).length}개, 방명록 ${(data.guestbook || []).length}개를 불러와 지금 기록과 합칠까? 같은 날짜는 더 최근에 고친 기록이 남아.`, '불러오기'))) return;
      Object.values(data.entries).forEach(e => {
        if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return;
        const cur = S.entries[e.date];
        if (!cur || String(e.updatedAt) > String(cur.updatedAt)) {
          S.entries[e.date] = {
            date: e.date, mood: Number(e.mood) || 3, tags: Array.isArray(e.tags) ? e.tags.filter(concernOf) : [],
            see: clip(e.see, MAX.answer), feel: clip(e.feel, MAX.answer), live: clip(e.live, MAX.answer),
            apply: clip(e.apply, MAX.apply), prayer: clip(e.prayer, MAX.prayer), planDay: e.planDay, ref: clip(e.ref, 40),
            createdAt: e.createdAt, updatedAt: e.updatedAt
          };
        }
      });
      const ids = new Set(S.guestbook.map(g => g.id));
      (data.guestbook || []).forEach(g => {
        if (g && g.id && !ids.has(g.id) && stickerOf(g.s)) S.guestbook.push({ id: String(g.id), f: clip(g.f, MAX.nick), fa: D.AVATARS.includes(g.fa) ? g.fa : D.AVATARS[0], s: g.s, m: Number(g.m) || 0, at: Number(g.at) || Date.now(), savedAt: Number(g.savedAt) || Date.now() });
      });
      Object.entries(data.kairos || {}).forEach(([d, k]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !k || !(Number(k.sec) > 0)) return;
        if (!S.kairos[d] || Number(k.sec) > S.kairos[d].sec) S.kairos[d] = { sec: Math.min(Number(k.sec), 86400), sessions: Array.isArray(k.sessions) ? k.sessions.slice(0, 50) : [] };
      });
      Object.entries(data.walk || {}).forEach(([d, w]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !w) return;
        const cur = S.walk[d];
        if (!cur || String(w.updatedAt) > String(cur.updatedAt)) S.walk[d] = {
          date: d, level: Math.max(0, Math.min(5, Number(w.level) || 0)),
          moments: (Array.isArray(w.moments) ? w.moments : []).slice(0, 100).map(m => ({ t: clip(m && m.t, 5), x: clip(m && m.x, WALK_MAX.moment) })),
          thanks: clip(w.thanks, WALK_MAX.text), confess: clip(w.confess, WALK_MAX.text), tomorrow: clip(w.tomorrow, WALK_MAX.text), updatedAt: w.updatedAt
        };
      });
      const sids = new Set((S.secrets || []).map(x => x.id));
      (data.secrets || []).forEach(x => { if (x && x.id && !sids.has(x.id)) (S.secrets = S.secrets || []).push({ id: String(x.id), text: clip(x.text, 500), at: Number(x.at) || Date.now(), sentAt: x.sentAt || null }); });
      if (data.planStart && /^\d{4}-\d{2}-\d{2}$/.test(data.planStart)) S.settings.planStart = data.planStart;
      if (S.sample) S.sample = false;
      if (data.profile && data.profile.nick && (!S.profile)) S.profile = data.profile;
      if (save()) { toast('백업을 불러왔어!'); render(); }
    };
    reader.readAsText(file);
  }

  /* ---------------- 개인정보 안내 ---------------- */
  // 교회력 절기 안내 (표의 색·의미 그대로)
  function viewSeason() {
    const M = window.MH_SEASONS; if (!M) return '<p>절기 정보를 불러오지 못했어요.</p>';
    const order = ['advent', 'christmas', 'epiphany', 'afterEpiphany', 'lent', 'holyWeek', 'easter', 'pentecost', 'trinity', 'ordinary', 'kingdom'];
    const cur = SEASON ? (SEASON.id === 'goodFriday' ? 'holyWeek' : SEASON.id) : '';
    const sw = { purple: '#6b4fa0', christmas: '#f6efd9', white: '#ffffff', gold: '#e2b33c', green: '#2e7d4f', red: '#c8322b', black: '#262626', passion: '#7d2a5e' };
    return `<div class="stack">
      <h2 class="sec-title">⛪ 교회력 절기</h2>
      ${SEASON ? `<div class="card yellow"><b>지금은 ${SEASON.ico} ${esc(seasonLabel())}</b> · ${esc(SEASON.color)}<br>${esc(SEASON.meaning)}${SEASON.id === 'advent' ? `<br><span class="small">미니룸 대림초가 ${SEASON.adventWeek}개 켜졌어. 소망·평화·기쁨·사랑, 그리고 성탄에 가운데 그리스도의 초를 켜.</span>` : ''}</div>` : ''}
      <p class="small muted" style="margin:0">홈피 색과 미니룸 꾸밈이 교회력 절기를 따라 바뀌어.${LOOK ? ' 지금은 새해를 맞아 새해 화면이야. 1월이 지나면 다시 절기 색으로 돌아가.' : ''}</p>
      <div class="table-wrap"><table class="season-table">
        <thead><tr><th>주기</th><th>절기</th><th>시기</th><th>색상</th><th>의미</th></tr></thead>
        <tbody>${order.map(id => { const x = M.LIST[id]; return `<tr${id === cur ? ' class="now" aria-current="true"' : ''}><td>${esc(x.cycle)}</td><td><b>${x.ico} ${esc(x.name)}</b></td><td>${esc(x.when)}</td><td><span class="sw" style="background:${sw[x.lit]}"></span>${esc(x.color)}</td><td>${esc(x.meaning)}</td></tr>`; }).join('')}</tbody>
      </table></div>
      <div class="card sky small"><b>색상 기억하기</b><br>보라 = 준비·회개 (대림절, 사순절)<br>흰색·금색 = 그리스도 사건의 축제 (성탄, 주현, 부활, 삼위일체, 왕국주일)<br>붉은색 = 성령과 순교·피 (성령강림절, 고난)<br>녹색 = 성장 (주현절 후, 성령강림절 후)<br>검정 = 죽음과 애도 (성금요일)</div>
      <div class="card mint small"><b>꼭 기억할 4가지</b><br>대림절은 교회력의 시작, 부활절은 교회력의 중심, 주현절은 이방인에게 나타나심, 성령강림절은 교회의 탄생이야.</div>
      <p class="center"><a class="btn" href="#/home">← 홈으로</a></p>
    </div>`;
  }
  function viewPrivacy() {
    return `<div class="stack small">
      <h2 class="sec-title">개인정보 안내</h2>
      <div class="card sky"><b>한 줄 요약:</b> 묵상 일기·타이머·예수동행 일기는 지금 쓰는 이 기기의 브라우저 안에만 저장돼. 네가 <b>📝 나눔</b>에 직접 올린 글, 네가 참여를 누른 <b>🏆 랭킹</b>, <b>🙋 출석 체크</b>만 청소년부 서버에 저장돼.</div>
      <div><b>🙋 출석 체크</b><br>‘오늘 왔어요’를 누른 사람만 해당돼. 선생님이 누가 왔는지 확인하고 챙기려고 써.<br>• 저장하는 것: 반, 이름, 온 날짜와 시각, ‘성경도 읽었어요’ 표시<br>• 볼 수 있는 사람: 관리자 키를 가진 담당 선생님만. 친구들에게는 보이지 않아.<br>• 보관 기간: 출석 기록은 90일, 명단에 없는 이름은 14일 뒤 자동으로 지워져. 선생님이 넣은 명단은 청소년부를 떠나면 지우고, 400일 동안 고치지 않으면 자동으로 지워져.<br>• 저장하는 곳: 나눔 게시판과 같은 서버(Vercel·Upstash). 이 휴대폰에도 반과 이름이 남아서 다음부터 한 번만 누르면 돼.<br>• 안 해도 괜찮아. 출석 체크를 하지 않아도 홈피는 모두 쓸 수 있어. 보고 싶거나 고치거나 지우고 싶으면 너나 보호자가 선생님께 말하면 돼.</div>
      <div><b>🏆 카이로스 랭킹</b><br>‘랭킹 참여하기’를 누른 사람만 닉네임·캐릭터·날짜별 머문 시간·지금 머무는 중인지가 청소년부 서버에 올라가. 일기 내용은 올라가지 않아. 기록은 40일 뒤 자동으로 지워지고, ‘랭킹에서 빠지기’를 누르면 최근 기록이 바로 지워져.</div>
      <div><b>📝 묵상 나눔 게시판</b><br>올리기를 누른 글만 닉네임·캐릭터·MBTI 성경인물 유형·말씀 장절(설교 나눔이면 설교 날짜도)과 함께 청소년부 게시판 서버(Vercel·Upstash)에 저장돼. <b>공개글</b>은 입장한 청소년부 친구들 모두가, <b>비밀글</b>은 관리자(담당 선생님)만 볼 수 있어. 지우고 싶으면 선생님께 말해 줘. 관리자가 지울 수 있어. 글 안에는 실명·학교·연락처를 쓰지 마.<br>• 글쓴이 이름: 선생님이 누가 쓴 글인지 알고 챙기려고 반과 이름을 함께 받아. 친구들에게는 닉네임만 보이고, 반과 이름은 관리자 키를 가진 담당 선생님만 볼 수 있어.<br>• 보관 기간: 글에 붙은 반과 이름은 90일 뒤 자동으로 지워지고, 글을 지우면 바로 같이 지워져. 이 휴대폰에도 반과 이름이 남아서 한 번만 적으면 돼.<br>• ‘이번 글은 이름 없이 올릴래’를 고르면 이름을 보내지 않아. 이 기능이 생기기 전에 올린 글에는 이름이 없어.</div>
      <div><b>🎙️ 말씀읽기 녹음</b><br>읽은 기록과 목소리 녹음은 이 기기 브라우저 안에만 저장돼. 선생님도 볼 수 없어. ‘카톡으로 보내기’를 누르고 네가 직접 대화방을 골라야만 그 방으로 가고, 보낸 녹음은 그 방 사람들이 모두 들을 수 있어. 녹음은 말씀읽기의 ‘내 녹음’에서 하나씩 지울 수 있어.</div>
      <div><b>무엇을 저장해?</b><br>닉네임, 성경인물 캐릭터·MBTI 유형, 한 줄 소개, QT 묵상 일기(기분, 고민 태그, 질문 답, 적용 다짐, 기도), 카이로스 타이머 기록(날짜별 머문 시간), 예수동행 일기(동행 점검, 순간 기록, 감사·고백·내일 다짐), 받은 응원, 화면 설정, 잠금 비밀번호의 해시값.</div>
      <div><b>어디에 저장해?</b><br>나눔에 올린 글, 랭킹, 출석 체크를 빼면 모두 이 기기 브라우저의 로컬 저장소(localStorage)에만. 일기는 교회, 선생님 누구도 볼 수 없어. 회원가입, 로그인, 분석 도구, 광고가 없어.</div>
      <div><b>받지 않는 정보</b><br>생년월일, 전화번호, 이메일, 학교, 위치. 이름은 출석 체크를 누를 때와 은혜나눔·성경통독 글을 올릴 때만 받아. 출석 체크를 하지 않고 글을 이름 없이 올리면 닉네임만으로 쓸 수 있어.</div>
      <div><b>방명록 응원은?</b><br>응원 내용(친구 닉네임, 스티커, 정해진 문구)은 링크 주소의 # 뒷부분에만 담겨. 이 부분은 웹 서버로 전송되지 않아. 링크를 보내는 카카오톡·문자 같은 메신저에는 링크가 남을 수 있으니 닉네임만 써 줘.</div>
      <div><b>얼마나 보관해?</b><br>네가 지울 때까지. 일기 하나씩, 응원 하나씩 지울 수 있고, 설정 → '모든 기록 지우기'로 한 번에 지울 수 있어. 브라우저 데이터를 지워도 사라져.</div>
      <div><b>백업 파일</b><br>설정에서 저장하는 백업 파일에는 일기가 그대로 들어 있어. 안전한 곳에 두고 다른 사람에게 보내지 마.</div>
      <div><b>위기 키워드 안내</b><br>QT 일기나 예수동행 일기에 많이 힘든 표현이 있으면 이 기기 안에서만 확인해서 상담 전화(109, 1388)를 안내해. 누구에게도 알림이 가지 않아.</div>
      <div><b>외부 링크</b><br>말씀 링크를 누르면 YouVersion(bible.com) 성경 앱이나 웹사이트로 이동해. 그 사이트의 정책은 그쪽을 따라.</div>
      <div><b>찬양 플레이어</b><br>찬양은 ▶를 눌렀을 때만 유튜브 플레이어(youtube-nocookie.com)를 불러와. 누르기 전에는 유튜브로 아무것도 전송되지 않아.</div>
      <div><b>선생님께 비밀글</b><br>비밀글은 이 기기에만 저장돼. '문자로 보내기'를 누르면 네 폰의 문자앱이 열리고, 네가 직접 전송 버튼을 눌러야 선생님께 가. 앱이 몰래 보내는 일은 없어.</div>
      <div><b>입장 코드</b><br>입장 코드는 교회 공동체용 앱임을 확인하는 데만 쓰고, 코드를 넣었다는 표시만 이 기기에 남겨. 입장 코드는 가벼운 문일 뿐 보안 잠금이 아니야.</div>
      <div><b>선생님 연락처</b><br>앱에 적힌 선생님 이름·전화번호는 앱 파일에 공개로 들어 있어서 링크만 있으면 누구나 볼 수 있어. 그래서 본인 동의를 받은 번호나 교회 업무용 번호만 넣고, 학기마다 새로 확인해.</div>
      <p class="tiny muted">교회 데이터는 쌓아 두는 것이 아니라 잠시 맡았다가 흘려보내는 것이라는 마음으로 만들었어요. 문의: 사랑하는교회 청소년부 담당 교역자</p>
    </div>`;
  }

  /* ---------------- 시작 ---------------- */
  // 예전 캐릭터(동물 이모지, 픽셀 캐릭터) → 지금 MBTI 유형의 성경인물 그림으로 옮기기
  if (S.profile && !D.AVATARS.includes(S.profile.avatar)) {
    const f = S.profile.mbti && D.MBTI_FIGURES[S.profile.mbti];
    S.profile.avatar = f ? f.avatar : D.AVATARS[0]; save();
  }
  window.addEventListener('hashchange', () => { praisePlaying = false; const mr = document.getElementById('modal-root'); if (mr) mr.innerHTML = ''; if (route().name === 'qt' && qt && qt.step === 'done') { qt = null; } render(); });
  window.addEventListener('pageshow', e => { if (e.persisted && unlocked && route().name === 'read') render(); }); // 말씀읽기에서 뒤로 왔을 때 진도 새로 세기
  applySettings();
  render();
  if (S.timer) renderFocus(); // 카이로스 중에 앱을 다시 열면 집중 화면으로
  loadDaily(); // Jesus Calling
  loadSermonOverrides(); // 관리자가 고친 설교가 있으면 받아 와서 반영
  if (!storageOk) toast('저장 공간을 쓸 수 없어요. 시크릿 모드라면 일반 모드로 열어 주세요.');
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => {
      // 앱을 다시 열 때마다 새 버전 확인
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && reg) reg.update().catch(() => {}); });
    }).catch(() => {}));
    // 새 버전이 설치되면 한 번만 새로고침해서 바로 반영
    if (navigator.serviceWorker.controller) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; location.reload(); });
    }
  }
})();
