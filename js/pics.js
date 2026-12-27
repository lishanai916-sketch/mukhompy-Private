/* 그림 구조대: 광고·콘텐츠 차단 같은 설정 때문에 아이폰 사파리나 홈 화면 앱에서 <img>와 배경 그림만 막히는 일이 있다.
   파일 자체는 받아지므로, 그림이 막히면 파일을 직접 받아 캔버스(캐릭터)나 화면 속 SVG(새해 풍경)로 그린다.
   그림이 잘 뜨는 기기에서는 아무 일도 하지 않는다. */
(function () {
  'use strict';
  const cache = {};
  const bitmap = src => cache[src] || (cache[src] = fetch(src)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => createImageBitmap(b))
    .catch(x => { cache[src] = null; throw x; }));
  function canvasOf(bm, cls) {
    const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; cv.className = cls || '';
    cv.getContext('2d').drawImage(bm, 0, 0); return cv;
  }

  /* 캐릭터 그림 */
  function rescueChar(im) {
    const src = im.src;
    bitmap(src).then(bm => {
      if (!im.isConnected || im.src !== src) return;
      const cv = canvasOf(bm, im.className), w = im.getAttribute('width'), h = im.getAttribute('height');
      if (im.dataset.k) { cv.dataset.k = im.dataset.k; cv.dataset.w = w || ''; }
      if (w && !im.closest('.avatar-box')) { cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
      cv.setAttribute('aria-hidden', 'true'); im.replaceWith(cv);
    }).catch(() => { const s = document.createElement('span'); s.textContent = '🙂'; im.replaceWith(s); });
  }

  /* SVG 안의 캐릭터: 작은 네모로 옮겨 그린다 */
  function rescueSvg(im) {
    const N = 64, NS = 'http://www.w3.org/2000/svg';
    bitmap(im.getAttribute('href')).then(bm => {
      if (!im.isConnected) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = N;
      const g = cv.getContext('2d'), f = Math.min(N / bm.width, N / bm.height), w = bm.width * f, h = bm.height * f;
      g.drawImage(bm, (N - w) / 2, (N - h) / 2, w, h);
      const d = g.getImageData(0, 0, N, N).data, q = v => Math.min(255, Math.round(v / 24) * 24), paths = {};
      const color = i => d[i + 3] < 128 ? '' : `rgb(${q(d[i])},${q(d[i + 1])},${q(d[i + 2])})`;
      for (let y = 0; y < N; y++) for (let x = 0; x < N;) {
        const c = color((y * N + x) * 4); let n = 1;
        while (x + n < N && color((y * N + x + n) * 4) === c) n++;
        if (c) paths[c] = (paths[c] || '') + `M${x} ${y}h${n}v1h-${n}z`;
        x += n;
      }
      const s = document.createElementNS(NS, 'svg');
      ['x', 'y', 'width', 'height'].forEach(k => s.setAttribute(k, im.getAttribute(k)));
      s.setAttribute('viewBox', `0 0 ${N} ${N}`); s.setAttribute('shape-rendering', 'crispEdges');
      Object.keys(paths).forEach(c => { const e = document.createElementNS(NS, 'path'); e.setAttribute('fill', c); e.setAttribute('d', paths[c]); s.append(e); });
      im.replaceWith(s);
    }).catch(() => {});
  }
  document.addEventListener('error', e => {
    const im = e.target;
    if (im instanceof HTMLImageElement && im.classList.contains('char-img')) rescueChar(im);
    else if (im instanceof SVGImageElement && im.dataset.k) rescueSvg(im);
  }, true);

  /* 새해 풍경 (css의 --scene) */
  const root = document.documentElement; let shown = '';
  function scene() {
    const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(root).getPropertyValue('--scene'));
    const src = m ? new URL(m[1].replace(/^\.\.\//, '/'), location.origin).href : '';
    if (src === shown) return;
    shown = src;
    document.querySelectorAll('.scene-svg').forEach(x => x.remove());
    if (!src) return;
    const t = new Image();
    t.onerror = () => fetch(src).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(x => {
      const svg = new DOMParser().parseFromString(x, 'image/svg+xml').documentElement;
      if (shown !== src || svg.nodeName !== 'svg') return;
      const box = document.createElement('div'); box.className = 'scene-svg'; box.setAttribute('aria-hidden', 'true');
      box.append(document.importNode(svg, true)); document.body.prepend(box);
    }).catch(() => { shown = ''; });
    t.src = src;
  }
  new MutationObserver(scene).observe(root, { attributes: true, attributeFilter: ['data-lit', 'data-theme', 'data-season'] });
  const dark = matchMedia('(prefers-color-scheme: dark)');
  if (dark.addEventListener) dark.addEventListener('change', scene);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scene); else scene();
  window.MH_PICS = { bitmap, canvasOf };
})();
