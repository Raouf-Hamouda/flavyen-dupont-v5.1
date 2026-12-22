import { $, $$, el, clamp, damp, pad, tc, rien, repos, E, FILMS, CATS, T, corps, siLangue } from './base.js';
import { P, scene, annonces, plein, possible } from './projecteur.js';
import { H, bandeEl, placer, placeDe, rectDe, fenetre, recadrer, sansFonte, figer, oublier, tenirFilm } from './accueil.js';
import { liste, rangDe } from './liste.js';

// ---------------------------------------------------------------- the film, full screen
const film = $('#film'), roule = $('.roule'), generique = $('#generique'), barre = $('#barre'), regleT = $('.regleT'), ailleurs = $('.ailleurs');
let courant = -1, tT = [], finFermer = null, enVol = false, avantFocus = null, caché = null, reposT = 0, empiler = rien, retour = rien;
export const brancherFilm = o => { empiler = o.empiler; retour = o.retour; };
const c = () => P.a, lecteur = () => P.a.p;
// the rest of the site is inert while a film is open, so Tab and screen readers stay inside it
const inerte = oui => { for (const e of [$('.tete'), $('main'), $('.pied')]) e.inert = oui; film.inert = !oui; };
film.inert = true;
// the page behind falls back in depth while a film comes forward, and rises again when it leaves (wide screens)
let recul = [];
function profondeur(oui) {
  recul.forEach(a => a.cancel());
  recul = [];
  if (E.leger || E.vertical || !matchMedia('(hover: hover)').matches) return;
  const loin = { transform: 'scale(.94)', filter: 'blur(10px)', opacity: 0 }, pres = { transform: 'none', filter: 'blur(0px)', opacity: 1 };
  recul = [bandeEl, liste, $('#regle'), $('.axe'), $('#lu'), $('#titres'), $('.pied')].filter(e => +getComputedStyle(e).opacity > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map(e => e.animate(oui ? [pres, loin] : [loin, pres], { duration: oui ? 700 : 650, easing: oui ? 'cubic-bezier(.3,0,.2,1)' : 'cubic-bezier(.16,1,.3,1)', delay: oui ? 0 : 120, fill: 'both' }));
  if (!oui) recul.forEach(a => { a.onfinish = () => a.cancel(); });
}
// the picture in flight is hidden where it came from, so it is never seen twice
const cacher = e => { if (caché) caché.style.opacity = ''; caché = e && e !== fenetre ? e : null; if (caché) caché.style.opacity = 0; };
const autour = (t, k) => ({ x: t.x + t.w * (1 - k) / 2, y: t.y + t.h * (1 - k) / 2, w: t.w * k, h: t.h * k });

export function ouvrir(f, t, depuis, sansAdresse) {
  if (finFermer) finFermer();
  if (E.film || E.passage || f < 0) return;
  if (!sansAdresse) empiler(f);
  sansFonte();
  // a film already playing in the window goes on; any other starts from its first picture
  const suite = P.a.f === f && P.a.projette && E.son;
  E.film = true;
  corps.classList.add('film');
  scene.style.clipPath = '';
  if (P.devant(f)) P.b.la(false);
  const h = c();
  h.la(true);
  film.classList.remove('refus', 'pret', 'repos', 'info');
  charger(f);
  if (!suite) { oublier(); demarrer(); }
  h.rouler();
  cacher(depuis);
  figer();
  avantFocus = document.activeElement;
  film.setAttribute('role', 'dialog'); film.setAttribute('aria-modal', 'true'); film.setAttribute('aria-label', FILMS[f].g);
  inerte(true);
  $('#retour').focus({ preventScroll: true });
  profondeur(true);
  // the picture draws back a little, then grows until it is the screen; the film already starts underneath
  const rv = suite ? h.d.rf : h.d.r, a = h.pose(t, rv), b = h.pose(autour(t, .95), rv);
  h.poser(h.P, h.rp);
  const D = E.leger ? 1 : 950;
  h.anim = h.el.animate([{ ...a, easing: 'cubic-bezier(.4,0,.6,1)' }, { ...b, offset: .16, easing: 'cubic-bezier(.66,0,.12,1)' }, h.pose(h.P, h.rp)], { duration: D });
  tT = [setTimeout(() => corps.classList.add('noir'), D * .12), setTimeout(() => { if (!E.film) return; film.classList.add('pret'); eveil(); }, D * .82)];
}
function demarrer() {
  film.classList.remove('refus');
  FILMS[courant].refus = false;
  if (!possible(courant)) return;
  const h = c();
  if (h.p && h.p.refus) h.vider();
  h.lancer(0);
}
function charger(f) {
  courant = f;
  const n = E.visibles.indexOf(f), d = FILMS[f];
  $('#fNo').textContent = `${pad(n + 1)} / ${pad(E.visibles.length)}`;
  ailleurs.href = `https://vimeo.com/${d.vimeo}`;
  $('#qualite').classList.remove('dispo');
  tuiles();
  fiche();
  vu = 0; texteT = '';
}
export function fermer(direct) {
  if (!E.film || E.ferme) return;
  // the film was pushed on the history: closing it steps back, and popstate comes here again to do the closing
  if (!direct && retour()) return;
  tT.forEach(clearTimeout);
  E.ferme = true;
  const h = c(), f = courant, p = h.p, suite = E.son && E.vue === 'bande' && h.projette, t = p ? p.temps() : 0;
  atterrir();
  inerte(false);
  film.removeAttribute('role'); film.removeAttribute('aria-modal'); film.removeAttribute('aria-label');
  film.classList.remove('pret', 'repos', 'info', 'refus');
  $('#info').classList.remove('actif');
  corps.classList.remove('film', 'noir');
  corps.classList.add('film-ferme');
  clearTimeout(reposT);
  E.film = false;
  // back where that film lives now: its window, its picture on the strip, its row
  let r, place = null, rv = suite ? h.d.rf : h.d.r;
  placer(f, suite && p.d ? t / p.d : 0);
  if (E.vue === 'bande') {
    if (E.vertical) { r = { x: H.X0, y: bandeEl.offsetTop + (H.L - H.S) / 2, w: H.W, h: H.S }; const it = H.items.find(i => i.f === f && !i.loin); place = it && it.el; }
    else r = placeDe(rv);
  } else {
    const rg = rangDe(f), q = rg && rectDe($('.titre', rg));
    r = q && q.y > liste.offsetTop - 20 && q.y < innerHeight - 40 ? { x: q.x, y: q.y + q.h / 2 - 10, w: 20 * h.d.r, h: 20 } : { x: innerWidth / 2 - 20 * h.d.r, y: innerHeight / 2 - 20, w: 40 * h.d.r, h: 40 };
  }
  if (suite) tenirFilm(f); else { oublier(); if (p) p.arreter(); h.rouler(); }
  cacher(place);
  profondeur(false);
  const dans = E.vue !== 'bande', D = E.leger ? 1 : dans ? 520 : 780, de = h.pose(h.P, h.rp);
  h.poser(r, rv);
  const a = h.anim = h.el.animate([{ ...de, opacity: 1, easing: 'cubic-bezier(.6,0,.1,1)' }, { ...h.pose(autour(r, 1.04), rv), opacity: dans ? .6 : 1, offset: .74, easing: 'cubic-bezier(.3,1.4,.5,1)' }, { ...h.pose(r, rv), opacity: dans ? 0 : 1 }], { duration: D });
  finFermer = () => {
    finFermer = null;
    a.onfinish = null;
    E.ferme = false;
    corps.classList.remove('film-ferme');
    cacher(null);
    if (dans || (E.vertical && !suite)) h.la(false);
    H.geste = performance.now();
    recadrer();
    if (avantFocus && avantFocus.isConnected) avantFocus.focus({ preventScroll: true });
    avantFocus = null;
  };
  a.onfinish = () => finFermer && finFermer();
}

// ---------------------------------------------------------------- between two films, a swipe: one slides out as the next one slides in, already running
let vols = [];
function atterrir() { vols.forEach(a => a.finish()); vols = []; if (enVol) { enVol = false; P.b.la(false); } }
export function voisin(sens) {
  if (!E.film || E.ferme || enVol) return;
  const l = E.visibles, f = l[(Math.max(0, l.indexOf(courant)) + sens + l.length) % l.length];
  if (f === courant) { if (lecteur()) lecteur().jouer(0); return; }
  try { history.replaceState({ ...history.state, film: FILMS[f].slug }, '', '#film/' + FILMS[f].slug); } catch (e) {}
  if (film.classList.contains('info')) info(false);
  P.devant(f);
  const sort = P.b, entre = c();
  if (sort.p) sort.p.arreter();
  entre.poser(entre.P, entre.rp);
  entre.la(true); entre.rouler();
  charger(f);
  demarrer();
  enVol = true;
  const o = { duration: E.leger ? 1 : 560, easing: 'cubic-bezier(.6,0,.1,1)' }, bord = innerWidth + 'px';
  vols = [sort.el.animate([{ translate: '0 0' }, { translate: `${sens > 0 ? '-' : ''}${bord} 0` }], o), entre.el.animate([{ translate: `${sens > 0 ? '' : '-'}${bord} 0` }, { translate: '0 0' }], o)];
  vols[1].onfinish = atterrir;
  eveil();
}
annonces.addEventListener('depart', e => {
  if (!E.film || e.detail !== c()) return;
  film.classList.remove('refus');
  const p = lecteur(), f = courant;
  // the viewer may step the quality down, on the accounts that allow it; and the next film gets ready
  p.chercherQualites().then(l => { if (courant === f && l.length > 2) { $('#qualite .nom').textContent = 'Auto'; $('#qualite').classList.add('dispo'); } });
  setTimeout(() => { if (E.film && courant === f && !enVol) { const l = E.visibles; P.preparer(l[(l.indexOf(f) + 1) % l.length], true); } }, 2500);
});
annonces.addEventListener('refus', e => { if (E.film && e.detail === c()) film.classList.add('refus'); });
annonces.addEventListener('fin', e => { if (E.film && !E.ferme && e.detail === c()) voisin(1); });
annonces.addEventListener('etat', () => { if (E.film) { etatPause(); eveil(); } });

// ---------------------------------------------------------------- commands
let pauseVue = null;
const etatPause = () => {
  const p = lecteur(), oui = !!p && p.parti && p.pause;
  if (oui === pauseVue) return;
  pauseVue = oui;
  $('#pause .nom').textContent = oui ? T('Lecture', 'Play', '재생') : T('Pause', 'Pause', '일시정지');
  $('#pause').classList.toggle('actif', oui);
  $$('#pause .k span').forEach((b, k) => { b.textContent = (oui ? '재생' : '멈춤')[k]; });
};
export function basculer() { const p = lecteur(); if (p && p.parti) p.suspendre(!p.pause); }
const aller = t => { const p = lecteur(); if (p && p.parti) p.aller(t); };
export const reculer = d => { const p = lecteur(); if (p) aller(p.temps() + d); };
export function eveil() {
  film.classList.remove('repos');
  clearTimeout(reposT);
  reposT = setTimeout(() => { const p = lecteur(); if (E.film && p && p.parti && !p.pause && !prise && !film.classList.contains('info')) film.classList.add('repos'); }, 2000);
}
$('#pause').onclick = basculer;
$('#retour').onclick = () => fermer();
$('#prec').onclick = () => voisin(-1);
$('#suiv').onclick = () => voisin(1);
$('#info').onclick = () => info();
$('#qualite').onclick = () => { const p = lecteur(); if (p) p.choisirQualite().then(q => { $('#qualite .nom').textContent = q === 'auto' ? 'Auto' : q; }).catch(() => $('#qualite').classList.remove('dispo')); };
film.addEventListener('pointermove', eveil);
// on a touch screen, the tap that brings the hidden buttons back only shows them; it does not pause the film
let tapReveil = false;
film.addEventListener('pointerdown', e => { tapReveil = e.pointerType !== 'mouse' && film.classList.contains('repos'); eveil(); });
$('#voile').addEventListener('click', () => { if (tapReveil) { tapReveil = false; return; } if (!P.vient()) basculer(); });

// ---------------------------------------------------------------- the bar: a row of manuscript tiles, the length of the film, that fill with ink as it plays
let NT = 0, encres = [], cases = [], vu = 0, texteT = '', dureeVue = -1, prise = false;
export function tuiles() {
  const n = innerWidth < 700 ? 20 : clamp(Math.floor((innerWidth - 40) / 30), 28, 60);
  if (n === NT) return;
  NT = n; dureeVue = -1;
  film.style.setProperty('--nt', n);
  regleT.innerHTML = barre.innerHTML = '';
  encres = []; cases = [];
  for (let i = 0; i < n; i++) {
    const t = regleT.appendChild(el('div', 'tk' + (i % 5 ? '' : ' maj'))), b = barre.appendChild(el('div', 'tu'));
    if (i % 5 === 0) t.appendChild(el('span'));
    encres.push(b.appendChild(el('div', 'enc')));
    cases.push(b);
  }
}
const duree = () => (lecteur() && lecteur().d) || FILMS[courant].duree || c().v.duration || 0;
const viser = e => {
  const r = barre.getBoundingClientRect(), k = clamp((e.clientX - r.left) / r.width, 0, .9999);
  cases.forEach((b, i) => b.classList.toggle('vise', i === Math.floor(k * NT)));
  if (prise) aller(k * duree());
};
barre.addEventListener('pointerdown', e => { prise = true; barre.setPointerCapture(e.pointerId); viser(e); });
barre.addEventListener('pointermove', viser);
for (const q of ['pointerup', 'pointercancel']) barre.addEventListener(q, () => { prise = false; eveil(); });
barre.addEventListener('pointerleave', () => { if (!prise) cases.forEach(b => b.classList.remove('vise')); });
barre.addEventListener('keydown', e => { const k = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (k && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); reculer(k); eveil(); } });
export function battreFilm(dt) {
  if (!E.film) return;
  rouler(dt);
  // the bar is the film's from the start: empty until its first picture. A film that is no longer online shows its extract's time
  const p = lecteur(), d = duree(), t = p && p.parti ? p.temps() : possible(courant) ? 0 : c().v.currentTime, reel = d ? t / d * NT : 0;
  vu += (reel - vu) * damp(12, dt);
  if (Math.abs(reel - vu) < .002) vu = reel;
  encres.forEach((e, j) => { const v = +clamp(vu - j, 0, 1).toFixed(3); if (e._v !== v) e.style.transform = `scaleX(${e._v = v})`; });
  if (d !== dureeVue) { dureeVue = d; $$('.tk span', regleT).forEach((s, j) => { s.textContent = d ? tc(j * 5 / NT * d).slice(3, 8) : ''; }); barre.setAttribute('aria-valuemax', Math.round(d)); }
  const s = `${tc(t)} / ${tc(d)}`;
  if (s !== texteT) { $('#fTc').textContent = texteT = s; barre.setAttribute('aria-valuenow', Math.round(t)); barre.setAttribute('aria-valuetext', s); }
}

