import { $, $$, el, clamp, damp, pad, rien, tactile, repos, econome, cellulaire, E, FILMS, CATS, T, corps, poserLangue, siLangue } from './base.js';
import { image } from './medias.js';
import { P, annonces } from './projecteur.js';
import * as A from './accueil.js';
import { liste, brancherListe, construireListe, ranger, flotter } from './liste.js';
import { passer } from './passage.js';
import * as F from './film.js';
import { ouvrirSite } from './ouverture.js';

// ---------------------------------------------------------------- every view and every film has its address, so Back and Forward stay on the site
const VUES = ['bande', 'liste', 'contact'], adresse = decodeURIComponent(location.hash.slice(1)), couleur = $('meta[name=theme-color]');
let muet = false;
const empiler = (etat, h) => { if (muet) return; try { history.state ? history.pushState(etat, '', h) : history.replaceState(etat, '', h); } catch (e) {} };
const teinte = () => { couleur.content = E.intro || E.film ? '#000000' : '#ffffff'; };
function voir(v) {
  if (!(history.state && history.state.v === v && !history.state.film)) empiler({ v }, '#' + v);
  E.vue = corps.dataset.vue = v;
  for (const b of $$('.vues button')) { b.classList.toggle('actif', b.dataset.vue === v); b.setAttribute('aria-pressed', b.dataset.vue === v); }
  for (const b of $$('.menu .btn')) { const a = b.dataset.vue === v || (b.dataset.vue === 'bande' && v === 'liste'); b.classList.toggle('actif', a); a ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }
  ranger();
  if (v !== 'bande') { A.sansFonte(); A.figer(); }
  taire();
  // more below the window: it is said for a moment
  if (v === 'contact') { contact.scrollTop = 0; corps.style.setProperty('--dy', '0px'); suiteT = setTimeout(() => { if (contact.scrollHeight - contact.clientHeight < 25) return; caler(); suite.classList.add('la'); suiteT = setTimeout(taire, 3200); }, 700); }
  A.H.luF = -1;
}
const aller = v => {
  if (E.passage) return;
  if (E.vue !== 'contact' && v !== 'contact' && v !== E.vue) passer(v, voir); else voir(v);
};
for (const b of $$('.vues button,.menu .btn')) b.addEventListener('click', () => aller(b.dataset.vue));
$('#accueil').addEventListener('click', e => { e.preventDefault(); aller('bande'); });
const trouver = s => FILMS.findIndex(d => d.slug === s || d.vieux === s);
const centre = () => ({ x: innerWidth / 2 - 80, y: innerHeight / 2 - 45, w: 160, h: 90 });
const ouvrir = (f, t, depuis) => { F.ouvrir(f, t, depuis); teinte(); };
F.brancherFilm({
  empiler: f => empiler({ v: E.vue, film: FILMS[f].slug }, '#film/' + FILMS[f].slug),
  retour: () => { setTimeout(teinte, 30); if (!muet && history.state && history.state.film && history.state.pile !== 0) { history.back(); return true; } return false; },
});
addEventListener('popstate', e => {
  if (E.passage || E.intro) return;
  const et = e.state || { v: VUES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'bande' };
  muet = true;
  if (et.film) { const f = trouver(et.film); if (f >= 0 && !E.film) { voir(et.v || 'bande'); ouvrir(f, centre()); } }
  else { if (E.film) F.fermer(true); voir(et.v || 'bande'); }
  muet = false;
  teinte();
});

