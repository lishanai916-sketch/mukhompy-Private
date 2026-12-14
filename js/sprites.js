/* 묵상홈피 성경인물 픽셀 캐릭터 (16x16, 묵상홈피 자체 제작)
 * 기본 몸 + 머리 모양 + 수염 + 옷 + 소품을 겹쳐 그립니다.
 * window.MH_SPRITES.svg(key, size) → <svg> 문자열, .has(key)
 */
window.MH_SPRITES = (function () {
  // 기본 몸. K 테두리, S 피부, E 눈, C 볼, M 입, R 옷, A 옷 2(띠), F 신발
  const BASE = [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KSSSSSSK....',
    '...KSSSSSSSSK...',
    '...KSSSSSSSSK...',
    '...KSESSSSESK...',
    '...KSCSSSSCSK...',
    '...KSSSMMSSSK...',
    '....KKSSSSKK....',
    '...KRRRRRRRRK...',
    '..KRRRRRRRRRRK..',
    '..KSRRRAARRRSK..',
    '...KRRRRRRRRK...',
    '...KRRRRRRRRK...',
    '....KFFKKFFK....'
  ];
  // 겹쳐 그리는 조각 ('.' = 그대로 둠)
  const PART = {
    short: [ // 짧은 머리
      '................', '.....KKKKKK.....', '....KHHHHHHK....', '...KHHHHHHHHK...', '...KHHSSSSHHK...', '...KHSSSSSSHK...'
    ],
    long: [ // 긴 머리
      '................', '.....KKKKKK.....', '....KHHHHHHK....', '...KHHHHHHHHK...', '..KHHHSSSSHHHK..', '..KHHSSSSSSHHK..',
      '..KHKSESSESKHK..', '..KHKSCSSCSKHK..', '..KHKSSMMSSKHK..', '..KHHKSSSSKHHK..'
    ],
    curly: [ // 곱슬머리
      '................', '....K.KK.KK.....', '...KHKHHKHHK....', '..KHHHHHHHHHK...', '..KHHHSSSSHHHK..', '...KHSSSSSSHK...'
    ],
    bald: [ // 이마가 넓은 머리
      '................', '................', '.....KKKKKK.....', '....KSSSSSSK....', '...KHSSSSSSHK...', '...KHSSSSSSHK...'
    ],
    scarf: [ // 머릿수건 (W)
      '................', '.....KKKKKK.....', '....KWWWWWWK....', '...KWWWWWWWWK...', '..KWWWSSSSWWWK..', '..KWWSSSSSSWWK..',
      '..KWKSESSESKWK..', '..KWKSCSSCSKWK..', '..KWKSSMMSSKWK..', '..KWWKSSSSKWWK..'
    ],
    turban: [ // 터번 (W)
      '................', '....KKKKKKKK....', '...KWWWWWWWWK...', '..KWWBWWWWWWWK..', '..KWWWWWWWWWWK..', '...KKSSSSSSKK...'
    ],
    crown: [ // 왕관 (Y)
      '....K.K..K.K....', '....KYKKKKYK....', '....KYYYYYYK....', '...KHHHHHHHHK...', '...KHHSSSSHHK...', '...KHSSSSSSHK...'
    ],
    helmet: [ // 투구 (G)
      '.......K........', '......KBK.......', '.....KGGGK......', '....KGGGGGGK....', '...KGGGGGGGGK...', '...KGKSSSSKGK...'
    ],
    band: [ // 머리띠 (B) + 긴 머리
      '................', '.....KKKKKK.....', '....KHHHHHHK....', '...KBBBBBBBBK...', '..KHHHSSSSHHHK..', '..KHHSSSSSSHHK..',
      '..KHKSESSESKHK..', '..KHKSCSSCSKHK..', '..KHKSSMMSSKHK..', '..KHHKSSSSKHHK..'
    ],
    beard: [ // 수염 (D)
      '................', '................', '................', '................', '................', '................',
      '................', '...KDCSSSSCDK...', '...KDDDMMDDDK...', '....KDDDDDDK....', '.....KDDDDK.....'
    ],
    longbeard: [ // 긴 흰 수염 (D)
      '................', '................', '................', '................', '................', '................',
      '................', '...KDCSSSSCDK...', '...KDDDMMDDDK...', '...KDDDDDDDDK...', '...KDDDDDDDDK...', '....KDDDDDDK....', '.....KDDDDK.....'
    ],
    stripes: [ // 채색옷 (요셉)
      '................', '................', '................', '................', '................', '................',
      '................', '................', '................', '................', '...KPPPPPPPPK...', '..KQQQQQQQQQQK..',
      '..KSRRRAARRRSK..', '...KPPPPPPPPK...', '...KQQQQQQQQK...'
    ],
    apron: [ // 앞치마 (마르다)
      '................', '................', '................', '................', '................', '................',
      '................', '................', '................', '................', '................', '.....KWWWWK.....',
      '..KSRKWWWWKRSK..', '....KWWWWWWK....', '....KWWWWWWK....'
    ],
    // 소품 (오른쪽 손 근처)
    staff: [
      '..............KK', '.............K.K', '..............NK', '..............N.', '..............N.', '..............N.',
      '..............N.', '..............N.', '..............N.', '..............N.', '..............N.', '..............N.',
      '.............SN.', '..............N.', '..............N.', '..............N.'
    ],
    harp: [
      '', '', '', '', '', '', '', '', '', '.............KK.', '............KYYK', '............Y.lY', '............Yl.Y', '............KYYK'
    ],
    fish: [
      '', '', '', '', '', '', '', '', '', '', '............KKK.', '...........KOOOK', '...........KOEOO', '............KKK.'
    ],
    scroll: [
      '', '', '', '', '', '', '', '', '', '', '............KKKK', '............KllK', '............KlLK', '............KllK', '............KKKK'
    ],
    tambourine: [
      '', '', '', '', '', '', '', '', '', '............KKKK', '...........KYOOYK', '...........KOOOOK', '...........KYOOYK', '............KKKK'
    ],
    horn: [
      '', '', '', '', '', '', '', '', '', '..............KK', '.............KYK', '............KYK.', '...........KYYK.', '...........KKK..'
    ],
    bricks: [
      '', '', '', '', '', '', '', '', '', '', '............KKKK', '............KOOK', '............KKKK', '............KOOK', '............KKKK'
    ],
    bread: [
      '', '', '', '', '', '', '', '', '', '', '', '............KKKK', '...........KYOYOK', '...........KNNNNK', '............KKKK'
    ],
    heart: [
      '', '', '', '', '', '', '', '', '', '............K.K.', '...........KOKOK', '...........KOOOK', '............KOK.', '.............K..'
    ],
    wheat: [
      '', '', '', '', '', '', '', '', '.............Y.Y', '............Y.YY', '.............YY.', '.............N..', '.............N..', '.............N..'
    ],
    lamp: [
      '', '', '', '', '', '', '', '', '', '..............O.', '.............OY.', '............KKKK', '...........KNNNNK', '............KKK.'
    ],
    hammer: [
      '', '', '', '', '', '', '', '', '', '............KKKK', '............KGGK', '.............N..', '.............N..', '.............N..'
    ],
    dove: [
      '', '', '', '', '', '', '', '', '............KK..', '...........KllK..', '..........KllllKK', '...........KllK..', '............KK..'
    ],
    tablets: [
      '', '', '', '', '', '', '', '', '', '...........KKKKK', '...........KlKlK', '...........KlKlK', '...........KlKlK', '...........KKKKK'
    ]
  };
  const SKIN = { a: '#f6d2b0', b: '#e8b98f', c: '#c99368' };
  const K = '#3b2b2b';
  // 인물별 모습
  const FIG = {
    daniel:   { hair: 'turban', skin: 'b', H: '#3a2a1e', W: '#4a7fc1', B: '#f2c94c', R: '#8e5bb5', A: '#f2c94c', item: 'lamp', O: '#ffcf4a', N: '#9b6b3c', Y: '#fff1a8' },
    ruth:     { hair: 'scarf', skin: 'a', H: '#5a3a24', W: '#e9d8b4', R: '#6aa86b', A: '#c79a5a', item: 'wheat', Y: '#f2c14e', N: '#9b7a3c' },
    samuel:   { hair: 'short', skin: 'a', H: '#6b4426', R: '#f4f1e6', A: '#7aa3d8', item: 'lamp', O: '#ffcf4a', N: '#a77745', Y: '#fff1a8' },
    joseph:   { hair: 'short', skin: 'b', H: '#2e2018', R: '#e0584f', A: '#f2c94c', P: '#4fa3d9', Q: '#f2c94c', item: 'none' },
    noah:     { hair: 'bald', skin: 'b', H: '#e6e6e6', D: '#f1f1f1', beard: 'longbeard', R: '#9b6b3c', A: '#5c3d22', item: 'hammer', G: '#9aa3ad', N: '#7a5530' },
    david:    { hair: 'curly', skin: 'a', H: '#b0532c', R: '#d9c08f', A: '#8a5a32', item: 'harp', Y: '#f2c14e', l: '#fff6cf' },
    john:     { hair: 'long', skin: 'a', H: '#6b4426', R: '#8ec5e8', A: '#f4f1e6', item: 'dove', l: '#ffffff' },
    solomon:  { hair: 'crown', skin: 'b', H: '#2e2018', Y: '#f2c14e', D: '#2e2018', beard: 'beard', R: '#8e3b8f', A: '#f2c94c', item: 'scroll', l: '#fff3d1', L: '#b08a5a' },
    joshua:   { hair: 'helmet', skin: 'b', H: '#3a2a1e', G: '#b8c2cc', B: '#e0584f', R: '#c8463d', A: '#8a99a8', item: 'horn', Y: '#f2c14e' },
    miriam:   { hair: 'band', skin: 'b', H: '#2e2018', B: '#f08fb0', R: '#f3a9c1', A: '#f2c94c', item: 'tambourine', Y: '#f2c14e', O: '#e0584f' },
    peter:    { hair: 'band', skin: 'c', H: '#4a3020', B: '#f4f1e6', D: '#4a3020', beard: 'beard', R: '#3f9c9b', A: '#8a5a32', item: 'fish', O: '#8fc7e8', E: '#3b2b2b' },
    paul:     { hair: 'bald', skin: 'b', H: '#2e2018', D: '#2e2018', beard: 'beard', R: '#a8553a', A: '#e6c27a', item: 'scroll', l: '#fff3d1', L: '#b08a5a' },
    nehemiah: { hair: 'turban', skin: 'c', H: '#2e2018', W: '#f0a24a', B: '#e0584f', R: '#d9822b', A: '#6b4426', item: 'bricks', O: '#c8673d' },
    martha:   { hair: 'scarf', skin: 'a', H: '#5a3a24', W: '#c86a8a', R: '#7a6bbd', A: '#f4f1e6', apron: true, item: 'bread', Y: '#e8b25a', O: '#c97f36', N: '#9b6b3c' },
    barnabas: { hair: 'short', skin: 'c', H: '#4a3020', D: '#4a3020', beard: 'beard', R: '#7fa65a', A: '#f2c94c', item: 'heart', O: '#f06b7a' },
    moses:    { hair: 'long', skin: 'b', H: '#e9e9e9', D: '#f4f4f4', beard: 'longbeard', R: '#c8463d', A: '#f2c94c', item: 'staff', N: '#8a5a32' }
  };
  const cache = {};
  function grid(key) {
    if (cache[key]) return cache[key];
    const f = FIG[key];
    const g = BASE.map(r => r.split(''));
    const lay = p => p && p.forEach((row, y) => row.split('').forEach((ch, x) => { if (ch !== '.' && g[y]) g[y][x] = ch; }));
    lay(PART[f.hair]);
    if (f.beard) lay(PART[f.beard]);
    if (key === 'joseph') lay(PART.stripes);
    if (f.apron) lay(PART.apron);
    if (f.item && PART[f.item]) lay(PART[f.item]);
    const pal = Object.assign({ K, S: SKIN[f.skin || 'a'], E: '#2b2020', C: '#f2a0a0', M: '#b5525a', F: '#6b4426' }, f);
    let rects = '';
    g.forEach((row, y) => row.forEach((ch, x) => {
      const c = pal[ch];
      if (ch !== '.' && typeof c === 'string' && c[0] === '#') rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
    }));
    return (cache[key] = rects);
  }
  function svg(key, size, extra) {
    if (!FIG[key]) return '';
    const s = size || 48;
    return `<svg class="px-char" width="${s}" height="${s}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" ${extra || ''}>${grid(key)}</svg>`;
  }
  // 다른 SVG 안에 넣을 때 쓰는 <g>
  function g(key, x, y, size) {
    if (!FIG[key]) return '';
    return `<g transform="translate(${x} ${y}) scale(${size / 16})" shape-rendering="crispEdges">${grid(key)}</g>`;
  }
  return { svg, g, has: k => !!FIG[k], keys: Object.keys(FIG) };
})();
