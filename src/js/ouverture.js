import { $, E, corps, rien } from './base.js';
import { ext } from './medias.js';
import { scene, P } from './projecteur.js';
import { H, placeDe, axe, bandeEl, titres, lu, regle } from './accueil.js';
import SUITE from '../ouverture.json';

// ---------------------------------------------------------------- the opening: his name over one-second extracts of his films, cut dry. Enter by the button, a tap, a swipe up or the wheel.
const intro = $('#intro'), cadre = $('.cadre', intro), bSon = $('#introSon'), FD = window.FD || {};
// the first shots, chosen by hand, always play first; the rest comes in another order every visit, never two shots of one film in a row
const DEPART = ['kcorp-jersey-worlds-2025-b', 'samyang-habanero-lime-b', 'kcorp-baseball-collection-2024-a', 'ds4-reveal', 'poppie-short-film-a', 'kcorp-jersey-2024-b'];
const filmDe = s => s.replace(/-[ab]$/, ''), reste = SUITE.filter(s => !DEPART.includes(s));
for (let i = reste.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [reste[i], reste[k]] = [reste[k], reste[i]]; }
for (let i = 1; i < reste.length; i++) if (filmDe(reste[i]) === filmDe(reste[i - 1])) { const k = reste.findIndex((s, m) => m > i && filmDe(s) !== filmDe(reste[i])); if (k > 0) [reste[i], reste[k]] = [reste[k], reste[i]]; }
const PLANS = [...DEPART, ...reste], COUPE = 1, adresse = n => `${FD.dos}${PLANS[n % PLANS.length]}${ext()}`;
export function ouvrirSite({ pret, entrer, reglerSon }) {
  const v0 = $('video', intro), v1 = v0.cloneNode();
  v1.removeAttribute('src'); v1.removeAttribute('poster'); v1.removeAttribute('autoplay');
  v0.after(v1);
  const vs = [v0, v1];
  let cur = 0, n = 0, sonne = false, parti = false, lit = null, clair = false, charges = 0, t1 = 0, t2 = 0;
  for (const v of vs) { v.loop = true; v.muted = true; v.addEventListener('error', () => { if (v.getAttribute('src')) { v.src = adresse(v === vs[cur] ? ++n : n + 1); v.load(); if (v === vs[cur]) v.play().catch(rien); } }); }
  v0.classList.add('la');
  // the next shot loads underneath; it takes the screen at once, on its first picture, never on black
  const suivant = () => { const v = vs[1 - cur]; v.pret = false; v.muted = true; v.src = adresse(n + 1); v.addEventListener('canplaythrough', () => { v.pret = true; v.lum = lumiere(v); if (++charges === 2) pret(); }, { once: true }); v.load(); };
  const rampe = (v, de, a, fin) => { let i = 0; const t = setInterval(() => { v.volume = Math.max(0, Math.min(1, de + (a - de) * (++i / 4))); if (i > 3) { clearInterval(t); if (fin) fin(); } }, 15); };
  if (!v0.getAttribute('src')) v0.src = adresse(0);
  v0.play().catch(rien);
  v0.readyState > 2 ? suivant() : v0.addEventListener('playing', suivant, { once: true });
  const couper = () => {
    const a = vs[cur], b = vs[1 - cur];
    if (document.hidden || parti || !b.pret || a.currentTime < COUPE) return;
    b.pret = false; n++; cur = 1 - cur;
    b.muted = !sonne; b.volume = 0;
    let fait = false;
    const peint = () => { if (fait || parti) return; fait = true; if (b.lum != null) teinter(b.lum > 140); b.classList.add('la'); a.classList.remove('la'); rampe(b, 0, 1); rampe(a, a.volume, 0, () => a.pause()); setTimeout(() => { if (!parti) suivant(); }, 90); };
    b.play().catch(rien);
    b.requestVideoFrameCallback ? b.requestVideoFrameCallback(peint) : requestAnimationFrame(() => requestAnimationFrame(peint));
    setTimeout(peint, 160);
  };
  t1 = setInterval(couper, 30);
  // the name turns dark when the picture behind it is bright (white on white would vanish)
  const pt = document.createElement('canvas'), g = pt.getContext('2d', { willReadFrequently: true });
  pt.width = 32; pt.height = 18;
  // each shot is measured before it is shown, so the name changes on the cut itself; then it follows the picture
  const teinter = oui => { if (oui !== clair) intro.classList.toggle('clair', clair = oui); };
  function lumiere(v) {
    if (!v.videoWidth || v.readyState < 2) return null;
    try {
      g.drawImage(v, 0, 0, 32, 18);
      const d = g.getImageData(0, 5, 32, 8).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
      return s / (d.length / 4);
    } catch (e) { return null; }
  }
  t2 = setInterval(() => { const s = lumiere(vs[cur]); if (s != null && (clair ? s < 120 : s > 160)) teinter(!clair); }, 90);
  // the shots keep their own sound, over a very faint low bed; nothing sounds before a tap (browsers refuse it anyway)
  bSon.addEventListener('click', e => {
    e.stopPropagation();
    sonne = !sonne;
    vs.forEach(v => { v.muted = !sonne; v.volume = 1; });          // inside the tap, so a phone lets both players sound later on
    vs[1 - cur].muted = true;
    if (sonne) { if (!lit) { lit = new Audio('riser.m4a'); lit.loop = true; lit.volume = .16; } lit.play().catch(rien); } else if (lit) lit.pause();
    bSon.classList.toggle('actif', sonne);
    bSon.setAttribute('aria-pressed', sonne);
    $('.nom', bSon).textContent = sonne ? 'Sound' : 'Sound off';
    reglerSon(sonne);
  });
  document.addEventListener('visibilitychange', () => { if (parti) return; if (document.hidden) { if (lit) lit.pause(); } else { if (lit && sonne) lit.play().catch(rien); vs[cur].play().catch(rien); } });

  // leaving: the picture closes onto the line the site already draws, and the window opens from it
  const partir = () => {
    if (parti) return;
    parti = true;
    clearInterval(t1); clearInterval(t2);
    const f = setInterval(() => { vs.forEach(v => { v.volume = Math.max(0, v.volume - .08); }); if (lit) lit.volume = Math.max(0, lit.volume - .02); }, 40);
    corps.classList.remove('intro-on');
    intro.style.background = 'none'; intro.style.pointerEvents = 'none';
    entrer();
    const D = E.leger ? 1 : 900, DOUX = 'cubic-bezier(.65,0,.35,1)', SORTIE = 'cubic-bezier(.22,1,.36,1)', mes = [], a = (e, i, o) => { if (e) mes.push(e.animate(i, { fill: 'both', ...o })); };
    $('.ombre', intro).style.display = $('.bas', intro).style.display = 'none';
    const W = innerWidth, Hh = innerHeight, m = E.vertical ? bandeEl.offsetTop + H.L / 2 : 0;
    const fin = E.vertical ? `inset(${m}px 0 ${Hh - m - 1}px 0)` : `inset(0 ${W / 2 - 1}px 0 ${W / 2}px)`;
    a(cadre, [{ clipPath: 'inset(0px 0px 0px 0px)', opacity: 1, easing: DOUX }, { clipPath: fin, opacity: 1, offset: .6 }, { clipPath: fin, opacity: 1, offset: .66 }, { clipPath: fin, opacity: 0, offset: .8 }, { clipPath: fin, opacity: 0 }], { duration: D });
    // the strip of the phone opens from that line, up and down
    if (E.vertical) a(bandeEl, [{ clipPath: `inset(${H.L / 2}px 0px ${H.L / 2 - 1}px 0px)`, visibility: 'visible' }, { clipPath: 'inset(0px 0px 0px 0px)', visibility: 'visible' }], { duration: 700, delay: D * .5, easing: SORTIE });
    for (const e of [E.vertical ? null : bandeEl, axe, lu, regle, $('.tete'), $('.pied')]) a(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: D - 480 });
    a(titres, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: D - 560, easing: SORTIE });
    if (!E.vertical) { const t = placeDe(P.a.rv || 16 / 9), x = `${t.y + t.h}px 0px ${Hh - t.y - t.h}px 0px`; a(scene, [{ clipPath: `inset(${x})` }, { clipPath: `inset(${t.y}px 0px ${Hh - t.y - t.h}px 0px)` }], { duration: 700, delay: D * .5, easing: SORTIE }); }
    setTimeout(() => { clearInterval(f); intro.remove(); vs.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); if (lit) lit.pause(); mes.forEach(x => x.cancel()); }, E.leger ? 200 : D * .5 + 740);
  };
  $('#introEntrer').addEventListener('click', e => { e.stopPropagation(); partir(); });
  intro.addEventListener('click', partir);
  addEventListener('keydown', e => { if (!parti && e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('button,a')) { e.preventDefault(); partir(); } });
  let y0 = null;
  intro.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  intro.addEventListener('touchmove', e => { if (y0 !== null && y0 - e.touches[0].clientY > 60) partir(); }, { passive: true });
  intro.addEventListener('wheel', e => { if (e.deltaY > 20) partir(); }, { passive: true });
}