// ---------------------------------------------------------------- filters: the kinds of the list and the strip, the tracks of the edit
const filtres = $('.filtres');
for (const [c, nom] of [['tout', 'ALL'], ...Object.entries(CATS)]) { const b = filtres.appendChild(el('button', '', nom)); b.append(el('span', 'nb', pad(c === 'tout' ? FILMS.length : FILMS.filter(d => d.cat === c).length))); b.dataset.c = c; b.addEventListener('click', () => filtrer(c)); }
function filtrer(c) {
  if (E.passage || (c === E.filtre && A.H.items.length)) return;
  E.filtre = c;
  E.visibles = FILMS.map((_, i) => i).filter(i => c === 'tout' || FILMS[i].cat === c);
  for (const b of filtres.children) { b.classList.toggle('actif', b.dataset.c === c); b.setAttribute('aria-pressed', b.dataset.c === c); }
  const f = A.H.sous ? A.H.sous.f : A.H.luF;
  A.construire();
  A.placer(E.visibles.includes(f) ? f : E.visibles[0]);
  construireListe();
  liste.scrollTop = 0;
}
A.brancher({ ouvrir, filtrer });
brancherListe({ ouvrir });

// ---------------------------------------------------------------- the sound: one choice for the whole site, and one level, kept for the next visit
const bouts = [$('#sonAccueil'), $('#son')];
const voulu = i => i ? !E.coupe : E.son;
function motSon() {
  const muet = !!P.a.p && P.a.p.bride;                    // the browser kept it silent: the button says so, the next click brings the sound
  bouts.forEach((b, i) => { const oui = voulu(i) && !muet, t = oui ? T('Son', 'Sound', '소리') : T('Son coupé', 'Sound off', '소리 끔'); $('.nom', b).textContent = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', oui); b.classList.toggle('actif', oui); });
}
annonces.addEventListener('son', motSon);
annonces.addEventListener('depart', motSon);
function reglerSon(oui) {
  E.son = oui; E.coupe = !oui;
  motSon();
  const p = P.a.p;
  if (!E.film || !p || !p.ok) return;
  // in a film: the volume slides, then the mute flag; the other way round inside the click
  if (!oui) p.fondre(0, 160, () => { if (E.coupe) p.sourd(true); });
  else { p.libre = true; p.bride = false; p.regler(0); p.sourd(false); p.fondre(E.niveau, 260); if (p.parti && !p.pause) p.marche().catch(rien); motSon(); }
}
try { E.niveau = clamp(parseFloat(localStorage.getItem('fdVol')) || 1, .2, 1); } catch (e) {}
const jauges = [], peindre = () => jauges.forEach(j => [...j.children].forEach((c, i) => c.classList.toggle('p', i < Math.round(E.niveau * 5))));
function niveau(n) { E.niveau = clamp(Math.round(n * 5) / 5, .2, 1); try { localStorage.setItem('fdVol', E.niveau); } catch (e) {} peindre(); if (P.a.p && P.a.p.ok && P.a.p.veut && E.audible) { clearInterval(P.a.p.iv); P.a.p.regler(E.niveau); } }
for (const b of bouts) {
  const j = b.appendChild(el('span', 'vol'));
  for (let i = 0; i < 5; i++) j.appendChild(el('i'));
  jauges.push(j);
  j.addEventListener('click', e => { e.stopPropagation(); const r = j.getBoundingClientRect(); niveau(Math.ceil(clamp((e.clientX - r.left) / r.width, .01, 1) * 5) / 5); });
  b.addEventListener('wheel', e => { if (!E.audible) return; e.preventDefault(); e.stopPropagation(); niveau(E.niveau + (e.deltaY < 0 ? .2 : -.2)); }, { passive: false });
  b.addEventListener('click', () => { if (!P.vient()) reglerSon(!voulu(bouts.indexOf(b))); });
}
peindre();

// ---------------------------------------------------------------- contact: the head leaves with the page, the address opens the mail or is copied
const contact = $('#contact'), suite = $('#suiteC'), suitSeul = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'));
let suiteT = 0;
// on a phone the hint stands on a white band: its edge passes between two lines, never through one
function caler() {
  suite.style.paddingTop = '';
  if (innerWidth > 899) return;
  const t = suite.getBoundingClientRect().top, l = document.createRange();
  l.selectNodeContents($('.page', contact));
  const h = [...l.getClientRects()].filter(q => q.top < t && q.bottom > t && q.height < 60).reduce((m, q) => Math.min(m, q.top), t);
  suite.style.paddingTop = 4 + t - h + 'px';
}
function taire() { clearTimeout(suiteT); suite.classList.remove('la'); }
contact.addEventListener('scroll', () => { if (!suitSeul) corps.style.setProperty('--dy', contact.scrollTop + 'px'); if (contact.scrollTop > 8) taire(); }, { passive: true });
$('#courriel').addEventListener('click', function (e) {
  const mot = $('.f', this), dire = (fr, en, ko) => { mot.textContent = T(fr, en, ko); setTimeout(() => { mot.textContent = T('Copier', 'Copy', '복사'); }, 1600); }, a = this.dataset.copie;
  if (!navigator.clipboard) return;                       // the link itself opens the mail
  e.preventDefault();
  navigator.clipboard.writeText(a).then(() => dire('Copié', 'Copied', '복사됨'), () => { location.href = 'mailto:' + a; });
});
for (const b of $$('.langues button')) b.addEventListener('click', () => poserLangue(b.dataset.l, true));

// two clocks: where he is from, where he works
const montres = [['Europe/Paris', () => 'Paris'], ['Asia/Seoul', () => T('Séoul', 'Seoul', '서울')]].map(([timeZone, nom]) => { const s = $('.heures').appendChild(el('span')); return { nom, f: new Intl.DateTimeFormat('fr-FR', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit' }), h: s.appendChild(document.createTextNode('')), s: s.appendChild(el('i')) }; });
let horlogeT = 0;
function horloge() {
  const d = new Date();
  for (const m of montres) { const t = m.f.format(d), h = `${m.nom()} ${t.slice(0, 5)}`; if (m.h.data !== h) m.h.data = h; m.s.textContent = t.slice(5); }
  clearTimeout(horlogeT);
  horlogeT = setTimeout(horloge, 1004 - Date.now() % 1000);      // on the second, never beside it
}
siLangue(() => { horloge(); motSon(); });

// ---------------------------------------------------------------- keys
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || E.intro) return;
  const k = e.key, t = e.target, bouton = t.closest && t.closest('[role=button]');
  if (bouton && (k === 'Enter' || k === ' ')) { e.preventDefault(); bouton.click(); return; }
  // a focused command keeps its own keys; only Escape is ours
  if (k !== 'Escape' && t.closest && t.closest('button,a,input') && (k === 'Enter' || k === ' ')) return;
  if (E.film) {
    if (k === 'Escape') { $('#film').classList.contains('info') ? F.info(false) : F.fermer(); }
    else if (k === ' ') { e.preventDefault(); F.basculer(); }
    else if (k === 'ArrowRight') e.shiftKey ? F.voisin(1) : F.reculer(5);
    else if (k === 'ArrowLeft') e.shiftKey ? F.voisin(-1) : F.reculer(-5);
    else if (k === 'm') reglerSon(E.coupe);
    else if (k === 'i') F.info();
    F.eveil();
    return;
  }
  if (k === 'Escape' && E.vue !== 'bande') return aller('bande');
  if (E.vue !== 'bande' || E.passage) return;
  if (k === 'm') return reglerSon(!E.son);
  if (!E.vertical) {
    if (k === ' ') { e.preventDefault(); return A.tenir(); }
    if (/^[jkl]$/i.test(k)) return A.navetter({ j: -1, k: 0, l: 1 }[k.toLowerCase()]);
    if (k === '+' || k === '=') return A.zoomer(1.4);
    if (k === '-' || k === '_') return A.zoomer(1 / 1.4);
    if (k === '0') return A.zoomer(0);
    if (e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) return A.hausser(k === 'ArrowUp' ? 8 : -8);
  }
  if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); A.avancer(1); } else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); A.avancer(-1); }
});
document.addEventListener('click', e => { const b = e.target.closest('button,a.btn'); if (b && e.detail) b.blur(); }, true);
// the frame around the focused command is for the keyboard: the hand does not need it
addEventListener('pointerdown', () => corps.classList.add('main'), true);
addEventListener('keydown', e => { if (e.key === 'Tab') corps.classList.remove('main'); }, true);

