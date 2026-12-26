/* =====================================================================
 * 교회력 절기 — 날짜에 따라 홈피 색과 미니룸 꾸밈이 자동으로 바뀜
 * ---------------------------------------------------------------------
 * 켜고 끄기: js/church.js 의 season 값
 *   'auto' = 날짜에 맞는 절기로 자동 (기본)
 *   'off'  = 원래 하늘색 미니홈피
 *   'advent', 'christmas' 같은 id = 그 절기로 고정 (시연용)
 * 색·의미는 청소년부 교회력 표를 그대로 옮겼어요.
 * ===================================================================== */
window.MH_SEASONS = (function () {
  const LIST = {
    kingdom:   { name: '왕국주일', cycle: '연중 시기', color: '흰색', lit: 'white', ico: '👑', when: '대림절 직전 주일', meaning: '그리스도 왕, 하나님 나라 완성' },
    advent:    { name: '대림절', cycle: '빛의 주기', color: '보라(청색)', lit: 'purple', ico: '🕯️', when: '성탄 전 4주', meaning: '교회력의 시작. 성탄과 재림을 기다리며 회개로 준비' },
    christmas: { name: '성탄절', cycle: '빛의 주기', color: '흰색·금색', lit: 'christmas', ico: '🎄', when: '12/25~', meaning: '성육신, 임마누엘, 어둠에 오신 빛' },
    epiphany:  { name: '주현절', cycle: '빛의 주기', color: '흰색', lit: 'white', ico: '⭐', when: '1/6', meaning: '그리스도가 이방인에게 나타나심 (동방박사, 세례, 가나)' },
    afterEpiphany: { name: '주현절 후', cycle: '빛의 주기', color: '녹색', lit: 'green', ico: '🌿', when: '~재의 수요일', meaning: '나타나신 주님 안에서의 성장' },
    lent:      { name: '사순절', cycle: '생명의 주기', color: '보라', lit: 'purple', ico: '✝️', when: '재의 수요일부터 40일', meaning: '회개, 금식, 고난 동참, 세례 준비' },
    holyWeek:  { name: '고난주간', cycle: '생명의 주기', color: '보라·붉은색', lit: 'passion', ico: '🌿', when: '종려주일~성토요일', meaning: '입성, 성만찬, 십자가, 무덤' },
    goodFriday:{ name: '성금요일', cycle: '생명의 주기', color: '검정', lit: 'black', ico: '✝️', when: '부활 전 금요일', meaning: '죽음과 애도. 십자가' },
    easter:    { name: '부활절', cycle: '생명의 주기', color: '흰색·금색', lit: 'gold', ico: '🌅', when: '50일간 (승천일 포함)', meaning: '교회력의 중심. 죽음을 이긴 승리와 새 창조' },
    pentecost: { name: '성령강림절', cycle: '생명의 주기', color: '붉은색', lit: 'red', ico: '🔥', when: '부활 후 50일째', meaning: '성령의 불, 교회의 탄생, 선교의 시작' },
    trinity:   { name: '삼위일체 주일', cycle: '연중 시기', color: '흰색', lit: 'white', ico: '🔺', when: '성령강림절 다음 주일', meaning: '삼위일체 하나님 고백' },
    ordinary:  { name: '성령강림절 후', cycle: '연중 시기', color: '녹색', lit: 'green', ico: '🌱', when: '가장 긴 기간', meaning: '교회의 성장과 제자의 삶' }
  };
  const DAY = 86400000;
  const mk = (y, m, d) => new Date(y, m - 1, d);
  const add = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  // 부활절 날짜 (그레고리력 계산법)
  function easterOf(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return mk(y, mo, da);
  }
  // 대림절 첫 주일: 12/25 이전 네 번째 주일
  function adventStart(y) { const x = mk(y, 12, 25); const back = x.getDay() === 0 ? 7 : x.getDay(); return add(x, -back - 21); }
  function dayOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  function idFor(date) {
    const t = dayOnly(date), y = t.getFullYear();
    const adv = adventStart(y);
    if (t >= mk(y, 12, 25)) return 'christmas';
    if (t >= adv) return 'advent';
    if (t >= add(adv, -7)) return 'kingdom';
    if (t < mk(y, 1, 6)) return 'christmas';
    const ep = mk(y, 1, 6); const baptism = add(ep, 7 - ep.getDay()); // 주현절 ~ 주님 세례 주일(흰색)
    if (t <= baptism) return 'epiphany';
    const e = easterOf(y);
    if (t < add(e, -46)) return 'afterEpiphany';
    if (t < add(e, -7)) return 'lent';
    if (+t === +add(e, -2)) return 'goodFriday';
    if (t < e) return 'holyWeek';
    if (t < add(e, 49)) return 'easter';
    if (t < add(e, 56)) return 'pentecost';
    if (t < add(e, 63)) return 'trinity';
    return 'ordinary';
  }
  // 대림절 몇 주째인지 (켜진 대림초 수, 1~4)
  function adventWeek(date) {
    const t = dayOnly(date), adv = adventStart(t.getFullYear());
    return Math.min(4, Math.floor((t - adv) / DAY / 7) + 1);
  }
  function current(setting, date) {
    const d = date || new Date();
    if (!setting || setting === 'off') return null;
    const id = setting === 'auto' ? idFor(d) : (LIST[setting] ? setting : idFor(d));
    return Object.assign({ id, adventWeek: id === 'advent' ? adventWeek(d) : 0 }, LIST[id]);
  }
  // 새해 테마: 기간 안이면 { look, year, dday }, 아니면 null (js/church.js 의 newYear)
  const LOOKS = ['sunrise', 'snow'];
  function newYear(cfg, force, date) {
    const t = dayOnly(date || new Date()), c = cfg || {};
    const look = LOOKS.includes(force) ? force : c.look;
    if (!LOOKS.includes(look)) return null;
    const md = `${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const inside = c.from <= c.to ? md >= c.from && md <= c.to : md >= c.from || md <= c.to;
    if (!inside && look !== force) return null;
    const year = t.getMonth() >= 6 ? t.getFullYear() + 1 : t.getFullYear();
    return { look, year, dday: Math.max(0, Math.round((mk(year, 1, 1) - t) / DAY)) };
  }
  return { LIST, idFor, current, newYear, easterOf, adventStart };
})();
