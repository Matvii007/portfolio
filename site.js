// No libraries. Three jobs: play only the film nearest the middle of the screen, paint its section
// with the colour at the edge of the frame on screen, open the full film with sound.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const base = document.currentScript.src.replace(/site\.js.*$/, '');
  const works = $$('.w[data-film]'), small = matchMedia('(max-width:820px)').matches;
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const save = navigator.connection && navigator.connection.saveData;
  let held = calm.matches || save;

  // ── ground ──
  const W = 32, H = 18, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const lum = c => { const f = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const mode = px => { // most common colour of the edge and how much of the edge it covers
    const m = new Map(); let best = null;
    for (const p of px) { const k = (p[0] >> 3) + ',' + (p[1] >> 3) + ',' + (p[2] >> 3), e = m.get(k) || { n: 0, s: [0, 0, 0] }; e.n++; for (let i = 0; i < 3; i++) e.s[i] += p[i]; m.set(k, e); if (!best || e.n > best.n) best = e; }
    return { c: best.s.map(v => Math.round(v / best.n)), k: best.n / px.length };
  };
  const mean = px => [0, 1, 2].map(i => Math.round(px.reduce((a, p) => a + p[i], 0) / px.length));
  const rgb = c => `rgb(${c.join(',')})`;
  function paint(w, src) {
    if (w.dataset.ground === 'fixed') return;
    let d; try { cx.drawImage(src, 0, 0, W, H); d = cx.getImageData(0, 0, W, H).data; } catch { return; }
    const at = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const top = [], bot = [], side = [];
    for (let x = 0; x < W; x++) { top.push(at(x, 0)); bot.push(at(x, H - 1)); }
    for (let y = 0; y < H; y++) side.push(at(0, y), at(W - 1, y));
    let c;
    if (w.dataset.ground === 'sky') c = mean(top);
    else if (w.classList.contains('grad')) { c = mode(top).c; w.style.setProperty('--g2', rgb(mode(bot).c)); }
    else { const m = mode([...top, ...bot, ...side]); if (m.k < .3) return; c = m.c; }
    w.style.setProperty('--g', rgb(c));
    const l = lum(c), dark = w.dataset.ink;
    w.style.setProperty('--ink', l > .2 ? dark : '#fff');
    if (w === near) tint(w);
  }

  // ── loops ──
  const vid = w => $('.film video', w);
  let near = null;
  works.forEach(w => {
    const v = vid(w), tick = () => { paint(w, v); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick); else v.addEventListener('timeupdate', () => paint(w, v));
  });
  const load = v => { if (!v.src) v.src = `${base}loops/${v.dataset.loop}${small ? '-m' : ''}.mp4`; };
  const ask = $('.ask'), end = $('.end');
  function tint(w) { // the contact button takes the inks of the section under it
    const s = getComputedStyle(w); ask.style.setProperty('--ask', s.getPropertyValue('--ink')); ask.style.setProperty('--ask-t', s.getPropertyValue('--g'));
  }
  function look() {
    const mid = innerHeight / 2; let best = null, bd = 1e9, under = null;
    const line = 40;
    for (const w of works) {
      const r = vid(w).getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mid), s = w.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && d < bd) { bd = d; best = w; }
      if (s.top <= line && s.bottom > line) under = w;
    }
    near = under; if (under) tint(under); else { ask.style.removeProperty('--ask'); ask.style.removeProperty('--ask-t'); }
    ask.hidden = end.getBoundingClientRect().top < innerHeight * .6;
    for (const w of works) {
      const v = vid(w), on = w === best && !held && !document.hidden && !dlg.open;
      if (on) { load(v); if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause();
    }
    const i = works.indexOf(best); if (!held && works[i + 1]) load(vid(works[i + 1]));
  }
  function lines() { for (const w of works) if (w.classList.contains('grad')) { const f = $('.film', w); w.style.setProperty('--ft', f.offsetTop + 'px'); w.style.setProperty('--fb', f.offsetTop + f.offsetHeight + 'px'); } }
  let q = 0; const soon = () => { if (!q) q = requestAnimationFrame(() => { q = 0; look(); }); };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', () => { lines(); soon(); }); document.addEventListener('visibilitychange', soon);
  const holds = $$('.hold');
  const showHold = () => holds.forEach(b => { b.setAttribute('aria-pressed', held); b.setAttribute('aria-label', held ? 'Play previews' : 'Pause previews'); });
  holds.forEach(b => b.addEventListener('click', () => { held = !held; showHold(); look(); }));
  calm.addEventListener('change', e => { if (e.matches) { held = true; showHold(); look(); } });

  // ── copy the address, for a visitor without a mail app ──
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(b.dataset.copy); }
    catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    b.textContent = ok ? 'Copied' : 'Select and copy'; b.setAttribute('aria-live', 'polite'); setTimeout(() => { b.textContent = 'Copy address'; }, 2500);
    try { window.umami && umami.track('contact', { to: 'copy' }); } catch {}
  }));

  // ── player ──
  const dlg = $('dialog'), pv = $('video', dlg), more = $('.more', dlg);
  const name = w => w.dataset.name;
  const list = works.map(w => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = name(w); b.addEventListener('click', () => open(w)); li.append(b); more.append(li); return b; });
  const count = (n, d) => { try { window.umami && umami.track(n, d); } catch {} };
  let cur = null, back = null;
  function open(w) {
    cur = w; if (!dlg.open) { back = document.activeElement; dlg.showModal(); document.body.classList.add('locked'); }
    dlg.style.setProperty('--g', w.dataset.room); dlg.style.setProperty('--ink', w.dataset.roomInk);
    $('.t', dlg).textContent = name(w);
    list.forEach((b, i) => b.setAttribute('aria-current', works[i] === w));
    pv.poster = vid(w).poster; pv.src = `${base}video/${w.dataset.film}-${small || save ? 720 : 1080}.mp4`;
    pv.setAttribute('aria-label', name(w) + ', full film with sound');
    look(); pv.play().catch(() => {}); pv.focus({ preventScroll: true });
    if (small) { // a phone shows the film full screen, sideways where the system allows it
      if (pv.requestFullscreen) pv.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
      else if (pv.webkitEnterFullscreen) pv.addEventListener('loadedmetadata', () => { try { pv.webkitEnterFullscreen(); } catch {} }, { once: true });
    }
    count('play', { film: w.dataset.film });
  }
  pv.addEventListener('ended', () => cur && count('finish', { film: cur.dataset.film }));
  dlg.addEventListener('close', () => { pv.pause(); pv.removeAttribute('src'); pv.load(); document.body.classList.remove('locked'); if (back) back.focus({ preventScroll: true }); look(); });
  $('.x', dlg).addEventListener('click', () => dlg.close());
  works.forEach(w => $$('.play,.film', w).forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(w); })));

  showHold(); lines(); look(); if (document.fonts) document.fonts.ready.then(lines);
})();