// ---------------------------------------------------------------- the cursor: a red square that frames a command when it is over one
const curseur = $('#curseur'), C = { x: 0, y: 0, w: 26, h: 26, tx: 0, ty: 0, tw: 26, th: 26, vu: false };
if (!tactile) addEventListener('pointermove', e => {
  const s = e.target.closest ? e.target.closest('.btn,.tu') : null;
  if (s) { const r = ($('.k,.ico', s) || s).getBoundingClientRect(), m = s.classList.contains('tu') ? 0 : 4; C.tx = r.left - m; C.ty = r.top - m; C.tw = r.width + m * 2; C.th = r.height + m * 2; }
  else { C.tx = e.clientX - 13; C.ty = e.clientY - 13; C.tw = C.th = 26; }
  if (!C.vu) { C.vu = true; C.x = C.tx; C.y = C.ty; curseur.style.opacity = 1; }
});
function curser(dt) {
  if (!C.vu) return;
  const k = damp(20, dt);
  for (const [a, b] of [['x', 'tx'], ['y', 'ty'], ['w', 'tw'], ['h', 'th']]) C[a] += (C[b] - C[a]) * k;
  curseur.style.cssText = `opacity:1;transform:translate3d(${C.x.toFixed(1)}px,${C.y.toFixed(1)}px,0);width:${C.w.toFixed(1)}px;height:${C.h.toFixed(1)}px`;
}

