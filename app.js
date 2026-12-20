(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = function (tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  };
  // a div/a that acts on click is a button for the keyboard and screen readers (Enter/Space click it, see keydown)
  const bouton = (e, nom) => { e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', nom); return e; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const damp = (k, dt) => 1 - Math.exp(-k * dt);
  const pad = n => String(n).padStart(2, '0');
  const EXT = document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"') ? '.mp4' : '.webm';
  const IPS = 24;
  const tc = function (t) {
    const f = Math.max(0, Math.floor(t * IPS)), s = Math.floor(f / IPS);
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % IPS)}`;
  };
  const tactile = matchMedia('(hover: none)').matches;
  // French for a French browser, English for everyone else
  const EN = !/^fr\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || 'fr');
  // the texts built by the script follow the language the visitor picked (langue, below), Korean falling back to English
  const T = (fr, en, ko) => langue === 'fr' ? fr : langue === 'ko' ? (ko || en) : en;
  // Korean for a Korean browser (only where a data-ko text exists), English otherwise
  const KO = /^ko\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '');
  for (const e of document.querySelectorAll('[data-en]')) e.dataset.fr = e.innerHTML;   // the French text, kept before any swap
  if (EN) {
    document.documentElement.lang = KO ? 'ko' : 'en';
    for (const e of document.querySelectorAll('[data-en]')) e.textContent = (KO && e.dataset.ko) || e.dataset.en;
  }
  // the visitor chooses the language of the texts (FR / EN / 한국어); the choice is remembered, the browser's language is the default
  const LANGUES = ['fr', 'en', 'ko'];
  let langue = KO ? 'ko' : EN ? 'en' : 'fr';
  try { const m = localStorage.getItem('lang'); if (LANGUES.includes(m)) langue = m; } catch (e) {}
  function poserLangue(l) {
    langue = l;
    document.documentElement.lang = l;
    for (const e of document.querySelectorAll('[data-en]')) {
      if (l === 'fr') e.innerHTML = e.dataset.fr; else e.textContent = (l === 'ko' && e.dataset.ko) || e.dataset.en;
    }
    for (const b of document.querySelectorAll('#langues button')) b.classList.toggle('actif', b.dataset.l === l);
    try { localStorage.setItem('lang', l); } catch (e) {}
    if (typeof relangue === 'function') relangue();
  }
  const vue = () => document.body.dataset.vue;
  // browser history: every view and every film is a hash (#bande #liste #apropos #contact #film/slug), so Back and Forward stay on the site
  const hashDepart = location.hash;
  let sansHistoire = false, parHistoire = false;
  const empiler = (etat, h) => { try { history.state ? history.pushState(etat, '', h) : history.replaceState(etat, '', h); } catch (e) {} };

  // ---------------------------------------------------------------- content: his 25 projects, from donnees.js
  // his own labels (7 Dec), the same in every language
  const CATS = { pub: 'ADS', fiction: 'FILMS', autre: 'MOTION | Edit lab' };
  const catNom = c => CATS[c] || '';
  // release order, newest first: the Vimeo upload number grows with the date, so it stands in for the year he has not given yet
  const FILMS = window.FILMS.sort((a, b) => (+b.vimeo || 0) - (+a.vimeo || 0));
  const sobre = !!(navigator.connection && navigator.connection.saveData);
  // the sharp file everywhere (a phone screen is 2x or 3x); the light one only when data saving is asked for
  const boucle = f => `affiches/${FILMS[f].slug}${sobre || /^(slow-2g|2g|3g)$/.test((navigator.connection || {}).effectiveType) ? EXT : '-hd.mp4'}`;
  // the loops of the films next in the edit are fetched ahead, so the window never waits on the swap
  const prefetches = new Set();
  function precharger(f) {
    const n = visibles.indexOf(f), m = visibles.length;
    const c = navigator.connection;
    if (m < 2 || (c && (c.saveData || c.type === 'cellular' || (c.effectiveType && c.effectiveType !== '4g')))) return;
    for (const g of [visibles[(n + 1) % m]]) {
      const u = boucle(g);
      if (prefetches.has(u)) continue;
      prefetches.add(u);
      fetch(u, { priority: 'low' }).catch(function () { prefetches.delete(u); });
    }
  }
  const nette = f => FILMS[f].hd ? `affiches/${FILMS[f].slug}-hd.jpg` : affiche(f);
  const affiche = f => `affiches/${FILMS[f].slug}${FILMS[f].hd ? '-m' : ''}.jpg`;
  const etiquette = d => [catNom(d.cat), d.an].filter(Boolean).join(' · ');

  // light mode: asked for by the system (reduced motion), or switched on when frames come too slowly
  let leger = matchMedia('(prefers-reduced-motion: reduce)').matches, lent = 0;
  const econome = !!(navigator.connection && navigator.connection.saveData);
  function alleger() {
    leger = true;
    document.body.classList.add('leger');
  }
  if (leger) document.body.classList.add('leger');

  let filtre = 'tout';
  let visibles = FILMS.map((_, i) => i);
  let ouvert = false;

  // ---------------------------------------------------------------- the strip
  // On a wide screen it runs across the page. On a phone it runs down the page, with each film nearly full width.
  const bandeEl = $('#bande'), piste = $('#piste');
  let items = [], vertical = true, X0 = 16, W = 0, S = 0, L = 0, PAS = 0, span = 0;
  let pos = 0, cible = 0, vs = 0, lean = 0, leanV = 0;
  let survol = null, dernierGeste = -1e4, luF = -1, reveil;
  const vifs = [el('video'), el('video')];
  for (const v of vifs) {
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    // only the video asked for last takes the screen; the other one lets go at the same time
    v.addEventListener('playing', function () {
      if (v !== vif) return;
      v.classList.add('vivant');
      const autre = vifs[1 - vifs.indexOf(v)];
      autre.classList.remove('vivant');
      autre.pause();
    });
  }
  let vif = vifs[0];

  function construireBande() {
    if (!vertical) return construireTemps();
    piste.innerHTML = '';
    items = [];
    survol = null;
    piste.classList.remove('survol');
    const vw = innerWidth, n = visibles.length;
    if (vertical) { L = bandeEl.clientHeight; const R = vw < 700 ? 4 / 3 : 1.5;   // narrow screens: the film runs edge to edge and stands taller (4:3), so it fills the screen
      W = vw < 700 ? Math.min(vw, Math.max(150, (L - 40) * .76 * R)) : clamp(Math.min(vw * .44, (L - 40) * .62 * 1.5), 360, 900); S = W / R; X0 = (vw - W) / 2;
      document.documentElement.style.setProperty('--h', S + 'px');
      document.documentElement.style.setProperty('--fy', (bandeEl.offsetTop + (L - S) / 2).toFixed(1) + 'px'); }
    else { W = clamp(vw * .156, 150, 290); S = W; L = vw; document.documentElement.style.removeProperty('--h'); }
    PAS = S + (vertical ? 8 : 10);
    document.documentElement.style.setProperty('--w', W + 'px');
    if (!n) { span = 0; return; }
    const jeux = Math.ceil((L + PAS * 5) / (n * PAS));
    for (let j = 0; j < jeux * n; j++) {
      const f = visibles[j % n];
      const a = bouton(el('a', 'vignette' + (FILMS[f].nb ? ' nb' : '')), FILMS[f].g);
      const cadre = a.appendChild(el('div', 'cadre'));
      const im = cadre.appendChild(new Image());
      im.decoding = 'async';
      im.alt = ''; im.draggable = false;
      cadre.style.setProperty('--d', Math.min(j, 14) * 55 + 'ms');
      const it = { el: a, cadre, im, f, j, n: j % n, vis: false, charge: false };
      a.addEventListener('pointerenter', function () { if (!tactile && !vertical) survoler(it); });
      a.addEventListener('pointerleave', function () { if (!vertical) quitter(it); });
      a.addEventListener('click', function () {
        if (glisse.bouge > 6) return;
        ouvrir(f, a.getBoundingClientRect(), a);
      });
      piste.appendChild(a);
      items.push(it);
    }
    span = items.length * PAS;
    luF = -1;
  }

  // the still becomes the film, from the same picture
  function survoler(it) {
    survol = it;
    piste.classList.add('survol');
    it.el.classList.add('actif');
    vif.classList.remove('vivant');
    vif.src = boucle(it.f);
    it.cadre.appendChild(vif);
    vif.play().catch(function () {});
    precharger(it.f);
    if (!ouvert) preparerFilms(it.f, 350);
  }
  function quitter(it) {
    if (!it || survol !== it) return;
    survol = null;
    piste.classList.remove('survol');
    it.el.classList.remove('actif');
    vif.pause();
    vif.classList.remove('vivant');
  }

  const indiceBande = $('#indiceBande');
  function pousser(d) {
    if (Math.abs(d) > 1) indiceBande.classList.add('vu');
    cible += d;
    dernierGeste = performance.now();
  }
  addEventListener('wheel', function (e) {
    // the list and the credits panel scroll by themselves; only the strip takes the wheel over
    if (ouvert || vue() !== 'bande') return;
    if (vertical && (e.ctrlKey || e.metaKey)) return;   // browser zoom passes through on the vertical strip
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    if (!vertical && (e.ctrlKey || e.metaKey)) return viserZoom(zc * Math.exp(-clamp(dy, -50, 50) * .006));
    if (!vertical && e.altKey) return regleHauteur(hp - dy * .25);
    arret = false;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    pousser((e.deltaMode === 1 ? d * 32 : d) * 1.15);
  }, { passive: false });

  // Safari reports a trackpad pinch with its own events, not as a wheel
  let zGeste = 1;
  const pince = () => !vertical && !ouvert && vue() === 'bande';
  addEventListener('gesturestart', function (e) { if (pince()) { e.preventDefault(); zGeste = zc; } });
  addEventListener('gesturechange', function (e) { if (pince()) { e.preventDefault(); viserZoom(zGeste * e.scale); } });

  const glisse = { on: false, p: 0, bouge: 0, v: 0, t: 0 };
  const axe = e => vertical ? e.clientY : e.clientX;
  // two fingers on a touch screen pinch the zoom; one finger drags
  const doigts = new Map();
  let ecart0 = 1, zPince = 1;
  const ecart = function () { const [a, b] = [...doigts.values()]; return Math.max(1, Math.abs(a - b)); };
  const leverDoigt = function (e) { doigts.delete(e.pointerId); };
  addEventListener('pointerup', leverDoigt);
  addEventListener('pointercancel', leverDoigt);
  bandeEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' && !vertical) {
      doigts.set(e.pointerId, e.clientX);
      if (doigts.size === 2) { ecart0 = ecart(); zPince = zc; glisse.on = false; bandeEl.classList.remove('prise'); return; }
    }
    glisse.on = true; glisse.p = axe(e); glisse.bouge = 0; glisse.v = 0; glisse.t = performance.now();
    navette = 0; arret = false;
    bandeEl.classList.add('prise');
  });
  addEventListener('pointermove', function (e) {
    if (doigts.has(e.pointerId)) {
      doigts.set(e.pointerId, e.clientX);
      if (doigts.size === 2) return viserZoom(zPince * ecart() / ecart0);
    }
    if (!glisse.on) return;
    const d = glisse.p - axe(e), now = performance.now();
    glisse.bouge += Math.abs(d);
    glisse.v = d / Math.max(1, now - glisse.t);
    glisse.p = axe(e); glisse.t = now;
    pousser(d * (vertical ? 1.2 : 1.5));
  });
  const lacher = function () {
    if (!glisse.on) return;
    glisse.on = false;
    bandeEl.classList.remove('prise');
    pousser(performance.now() - glisse.t > 80 ? 0 : glisse.v * 320);   // held still before release = no fling
  };
  addEventListener('pointerup', lacher);
  addEventListener('pointercancel', lacher);

  function bande(dt, now) {
    if (!span) return;
    const mi = L / 2, decale = mi - S / 2 + PAS * 2.5;
    if (!glisse.on && !ouvert) {
      if (vertical) {
        // on a phone the strip comes to rest with one film on the line
        if (now - dernierGeste > 240) cible += (Math.round((cible + decale) / PAS) * PAS - decale - cible) * damp(6, dt);
      } else if (!leger && !survol && now - dernierGeste > 2600) {
        // on a wide screen, left alone, it keeps turning slowly
        cible += 16 * dt;
      }
    }
    const avant = pos;
    pos += (cible - pos) * damp(6, dt);
    vs += ((pos - avant) / dt - vs) * damp(12, dt);

    // the lean is a spring: it overshoots a little when the hand stops
    const but = clamp(vs * .0075, -16, 16);
    leanV += ((but - lean) * 110 - leanV * 13) * dt;
    lean += leanV * dt;

    const etire = clamp(vs / 2600, -1, 1);
    let proche = null, dmin = 1e9;
    for (const it of items) {
      let p = ((it.j * PAS - pos) % span + span) % span - PAS * 2.5;
      const c = p + S / 2 - mi, xn = clamp(c / mi, -1.5, 1.5), a = Math.abs(xn);
      if (Math.abs(c) < dmin) { dmin = Math.abs(c); proche = it; }
      // the further from the line, the more a picture trails: the strip stretches like elastic
      p += etire * (vertical ? 44 : 70) * a * Math.sqrt(a);
      const creux = a * a * Math.abs(etire) * (vertical ? 9 : 24);
      it.vis = p > -S && p < L;
      // a picture well outside the screen is switched off and costs nothing
      const loin = p < -S * 1.7 || p > L + S * .7;
      if (loin !== it.loin) { it.loin = loin; it.el.style.visibility = loin ? 'hidden' : ''; }
      if (loin) continue;
      if (!it.charge) { it.charge = true; it.im.src = affiche(it.f); }
      // light mode (slow device, or reduced motion asked for): the pictures only slide
      it.el.style.transform = leger
        ? (vertical ? `translate3d(${X0}px,${p.toFixed(1)}px,0)` : `translate3d(${p.toFixed(1)}px,0,0)`)
        : vertical
          ? `translate3d(${(X0 + creux).toFixed(2)}px,${p.toFixed(2)}px,0) skewY(${(lean * .45).toFixed(3)}deg) rotate(${(-xn * etire * 1.5).toFixed(3)}deg)`
          : `translate3d(${p.toFixed(2)}px,${creux.toFixed(2)}px,0) skewX(${(-lean).toFixed(3)}deg) rotate(${(xn * etire * 3.4).toFixed(3)}deg)`;
    }

    // the foot of the page names the film on the line, and leans a little with the strip
    if (proche) montrerTitre(proche.f, now);
    // on a phone the film that comes to rest on the line plays in its own picture
    if (vertical && proche && survol !== proche && Math.abs(vs) < 140) { quitter(survol); survoler(proche); }
    const penche = vertical || leger ? '0' : (-lean * .22).toFixed(2);
    if (penche !== roulePenche) titres.style.transform = `skewX(${roulePenche = penche}deg)`;
    // narrow screens, Sound on: once the strip rests, the film on the line plays itself, with its sound, over its silent
    // extract; scrolling on cuts it (the same player and the same rules as the window of the wide screens)
    if (proche && innerWidth < 700) {
      sousFrac = 0;
      const calme = sonOn && vue() === 'bande' && !ouvert && !glisse.on && !enPassage
        && (vwVoulu === proche.f ? Math.abs(vs) < 140 : Math.abs(vs) < 30 && now - dernierGeste > 450);
      sonner(calme ? proche.f : -1);
      const att = sonOn && vwVoulu >= 0 && !fenetre.classList.contains('son');
      if (att !== sonAttente) sonB.classList.toggle('attente', sonAttente = att);
    }
    lire(proche);
  }

  // ---------------------------------------------------------------- on a wide screen the strip is an edit timeline
  // The films lie end to end like clips in an edit, each on the track of its kind (V1 pub, V2 fiction, V3 the rest),
  // a longer film making a longer clip. The playhead stands still in the middle; the wheel or the hand slides the
  // edit under it, and the film it crosses plays in the window above it, scrubbed by the playhead while it moves fast.
  // Left alone, the edit plays on by itself.
  const PISTES = ['pub', 'fiction', 'autre'], MARGE = 1500, ZMIN = .35, ZMAX = 5;
  // Like an editor's timeline it can be resized: the zoom stretches the clips around the playhead (cmd + wheel,
  // a pinch, + and -, or the slider), the track height makes them taller (alt + wheel, or the handle under the
  // tracks). J, K and L shuttle the playhead as in an edit suite: L forward 1x 2x 4x 8x, J backward, K stops.
  let z = 1, zc = 1, hp = 66, navette = 0, arret = false, nPistes = 3;
  const fenetre = document.body.appendChild(el('div'));
  fenetre.id = 'fenetre';
  const fim = fenetre.appendChild(new Image());
  fim.alt = '';
  fim.decoding = 'async';
  // Sound on the main page, on by default where its button shows (wide screens); the click on Enter is the visitor's
  // gesture that lets the browser play it. The previews are silent files, so with the sound on the window
  // plays the film itself, from Vimeo, once the playhead rests on it: the film fades in over its preview, the
  // window takes the film's true shape, and the playhead reads the film's real timecode. Moving on cuts it.
  const sonB = $('#sonAccueil');
  let sonOn = false, vw = null, vwF = -1, vwVoulu = -1, vwT = 0, vwS = 0, vwTemps = 0, vwSeek = 0, vwTaux = 1, vwDemande = 0, vwRecu = 0, sonAttente = false;
  // the Vimeo players are prepared ahead (paused, loaded) for the film under the playhead and its neighbours, so that
  // when the playhead rests the film starts at once instead of waiting for a player to load
  const pool = new Map();
  // Safari only lets a player sound once a click has reached it: there ONE player is made ready ahead, the click on
  // Sound frees it, and every film then goes through that same player, so the sound never drops
  const pomme = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  // ONE player on every browser: Vimeo runs a security check on each new player (seconds, sometimes a refusal), so films are
  // swapped inside the same player (loadVideo) instead of making a new one for each film
  const unSeul = true;
  // destroy() unregisters the player's listeners and removes its iframe
  const tuer = (p, fr) => { try { p.destroy().catch(function () {}); } catch (x) { fr.remove(); } };
  function pret(f, direct, depart) {
    let e = pool.get(f);
    if (e) return e;
    const d = FILMS[f];
    if (!d.vimeo || !window.Vimeo) return null;
    const fr = el('iframe');
    fr.src = `https://player.vimeo.com/video/${d.vimeo}?autoplay=${direct ? 1 : 0}&muted=${pomme && !direct ? 1 : 0}&loop=1&controls=0&title=0&byline=0&portrait=0&dnt=1&playsinline=1${direct ? '#t=' + (depart || 0) + 's' : ''}`;
    fr.allow = 'autoplay; fullscreen';
    fr.tabIndex = -1; fr.setAttribute('aria-hidden', 'true');
    fenetre.appendChild(fr);
    const p = new window.Vimeo.Player(fr);
    e = { f, fr, p, pret: false, libre: !pomme };
    p.ready().then(function () { e.pret = true; }).catch(function () {});
    p.on('timeupdate', function (ev) {
      if (vwF !== e.f) return;
      const d = FILMS[e.f];
      vwTemps = ev.seconds; vwRecu = performance.now();
      // the film is really playing: it takes the window over, in its own shape
      if (ev.seconds > .05 && !fenetre.classList.contains('son')) {
        fenetre.style.setProperty('--ratio', clamp(d.l / d.h || 16 / 9, .5, 2.4).toFixed(4));
        fenetre.classList.add('son');
      }
    });
    pool.set(f, e);
    for (const [k, o] of pool) {
      if (pool.size <= 3 || unSeul) break;
      if (k !== vwF && k !== f) { tuer(o.p, o.fr); pool.delete(k); }
    }
    return e;
  }
  function preparer(f) {
    if (f < 0 || ouvert) return;
    if (unSeul) { if (!pool.size && !sobre) pret(f); return; }
    // prepared only once the Sound is on (no idle Vimeo traffic); the first click then lands on ready players
    if (!sonOn || document.body.classList.contains('intro-on')) return;
    // the film under the playhead and the next one on the edit
    const i = items.findIndex(it => it.f === f);
    pret(f);
    if (i >= 0) { pret(items[(i + 1) % items.length].f); }
  }
  // inside a click: the players that are ready get the right to sound
  function liberer() {
    if (!pomme || !sonOn) return;
    for (const e of pool.values()) if (e.pret && !e.libre) { e.libre = true; e.p.setMuted(false).catch(function () { e.libre = false; }); }
  }
  // a browser that refused the sound before any click: the first click starts the film under the playhead again
  document.addEventListener('click', function () {
    if (sonOn && !pomme && !ouvert && vwVoulu >= 0 && !fenetre.classList.contains('son')) { const f = vwVoulu; setTimeout(function () { if (vwVoulu === f && !ouvert) lancerVimeo(f); }, 0); }
  }, true);
  document.addEventListener('click', liberer, true);
  // the sound never starts or stops dry: the volume slides (a phone ignores it and keeps its own volume keys)
  const rampes = new WeakMap();
  function fondre(p, de, a, ms, fin) {
    clearInterval(rampes.get(p));
    const t0 = performance.now();
    const iv = setInterval(function () {
      const k = Math.min(1, (performance.now() - t0) / ms);
      p.setVolume(clamp(de + (a - de) * k, 0, 1)).catch(function () {});
      if (k >= 1) { clearInterval(iv); if (fin) fin(); }
    }, 40);
    rampes.set(p, iv);
  }
  function couperVimeo() {
    clearTimeout(vwT);
    clearTimeout(vwS);
    if (vw) { const p = vw; fondre(p, niveau, 0, 150, function () { p.pause().catch(function () {}); }); }
    $$('iframe.courant', fenetre).forEach(function (fr) { fr.classList.remove('courant'); });
    vw = null;
    vwF = -1;
    fenetre.classList.remove('son');
    fenetre.style.removeProperty('--ratio');
  }
  function lancerVimeo(f) {
    const d = FILMS[f];
    if (!sonOn || !d.vimeo || !window.Vimeo) return;
    clearTimeout(vwS);
    const e = unSeul && pool.size ? pool.values().next().value : pret(f);
    if (!e) return;
    const autre = e.f !== f;
    if (autre) { pool.delete(e.f); e.f = f; pool.set(f, e); }
    vwF = f;
    vwTaux = 1;
    // the film starts where the playhead stands on its clip, so sound and timecode agree from the first frame
    const depart = d.duree ? Math.max(0, Math.floor(sousFrac * d.duree)) : 0;
    vwTemps = depart;
    vw = e.p;
    clearInterval(rampes.get(e.p));
    e.fr.classList.add('courant');
    const suite = function () {
      if (vwF !== f) return;
      e.p.setVolume(0).catch(function () {});
      e.p.setPlaybackRate(1).catch(function () {});
      e.p.setCurrentTime(depart).catch(function () {});
      if (!e.libre) e.p.setMuted(true).catch(function () {});   // not freed yet: the picture plays, the next click brings the sound
      e.p.play().then(function () { if (vwF === f) fondre(e.p, 0, niveau, 450); }).catch(function () { e.p.setVolume(niveau).catch(function () {}); });
    };
    const go = function () {
      if (vwF !== f) return;
      autre ? e.p.loadVideo(isNaN(+d.vimeo) ? 'https://vimeo.com/' + d.vimeo : +d.vimeo).then(suite).catch(function () {}) : suite();
    };
    e.pret ? go() : e.p.ready().then(go).catch(function () {});
    if (unSeul) return;
    // safety net: if the prepared player has not started the film soon, load a fresh one that starts by itself (the way it always worked)
    vwS = setTimeout(function () {
      if (vwF !== f || pool.get(f) !== e || fenetre.classList.contains('son') || !sonOn) return;
      tuer(e.p, e.fr); pool.delete(f);
      const n = pret(f, true, depart);
      if (!n) return;
      n.fr.classList.add('courant'); vw = n.p; n.p.setVolume(niveau).catch(function () {});
    }, 1600);
  }
  // called every frame with the film the window should be sounding (-1 for none)
  function sonner(f) {
    if (f === vwVoulu) return;
    vwVoulu = f;
    vwDemande = performance.now();
    couperVimeo();
    if (f >= 0) vwT = setTimeout(() => lancerVimeo(f), 120);
  }
  // ONE sound choice for the whole site: what the visitor sets on the opening, on the main page or in a film holds everywhere
  function reglerSon(on, choisi) {
    sonOn = on;
    if (choisi && !joueur) poserSon(!on);
    sonB.classList.toggle('actif', on);
    if (on) { liberer(); setTimeout(function () { preparer(sousF); }, 0); }
    etiquetteSon();
  }
  function etiquetteSon() { const t = sonOn ? T('Son', 'Sound', '소리') : T('Son coupé', 'Sound off', '소리 끔'); $('.mono', sonB).textContent = t; sonB.setAttribute('aria-label', t); sonB.setAttribute('aria-pressed', sonOn); }
  reglerSon(matchMedia('(hover: hover) and (pointer: fine)').matches && innerWidth >= 700 && innerHeight >= 470 && !sobre && !leger);
  // Safari: its one player is made ready under the opening, so the click on Enter frees it
  setTimeout(function () { preparer(sousF >= 0 ? sousF : visibles[0]); }, 1200);
  sonB.addEventListener('click', () => reglerSon(!sonOn, true));
  if (typeof window.fdSon === 'boolean') setTimeout(function () { reglerSon(window.fdSon, true); }, 0);
  addEventListener('fd:son', function () { reglerSon(!!window.fdSon, true); });
  // the volume: five small squares beside each Sound button (main page and film). A click on a square, or the wheel over the
  // button, sets the level; it is kept for the next visit and applies to whatever is sounding
  let niveau = 1;
  try { niveau = clamp(parseFloat(localStorage.getItem('fdVol')) || 1, .2, 1); } catch (x) {}
  const vols = [];
  const peindreVol = () => vols.forEach(s => [...s.children].forEach((c, i) => c.classList.toggle('p', i < Math.round(niveau * 5))));
  function poserVol(v) {
    niveau = clamp(Math.round(v * 5) / 5, .2, 1);
    try { localStorage.setItem('fdVol', niveau); } catch (x) {}
    peindreVol();
    if (vw) vw.setVolume(niveau).catch(function () {});
    if (joueur) joueur.setVolume(niveau).catch(function () {});
  }
  function voluer(b) {
    const s = el('span', 'vol');
    for (let i = 0; i < 5; i++) s.appendChild(el('i'));
    b.appendChild(s);
    vols.push(s);
    s.addEventListener('click', function (e) {
      e.stopPropagation();
      const r = s.getBoundingClientRect();
      poserVol(Math.ceil(clamp((e.clientX - r.left) / r.width, .01, 1) * 5) / 5);
    });
    b.addEventListener('wheel', function (e) { if (!b.classList.contains('actif')) return; e.preventDefault(); e.stopPropagation(); poserVol(niveau + (e.deltaY < 0 ? .2 : -.2)); }, { passive: false });
  }
  voluer(sonB); voluer($('#son')); peindreVol();

  // zoom and track height have no buttons: cmd + wheel, pinch, + - 0 for the zoom; alt + wheel, shift + up / down, or the hidden handle under the tracks for the height
  const poignee = $('#poignee'), tire = { on: false, y: 0, h: 0 };
  poignee.addEventListener('pointerdown', function (e) {
    e.stopPropagation();
    tire.on = true; tire.y = e.clientY; tire.h = hp;
    poignee.setPointerCapture(e.pointerId);
    document.body.classList.add('tire');
  });
  poignee.addEventListener('pointermove', function (e) {
    if (tire.on) regleHauteur(tire.h + (e.clientY - tire.y) / Math.max(1, nPistes));
  });
  const lacherP = function () { tire.on = false; document.body.classList.remove('tire'); };
  poignee.addEventListener('pointerup', lacherP);
  poignee.addEventListener('pointercancel', lacherP);
  // the head of the playhead carries the timecode of the film it is reading
  const teteL = $('.axe').appendChild(el('span', 'tetel mono'));
  // a long film makes a long clip, but a short film of 15 s still has room for its name
  const longueur = f => Math.round(60 + 34 * Math.sqrt(FILMS[f].duree || 60));
  let sous = null, sousF = -1, sousFrac = 0;
  // the frames of the timeline wait for the first extract of the opening: it gets the whole network
  let introPartie = !document.body.classList.contains('intro-on');
  const enAttente = [], apresIntro = f => introPartie ? f() : enAttente.push(f);
  const partie = function () { introPartie = true; enAttente.splice(0).forEach(f => f()); };
  if (!introPartie) { $('#intro').addEventListener('parti', partie, { once: true }); setTimeout(partie, 2500); }
  function construireTemps() {
    piste.innerHTML = '';
    items = [];
    survol = null;
    sousF = -1;
    W = clamp(innerWidth * .156, 150, 290);
    S = W;
    L = innerWidth;
    document.documentElement.style.setProperty('--w', W + 'px');
    const n = visibles.length;
    if (!n) { span = 0; return; }
    // the tracks stay in place whatever is picked, so another one can always be picked
    const pistes = PISTES.filter(c => FILMS.some(d => (d.cat || 'autre') === c));
    nPistes = pistes.length;
    document.documentElement.style.setProperty('--np', nPistes);
    regleHauteur(hp);
    // the track headers work like the filters of the list: a click keeps only that track (the others go grey
    // and can be picked in turn), a second click on it brings them all back
    pistes.forEach(function (c, k) {
      const nom = piste.appendChild(el('button', 'nompiste mono' + (filtre === c ? ' solo' : filtre === 'tout' ? '' : ' eteint'), catNom(c)));
      nom.dataset.c = c; nom.dataset.k = k;
      nom.style.top = `calc(${k} * var(--hp))`;
      nom.addEventListener('pointerdown', e => e.stopPropagation());
      nom.addEventListener('click', () => filtrer(filtre === c ? 'tout' : c));
    });
    const seq = [];
    let t = 0;
    visibles.forEach(function (f, k) {
      seq.push({ f, k, x: t, w: longueur(f), y: pistes.indexOf(FILMS[f].cat || 'autre') });
      t += longueur(f);
    });
    PAS = t / n;
    // enough copies of the edit to go round the screen even zoomed all the way out
    const jeux = Math.max(1, Math.ceil((innerWidth + MARGE * 2) / (t * ZMIN)));
    for (let j = 0; j < jeux; j++) {
      for (const s of seq) {
        const d = FILMS[s.f], a = bouton(el('a', 'clip' + (d.nb ? ' nb' : '')), d.g);
        a.style.width = s.w * z - 3 + 'px';
        a.style.top = `calc(${s.y} * var(--hp))`;
        const cadre = a.appendChild(el('div', 'cadre'));
        // the clip shows its own frames along its length, as an edit does
        apresIntro(() => { cadre.style.backgroundImage = `url("affiches/${d.slug}-pellicule.jpg")`; });
        // the name sits above its clip, outside the frames
        const im = a.appendChild(el('span', 'etiq'));
        im.append(el('b', '', d.g), el('i', '', d.i), el('span', 'mono', d.duree ? tc(d.duree).slice(3, 8) : ''));
        const it = { el: a, cadre, im, f: s.f, n: s.k, bx: s.x + j * t, bw: s.w, x: 0, w: 0, vis: false, loin: false };
        it.x = it.bx * z; it.w = it.bw * z;
        // a clip under the playhead opens; any other clip is first brought under the playhead
        a.addEventListener('click', function () {
          if (glisse.bouge > 6) return;
          // on touch the finger already chose this clip: open it at once, from its own tile
          if (tactile) return ouvrir(it.f, a.getBoundingClientRect(), a);
          if (sous === it) return ouvrir(it.f, fenetre.getBoundingClientRect(), fenetre);
          cible += ((it.x + it.w / 2 - pos) % span + span * 1.5) % span - span / 2;
          dernierGeste = performance.now();
        });
        piste.appendChild(a);
        items.push(it);
      }
    }
    spanB = t * jeux;
    span = spanB * z;
    posVu = NaN;
    luF = -1;
  }
  let spanB = 0, zVu = 1, posVu = NaN, zPose = 0;
  // the zoom keeps the playhead where it is: everything is stretched around it
  function zoomer(nz) {
    if (nz === zVu || !spanB) return;
    const k = nz / zVu;
    pos *= k; cible *= k;
    zVu = nz;
    span = spanB * nz;
    for (const it of items) {
      it.x = it.bx * nz; it.w = it.bw * nz;
      it.el.style.width = (it.w - 3).toFixed(1) + 'px';
    }
  }
  function regleHauteur(h) {
    // taller tracks, but the window above always keeps some room
    const max = Math.max(52, (innerHeight - 440) / Math.max(1, nPistes));
    hp = clamp(h, 52, max);
    document.body.style.setProperty('--hp', hp.toFixed(1) + 'px');
  }
  function viserZoom(nz) {
    zc = clamp(nz, ZMIN, ZMAX);
    dernierGeste = performance.now();
  }
  // the arrows step from clip to clip, from wherever the playhead is heading
  function sauter(sens) {
    if (!span || !items.length) return;
    const x = (cible % span + span) % span, i = items.findIndex(it => x >= it.x && x < it.x + it.w);
    const it = items[((i < 0 ? 0 : i) + sens + items.length) % items.length];
    cible += ((it.x + it.w / 2 - cible) % span + span * 1.5) % span - span / 2;
    navette = 0;
    arret = false;
    dernierGeste = performance.now();
  }
  function navetter(sens) {
    // L/J: start, then double; the other direction first slows down, then turns round
    if (!sens) { navette = 0; arret = true; cible = pos; return; }
    if (Math.sign(navette) === sens) navette = clamp(navette * 2, -8, 8);
    else navette = navette ? 0 : sens;
    arret = !navette;
    dernierGeste = performance.now();
  }
  let fenDown = null;   // a drag that starts in the preview must not open the film on release
  fenetre.addEventListener('pointerdown', e => { fenDown = [e.clientX, e.clientY]; });
  fenetre.addEventListener('click', function (e) {
    if (fenDown && Math.hypot(e.clientX - fenDown[0], e.clientY - fenDown[1]) > 6) return;
    if (sous && glisse.bouge <= 6) ouvrir(sous.f, fenetre.getBoundingClientRect(), fenetre);
  });
  // the window shows the preview of the film whole. Every preview is a 16:9 file, whatever the shape of the
  // film, so the window is 16:9: any other shape would cut into the picture.
  // The picture changes the way it does on Mario Roudil's site: the old still and the new one cross, and while they
  // cross each is pushed sideways by its own colours (red and green read as a direction), so the picture melts into the next.
  const dep = el('canvas', 'dep'); fenetre.appendChild(dep);
  const gld = dep.getContext('webgl', { premultipliedAlpha: false, alpha: true });
  const imgs = new Map(), depEtat = { run: 0, prog: null };
  const imageDe = u => { let i = imgs.get(u); if (!i) { i = new Image(); i.decoding = 'async'; i.src = u; imgs.set(u, i); } return i; };
  if (gld) {
    const vsd = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
    const fsd = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform float p,aA,aB,box,a1,a2;
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec2 cover(vec2 u,float im){vec2 s=box>im?vec2(1.,im/box):vec2(box/im,1.);return (u-.5)*s+.5;}
void main(){
  vec2 ua=cover(v,aA),ub=cover(v,aB);
  vec4 ca=texture2D(A,ua),cb=texture2D(B,ub);
  vec4 t1=texture2D(A,ua+rot(a1)*vec2(ca.r,ca.g)*.1*p);
  vec4 t2=texture2D(B,ub+rot(a2)*vec2(cb.r,cb.g)*.1*(1.-p));
  gl_FragColor=mix(t1,t2,p);
}`;
    const shd = (ty, src) => { const o = gld.createShader(ty); gld.shaderSource(o, src); gld.compileShader(o); return o; };
    const pg = gld.createProgram(); gld.attachShader(pg, shd(gld.VERTEX_SHADER, vsd)); gld.attachShader(pg, shd(gld.FRAGMENT_SHADER, fsd)); gld.linkProgram(pg); gld.useProgram(pg);
    const bf = gld.createBuffer(); gld.bindBuffer(gld.ARRAY_BUFFER, bf); gld.bufferData(gld.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gld.STATIC_DRAW);
    const pl = gld.getAttribLocation(pg, 'p'); gld.enableVertexAttribArray(pl); gld.vertexAttribPointer(pl, 2, gld.FLOAT, false, 0, 0);
    const tx = [0, 1].map(function (k) { const t = gld.createTexture(); gld.activeTexture(gld.TEXTURE0 + k); gld.bindTexture(gld.TEXTURE_2D, t);
      gld.texParameteri(gld.TEXTURE_2D, gld.TEXTURE_MIN_FILTER, gld.LINEAR); gld.texParameteri(gld.TEXTURE_2D, gld.TEXTURE_MAG_FILTER, gld.LINEAR);
      gld.texParameteri(gld.TEXTURE_2D, gld.TEXTURE_WRAP_S, gld.CLAMP_TO_EDGE); gld.texParameteri(gld.TEXTURE_2D, gld.TEXTURE_WRAP_T, gld.CLAMP_TO_EDGE); return t; });
    const U = n => gld.getUniformLocation(pg, n);
    gld.uniform1i(U('A'), 0); gld.uniform1i(U('B'), 1);
    depEtat.prog = function (ia, ib, duree) {
      const run = ++depEtat.run, r = fenetre.getBoundingClientRect();
      if (!r.width) { dep.classList.remove('on'); return; }
      dep.width = Math.round(r.width); dep.height = Math.round(r.height); gld.viewport(0, 0, dep.width, dep.height);
      [ia, ib].forEach(function (im, k) { gld.activeTexture(gld.TEXTURE0 + k); gld.bindTexture(gld.TEXTURE_2D, tx[k]); gld.texImage2D(gld.TEXTURE_2D, 0, gld.RGBA, gld.RGBA, gld.UNSIGNED_BYTE, im); });
      gld.uniform1f(U('aA'), ia.naturalWidth / ia.naturalHeight); gld.uniform1f(U('aB'), ib.naturalWidth / ib.naturalHeight); gld.uniform1f(U('box'), dep.width / dep.height);
      gld.uniform1f(U('a1'), .9); gld.uniform1f(U('a2'), 2.4);
      const t0 = performance.now();
      dep.classList.add('on');
      (function pas(now) {
        if (run !== depEtat.run) return;
        const x = Math.min(1, (now - t0) / duree), p = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        gld.uniform1f(U('p'), p); gld.drawArrays(gld.TRIANGLE_STRIP, 0, 4);
        if (x < 1) requestAnimationFrame(pas); else dep.classList.remove('on');
      })(t0);
    };
  }
  let derniere = null;
  function cadrer(f) {
    const d = FILMS[f];
    fenetre.classList.toggle('nb', !!d.nb);
    const nouvelle = imageDe(affiche(f)), ancienne = derniere;
    derniere = nouvelle;
    if (depEtat.prog && ancienne && ancienne !== nouvelle) {
      const go = function () { if (derniere === nouvelle && ancienne.naturalWidth && nouvelle.naturalWidth) depEtat.prog(ancienne, nouvelle, 850); };
      nouvelle.complete ? go() : nouvelle.addEventListener('load', go, { once: true });
    }
    fim.src = affiche(f);
    // the film on screen stays until the next one really plays: the two cross over, no still in between
    vif = vifs[1 - vifs.indexOf(vif)];
    vif.classList.remove('vivant');
    vif.src = boucle(f);
    fenetre.appendChild(vif);
    vif.play().catch(function () {});
    precharger(f);
  }
  // put the playhead on a film, in the middle of its clip
  function placer(f) {
    const it = items.find(i => i.f === f);
    if (!it) return;
    pos = cible = it.x + it.w / 2;
    vs = 0;
  }
  function temps(dt, now) {
    if (!span) return;
    const mi = innerWidth / 2;
    z += (zc - z) * damp(10, dt);
    if (Math.abs(zc - z) < .0005) z = zc;
    zoomer(z);
    if (navette && !glisse.on && !ouvert) cible += navette * 60 * z * dt;
    // left alone the edit plays on by itself; with the sound on it moves at the speed of the film's own time, so the
    // playhead and the sound stay together and the next film comes when this one ends
    else if (!arret && !glisse.on && !ouvert && !matchMedia('(prefers-reduced-motion: reduce)').matches && now - dernierGeste > (sonOn ? 500 : 2600) && vue() === 'bande') {
      // the film asked for has not started yet: the playhead waits for it (5 s at most), so they leave together
      const attendu = sonOn && sous && vwVoulu === sous.f && !fenetre.classList.contains('son') && now - vwDemande < 5000;
      if (!attendu) cible += (sonOn && sous && FILMS[sous.f].duree ? sous.w / FILMS[sous.f].duree : 40) * dt;
    }
    const avant = pos;
    pos += (cible - pos) * damp(6, dt);
    if (Math.abs(cible - pos) < .02) pos = cible;
    vs += ((pos - avant) / dt - vs) * damp(12, dt);
    // the edit is only laid out again when it has moved or been resized
    if (pos !== posVu || z !== zPose) {
      posVu = pos;
      zPose = z;
      sous = null;
      for (const it of items) {
        const p = ((it.x - pos + mi + MARGE) % span + span) % span - MARGE;
        it.vis = p < innerWidth && p + it.w > 0;
        const loin = !it.vis;
        if (loin !== it.loin) { it.loin = loin; it.el.style.visibility = loin ? 'hidden' : ''; }
        if (p <= mi && p + it.w > mi) { sous = it; sousFrac = (mi - p) / it.w; }
        if (!loin) it.el.style.transform = `translate3d(${p.toFixed(1)}px,0,0)`;
      }
    }
    if (!sous) return;
    if (sous.f !== sousF) {
      for (const it of items) it.el.classList.toggle('actif', it.f === sous.f);
      sousF = sous.f;
      cadrer(sous.f);
      preparer(sous.f);
      if (!ouvert) preparerFilms(sous.f, 600);
    }
    // the hand moves fast: the playhead scrubs the film; it slows down: the film plays
    const ici = vue() === 'bande' && !ouvert;
    // with the sound on, the film itself plays once the playhead rests on it
    const d = FILMS[sous.f];
    // the film stays while the hand moves and follows the playhead: a little faster when the edit slides, a seek
    // when it drifts; only a real throw or a drag cuts it
    sonner(sonOn && ici && !enPassage && !glisse.on && !navette && Math.abs(vs) < 900 ? sous.f : -1);
    if (vw && vwF === sous.f && d.duree && fenetre.classList.contains('son')) {
      const voulu = sousFrac * d.duree, tnow = performance.now();
      // where the film really is now (its time comes four times a second: the gap is counted on)
      const reel = vwTemps + Math.min(.5, (tnow - vwRecu) / 1000) * vwTaux, ecartS = voulu - reel;
      const main = glisse.on || navette || now - dernierGeste < 700;
      if (main) {
        // the hand moves the playhead: the film is brought to it
        if (Math.abs(ecartS) > 1.5 && tnow - vwSeek > 400) { vwSeek = tnow; vwTemps = voulu; vwRecu = tnow; vw.setCurrentTime(voulu).catch(function () {}); }
      } else if (voulu < d.duree - 1.5 && Math.abs(ecartS) < 30) {
        // left alone: the playhead follows the film (a film that stalls a moment is never thrown forward, the sound never jumps)
        cible -= ecartS / d.duree * sous.w * damp(3, dt);
      }
      const taux = Math.abs(vs) < 40 ? 1 : +clamp(1 + Math.abs(vs) / 300, 1, 2).toFixed(2);
      if (taux !== vwTaux) { vwTaux = taux; vw.setPlaybackRate(taux).catch(function () {}); }
    }
    // the Sound button shows that the film is on its way
    const att = sonOn && vwVoulu >= 0 && !fenetre.classList.contains('son');
    if (att !== sonAttente) sonB.classList.toggle('attente', sonAttente = att);
    const filme = fenetre.classList.contains('son');
    if (!ici || filme) { if (!vif.paused) vif.pause(); }
    else if (vif.duration) {
      if (glisse.on || Math.abs(vs) > 140) {
        if (!vif.paused) vif.pause();
        const t = sousFrac * vif.duration;
        if (!vif.seeking && Math.abs(vif.currentTime - t) > 1 / 24) vif.currentTime = t;
      } else if (vif.paused) vif.play().catch(function () {});
    }
    const code = filme ? tc(vwTemps) : d.duree ? tc(sousFrac * d.duree) : tc(0);
    const vitesse = navette ? `${navette > 0 ? '▶' : '◀'} ${Math.abs(navette)}×  ` : '';
    if (vitesse + code !== luCode) { $('#luTc').textContent = code; teteL.textContent = luCode = vitesse + code; }
    if (sous.f !== luF) {
      luF = sous.f;
      $('#luNo').textContent = `${pad(sous.n + 1)} — ${pad(visibles.length)}`;
      $('#luMeta').textContent = etiquette(d) || 'Film';
    }
  }

  // ---------------------------------------------------------------- the line reads the film under it
  const lu = $('#lu');
  let luCode = '';
  function lire(it) {
    const code = tc(((pos / PAS) % visibles.length + visibles.length) % visibles.length);
    if (code !== luCode) $('#luTc').textContent = luCode = code;
    if (!it || it.f === luF) return;
    luF = it.f;
    const f = FILMS[it.f];
    $('#luNo').textContent = `${pad(it.n + 1)} — ${pad(visibles.length)}`;
    $('#luMeta').textContent = etiquette(f) || 'Film';
    // on a phone there is no hover: the film on the line starts playing by itself
    if (vertical) {
      for (const autre of items) autre.el.classList.toggle('actif', autre === it);
      piste.classList.add('survol');
    }
  }

  // ---------------------------------------------------------------- foot of the page: the title of the film on the line
  // Two layers that roll like a counter: the old title rolls out, the new one rolls in behind it. The window they
  // roll through has soft edges, so words are never cut by a hard line. A fast hand shortens the roll, and when the
  // strip is flying the titles in between are skipped, not smeared.
  const titres = $('#titres');
  let couches = [], devant = 0, titreF = -1, titreT = 0, titreTour = 0, titreAnims = [], roulePenche = '';
  function construireTitres() {
    titreAnims.forEach(function (a) { a.onfinish = null; a.cancel(); });
    titreAnims = [];
    titres.innerHTML = '';
    couches = [0, 1].map(function () {
      const t = el('div', 't cache'), tl = el('div', 'tl');
      t.appendChild(el('div', 'tp')).appendChild(tl);
      titres.appendChild(t);
      return { t, tl };
    });
    devant = 0;
    titreF = -1;
  }
  // a long title is set smaller, both halves together, so the pair always fits the width
  function ajusterTl(tl) {
    const g = $('.g', tl), i = $('.i', tl), x = $('.x', tl);
    if (!g || !i) return;
    const ecart = innerWidth * .03, style = getComputedStyle(tl);
    g.style.fontSize = i.style.fontSize = '';
    const dedans = tl.clientWidth - parseFloat(style.paddingRight);
    if (style.flexDirection === 'column') {
      // stacked (the address on a phone): each line is fitted to the width on its own
      for (const e of [g, i]) {
        if (e.offsetWidth > dedans) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * dedans / e.offsetWidth + 'px';
      }
      // one typeface (font trial): the film name is never set larger than the client name above it
      if (document.documentElement.dataset.police) {
        const fg = parseFloat(getComputedStyle(g).fontSize);
        if (parseFloat(getComputedStyle(i).fontSize) > fg) i.style.fontSize = fg + 'px';
      }
      return;
    }
    const place = dedans - ecart - (x ? x.offsetWidth + ecart : 0);
    const large = g.offsetWidth + i.offsetWidth;
    if (large <= place) return;
    for (const e of [g, i]) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * place / large + 'px';
  }
  function ajusterTitres() {
    for (const tl of $$('.tl')) ajusterTl(tl);
  }
  function montrerTitre(f, now) {
    if (f === titreF || !couches.length) return;
    const vite = Math.abs(vs);
    if (titreF >= 0 && vite > 1400 && now - titreT < 110) return;
    // the direction of the hand decides which way the titles travel; a fast hand shortens the hand-over
    const sens = vs < -40 ? -1 : 1, duree = leger ? 1 : clamp(700 - vite * .2, 220, 700);
    // drop whatever was still rolling. Its end-of-roll step must never run late and hide the title that is now in front
    titreAnims.forEach(function (a) { a.onfinish = null; a.cancel(); });
    titreAnims = [];
    const tour = ++titreTour;
    const sort = couches[devant], entre = couches[devant = 1 - devant], d = FILMS[f];
    entre.tl.innerHTML = '';
    entre.tl.appendChild(el('span', 'g', d.g));
    if (d.lien) entre.tl.appendChild(el('span', 'x', d.lien));
    entre.tl.appendChild(el('span', 'i', d.i));
    entre.t.classList.remove('cache');
    ajusterTl(entre.tl);
    // the roll you liked: the old title rolls out, the new one rolls in behind it, as on a counter
    const animer = function (e, images, apres) {
      const a = e.animate(images, { duration: duree, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      a.onfinish = function () {
        if (tour !== titreTour) return;
        if (apres) apres();
        a.cancel();
      };
      titreAnims.push(a);
    };
    sort.t.classList.remove('cache');
    if (titreF < 0) sort.t.classList.add('cache');
    if (titreF >= 0) {
      animer(sort.t, [{ transform: 'none' }, { transform: `translateY(${-100 * sens}%)` }], () => sort.t.classList.add('cache'));
      animer(entre.t, [{ transform: `translateY(${100 * sens}%)` }, { transform: 'none' }]);
    }
    titreF = f;
    titreT = now;
  }

  // ---------------------------------------------------------------- ruler along the strip
  const regle = $('#regle'), rc = regle.getContext('2d');
  let rw = 0, rh = 0, regleVue = NaN;
  function tailleRegle() {
    const d = Math.min(devicePixelRatio || 1, 2);
    rw = regle.clientWidth; rh = regle.clientHeight;
    regle.width = Math.round(rw * d);
    regle.height = Math.round(rh * d);
    rc.setTransform(d, 0, 0, d, 0, 0);
    regleVue = NaN;
  }
  let pasVu = 0;
  function dessinerRegle() {
    // on the timeline the ruler stretches with the zoom, around the playhead; when its marks would crowd, it
    // counts in bigger steps
    const zz = vertical ? 1 : z, mult = [.5, 1, 2, 5, 10].find(m => 8 * zz * m >= 6) || 10;
    const PASR = 8 * zz * mult, long = vertical ? rh : rw, mi = vertical ? 0 : rw / 2;
    // nothing moved since the last frame: nothing to redraw
    if (Math.abs(pos - regleVue) < .05 && PASR === pasVu) return;
    regleVue = pos;
    pasVu = PASR;
    rc.clearRect(0, 0, rw, rh);
    rc.fillStyle = '#0c0c0c';
    for (let k = Math.floor((pos - mi) / PASR); (k * PASR - pos + mi) < long; k++) {
      const p = Math.round(k * PASR - pos + mi) + .5, dix = k % 10 === 0, cinq = k % 5 === 0;
      const trait = dix ? 9 : cinq ? 6 : 3;
      rc.globalAlpha = dix ? .9 : cinq ? .5 : .22;
      if (vertical) { rc.fillRect(0, p, trait, 1); continue; }
      rc.fillRect(p, 0, 1, trait);
    }
    rc.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- filters and views
  function construireFiltres() {
    const cats = $('#cats');
    cats.innerHTML = '';
    for (const [id, nom] of [['tout', 'ALL'], ...Object.keys(CATS).map(c => [c, catNom(c)])]) {
      const b = el('button', id === filtre ? 'actif' : '');
      const combien = id === 'tout' ? FILMS.length : FILMS.filter(f => f.cat === id).length;
      b.append(el('span', '', nom), el('sup', 'mono', pad(combien)));
      b.onclick = function () { filtrer(id); };
      b.dataset.cat = id;
      cats.appendChild(b);
    }
    compter();
  }
  function compter() {
    $('#compte').textContent = `(${pad(visibles.length)})`;
  }
  function filtrer(id) {
    if (vue() === 'apropos' || vue() === 'contact') voir('bande');
    if (id === filtre) return;
    filtre = id;
    visibles = FILMS.map((_, i) => i).filter(i => id === 'tout' || FILMS[i].cat === id);
    $$('#cats button').forEach(b => b.classList.toggle('actif', b.dataset.cat === id));
    compter();
    construireBande();
    construireTitres();
    construireListe();
  }
  function voir(v) {
    if (!sansHistoire && !(history.state && history.state.v === v && !history.state.film)) empiler({ v }, '#' + v);
    document.body.dataset.vue = v;
    $$('.vues button').forEach(b => { b.classList.toggle('actif', b.dataset.vue === v); b.setAttribute('aria-pressed', b.dataset.vue === v); });
    $$('.menu .btn').forEach(b => { const a = b.dataset.vue === v || (b.dataset.vue === 'bande' && v === 'liste'); b.classList.toggle('actif', a); if (a) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    flottant.classList.remove('on');
    if (v !== 'bande') quitter(survol);
    luF = -1;
  }
  $$('.vues button, .menu .btn').forEach(function (b) {
    b.onclick = function () {
      const de = vue(), a = b.dataset.vue;
      if (enPassage) { if (a !== 'bande' && a !== 'liste') voir(a); return; } // a view chosen mid-passage wins (finir() skips its own voir)
      if ((de === 'bande' && a === 'liste') || (de === 'liste' && a === 'bande')) passer(a);
      else voir(a);
    };
  });

  // ---------------------------------------------------------------- strip <-> list: a film is the same object in both views
  // To the list: every film of the strip lies down. Its picture (on a wide screen, the frames of its clip) closes
  // into a line at its foot, the line travels to the film's row and stretches into the rule of that row. Its name
  // travels with it and grows into the title of the row; on a phone, where pictures carry no name, the title comes
  // out of the line. The window closes into a line the same way. Films nearest the playhead leave first.
  // Back to the strip is the same film played backwards.
  const passage = document.body.appendChild(el('div'));
  passage.id = 'passage';
  let enPassage = false;
  function passer(vers) {
    if (enPassage) return;
    if (leger) return voir(vers);
    enPassage = true;
    const versListe = vers === 'liste';
    const DOUX = 'cubic-bezier(.65,0,.35,1)', SORTIE = 'cubic-bezier(.22,1,.36,1)';
    const ENCRE = 'rgb(12,12,12)', GRIS = 'rgb(155,155,155)';
    const FOND = vertical ? 'rgb(236,236,236)' : 'rgba(12,12,12,0)', FORT = 'rgba(12,12,12,.4)', FIN = 'rgba(12,12,12,.16)';
    const anims = [];
    const anime = function (e, images, options) {
      const a = e.animate(images, Object.assign({ fill: 'both' }, options));
      anims.push(a);
      return a;
    };
    const boiteP = r => ({ left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    document.body.classList.add('net');
    // the strip holds still while it is being laid down; on a phone it first sits exactly on a film
    const mi = vertical ? L / 2 : innerWidth / 2, hautB = bandeEl.offsetTop, rangs = $$('.rang', liste);
    if (vertical && span) {
      const decale = mi - S / 2 + PAS * 2.5;
      cible = Math.round((cible + decale) / PAS) * PAS - decale;
    }
    pos = cible;
    navette = 0;

    // going to the list, the row of the film under the playhead is brought into view
    const filmCourant = vertical ? luF : sous ? sous.f : -1;
    const nCourant = Math.max(0, visibles.indexOf(filmCourant));
    // ... and the list always starts on a whole row, never on a row cut by its top edge
    if (versListe && rangs[nCourant]) {
      const voulu = clamp(rangs[nCourant].offsetTop - liste.clientHeight / 2, 0, liste.scrollHeight - liste.clientHeight);
      let debut = 0;
      for (const r of rangs) if (r.offsetTop <= voulu + 1) debut = r.offsetTop;
      liste.scrollTop = debut;
    }
    const haut = liste.offsetTop - liste.scrollTop, gauche = liste.offsetLeft, large = liste.clientWidth;
    const bas = liste.offsetTop + liste.clientHeight;
    // where a film stands in the strip: the copy of it nearest the playhead, as a picture box and its foot line
    const source = function (f) {
      let it = null, p = 0, dm = 1e12;
      for (const i of items) {
        if (i.f !== f) continue;
        const q = vertical ? ((i.j * PAS - pos) % span + span) % span - PAS * 2.5 : ((i.x - pos + mi + MARGE) % span + span) % span - MARGE;
        const d = Math.abs(q + (vertical ? S : i.w) / 2 - mi);
        if (d < dm) { dm = d; it = i; p = q; }
      }
      if (!it) return null;
      const d = FILMS[f], actif = f === filmCourant;
      if (vertical) {
        // the travelling picture is cut by the edges of the strip exactly as the real one is; a picture that is
        // outside the strip is a line that comes from beyond the screen
        const y0 = hautB + p, y1 = y0 + S, a = clamp(y0, hautB, hautB + L), b = clamp(y1, hautB, hautB + L);
        if (b - a < 1) {
          const y = y1 <= hautB + 1 ? -30 : innerHeight + 30, ligne = { x: X0, y, w: W, h: 1 };
          return { actif, h: S, coupe: 0, o0: 0, gris: false, photo: true, image: affiche(f), S: ligne, F: ligne };
        }
        return { actif, h: S, coupe: y1 - b, o0: actif ? 1 : .35, gris: !!d.nb, photo: true, image: affiche(f),
          S: { x: X0, y: a, w: W, h: b - a }, F: { x: X0, y: b - 1, w: W, h: 1 } };
      }
      const x = clamp(p, -it.w - 80, innerWidth + 80), y = hautB + it.el.offsetTop, h = hp - 30;
      return { actif, h, coupe: 0, ecran: p + it.w > 40 && p < innerWidth - 40, o0: actif ? 1 : .38, gris: !actif || !!d.nb, photo: false, image: `affiches/${d.slug}-pellicule.jpg`,
        S: { x, y: y + 22, w: it.w - 3, h }, F: { x, y: y + 22 + h - 1, w: it.w - 3, h: 1 },
        petit: { transform: `translate(${x.toFixed(1)}px,${y}px) scale(.56)`, color: actif ? ENCRE : GRIS, opacity: 1 } };
    };
    // every row that can be seen travels, even one cut by the edge of the list: a row left behind would read as
    // the list hanging on. The row nearest the current film leaves first.
    const vues = [];
    rangs.forEach(function (r, n) {
      const y = haut + r.offsetTop;
      if (y + r.offsetHeight > liste.offsetTop && y < bas) vues.push({ r, n, y, h: r.offsetHeight });
    });
    const centre = vues.length ? vues.reduce((m, o) => Math.abs(o.n - nCourant) < Math.abs(m.n - nCourant) ? o : m).n : 0;
    let loin = 0;
    for (const o of vues) loin = Math.max(loin, Math.abs(o.n - centre));
    const PAS_T = 22, VOL = 950;
    let vole = false, volY0 = 0, volY1 = 0;   // phone: the big title travels to its row, from volY0 to volY1
    const DUREE_P = (versListe ? 140 : 0) + loin * PAS_T + VOL + 160;

    const sillage = function (o, rang) {
      if (!vole || o.n <= nCourant) return 230 + rang * 46;
      const f = clamp((volY0 - o.y) / Math.max(1, volY0 - volY1), 0, 1);
      return 140 + VOL * (f < .5 ? Math.cbrt(f / 4) : 1 - Math.cbrt(2 * (1 - f)) / 2) + 50;
    };
    // the row of the current film goes first, so that the others know the path of its travelling title
    vues.sort((a, b) => (b.n === nCourant) - (a.n === nCourant));
    for (const o of vues) {
      const c = source(visibles[o.n]);
      if (!c) continue;
      const rang = Math.abs(o.n - centre), titre = $('.titre', o.r);
      const R = { x: gauche, y: o.y, w: large, h: 1 };
      // the name of the film <-> the title of the row, for the clips that are on screen. A film whose clip is
      // out of sight (and, on a phone, every film: the pictures carry no name) keeps its title in its row, where
      // it only rises or leaves: titles flying in from beyond the screen pile up on the way.
      let nom = null, grand = null;
      if (vertical && c.actif && !vole) {
        const gros = $('#titres .t:not(.cache) .tl'), tg = gros && gros.firstElementChild, td = gros && gros.lastElementChild;
        const pg = titre.firstElementChild, pd = titre.lastElementChild;
        if (tg && pg && titre.offsetHeight < 36) {
          const a = tg.getBoundingClientRect(), z = td.getBoundingClientRect(), t = titre.getBoundingClientRect(), g = pg.getBoundingClientRect(), d = pd.getBoundingClientRect();
          const dy = new DOMMatrixReadOnly(getComputedStyle(titres).transform).m42 || 0, aTop = a.top - dy;
          const k = (z.right - a.left) / Math.max(1, d.right - g.left);
          if (k > .5 && k < 4) {
            c.ecran = vole = true; volY0 = aTop; volY1 = t.top;
            c.petit = { transform: `translate(${(a.left - (g.left - t.left) * k).toFixed(1)}px,${(aTop - (g.top - t.top) * k).toFixed(1)}px) scale(${k.toFixed(4)})`, color: ENCRE, opacity: 1 };
          }
        }
      }
      if (c.ecran) {
        nom = passage.appendChild(el('div', 'rang vol'));
        nom.appendChild(titre.cloneNode(true)).style.width = titre.offsetWidth + 'px';
        grand = { transform: `translate(${gauche + titre.offsetLeft}px,${haut + titre.offsetTop}px) scale(1)`, color: ENCRE, opacity: 1 };
        anime(titre, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE_P });
      }
      // the picture of the film <-> the rule of the row
      const trait = passage.appendChild(el('i', 'trait-v' + (c.gris ? ' gris' : '') + (c.photo ? ' photo' : '')));
      const im = trait.appendChild(el('b'));
      im.style.backgroundImage = `url("${c.image}")`;
      im.style.height = c.h + 'px';
      im.style.bottom = -c.coupe + 'px';
      const autres = [...o.r.children].filter(e => e !== titre || !nom);
      if (versListe) {
        const t0 = 140 + rang * PAS_T;
        if (nom) anime(nom, [c.petit, grand], { duration: VOL, delay: t0, easing: DOUX });
        // the picture closes into its foot line, still showing its image until it is nearly shut
        anime(trait, [
          Object.assign(boiteP(c.S), { backgroundColor: FOND, easing: DOUX }),
          Object.assign(boiteP(c.F), { backgroundColor: FORT, offset: .36, easing: DOUX }),
          Object.assign(boiteP(R), { backgroundColor: FIN }),
        ], { duration: VOL + 60, delay: t0 - 140 });
        anime(im, [{ opacity: c.o0 }, { opacity: c.o0, offset: .24 }, { opacity: 0, offset: .36 }, { opacity: 0 }], { duration: VOL + 60, delay: t0 - 140 });
        for (const e of autres) anime(e, [{ opacity: 0, transform: vertical ? 'translateY(14px)' : 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: vertical ? 620 : 520, delay: vertical ? sillage(o, rang) : t0 + VOL - 420, easing: SORTIE });
      } else {
        const t0 = rang * PAS_T;
        if (nom) anime(nom, [grand, c.petit], { duration: VOL, delay: t0, easing: DOUX });
        // ... and opens from it with its image there from the first moment
        anime(trait, [
          Object.assign(boiteP(R), { backgroundColor: FIN, easing: DOUX }),
          Object.assign(boiteP(c.F), { backgroundColor: FORT, offset: .64, easing: SORTIE }),
          Object.assign(boiteP(c.S), { backgroundColor: FOND }),
        ], { duration: VOL + 60, delay: t0 });
        anime(im, [{ opacity: 0 }, { opacity: 0, offset: .64 }, { opacity: c.o0, offset: .74 }, { opacity: c.o0 }], { duration: VOL + 60, delay: t0 });
        for (const e of autres) anime(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], vertical ? { duration: vole && o.n > nCourant ? 140 : 240, delay: vole && o.n > nCourant ? 0 : (loin - rang) * 26, easing: DOUX } : { duration: 160 });
      }
    }
    // the last rule of the list has no film of its own
    const dernier = vues.find(o => o.n === rangs.length - 1);
    if (dernier) {
      const l = passage.appendChild(el('i', 'trait-v'));
      Object.assign(l.style, boiteP({ x: gauche, y: dernier.y + dernier.h, w: large, h: 1 }));
      anime(l, versListe ? [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: .25 }, { opacity: 0 }], { duration: DUREE_P });
    }

    // the real pictures are replaced by the travelling ones for the whole passage
    for (const it of items) if (!it.loin) anime(it.el, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE_P });
    const noms = $$('.nompiste', piste), meubles = [$('.axe'), lu, regle, $('#poignee'), sonB];
    const FERME = 'translateX(-50%) scaleY(0)', OUVERT = 'translateX(-50%) scaleY(1)';
    // on a wide screen the filters belong to the list only: they come and go with it, inside the passage
    if (!vertical) {
      anime($('.filtres'), versListe ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }],
        versListe ? { duration: 420, delay: DUREE_P - 520 } : { duration: 1 });
    }
    if (versListe) {
      anime(liste, [{ opacity: 1 }, { opacity: 1 }], { duration: DUREE_P });
      for (const e of [...noms, ...meubles]) anime(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 });
      // the big title of the phone strip sinks away
      if (vole) anime(titres, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE_P });
      else anime(titres, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(26px)' }], { duration: 420, easing: DOUX });
      // the window closes into a line, as the clips do
      anime(fenetre, [{ transform: OUVERT }, { transform: FERME }], { duration: 560, easing: DOUX });
    } else {
      anime(bandeEl, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none' }], { duration: DUREE_P });
      for (const e of noms) anime(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: DUREE_P - 520 });
      for (const e of meubles) anime(e, [{ opacity: 0, transform: 'none' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: DUREE_P - 520 });
      if (vole) anime(titres, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE_P });   // the travelling copy lands exactly on it; the real one takes over when the passage ends
      else anime(titres, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: DUREE_P - 700, easing: SORTIE });
      anime(fenetre, [{ opacity: 1, transform: FERME }, { opacity: 1, transform: OUVERT }], { duration: 700, delay: Math.max(0, DUREE_P - 860), easing: SORTIE });
    }
    // the whole passage plays 1.7x faster: same choreography, same order, about 40% less time
    const VITESSE = 1.7;
    anims.forEach(a => { a.playbackRate = VITESSE; });
    setTimeout(() => finir(vers, anims), DUREE_P / VITESSE);
  }
  function finir(vers, anims) {
    // the target is only entered if nothing else moved the view during the passage
    if (!vers || vue() === (vers === 'liste' ? 'bande' : 'liste')) voir(vers);
    anims.forEach(a => a.cancel());
    passage.innerHTML = '';
    roulePenche = '';
    // the browser must take in the final state now, while transitions are still off: otherwise the view that
    // has just left is seen once more, fading out, when they come back on
    void getComputedStyle(liste).opacity;
    void getComputedStyle(bandeEl).opacity;
    // the views are in their final state; give them their own transitions back two frames later
    requestAnimationFrame(() => requestAnimationFrame(function () {
      document.body.classList.remove('net');
      enPassage = false;
      dernierGeste = performance.now();
    }));
  }
  bouton($('#accueil'), 'Flavyen Dupont, accueil');
  $('#accueil').onclick = () => { voir('bande'); };

  // ---------------------------------------------------------------- list
  const liste = $('#liste'), flottant = $('#flottant');
  const flot = { x: 0, y: 0, tx: 0, ty: 0, r: 0, f: -1 };
  const vignetteV = flottant.appendChild(el('video')); vignetteV.muted = vignetteV.loop = vignetteV.playsInline = true;
  vignetteV.addEventListener('playing', () => vignetteV.classList.add('vivant'));
  function construireListe() {
    liste.innerHTML = '';
    visibles.forEach(function (f, n) {
      const d = FILMS[f], r = bouton(el('a', 'rang'), d.g);
      const titre = el('span', 'titre');
      titre.appendChild(el('span', 'g', d.g));
      if (d.lien) titre.appendChild(el('span', 'x', d.lien));
      titre.appendChild(el('span', 'i', d.i));
      const roleEl = el('span', 'role mono', d.role);
      roleEl.title = d.role || '';   // the cell ellipsizes, hover reads it in full
      r.append(el('span', 'no mono', pad(n + 1)), titre, roleEl,
        el('span', 'cat mono', catNom(d.cat)), el('span', 'an mono', d.an && !String(d.i).includes(d.an) ? d.an : ''));
      function montrer(e, suivi) {
        const deja = flottant.classList.contains('on');
        flot.f = f;
        preparerFilms(f, suivi ? 500 : 150);
        $('img', flottant).src = affiche(f);
        // the hovered film plays in the little window, from its own loop (while the list scrolls: only once it rests on a name)
        vignetteV.classList.remove('vivant'); vignetteV.pause();
        clearTimeout(flot.t);
        flot.t = setTimeout(function () { if (flot.f === f && flottant.classList.contains('on')) { vignetteV.src = boucle(f); vignetteV.play().catch(function () {}); } }, suivi ? 260 : 0);
        flot.tx = e.clientX; flot.ty = e.clientY;
        if (tactile) { const q = r.getBoundingClientRect(); flot.h2 = q.height / 2; if (!suivi) flot.ty = q.top + q.height / 2; }
        if (!(suivi && deja)) { flot.x = flot.tx; flot.y = flot.ty; }
        flottant.classList.add('on');
        if (tactile) { $$('.rang.vu', liste).forEach(x => x.classList.toggle('vu', false)); r.classList.add('vu'); liste.classList.add('suivi'); }
      }
      r._f = f; r._montrer = montrer;
      r.addEventListener('pointerenter', function (e) { if (!tactile) montrer(e); });
      r.addEventListener('pointerleave', () => { if (tactile) return; flottant.classList.remove('on'); vignetteV.pause(); vignetteV.classList.remove('vivant'); });
      r.addEventListener('click', function (e) {
        // on a touch screen the first tap on a name shows its little preview, a second tap on it opens the film
        if (tactile && !(flottant.classList.contains('on') && flot.f === f)) { montrer(e); return; }
        const rect = flottant.classList.contains('on') ? flottant.getBoundingClientRect()
          : { left: e.clientX - 60, top: e.clientY - 40, width: 120, height: 80 };
        ouvrir(f, rect);
      });
      liste.appendChild(r);
    });
  }
  addEventListener('pointermove', function (e) { flot.tx = e.clientX; flot.ty = e.clientY; });
  // touch: a tap anywhere but on a name, or scrolling the list, puts the preview away
  addEventListener('pointerdown', function (e) { if (tactile && flottant.classList.contains('on') && !e.target.closest('.rang')) { flottant.classList.remove('on'); vignetteV.pause(); liste.classList.toggle('suivi', false); } });
  // touch: there is no hover, so while the list scrolls the preview follows the name that sits at the reading line
  let suiviR = 0;
  liste.addEventListener('scroll', function () {
    if (!tactile || suiviR) return;
    suiviR = requestAnimationFrame(function () {
      suiviR = 0;
      if (vue() !== 'liste' || ouvert) return;
      const b = liste.getBoundingClientRect(), mi = b.top + (Math.min(b.bottom, innerHeight) - b.top) * .42;
      let best = null, d = 1e9, y = 0;
      for (const r of liste.children) { const q = r.getBoundingClientRect(), c = q.top + q.height / 2; if (Math.abs(c - mi) < d) { d = Math.abs(c - mi); best = r; y = c; } }
      if (!best || !best._montrer) return;
      if (best._f !== flot.f || !flottant.classList.contains('on')) best._montrer({ clientX: innerWidth, clientY: y }, true);
      flot.ty = y; flot.h2 = best.getBoundingClientRect().height / 2;
    });
  }, { passive: true });
  function flotter(dt) {
    if (!flottant.classList.contains('on')) return;
    const ax = flot.x, fw = flottant.offsetWidth, fh = flottant.offsetHeight;
    flot.x += (flot.tx - flot.x) * damp(9, dt);
    flot.y += (flot.ty - flot.y) * damp(9, dt);
    // the picture leans with the speed of the hand
    flot.r += (clamp((flot.x - ax) / dt * .012, -14, 14) - flot.r) * damp(8, dt);
    // touch: the preview is docked at the right edge and stays inside the list, never over the header, the filters or the clocks
    const lb = tactile ? liste.getBoundingClientRect() : null;
    const x = (innerWidth < 700 || tactile) ? innerWidth - fw - 12 : clamp(flot.x + 24, 8, innerWidth - fw - 8);
    const yMin = lb ? Math.max(60, lb.top) : 60, yMax = lb ? Math.min(innerHeight, lb.bottom) - fh - 8 : innerHeight - fh - 8;
    // touch: the preview sits just under the name being read (above it when there is no room), so that name is never covered
    let y = flot.y - fh / 2;
    if (lb) { const h2 = (flot.h2 || 22) + 6; y = flot.y + h2; if (y > yMax) y = flot.y - h2 - fh; }
    y = clamp(y, yMin, Math.max(yMin, yMax));
    flottant.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) skewX(${(-flot.r).toFixed(2)}deg)`;
  }


  // ---------------------------------------------------------------- the film, full frame
  const film = $('#film'), fv = $('#fv');
  let courant = 0, origine = null, repos, prise = false, affichee = 0, tTexte = '', tPause = false;
  const COURBE = 'cubic-bezier(.7,0,.15,1)';
  const boite = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const ecran = () => ({ left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px' });

  // The cover loop fills the screen first; the real film (Vimeo) fades in over it once it is playing.
  const cadreV = $('#vimeo');
  let joueur = null, vt = 0, vd = 0, vpause = false, vmuet = false, qualites = [], qualite = 'auto';
  const fa = $('#fa');
  // The sound is on by default, and the viewer's choice is kept from film to film.
  // Safari and every iPhone only let a film sound if a tap reaches its player. So the players of the film in view and of
  // the ones beside it are made ready ahead, stopped and muted (loge); the tap that opens a film unmutes them all (autoriser),
  // and each then starts with its sound when its picture is in place. A film whose player was not ready in time starts
  // muted, the button says so, and the first tap on it brings the sound.
  const loge = new Map();
  // retenu: the film already runs under a transition and only shows once it is over
  let logeT = 0, retenu = false;
  const devoiler = function () { retenu = false; if (joueur && vt > .05) cadreV.classList.add('on'); };
  function installer(f) {
    if (loge.has(f)) return loge.get(f);
    // the player already exists: the film is swapped inside it (no new player, no new security check by Vimeo)
    const deja = loge.values().next().value;
    if (deja) {
      const id = FILMS[f].vimeo;
      loge.delete(deja.f); deja.f = f; loge.set(f, deja);
      deja.parti = false; deja.attend = true; deja.vu = false;
      deja.charge = (deja.charge || deja.j.ready()).catch(function () {}).then(function () { if (deja.f !== f) return; return deja.j.loadVideo(isNaN(+id) ? 'https://vimeo.com/' + id : +id); })
        .catch(function () {}).then(function () { if (deja.f === f) { deja.attend = false; return viserQualite(deja); } });
      return deja;
    }
    const fr = el('iframe');
    fr.src = `https://player.vimeo.com/video/${FILMS[f].vimeo}?autoplay=0&muted=1&controls=0&title=0&byline=0&portrait=0&dnt=1&playsinline=1`;
    fr.allow = 'autoplay; fullscreen; picture-in-picture';
    fr.tabIndex = -1;
    cadreV.appendChild(fr);
    const j = new window.Vimeo.Player(fr), e = { f, fr, j, pret: false, son: false };
    loge.set(f, e);
    e.charge = j.ready().then(function () { e.pret = true; return viserQualite(e); }).catch(function () {});
    j.on('playing', function () { if (j === joueur && !e.parti) { e.parti = true; j.getMuted().then(function (m) { if (j === joueur && m !== vmuet) poserSon(m, m); }).catch(function () {}); } });
    j.on('timeupdate', function (x) { if (j !== joueur || e.attend) return; vt = x.seconds; vd = x.duration; if (vt > .05 && !retenu) cadreV.classList.add('on'); });
    j.on('play', function () { if (j === joueur) vpause = false; });
    j.on('pause', function () { if (j === joueur) vpause = true; });
    j.on('ended', function () { if (j === joueur) voisin(1); });
    return e;
  }
  const retirer = e => { loge.delete(e.f); tuer(e.j, e.fr); };
  // the sharpest quality this screen can show is chosen while the film loads, so it starts in it instead of switching once it runs
  function viserQualite(e) {
    const f = e.f;
    e.qs = null;
    return Promise.race([e.j.getQualities(), new Promise(function (ok) { setTimeout(ok, 700); })]).then(function (qs) {
      if (!qs || e.f !== f) return;
      const l = qs.map(q => q.id).filter(q => q !== 'auto').sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
      if (!l.length) return;
      l.push('auto');
      const ecranP = Math.min(screen.width, screen.height) * (devicePixelRatio || 1) * .9;
      const q = l.filter(x => parseInt(x, 10) >= ecranP).pop() || l[0];
      return e.j.setQuality(q).then(function () { if (e.f === f) { e.qs = l; e.qv = q; } });
    }).catch(function () {});
  }
  const voisinDe = (f, s) => visibles[(visibles.indexOf(f) + s + visibles.length) % visibles.length];
  // once the eye rests on a film (strip, timeline, list), or while one plays: that film and its neighbours get their players
  function preparerFilms(f, delai) {
    clearTimeout(logeT);
    logeT = setTimeout(function () {
      if (!window.Vimeo || sobre || f < 0 || document.hidden || document.body.classList.contains('intro-on') || (ouvert && f !== courant)) return;
      // the one film player is made ahead and loads the film the eye rests on (film swapped inside it), so a click starts it at once
      if (!joueur && FILMS[f].vimeo) installer(f);
    }, delai);
  }
  function autoriser() {
    if (vmuet && !muetForce) return;
    for (const e of loge.values()) if (e.pret && !e.son && e.j !== joueur) { e.son = true; e.j.setMuted(false).catch(function () { e.son = false; }); }
  }
  document.addEventListener('click', autoriser, true);
  function monter(f) {
    demonter();
    const id = FILMS[f].vimeo;
    if (!id) return;
    if (window.Vimeo) return jouer(installer(f));
    // player.js is late or blocked: the film still plays muted; the controls come as soon as the API arrives, or are hidden after 5 s
    const fr = el('iframe', 'courant');
    fr.src = `https://player.vimeo.com/video/${id}?autoplay=1&muted=1&controls=0&title=0&byline=0&portrait=0&dnt=1&playsinline=1`;
    fr.allow = 'autoplay; fullscreen; picture-in-picture';
    fr.tabIndex = -1;
    cadreV.appendChild(fr);
    fr.onload = () => cadreV.classList.add('on');
    film.classList.add('sansapi');
    const tard = function () { if (fr.isConnected && !joueur && window.Vimeo && ouvert && courant === f) { fr.remove(); jouer(installer(f)); } };
    addEventListener('vimeo-ready', tard, { once: true });
    setTimeout(tard, 5000);
  }
  const pv = document.querySelector('script[src*="player.vimeo.com/api"]');
  if (pv) pv.addEventListener('load', () => dispatchEvent(new Event('vimeo-ready')));
  function jouer(e) {
    film.classList.remove('sansapi');
    const j = joueur = e.j, f0 = e.f;
    e.fr.classList.add('courant');
    const ici = () => j === joueur && ouvert && e.f === f0;
    const muet = () => { if (!ici()) return; poserSon(true, true); return j.setMuted(true).then(() => j.play()).catch(function () {}); };
    (e.charge || j.ready()).then(function () {
      if (!ici()) return;
      j.setVolume(niveau).catch(function () {});
      if (e.vu) { e.vu = false; j.setCurrentTime(0).catch(function () {}); }   // the same film opened again starts from its beginning
      (vmuet ? j.setMuted(true) : e.son ? Promise.resolve() : j.setMuted(false)).catch(function () {}).then(() => ici() && j.play()).then(function () { e.joue = true; }).catch(function (x) { if (x && x.name === 'NotAllowedError') return muet(); });
      // refused without a word: start it muted rather than leave it stopped. A film that is only slow to load is NOT a refusal:
      // the net waits 6 s and leaves alone a film whose start was accepted
      e.joue = false;
      setTimeout(function () { if (ici() && !e.joue && !e.parti && !vt && !vmuet) j.getPaused().then(p => p && muet()).catch(function () {}); }, 6000);
      // start at the sharpest quality this screen can show (4K on a big screen, 1080p on a phone: more would only be slower); the 화질 button then lets the viewer step down
      if (e.qs) { qualites = e.qs.slice(); qualite = e.qv; $('#qualiteTxt').textContent = qualite === 'auto' ? 'Auto' : qualite; $('#qualite').classList.add('dispo'); return; }
      return j.getQualities().then(function (qs) {
        if (!ici()) return;
        qualites = qs.map(q => q.id).filter(q => q !== 'auto').sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
        if (!qualites.length) { $('#qualite').classList.remove('dispo'); return; }
        qualites.push('auto');
        const ecranP = Math.min(screen.width, screen.height) * (devicePixelRatio || 1) * .9;
        return regler(qualites.filter(q => parseInt(q, 10) >= ecranP).pop() || qualites[0]);
      });
    }).catch(function () {});
    preparerFilms(e.f, 700);
  }
  function regler(q) {
    if (!joueur) return;
    return joueur.setQuality(q).then(function () {
      qualite = q;
      $('#qualiteTxt').textContent = q === 'auto' ? 'Auto' : q;
      $('#qualite').classList.add('dispo');
    }).catch(function () {
      // Vimeo only allows this on some accounts: without it, the control stays hidden and Vimeo picks by itself
      $('#qualite').classList.remove('dispo');
    });
  }
  function qualiteSuivante() {
    if (qualites.length) regler(qualites[(qualites.indexOf(qualite) + 1) % qualites.length]);
  }
  // the full-HD still of the film: shown sharp while the film itself gets ready
  // How a film sits on the screen. It is shown whole, with one exception: when the screen is only a little wider
  // than the film, the thin black bands left and right read as a mistake, so the film is enlarged to the full
  // width and loses a sliver at the top and the foot (never more than REMPLIR of its height). The sides of a
  // film are never cut, and a film much narrower than the screen (square, vertical) keeps its bands.
  const REMPLIR = .12;
  function echelle(f) {
    const d = FILMS[f], k = (innerWidth / innerHeight) / (d.l / d.h || 16 / 9);
    return k > 1 && 1 - 1 / k <= REMPLIR ? k : 1;
  }
  const ajuster = (image, f) => { image.style.objectFit = echelle(f) > 1 ? 'cover' : 'contain'; };
  function recadrer() {
    film.style.setProperty('--ky', echelle(courant).toFixed(4));
    ajuster(fa, courant);
  }
  function nettete(f) {
    fa.classList.remove('on');
    const im = new Image();
    im.onload = function () {
      if (!ouvert || courant !== f) return;
      fa.src = im.src;
      fa.classList.add('on');
    };
    im.src = nette(f);
  }
  function etiquetteFilmSon() { $('#sonTxt').textContent = vmuet ? T('Son coupé', 'Sound off', '소리 끔') : T('Son', 'Sound', '소리'); }
  // muted by the browser, not by the viewer: the first tap on the film then brings the sound instead of pausing
  let muetForce = false;
  function poserSon(muet, force) {
    muetForce = !!force;
    vmuet = muet;
    etiquetteFilmSon();
    $('#son').classList.toggle('actif', !muet);
  }
  function demonter() {
    cadreV.classList.remove('on');
    retenu = false;
    const enCours = [...loge.values()].find(e => e.j === joueur);
    joueur = null;
    // the player is kept, stopped and out of sight: the next film is swapped inside it
    if (enCours) { enCours.vu = true; enCours.fr.classList.remove('courant'); enCours.j.pause().catch(function () {}); }
    $$('iframe.courant', cadreV).forEach(fr => fr.remove());
    vt = vd = 0; vpause = false;
    qualites = []; qualite = 'auto';
    poserSon(muetForce ? false : vmuet);
  }

  function charger(f, attendre) {
    courant = f;
    recadrer();
    const d = FILMS[f], n = visibles.indexOf(f);
    fv.poster = affiche(f);
    fv.src = boucle(f);
    film.classList.add('attente');
    fv.loop = true;
    fv.play().catch(function () {});
    $('#fNo').textContent = `${pad(n + 1)} — ${pad(visibles.length)}`;
    construireTuiles();
    fiche(f, n);
    affichee = 0;
    if (attendre) demonter(); else { monter(f); nettete(f); }
  }
  // a command in the site's own form: squares holding a Korean word, captioned in French
  function carres(ko, fr, tag) {
    const b = el(tag || 'button', 'btn'), k = el('span', 'k');
    for (const ch of ko) k.appendChild(el('b', '', ch));
    b.append(k, el('span', 'mono', fr));
    return b;
  }
  // The credits are a générique: they hang on a centre line, roles on the left, names on the right,
  // and they roll up over the film like the end credits of a film.
  const roule = $('#fiche');
  const gen = { y: 0, vu: 0, pause: 0, prise: false, p: 0 };
  function fiche(f, n) {
    const d = FILMS[f];
    roule.innerHTML = '';
    const ligne = function (gauche, droite, cls) {
      const r = el('div', 'gl' + (cls ? ' ' + cls : ''));
      r.append(el('div', 'ga mono', gauche), droite);
      roule.appendChild(r);
    };
    const titre = el('div', 'gd');
    titre.append(el('h2', '', d.g), el('h3', '', (d.lien ? d.lien + ' ' : '') + d.i));
    ligne([`${T('N°', 'No.', '번호')} ${pad(n + 1)} / ${pad(visibles.length)}`, etiquette(d)].filter(Boolean).join(' · '), titre, 'gtitre');
    if (d.texte.length) {
      const t = el('div', 'gd gtexte');
      for (const p of d.texte) t.appendChild(el('p', '', p));
      ligne('Note', t, 'gnote');
    }
    for (const [role, noms] of d.credits) {
      const dd = el('div', 'gd');
      for (const nom of noms) dd.appendChild(el('span', '', nom));
      ligne(role, dd);
    }
    if (d.vimeo) {
      const v = carres('보기', T('Voir sur Vimeo ↗', 'Watch on Vimeo ↗', 'Vimeo에서 보기 ↗'), 'a'), dd = el('div', 'gd');
      v.href = `https://vimeo.com/${d.vimeo}`;
      v.target = '_blank';
      v.rel = 'noopener';
      dd.appendChild(v);
      ligne('Vimeo', dd, 'gfin');
    }
    gen.y = gen.vu = innerHeight * .78;
  }
  function info(on) {
    film.classList.toggle('info', on);
    $('#info').classList.toggle('actif', on);
    if (on) { gen.y = gen.vu = innerHeight * .78; gen.pause = 0; }
  }
  // it rolls by itself; the wheel or a drag takes it over for a moment
  function rouleGenerique(dt) {
    if (!film.classList.contains('info')) return;
    if (!gen.prise && performance.now() > gen.pause) gen.y -= 44 * dt;
    gen.y = clamp(gen.y, innerHeight * .5 - roule.offsetHeight, innerHeight * .78);
    gen.vu += (gen.y - gen.vu) * damp(10, dt);
    roule.style.transform = `translate3d(0,${gen.vu.toFixed(1)}px,0)`;
  }

  // the picture you clicked grows until it is the screen
  const leve = r => ({ left: r.left - r.width * .07, top: r.top - r.height * .14 - 46, width: r.width * 1.14, height: r.height * 1.14 });
  let choisie = null;
  // the picture that is in flight is hidden in the strip, so it is never seen twice
  function cacher(e) {
    if (choisie) choisie.style.visibility = '';
    choisie = e || null;
    if (choisie) choisie.style.visibility = 'hidden';
  }
  // the rest of the site is inert while the film is open, so Tab and screen readers stay inside it
  // the page behind falls back in depth while a film comes forward, and rises again when it leaves (wide screens)
  let recul = [];
  function profondeur(on) {
    recul.forEach(a => a.cancel()); recul = [];
    if (leger || vertical || !matchMedia('(hover: hover)').matches) return;
    const loin = { transform: 'scale(.9)', filter: 'blur(14px)', opacity: 0 }, pres = { transform: 'none', filter: 'blur(0px)', opacity: 1 };
    recul = $$('.tete, #bande, #liste, #contact, #sonAccueil, #lu, #regle, .axe, .pied').filter(e => getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0).map(e => e.animate(on ? [pres, loin] : [loin, pres],
      { duration: on ? 900 : 750, easing: on ? 'cubic-bezier(.3,0,.2,1)' : 'cubic-bezier(.16,1,.3,1)', delay: on ? 0 : 120, fill: 'both' }));
    if (!on) recul.forEach(a => { a.onfinish = () => a.cancel(); });
  }
  const serre = r => ({ left: r.left + r.width * .035, top: r.top + r.height * .035, width: r.width * .93, height: r.height * .93 });
  const large = r => ({ left: r.left - r.width * .03, top: r.top - r.height * .03, width: r.width * 1.06, height: r.height * 1.06 });
  const fond = on => $$('.tete, #bande, #liste, #contact').forEach(e => { e.inert = on; });
  let fermant = false, finFermer = null, tOuvrir = [], opener = null;
  function ouvrir(f, rect, depuis) {
    if (fermant && finFermer) finFermer();
    if (ouvert) return;
    if (!sansHistoire) empiler({ v: vue(), film: FILMS[f].slug }, '#film/' + FILMS[f].slug);
    ouvert = true;
    origine = rect;
    clearTimeout(reveil);
    quitter(survol);
    cacher(depuis);
    document.body.classList.add('film', 'sorti');
    opener = document.activeElement;
    film.setAttribute('role', 'dialog');
    film.setAttribute('aria-modal', 'true');
    film.setAttribute('aria-label', FILMS[f].g);
    fond(true);
    $('#retour').focus({ preventScroll: true });
    charger(f, true);
    // the film draws back a little, then bursts to the full screen and settles; it already loads underneath
    profondeur(true);
    const a = fv.animate([
      Object.assign(boite(rect), { easing: 'cubic-bezier(.4,0,.6,1)' }),
      Object.assign(boite(serre(rect)), { offset: .2, easing: 'cubic-bezier(.66,0,.12,1)' }),
      ecran(),
    ], { duration: 1250, fill: 'both' });
    a.onfinish = function () { a.cancel(); };
    tOuvrir = [setTimeout(function () { if (ouvert && !fermant) film.classList.add('sombre'); }, 150),
    setTimeout(function () { if (ouvert && !fermant && courant === f) { monter(f); retenu = true; } }, 40),
    setTimeout(function () {
      if (!ouvert || fermant) return;
      film.classList.add('pret');
      eveil();
      if (courant === f) { nettete(f); devoiler(); }
    }, 1000)];
  }
  function fermer() {
    if (!ouvert || fermant) return;
    // the film was pushed on the history: closing it steps back, popstate comes here again to do the closing
    if (!parHistoire && history.state && history.state.film) { history.back(); return; }
    fermant = true;
    tOuvrir.forEach(clearTimeout);
    fond(false);
    film.removeAttribute('role'); film.removeAttribute('aria-modal'); film.removeAttribute('aria-label');
    info(false);
    atterrir();
    film.classList.remove('pret', 'repos', 'sombre', 'attente', 'sansapi');
    clearTimeout(repos);
    demonter();
    // go back to where that film is now, if it is on screen
    let rect = origine, place = null;
    if (vue() === 'bande' && !vertical) {
      placer(courant);
      temps(0.016, performance.now());
      rect = fenetre.getBoundingClientRect();
      place = fenetre;
    } else if (vue() === 'bande') {
      const it = items.find(i => i.f === courant && i.vis);
      if (it) { rect = it.el.getBoundingClientRect(); place = it.el; }
    }
    cacher(place);
    profondeur(false);
    const a = fv.animate([
      Object.assign(ecran(), { easing: 'cubic-bezier(.6,0,.1,1)' }),
      Object.assign(boite(large(rect)), { offset: .7, easing: 'cubic-bezier(.3,1.5,.5,1)' }),
      boite(rect),
    ], { duration: 900, fill: 'both' });
    // the sharp picture of the film shrinks with it and melts into the moving preview: nothing is left hanging over the page
    const b = fa.classList.contains('on') ? fa.animate([
      Object.assign(ecran(), { opacity: 1, easing: 'cubic-bezier(.6,0,.1,1)' }),
      Object.assign(boite(large(rect)), { opacity: 0, offset: .7 }),
      Object.assign(boite(rect), { opacity: 0 }),
    ], { duration: 900, fill: 'both' }) : null;
    setTimeout(() => document.body.classList.remove('sorti'), 200);
    finFermer = function () {
      finFermer = null;
      a.cancel();
      fa.style.transition = 'none'; fa.classList.remove('on'); void fa.offsetWidth; fa.style.transition = '';
      if (b) b.cancel();
      fv.pause();
      cacher(null);
      document.body.classList.remove('film', 'sorti');
      fermant = false;
      ouvert = false;
      demonter();
      preparerFilms(courant, 600);
      preparer(sousF);
      dernierGeste = performance.now();
      luF = -1;
      if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
      opener = null;
    };
    a.onfinish = function () { if (finFermer) finFermer(); };
  }
  // Between two films, a swipe: the film you were watching slides out to one side as the next one slides in from
  // the other (from the right for the next film, from the left for the previous one), both as their sharp stills.
  const dessous = film.insertBefore(el('img'), cadreV), arrive = film.insertBefore(el('img'), cadreV);
  dessous.className = arrive.className = 'glisse';
  dessous.alt = arrive.alt = '';
  let enVol = false, vol = [];
  function atterrir() {
    fa.style.transition = '';
    vol.forEach(a => a.cancel());
    vol = [];
    dessous.classList.remove('on');
    arrive.classList.remove('on');
    enVol = false;
  }
  function voisin(sens) {
    if (enVol || fermant) return;
    const n = Math.max(0, visibles.indexOf(courant)), suivant = visibles[(n + sens + visibles.length) % visibles.length];
    // the address follows the film on screen, so a shared link opens this one
    try { history.replaceState(Object.assign({}, history.state, { film: FILMS[suivant].slug }), '', '#film/' + FILMS[suivant].slug); } catch (e) {}
    if (leger) return charger(suivant);
    enVol = true;
    dessous.src = nette(courant);
    ajuster(dessous, courant);
    dessous.classList.add('on');
    fa.style.transition = 'none';
    fa.classList.remove('on');
    charger(suivant, true);
    if (window.Vimeo && FILMS[suivant].vimeo) installer(suivant);
    const im = new Image();
    im.src = nette(suivant);
    const partir = function () {
      if (!enVol || courant !== suivant) return;
      arrive.src = im.src;
      ajuster(arrive, suivant);
      arrive.classList.add('on');
      retenu = true;
      monter(suivant); retenu = true;
      const o = { duration: 620, easing: 'cubic-bezier(.6,0,.1,1)', fill: 'both' };
      vol = [
        dessous.animate([{ transform: 'none' }, { transform: `translateX(${-sens * 100}%)` }], o),
        arrive.animate([{ transform: `translateX(${sens * 100}%)` }, { transform: 'none' }], o),
      ];
      vol[1].onfinish = function () {
        // the sharp still stays in place under the film, which fades in over it once it plays
        fa.src = im.src;
        fa.classList.add('on');
        void fa.offsetWidth;
        fa.style.transition = '';
        atterrir();
        devoiler();
      };
    };
    // the sharp still has 250 ms to arrive, then the slide goes anyway
    let parti = false; const une = function () { if (!parti) { parti = true; partir(); } };
    setTimeout(une, 250);
    im.decode ? im.decode().then(une, une) : (im.onload = im.onerror = une);
  }
  function basculer() {
    if (joueur) vpause ? joueur.play().catch(function () {}) : joueur.pause().catch(function () {});
  }
  function son() {
    if (!joueur) return;
    poserSon(!vmuet);
    reglerSon(!vmuet);
    const j = joueur;
    // muting: the volume slides down, then the mute flag
    if (vmuet) { fondre(j, niveau, 0, 160, function () { if (vmuet) j.setMuted(true).catch(function () {}); }); return; }
    // unmuting inside the Vimeo frame: the mute flag inside the tap, the volume slides up, then make sure the film is still playing
    j.setVolume(0).catch(function () {});
    j.setMuted(false).catch(function () {}).then(function () { if (j !== joueur || vmuet) return; fondre(j, 0, niveau, 260); if (!vpause && ouvert) j.play().catch(function () {}); });
  }
  function aller(t) {
    if (joueur && vd) joueur.setCurrentTime(clamp(t, 0, vd - .2)).catch(function () {});
  }
  fv.addEventListener('playing', function () { film.classList.remove('attente'); if (ouvert) eveil(); });
  function eveil() {
    film.classList.remove('repos');
    clearTimeout(repos);
    repos = setTimeout(function () {
      if (ouvert && !fermant && !vpause && !prise && fv.readyState >= 3 && !film.classList.contains('info')) film.classList.add('repos');
    }, 1800);
  }
  // ---- the bar: one row of manuscript tiles, the film itself: its tiles fill with grey-blue ink as it plays.
  const tRegle = $('#tRegle'), tTemps = $('#tTemps');
  let NT = 0, tEncres = [], tCases = [], tCourante = -1, tDuree = -1;
  function construireTuiles() {
    // as many tiles as the width allows (about 30 px each), so a long title is not cut on a narrower window
    const n = innerWidth < 700 ? 20 : clamp(Math.floor((innerWidth - 40) / 30), 28, 60);
    if (n !== NT) {
      NT = n;
      film.style.setProperty('--nt', n);
      tRegle.innerHTML = tTemps.innerHTML = '';
      tEncres = []; tCases = []; tCourante = -1; tDuree = -1;
      for (let i = 0; i < n; i++) {
        const t = tRegle.appendChild(el('div', 'tk' + (i % 5 ? '' : ' maj')));
        if (i % 5 === 0) t.appendChild(el('span'));
        const c = tTemps.appendChild(el('div', 'tu'));
        tEncres.push(c.appendChild(el('div', 'enc')));
        tCases.push(c);
      }
    }
    film.style.setProperty('--ct', tTemps.getBoundingClientRect().width / NT + 'px');
  }
  function viser(e) {
    const r = tTemps.getBoundingClientRect(), fr = clamp((e.clientX - r.left) / r.width, 0, .9999), i = Math.floor(fr * NT);
    tCases.forEach((c, j) => c.classList.toggle('hov', j === i));
    if (prise) aller(fr * vd);
  }
  tTemps.addEventListener('pointerdown', function (e) { prise = true; tTemps.setPointerCapture(e.pointerId); viser(e); });
  tTemps.addEventListener('pointermove', viser);
  tTemps.addEventListener('pointerup', function () { prise = false; });
  tTemps.addEventListener('pointerleave', function () { if (!prise) tCases.forEach(c => c.classList.remove('hov')); });
  $('#pause').onclick = basculer;
  // on a touch screen, the tap that brings the hidden buttons back only shows them; it does not pause the film
  let tapReveil = false;
  $('#voile').addEventListener('click', function () { if (muetForce) { tapReveil = false; return son(); } if (tapReveil) { tapReveil = false; return; } basculer(); });
  $('#retour').onclick = fermer;
  $('#son').onclick = son;
  $('#qualite').onclick = qualiteSuivante;
  $('#info').onclick = () => info(!film.classList.contains('info'));
  // scrolling down (or swiping up) shows the credits; scrolling back up from their start hides them
  film.addEventListener('wheel', function (e) {
    if (!ouvert) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, sur = film.classList.contains('info');
    if (!sur && dy > 25) info(true);
    else if (sur && dy < -25 && gen.y >= innerHeight * .78 - 6) info(false);
  }, { passive: true });
  let ty0 = null;
  film.addEventListener('touchstart', function (e) { ty0 = e.target.closest('#tTemps, .ui .btn') ? null : e.touches[0].clientY; }, { passive: true });
  film.addEventListener('touchmove', function (e) {
    if (ty0 === null || !ouvert) return;
    const d = ty0 - e.touches[0].clientY, sur = film.classList.contains('info');
    if (!sur && d > 70) { info(true); ty0 = null; }
    else if (sur && d < -70 && gen.y >= innerHeight * .78 - 6) { info(false); ty0 = null; }
  }, { passive: true });
  const generique = $('#generique');
  generique.addEventListener('wheel', function (e) {
    e.preventDefault();
    gen.y -= e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    gen.pause = performance.now() + 1800;
  }, { passive: false });
  generique.addEventListener('pointerdown', function (e) { gen.prise = true; gen.p = e.clientY; generique.setPointerCapture(e.pointerId); });
  generique.addEventListener('pointermove', function (e) {
    if (!gen.prise) return;
    gen.y += e.clientY - gen.p;
    gen.p = e.clientY;
  });
  const lacherGen = function () { gen.prise = false; gen.pause = performance.now() + 1800; };
  generique.addEventListener('pointerup', lacherGen);
  generique.addEventListener('pointercancel', lacherGen);
  $('#prec').onclick = () => voisin(-1);
  $('#suiv').onclick = () => voisin(1);
  film.addEventListener('pointermove', eveil);
  film.addEventListener('pointerdown', function (e) { tapReveil = e.pointerType !== 'mouse' && film.classList.contains('repos'); eveil(); });

  function lecteur(dt) {
    if (!ouvert) return;
    rouleGenerique(dt);
    // the film's own time once it plays; until then, the loop that is on screen
    const duree = vd || fv.duration || 0, temps = vd ? vt : fv.currentTime || 0;
    const reel = duree ? temps / duree * NT : 0;
    affichee += (reel - affichee) * damp(12, dt);
    if (Math.abs(reel - affichee) < .002) affichee = reel;
    const i = Math.min(NT - 1, Math.floor(affichee));
    for (let j = 0; j < NT; j++) {
      const v = j < i ? 1 : j === i ? affichee - i : 0;
      if (tEncres[j]._v !== v) tEncres[j].style.transform = `scaleX(${tEncres[j]._v = v})`;
    }
    if (i !== tCourante) {
      if (tCases[tCourante]) tCases[tCourante].classList.remove('cur');
      tCases[i].classList.add('cur');
      tCourante = i;
    }
    if (duree !== tDuree) {
      tDuree = duree;
      $$('.tk span', tRegle).forEach(function (s, j) { s.textContent = duree ? tc(j * 5 / NT * duree).slice(3) : ''; });
    }
    const texte = duree ? `${tc(temps)} / ${tc(duree)}` : '';
    if (texte !== tTexte) $('#fTc').textContent = tTexte = texte;
    if (vpause !== tPause) {
      tPause = vpause;
      $('#pauseTxt').textContent = vpause ? T('Lecture', 'Play', '재생') : T('Pause', 'Pause', '일시정지');
      $('#pause').classList.toggle('actif', vpause);
      $$('#pause .k b').forEach((b, k) => { b.textContent = (vpause ? '재생' : '멈춤')[k]; });
    }
  }

  document.addEventListener('click', function (e) { const b = e.target.closest('button, a.btn'); if (b && b.blur && e.detail) b.blur(); }, true);

  addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (!ouvert && (e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'button') { e.preventDefault(); t.click(); return; }
    // a focused control keeps its native keys (Space/Enter/arrows); only Escape is ours
    if (e.key !== 'Escape' && t.closest && t.closest('button, input, select, textarea')) return;
    if (ouvert) {
      if (fermant) return;
      if (e.key === 'Escape') fermer();
      else if (e.key === ' ') { e.preventDefault(); basculer(); }
      else if (e.key === 'ArrowRight') e.shiftKey ? voisin(1) : aller(vt + 5);
      else if (e.key === 'ArrowLeft') e.shiftKey ? voisin(-1) : aller(vt - 5);
      else if (e.key === 'm') son();
      else if (e.key === 'i') info(!film.classList.contains('info'));
      eveil();
      return;
    }
    if (e.key === 'Escape' && vue() !== 'bande') voir('bande');
    else if (e.key === ' ' && !vertical && vue() === 'bande') { e.preventDefault(); navetter(navette || !arret ? 0 : 1); }
    else if (!vertical && vue() === 'bande' && 'jklJKL'.includes(e.key) && e.key.length === 1) navetter({ j: -1, k: 0, l: 1 }[e.key.toLowerCase()]);
    else if (!vertical && vue() === 'bande' && (e.key === '+' || e.key === '=')) viserZoom(zc * 1.4);
    else if (!vertical && vue() === 'bande' && (e.key === '-' || e.key === '_')) viserZoom(zc / 1.4);
    else if (!vertical && vue() === 'bande' && e.key === '0') viserZoom(1);
    else if (vue() !== 'bande') return;
    else if (!vertical && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) regleHauteur(hp + (e.key === 'ArrowUp' ? 8 : -8));
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') vertical ? pousser(PAS) : sauter(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') vertical ? pousser(-PAS) : sauter(-1);
  });

  // contact: a cue to scroll while there is more text below; once the page has been scrolled it is gone
  const pageContact = $('#contact'), indiceContact = $('#indiceContact');
  // where the browser can tie the header to the scroll by itself (style.css), the script stays out of it: no lag behind the text
  const suitSeul = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
  let contactDefile = false;
  function indiquerContact() {
    const reste = pageContact.scrollHeight - pageContact.clientHeight - pageContact.scrollTop;
    indiceContact.classList.toggle('visible', vue() === 'contact' && !contactDefile && reste > 24);
  }
  pageContact.addEventListener('scroll', function () { if (pageContact.scrollTop > 8) contactDefile = true; if (!suitSeul) document.body.style.setProperty('--dy', pageContact.scrollTop + 'px'); indiquerContact(); }, { passive: true });
  addEventListener('resize', indiquerContact);
  // the scroll hint shows for a moment when Contact opens, then goes by itself
  let finIndice;
  new MutationObserver(function () { contactDefile = false; pageContact.scrollTop = 0; setTimeout(indiquerContact, 700); clearTimeout(finIndice); finIndice = setTimeout(function () { contactDefile = true; indiquerContact(); }, 3200); }).observe(document.body, { attributes: true, attributeFilter: ['data-vue'] });

  // ---------------------------------------------------------------- contact: a click on the address copies it
  $('#courriel').onclick = function (e) {
    const f = $('.f', this), adresse = this.dataset.copie;
    if (!navigator.clipboard) return; // the real href opens the mail app
    e.preventDefault();
    const dire = function (t) { f.textContent = t; setTimeout(function () { f.textContent = T('Copier', 'Copy', '복사'); }, 1600); };
    navigator.clipboard.writeText(adresse).then(function () { dire(T('Copié', 'Copied', '복사됨')); }, function () { dire(T('Échec', 'Copy failed', '실패')); location.href = 'mailto:' + adresse; });
  };

  // ---------------------------------------------------------------- the cursor: a red square that frames a command when it is over one
  const curseur = $('#curseur');
  const cz = { x: 0, y: 0, w: 26, h: 26, tx: 0, ty: 0, tw: 26, th: 26, vu: false };
  if (!tactile) addEventListener('pointermove', function (e) {
    const b = e.target.closest ? e.target.closest('.btn') : null;
    const tu = e.target.closest ? e.target.closest('#tTemps .tu') : null;
    if (tu) {
      // over the time bar it sticks to the tile under it and takes its size
      const r = tu.getBoundingClientRect();
      cz.tx = r.left; cz.ty = r.top; cz.tw = r.width; cz.th = r.height;
    } else if (b) {
      const r = ($('.k, .ico', b) || b).getBoundingClientRect();
      cz.tx = r.left - 4; cz.ty = r.top - 4; cz.tw = r.width + 8; cz.th = r.height + 8;
    } else {
      cz.tx = e.clientX - 13; cz.ty = e.clientY - 13; cz.tw = cz.th = 26;
    }
    if (cz.vu) return;
    cz.vu = true;
    cz.x = cz.tx; cz.y = cz.ty;
    curseur.style.opacity = 1;
  });
  function curser(dt) {
    if (!cz.vu) return;
    const k = damp(20, dt);
    cz.x += (cz.tx - cz.x) * k; cz.y += (cz.ty - cz.y) * k;
    cz.w += (cz.tw - cz.w) * k; cz.h += (cz.th - cz.h) * k;
    curseur.style.transform = `translate3d(${cz.x.toFixed(1)}px,${cz.y.toFixed(1)}px,0)`;
    curseur.style.width = cz.w.toFixed(1) + 'px';
    curseur.style.height = cz.h.toFixed(1) + 'px';
  }

  // ---------------------------------------------------------------- two clocks: where he is from, where he works
  const fmt = zone => new Intl.DateTimeFormat('fr-FR', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const fS = fmt('Asia/Seoul'), fP = fmt('Europe/Paris');
  function horloge() {
    const d = new Date();
    $('#heures').textContent = $('#heures2').textContent = `Paris ${fP.format(d)}\u2003${T('Séoul', 'Seoul', '서울')} ${fS.format(d)}`;
  }

  // ---------------------------------------------------------------- start
  let largeurVue = 0, hauteurVue = 0;
  function taille() {
    vertical = innerWidth < 700 || innerHeight < 470; // the edit timeline on a wide screen as before, the vertical strip on a phone (also in landscape: the timeline needs ~470px of height)
    document.body.classList.toggle('temps', !vertical);
    tailleRegle();
    // a shorter window leaves less room for tall tracks
    if (!vertical) regleHauteur(hp);
    // in-app browsers (WhatsApp, Instagram) open in a short window that grows after: a big change of height rebuilds the strip too, the toolbar's small one does not
    if (innerWidth !== largeurVue || (vertical && Math.abs(bandeEl.clientHeight - hauteurVue) > 120)) {
      largeurVue = innerWidth; hauteurVue = bandeEl.clientHeight;
      construireBande();
      construireTitres();
      ajusterTitres();
    } else {
      if (vertical) L = bandeEl.clientHeight;
      ajusterTitres();
    }
    if (ouvert) { construireTuiles(); recadrer(); }
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { if (sonOn && vw && !document.body.classList.contains('intro-on')) vw.play().catch(function () {}); return; }
    vif.pause();
    if (vw) vw.pause().catch(function () {});
    if (joueur) joueur.pause().catch(function () {});
  });
  let avant = 0;
  function image(ms) {
    const brut = (ms - avant) / 1000, dt = clamp(brut, .001, .05);
    avant = ms;
    // while the intro covers the site nothing under it needs to move or decode
    if (document.body.classList.contains('intro-on')) { if (!vif.paused) vif.pause(); requestAnimationFrame(image); return; }
    if (!leger && brut < .5) {
      lent = brut > .034 ? lent + brut : Math.max(0, lent - brut * .5);
      if (lent > 1.6) alleger();
    }
    vertical ? bande(dt, ms) : temps(dt, ms);
    dessinerRegle();
    flotter(dt);
    lecteur(dt);
    curser(dt);
    requestAnimationFrame(image);
  }
  addEventListener('popstate', function (e) {
    const et = e.state || (['liste', 'contact'].includes(location.hash.slice(1)) ? { v: location.hash.slice(1) } : {});
    if (enPassage || document.body.classList.contains('intro-on')) return;
    sansHistoire = parHistoire = true;
    if (et.film) {
      const f = FILMS.findIndex(d => d.slug === et.film);
      if (f >= 0 && !ouvert) { voir(et.v || 'bande'); ouvrir(f, new DOMRect(innerWidth / 2 - 80, innerHeight / 2 - 45, 160, 90)); }
    } else {
      if (ouvert) fermer();
      voir(et.v || 'bande');
    }
    sansHistoire = parHistoire = false;
  });
  // a link such as #contact or #film/slug is followed once the intro is out of the way
  function suivreLien() {
    const h = hashDepart.slice(1), m = h.match(/^film\/(.+)$/);
    sansHistoire = true;
    if (m) {
      const f = FILMS.findIndex(d => d.slug === m[1]);
      if (f >= 0) { sansHistoire = false; ouvrir(f, new DOMRect(innerWidth / 2 - 80, innerHeight / 2 - 45, 160, 90)); }
    } else if (['liste', 'contact'].includes(h)) { voir(h); }
    sansHistoire = false;
  }
  if (document.body.classList.contains('intro-on')) {
    const attente = new MutationObserver(function () {
      if (document.body.classList.contains('intro-on')) return;
      attente.disconnect();
      suivreLien();
    });
    attente.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } else setTimeout(suivreLien, 300);
  // a language switch redoes every text the script built: filters, track names, list, labels, hints, credits, clock
  function relangue() {
    if (!ready) return;
    construireFiltres();
    construireListe();
    etiquetteSon();
    etiquetteFilmSon();
    tPause = !vpause;   // the timeline refresh rewrites the pause label
    horloge();
    if (ouvert) fiche(courant, visibles.indexOf(courant));
  }
  let ready = false;
  poserLangue(langue);
  for (const b of document.querySelectorAll('#langues button')) b.addEventListener('click', () => poserLangue(b.dataset.l));
  construireFiltres();
  construireListe();
  voir('bande');
  taille();
  horloge();
  ready = true;
  etiquetteFilmSon();
  setInterval(horloge, 1000);
  addEventListener('resize', taille);
  // the strip's own box can reach its height after the first build (slow load, in-app browsers): it rebuilds when it does
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (vertical && Math.abs(bandeEl.clientHeight - hauteurVue) > 120) taille(); }).observe(bandeEl);
  if (document.fonts) document.fonts.ready.then(ajusterTitres);
  requestAnimationFrame(function (ms) { avant = ms; image(ms); });
})();
