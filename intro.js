// Intro: his name huge over silent extracts of his work. Sound = a heavy riser (WebAudio, only after a tap). Enter by button, swipe up or scroll.
(() => {
  const el = document.getElementById('intro'); if (!el) return;
  const DIR = innerWidth < 700 ? 'intro/s/' : 'intro/'; // phones decode 720p, wide screens 1080p
  // The opening shots, chosen by hand: they always play first, in this order. The rest follows in a different order every visit.
  const DEPART = ['copie-de-kcorp-campus-merch-2025_b', 'samyang-habanero-lime_b', 'kcorp-baseball-collection-2024_a', 'ds4-reveal', 'poppie_a', 'copie-de-poppie-short-film_b'];
  const BASE = ['copie-de-kcorp-jersey-worlds-2025', 'samyang-habanero-lime', 'copie-de-redbull-helydia-annonce-1', 'ds4-reveal', 'dcmj-x-lena-situation', 'showreel-2024', 'copie-de-poppie-short-film'];
  // never two extracts of the same film back to back
  const film = c => c.replace(/_[ab]$/, '');
  const melange = (l) => {
    const a = l.slice();
    for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
    for (let i = 1; i < a.length; i++) if (film(a[i]) === film(a[i - 1])) { const k = a.findIndex((x, m) => m > i && film(x) !== film(a[i - 1]) && film(x) !== film(a[i + 1] || '')); if (k > 0) [a[i], a[k]] = [a[k], a[i]]; }
    return a;
  };
  const suite = l => DEPART.concat(melange(l.filter(c => !DEPART.includes(c))));
  let CLIPS = suite(BASE);
  fetch('intro/list.json').then(r => r.json()).then(l => { if (Array.isArray(l) && l.length > 7 && n < DEPART.length) CLIPS = suite(l); }).catch(() => {});
  // two stacked players: the next extract starts under the current one and they cross-fade, picture and sound together
  const v0 = el.querySelector('video'), v1 = v0.cloneNode(); v0.after(v1);
  v0.loop = v1.loop = true;   // a slow network: the extract on screen goes round again until the next one is ready
  const vs = [v0, v1]; let cur = 0, n = 0, mode = 0, out = false;
  // 60 ms volume ramps on each cut, so the straight cuts of picture do not click in the sound
  const rampe = (v, de, a, fin) => { let i = 0; const t = setInterval(() => { v.volume = Math.max(0, Math.min(1, de + (a - de) * (++i / 4))); if (i >= 4) { clearInterval(t); fin && fin(); } }, 15); };
  const COUPE = 1; // seconds each extract plays before a straight cut to the next (no fade)
  // the name and the two words turn black when the picture behind them is bright (white on white would vanish); on every other picture they stay white
  const echant = document.createElement('canvas'); echant.width = 32; echant.height = 18;
  const ge = echant.getContext('2d', { willReadFrequently: true });
  let clair = false;
  const contraste = () => {
    const v = vs[cur]; if (!v.videoWidth || v.readyState < 2) return;
    try {
      ge.drawImage(v, 0, 0, 32, 18);
      const d = ge.getImageData(0, 5, 32, 8).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
      const l = sum / (d.length / 4);
      if (clair ? l < 120 : l > 160) { clair = !clair; el.classList.toggle('clair', clair); }
    } catch (e) {}
  };
  const ivContraste = setInterval(contraste, 90);
  const lance = (i) => { const v = vs[i]; v.src = `${DIR}${CLIPS[n++ % CLIPS.length]}.mp4`; v.currentTime = 0; return v.play().catch(() => {}); };
  // the next extract loads underneath and already runs there, silent and at half speed: it is what the glass drop shows
  const SOUS = .5;
  const glisser = v => { v.dataset.passe = ''; v.muted = true; v.src = `${DIR}${CLIPS[n % CLIPS.length]}.mp4`; v.load(); if (goutte) { v.playbackRate = v.defaultPlaybackRate = SOUS; v.play().catch(() => {}); } };
  const prochain = () => glisser(vs[1 - cur]);
  // every extract holds the screen one second, then a hard cut to the one underneath, which goes on from where it was
  let depuis = 0;
  const ivCoupe = setInterval(() => {
    const a = vs[cur], now = performance.now(); if (!a.duration || !depuis || document.hidden) return;
    if (now - depuis >= COUPE * 1000 && !a.dataset.passe) {
      a.dataset.passe = '1'; const b = vs[1 - cur]; n++;
      if (b.currentTime > .56) b.currentTime = 0;
      b.defaultPlaybackRate = b.playbackRate = 1; b.muted = mode !== 1; b.volume = 0;
      b.play().catch(() => {}).then(() => { b.style.opacity = 1; a.style.opacity = 0; depuis = performance.now(); rampe(b, 0, 1); rampe(a, a.volume, 0, () => a.pause());
        // only now that it is off screen does the old player fetch the next extract
        setTimeout(() => { if (!out) glisser(a); }, 120);
      });
      cur = 1 - cur; b.dataset.passe = '';
    }
  }, 30);
  // a clip that fails to load is skipped: point it at the next extract
  vs.forEach(v => v.addEventListener('error', () => { if (!v.getAttribute('src')) return; v.src = `${DIR}${CLIPS[n++ % CLIPS.length]}.mp4`; v.load(); if (v === vs[cur]) v.play().catch(() => {}); }));
  // a drop of glass under the hand, with the next shot inside (goutte.js)
  const enHaut = () => vs[0].style.opacity === '1' ? 0 : vs[1].style.opacity === '1' ? 1 : -1;
  const goutte = window.GOUTTE ? window.GOUTTE(el, () => { const k = enHaut(); return k < 0 ? [] : [vs[k], vs[1 - k]]; }) : null;
  const demarre = () => {
    lance(0).then(() => { vs[0].style.opacity = 1; depuis = performance.now(); el.dispatchEvent(new Event('parti')); });
    // the second buffer waits for the first clip to play
    vs[0].addEventListener('playing', prochain, { once: true });
  };
  document.body.classList.add('intro-on');

  // the extracts keep their own sound, with the heavy low Dunkirk-style bed very faint underneath
  // created on the first sound choice only, so its 500 KB is not fetched for visitors who stay silent
  let bed = null;
  const lit = () => { if (!bed) { bed = new Audio('riser.m4a'); bed.loop = true; } bed.currentTime = 0; bed.volume = .16; bed.play().catch(() => {}); };
  const NOMS = ['Sound', 'Sound on'];
  const son = el.querySelector('#introSon');
  son.addEventListener('click', (e) => {
    e.stopPropagation();
    mode = (mode + 1) % 2;
    vs.forEach(v => { v.muted = mode !== 1; v.volume = 1; });   // inside the tap, so a phone lets both players sound later on
    vs[1 - cur].muted = true;                                    // the one underneath stays silent until its cut
    if (mode === 1) { lit(); } else bed && bed.pause();
    son.classList.toggle('actif', mode > 0); son.setAttribute('aria-pressed', mode > 0);
    son.querySelector('.mono').textContent = NOMS[mode];
  });

  // a hidden tab or a locked phone must not keep sounding; it comes back with the tab
  document.addEventListener('visibilitychange', () => { if (!bed || el.hidden) return; if (document.hidden) bed.pause(); else if (mode === 1) bed.play().catch(() => {}); });

  // no question: it starts at once, silent (a browser only lets sound start from a tap: the Sound button does it)
  Promise.resolve().then(() => choisir(false));

  // first the question: sound on or not (the tap is also what lets the browser play sound); the title card starts after the answer
  let started = false;
  const choisir = (oui) => {
    if (started) return; started = true;
    mode = oui ? 1 : 0;
    vs.forEach(v => { v.muted = !oui; v.volume = 1; });
    son.classList.toggle('actif', oui); son.setAttribute('aria-pressed', !!oui); son.querySelector('.mono').textContent = NOMS[mode];
    if (oui) lit();
        demarre(); el.classList.add('in');
  };

  // leaving = the strip->list passage idiom: the picture closes into its foot line (still showing until nearly shut),
  // the name sinks away, the site opens behind with its own entrance (strip fades up, title rises, window opens)
  const enter = () => {
    if (out) return; out = true;
    const fondu = setInterval(() => { vs.forEach(x => x.volume = Math.max(0, x.volume - .06)); if (bed) bed.volume = Math.max(0, bed.volume - .02); if (Math.max(vs[0].volume, vs[1].volume) <= 0) { clearInterval(fondu); bed && bed.pause(); } }, 50);
    const DOUX = 'cubic-bezier(.65,0,.35,1)', SORTIE = 'cubic-bezier(.22,1,.36,1)', cadre = el.querySelector('.cadre');
    const mine = [];
    const a = (e, f, o) => { if (!e) return; const x = e.animate(f, Object.assign({ fill: 'both' }, o)); mine.push(x); return x; };
    // the picture closes onto the line the strip already draws: horizontal on a phone, the vertical playhead on a wide screen
    const ax = (document.querySelector('.axe') || { getBoundingClientRect: () => ({ left: innerWidth / 2, top: innerHeight / 2, width: 1, height: 1 }) }).getBoundingClientRect();
    const horiz = ax.height <= 3;
    const fin = horiz ? `inset(${Math.round(ax.top)}px 0 ${Math.max(0, Math.round(innerHeight - ax.top - 1))}px 0)` : `inset(0 ${Math.max(0, Math.round(innerWidth - ax.left - 1))}px 0 ${Math.round(ax.left)}px)`;
    const D = 1000;
    // the name is gone the moment you enter: no lingering over the site
    [el.querySelector('.verre')].forEach(e => { if (!e) return; e.style.transition = 'none'; e.style.opacity = 0; e.style.visibility = 'hidden'; });
    [el.querySelector('.role'), el.querySelector('#introSon'), el.querySelector('#introEntrer')].forEach(e => a(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }));
    a(cadre, [{ clipPath: 'inset(0 0 0 0)', backgroundColor: 'rgba(0,0,0,0)' }, { clipPath: fin, offset: .62, easing: DOUX }, { clipPath: fin, offset: .8 }, { clipPath: fin }], { duration: D });
    (goutte ? vs.concat(goutte.cv) : vs).forEach(x => a(x, [{ opacity: +getComputedStyle(x).opacity }, { opacity: +getComputedStyle(x).opacity, offset: .36 }, { opacity: 0, offset: .6 }, { opacity: 0 }], { duration: D }));
    a(el.querySelector('.voile'), [{ opacity: 1 }, { opacity: 0, offset: .6 }, { opacity: 0 }], { duration: D });
    a(cadre, [{ backgroundColor: 'rgb(0,0,0)' }, { backgroundColor: 'rgba(12,12,12,.4)', offset: .62 }, { backgroundColor: 'rgba(12,12,12,0)', offset: 1 }], { duration: D, composite: 'replace' });
    // the site's own entrance, same curves and timings as the passage
    const site = document.body;
    site.classList.remove('intro-on'); el.style.background = 'transparent';
    const fond = document.getElementById('bande'), titres = document.getElementById('titres'), fen = document.getElementById('fenetre');
    a(fond, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: D - 520 });
    ['.axe', '#lu', '#regle', '.tete'].forEach(q => document.querySelectorAll(q).forEach(e => a(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: D - 520 })));
    a(titres, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: D - 700, easing: SORTIE });
    a(fen, [{ opacity: 1, transform: 'translateX(-50%) scaleY(0)' }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)' }], { duration: 700, delay: D - 860, easing: SORTIE });
    setTimeout(() => { el.hidden = true; vs.forEach(x => { x.pause(); x.removeAttribute('src'); x.load(); }); bed && bed.pause(); mine.forEach(x => x.cancel()); clearInterval(ivContraste); clearInterval(ivCoupe); goutte && goutte.stop(); }, D + 100);
  };
  el.querySelector('#introEntrer').addEventListener('click', (e) => { e.stopPropagation(); enter(); });
  // a tap anywhere enters
  el.addEventListener('click', () => { if (started) enter(); });
  addEventListener('keydown', e => {
    if (el.hidden) return;
    if (!started) return;
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('button, a')) { e.preventDefault(); enter(); }
  });
  let y0 = null;
  el.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchmove', e => { if (y0 !== null && y0 - e.touches[0].clientY > 60) enter(); }, { passive: true });
  el.addEventListener('wheel', e => { if (e.deltaY > 20) enter(); }, { passive: true });
})();
