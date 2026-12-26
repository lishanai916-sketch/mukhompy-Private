/* 저장소: 먼저 이 기기(IndexedDB)에 저장하고, 가능하면 보는 사람만 읽을 수 있는
   계정 저장소(data/users/<id>/lists/...)에 올린다. 종류: ses(읽은 시간) ver(구절) rec(녹음) */
const Store = (() => {
  const KINDS = ['ses', 'ver', 'rec'];
  const CHUNK = 180000; // base64로 240KB, 문서 한도 256KB보다 작게
  const mem = new Map(); // id -> {id, kind, data, synced, dead}
  const blobs = new Map();
  let idb = null, cloud = null, uid = null, queue = Promise.resolve();
  const api = { status: 'local', onchange: () => {} };

  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const table = (name, mode) => idb.transaction(name, mode).objectStore(name);
  async function open() {
    const r = indexedDB.open('malsseum', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('audio'); };
    idb = await req(r);
  }
  // 저장이 디스크에 끝났는지(트랜잭션 완료)까지 기다린다
  function put(name, value, key) {
    if (!idb) return Promise.resolve(false);
    return new Promise(ok => {
      try {
        const tx = idb.transaction(name, 'readwrite');
        tx.oncomplete = () => ok(true); tx.onerror = tx.onabort = () => ok(false);
        key === undefined ? tx.objectStore(name).put(value) : tx.objectStore(name).put(value, key);
      } catch { ok(false); }
    });
  }
  async function drop(name, key) { try { if (idb) await req(table(name, 'readwrite').delete(key)); } catch {} }

  const col = kind => cloud.collection(`data/users/${uid}/lists/${kind}`);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function retry(fn) {
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) { if (i >= 3 || !['unavailable', 'resource_exhausted'].includes(e?.code)) throw e; await wait(800 * 2 ** i + Math.random() * 400); }
    }
  }
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function push(it) {
    const ref = col(it.kind).doc(it.id);
    if (it.dead) {
      await retry(() => ref.delete());
      for (let i = 0; i < (it.data.parts || 0); i++) await retry(() => ref.collection('parts').doc('p' + i).delete());
      mem.delete(it.id); await drop('items', it.id);
      return;
    }
    if (it.kind === 'rec') {
      const blob = await localBlob(it.id);
      if (!blob) return;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const parts = Math.ceil(bytes.length / CHUNK);
      for (let i = 0; i < parts; i++) {
        if (it.dead) { it.data = { ...it.data, parts: i }; return push(it); }
        await retry(() => ref.collection('parts').doc('p' + i).set({ b: b64(bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) }));
      }
      it.data = { ...it.data, parts };
    }
    if (it.dead) return push(it);
    const sent = it.data;
    await retry(() => ref.set(sent));
    if (it.dead || it.data !== sent) return push(it); // 올리는 사이 바뀌었으면 다시
    it.synced = true; await put('items', it);
  }
  function sync() {
    if (!cloud) return queue;
    return queue = queue.then(async () => {
      let failed = '';
      for (const it of [...mem.values()].filter(x => x.dead || !x.synced)) {
        try { await push(it); } catch (e) { failed = e?.code || 'error'; if (failed === 'revoked' || failed === 'not_granted') break; }
      }
      api.status = failed === 'quota_exceeded' ? 'full' : failed ? 'partial' : 'cloud';
      api.onchange();
    });
  }
  async function localBlob(id) {
    if (blobs.has(id)) return blobs.get(id);
    try {
      const r = idb && await req(table('audio').get(id));
      if (r) { const b = new Blob([r.buf], { type: r.type }); blobs.set(id, b); return b; }
    } catch {}
    return null;
  }

  api.init = async () => {
    try { await open(); for (const it of await req(table('items').getAll())) mem.set(it.id, it); } catch { idb = null; }
    connect();
  };
  async function connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      // 같은 브라우저를 다른 계정이 쓰면 앞사람의 기록을 섞지 않는다
      let owner = null; try { owner = localStorage.getItem('ms.uid'); } catch {}
      if (owner && owner !== id) {
        for (const k of [...mem.keys()]) { mem.delete(k); await drop('items', k); await drop('audio', k); }
        blobs.clear(); api.onchange();
      }
      try { localStorage.setItem('ms.uid', id); } catch {}
      cloud = db; uid = id;
      for (const kind of KINDS) col(kind).onSnapshot(snap => {
        const seen = new Set();
        for (const d of snap.docs) {
          seen.add(d.id);
          const cur = mem.get(d.id);
          if (cur && (cur.dead || !cur.synced)) continue;
          const it = { id: d.id, kind, data: d.data(), synced: true };
          mem.set(d.id, it); put('items', it);
        }
        if (!snap.metadata.fromCache) for (const it of [...mem.values()])
          if (it.kind === kind && it.synced && !it.dead && !seen.has(it.id)) { mem.delete(it.id); drop('items', it.id); drop('audio', it.id); }
        api.onchange();
      }, () => { api.status = 'partial'; api.onchange(); });
      sync(); loadMine();
    } catch {}
  }
  api.list = kind => [...mem.values()].filter(x => x.kind === kind && !x.dead).map(x => ({ id: x.id, synced: x.synced, ...x.data })).sort((a, b) => b.at - a.at);
  // 이 기기에 저장됐으면 true. false면 화면을 닫을 때 사라질 수 있다.
  api.add = async (kind, data, blob) => {
    const id = kind + '-' + data.at.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    const it = { id, kind, data, synced: false };
    mem.set(id, it);
    let ok = true;
    if (blob) { blobs.set(id, blob); ok = await put('audio', { buf: await blob.arrayBuffer(), type: blob.type }, id); }
    ok = await put('items', it) && ok;
    api.onchange(); sync();
    return { id, ok: ok || !!cloud };
  };
  api.edit = async (id, change) => {
    const it = mem.get(id); if (!it || it.dead) return;
    it.data = { ...it.data, ...change }; it.synced = false; await put('items', it);
    api.onchange(); sync();
  };
  api.remove = async id => {
    const it = mem.get(id); if (!it) return;
    it.dead = true; blobs.delete(id); drop('audio', id);
    if (it.synced || cloud) await put('items', it); else { mem.delete(id); await drop('items', id); }
    api.onchange(); sync();
  };
  api.blob = async id => {
    const have = await localBlob(id); if (have) return have;
    const it = mem.get(id); if (!it || !cloud || !it.data.parts) return null;
    const out = [];
    for (let i = 0; i < it.data.parts; i++) {
      const s = await retry(() => col('rec').doc(id).collection('parts').doc('p' + i).get());
      if (!s.exists) return null;
      out.push(unb64(s.data().b));
    }
    const b = new Blob(out, { type: it.data.mime }); blobs.set(id, b);
    put('audio', { buf: await b.arrayBuffer(), type: b.type }, id);
    return b;
  };
  /* 나만 보는 본문: 내 계정의 비공개 자리(data/users/<id>/lists/text)에만 있고 앱 파일에는 들어 있지 않다 */
  const docs = new Map();
  const textDoc = id => { if (!docs.has(id)) docs.set(id, retry(() => col('text').doc(id).get()).then(s => { if (!s.exists) throw new Error('none'); return s.data(); }).catch(e => { docs.delete(id); throw e; })); return docs.get(id); };
  api.mine = null; // 비공개 본문이 있으면 그 목차
  async function loadMine() { try { api.mine = await textDoc('index'); api.onmine?.(); } catch {} }
  api.mineBook = async b => {
    const s = (await textDoc('t' + api.mine.pyo[b])).k[b];
    return new Response(new Blob([unb64(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  };
  api.minePage = async (p, doc) => URL.createObjectURL(new Blob([unb64((await textDoc('m' + doc)).p[p])], { type: 'image/webp' }));
  api.retry = sync;
  return api;
})();