// ---------------------------------------------------------------- start
let avant = 0, lourd = 0;
function image1(ms) {
  const brut = (ms - avant) / 1000, dt = clamp(brut, .001, .05);
  avant = ms;
  requestAnimationFrame(image1);
  curser(dt);
  if (E.intro) return;                                    // under the opening nothing moves and nothing decodes
  if (!E.leger && brut < .5) { lourd = brut > .034 ? lourd + brut : Math.max(0, lourd - brut * .5); if (lourd > 1.6) E.leger = true; }
  A.battre(dt, ms);
  flotter(dt);
  F.battreFilm(dt);
}
const taille = () => { A.taille(); F.tailleFilm(); };
poserLangue(E.langue);
voir('bande');
taille();
construireListe();
filtres.firstChild.classList.add('actif');
addEventListener('resize', taille);
requestAnimationFrame(ms => { avant = ms; image1(ms); });

// the sound is on by default where its button is in sight: a computer. The click on Enter lets the browser play it
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !E.vertical && !econome && !E.leger) { E.son = true; motSon(); }
// while the opening plays, the first film of the page gets ready under it
let pretFait = false;
const pret = () => {
  if (pretFait) return;
  pretFait = true;
  A.battre(.016, performance.now());
  if (!E.vertical) { P.a.la(true); if (E.son) P.preparer(P.a.f, true); }
  A.dormir();
};
setTimeout(pret, 4000);
ouvrirSite({
  pret,
  reglerSon,
  entrer: () => {
    pret();
    E.intro = false;
    A.reveiller();
    A.H.geste = performance.now();
    teinte();
    // a link such as #contact or #film/name opens what it says
    const m = adresse.match(/^film\/(.+)$/), f = m ? trouver(m[1]) : -1;
    if (f >= 0) { empiler({ v: 'bande', film: FILMS[f].slug, pile: 0 }, '#film/' + FILMS[f].slug); setTimeout(() => { muet = true; F.ouvrir(f, centre(), null); muet = false; teinte(); }, 500); }
    else if (adresse === 'liste' || adresse === 'contact') voir(adresse);
    // on a computer every still comes in quietly, so the playhead never crosses an empty clip
    if (!E.vertical && !econome && !cellulaire) setTimeout(() => { const l = [...E.visibles]; (function une() { const i = l.shift(); if (i == null) return; const im = new Image(); im.fetchPriority = 'low'; im.onload = im.onerror = une; im.src = image(i, 420); })(); }, 1500);
  },
});