// ---------------------------------------------------------------- the credits: they hang on a centre line, roles on the left, names on the right, and roll up over the film
const G = { y: 0, vu: 0, pause: 0, prise: false, p: 0 }, DEPART = () => innerHeight * .74;
function fiche() {
  if (courant < 0) return;
  const d = FILMS[courant], ligne = (cls, ...e) => { const r = roule.appendChild(el('div', 'gl' + cls)); r.append(...e); return r; };
  roule.innerHTML = '';
  const tete = el('div'), h = tete.appendChild(el('h2'));
  h.append(el('span', '', d.g), el('span', 'i', (d.lien ? d.lien + ' ' : '') + d.i));
  tete.append(el('p', '', CATS[d.cat]));
  ligne(' gt', tete);
  if (d.texte.length) { const t = el('div'); d.texte.forEach(x => t.append(el('p', '', x))); ligne(' gx', t); }
  // a role breaks after its commas, not in the middle of a short name
  const lie = r => r.split(', ').map(x => x.length < 17 ? x.replace(/ /g, '\u00a0') : x).join(', ');
  for (const [role, noms] of d.credits) { const n = el('div'); noms.forEach(x => n.append(el('b', '', x))); ligne('', el('div', '', lie(role)), n); }
  if (d.vimeo && !d.mort) {
    const v = el('a', 'btn'), k = v.appendChild(el('span', 'k'));
    for (const s of '보기') k.appendChild(el('b')).appendChild(el('span', '', s));
    v.append(el('span', 'nom', T('Voir sur Vimeo ↗', 'Watch on Vimeo ↗', 'Vimeo에서 보기 ↗')));
    v.href = `https://vimeo.com/${d.vimeo}`; v.target = '_blank'; v.rel = 'noopener';
    ligne(' gf', v);
  }
  G.y = G.vu = DEPART();
}
export function info(oui = !film.classList.contains('info')) {
  film.classList.toggle('info', oui);
  $('#info').classList.toggle('actif', oui);
  $('#info').setAttribute('aria-pressed', oui);
  if (oui) { G.y = G.vu = DEPART(); G.pause = 0; } else eveil();
}
// they roll by themselves; the wheel or a drag takes them over for a moment
function rouler(dt) {
  if (!film.classList.contains('info')) return;
  if (!G.prise && !repos.matches && performance.now() > G.pause) G.y -= 44 * dt;
  G.y = clamp(G.y, innerHeight * .5 - roule.offsetHeight, DEPART());
  G.vu += (G.y - G.vu) * damp(10, dt);
  roule.style.transform = `translate3d(0,${G.vu.toFixed(1)}px,0)`;
}
// scrolling down (or swiping up) shows the credits; going back up from their start hides them
const auDebut = () => G.y >= DEPART() - 6;
film.addEventListener('wheel', e => {
  e.preventDefault();
  const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, sur = film.classList.contains('info');
  if (!sur) { if (dy > 25) info(true); return; }
  if (dy < -25 && auDebut()) return info(false);
  G.y -= dy; G.pause = performance.now() + 1800;
}, { passive: false });
let y0 = null;
film.addEventListener('touchstart', e => { y0 = e.target.closest('.rangee,.btn') ? null : e.touches[0].clientY; }, { passive: true });
film.addEventListener('touchmove', e => {
  if (y0 === null || !E.film) return;
  const d = y0 - e.touches[0].clientY, sur = film.classList.contains('info');
  if (!sur && d > 60) { info(true); y0 = null; } else if (sur && d < -70 && auDebut()) { info(false); y0 = null; }
}, { passive: true });
generique.addEventListener('pointerdown', e => { if (e.target.closest('a')) return; G.prise = true; G.p = e.clientY; generique.setPointerCapture(e.pointerId); });
generique.addEventListener('pointermove', e => { if (G.prise) { G.y += e.clientY - G.p; G.p = e.clientY; } });
for (const q of ['pointerup', 'pointercancel']) generique.addEventListener(q, () => { G.prise = false; G.pause = performance.now() + 1800; });
siLangue(() => { pauseVue = null; etatPause(); if (E.film) fiche(); });
export const tailleFilm = () => { if (!E.film) return; tuiles(); const h = c(); h.poser(h.P, h.rp); };
