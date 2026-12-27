/* 관리자 화면의 '말씀읽기 본문 넣기': 본문 텍스트 파일(한 줄에 "창1:1 본문")을 읽어 말씀읽기 형식으로 바꾼다.
   파일은 관리자의 기기 안에서만 풀고, 올리기를 눌러야 서버(api/bible.js)로 간다. */
(function (g) {
  'use strict';
  const CH = [50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31, 12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4, 28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5, 3, 5, 1, 1, 1, 22];
  function decode(buf) { // UTF-8이 아니면 예전 한글 파일(EUC-KR)로 읽는다
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('euc-kr').decode(buf); }
  }
  /* { books: { 1: [[장, 절, 본문, 0, 소제목, 각주]] }, verses, problems: [] } */
  function parse(text) {
    const names = [], books = {}, problems = []; let verses = 0, skipped = 0;
    for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const m = /^\s*([가-힣]+)\s*(\d+)\s*[:장]\s*(\d+)절?\s*(.*)$/.exec(line);
      if (!m) { skipped++; continue; }
      if (names[names.length - 1] !== m[1]) names.push(m[1]);
      let t = m[4].trim(), h = '', n = '', x;
      if ((x = /^<([^>]*)>\s*(.*)$/.exec(t))) { h = x[1].split(';')[0].trim(); t = x[2]; }
      if ((x = /\s*\(([a-n])\. (.*)\)\s*$/.exec(t))) { n = x[1] + '. ' + x[2]; t = t.slice(0, x.index); }
      const r = [Number(m[2]), Number(m[3]), t.trim(), 0, h, n];
      while (r.length > 3 && !r[r.length - 1]) r.pop();
      (books[names.length] = books[names.length] || []).push(r); verses++;
    }
    if (names.length !== 66) problems.push(`책이 66권이어야 하는데 ${names.length}권으로 읽혔어요.`);
    else CH.forEach((n, i) => { const c = new Set(books[i + 1].map(r => r[0])); if (c.size !== n || !c.has(n)) problems.push(`${names[i]}: ${n}장이어야 하는데 ${c.size}장으로 읽혔어요.`); });
    if (skipped > 20) problems.push(`읽지 못한 줄이 ${skipped}개 있어요.`);
    return { books, verses, skipped, problems };
  }
  const api = { decode, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.MH_BIBLE_FILE = api;
})(typeof window !== 'undefined' ? window : globalThis);
