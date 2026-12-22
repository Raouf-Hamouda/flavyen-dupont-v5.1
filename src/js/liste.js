import { $, $$, el, bouton, clamp, damp, pad, rien, tactile, econome, E, FILMS, CATS, titreDe, nomDe } from './base.js';
import { boucle, image, secours, peinte } from './medias.js';
import { P } from './projecteur.js';
import { rectDe } from './accueil.js';

// ---------------------------------------------------------------- the list: a name, and its extract in a small picture beside the hand
export const liste = $('#liste'), flottant = $('#flottant');
const img = $('img', flottant), vid = $('video', flottant), F = { x: 0, y: 0, tx: 0, ty: 0, r: 0, f: -1, w: 0, h: 0, l: 22 };
let ouvrir = rien, t1 = 0, t2 = 0;
export const brancherListe = o => { ouvrir = o.ouvrir; };
vid.preload = 'auto'; vid.disableRemotePlayback = true;
vid.addEventListener('error', () => secours(vid, () => boucle(F.f)));
vid.addEventListener('playing', () => peinte(vid).then(() => { if (!vid.paused) vid.classList.add('bouge'); }));
const la = () => flottant.classList.contains('la');
export function ranger() {
  flottant.classList.remove('la'); liste.classList.remove('suivi');
  clearTimeout(t1); clearTimeout(t2);
  vid.pause();
}
export function construireListe() {
  ranger();
  liste.innerHTML = '';
  E.visibles.forEach((f, n) => {
    const d = FILMS[f], r = bouton(el('div', 'rang'), nomDe(f)), titre = el('span', 'titre'), role = el('span', 'role', d.role);
    titre.append(...titreDe(f));
    role.title = d.role || '';
    r.append(el('span', 'no', pad(n + 1)), titre, role, el('span', 'cat', CATS[d.cat]));
    r._f = f;
    if (!tactile) {
      r.addEventListener('pointerenter', e => montrer(r, e.clientX, e.clientY));
      r.addEventListener('pointerleave', ranger);
    }
    r.addEventListener('click', e => {
      // on a touch screen the first tap on a name shows its extract, a second one opens the film
      if (tactile && e.detail && !(la() && F.f === f)) { const q = r.getBoundingClientRect(); return montrer(r, q.right, q.top + q.height / 2); }
      const t = la() && F.f === f ? rectDe(flottant) : { x: innerWidth / 2 - 80, y: innerHeight / 2 - 45, w: 160, h: 90 };
      ranger();
      ouvrir(f, t, null);
    });
    liste.appendChild(r);
  });
}
function montrer(r, x, y, suivi) {
  const f = r._f, d = FILMS[f], deja = la(), aire = innerWidth < 700 ? 13500 : 34000;
  F.f = f; F.tx = x; F.ty = y; F.l = r.offsetHeight / 2;
  // the small picture has the shape of its film, always the same area
  F.w = Math.round(Math.sqrt(aire * d.r)); F.h = Math.round(F.w / d.r);
  flottant.style.width = F.w + 'px'; flottant.style.height = F.h + 'px';
  img.src = image(f, F.h);
  vid.classList.remove('bouge'); vid.pause();
  clearTimeout(t1); clearTimeout(t2);
  t1 = setTimeout(() => { if (F.f !== f || !la()) return; vid.src = boucle(f); vid.play().catch(rien); }, suivi ? 260 : 40);
  // the eye rests on a name: its film gets ready, so that a click opens it at once
  if (!econome) t2 = setTimeout(() => { if (F.f === f && la() && E.vue === 'liste') P.preparer(f, true); }, suivi ? 1200 : 450);
  if (!(suivi && deja)) { F.x = x; F.y = y; F.r = 0; }
  flottant.classList.add('la');
  if (tactile) { $$('.vu', liste).forEach(o => o.classList.remove('vu')); r.classList.add('vu'); liste.classList.add('suivi'); }
}
addEventListener('pointermove', e => { if (!tactile) { F.tx = e.clientX; F.ty = e.clientY; } });
// touch: a tap anywhere but on a name puts the picture away; while the list scrolls, it follows the name at the reading line
addEventListener('pointerdown', e => { if (tactile && la() && !e.target.closest('.rang')) ranger(); });
let image1 = 0;
liste.addEventListener('scroll', () => {
  if (!tactile || image1) return;
  image1 = requestAnimationFrame(() => {
    image1 = 0;
    if (E.vue !== 'liste' || E.film || !la()) return;
    const b = liste.getBoundingClientRect(), mi = b.top + b.height * .42;
    let r = null, m = 1e9, y = 0;
    for (const o of liste.children) { const q = o.getBoundingClientRect(), c = q.top + q.height / 2; if (Math.abs(c - mi) < m) { m = Math.abs(c - mi); r = o; y = c; } }
    if (!r) return;
    if (r._f !== F.f) montrer(r, innerWidth, y, true);
    F.ty = y;
  });
}, { passive: true });
export function flotter(dt) {
  if (!la()) return;
  const ax = F.x;
  F.x += (F.tx - F.x) * damp(9, dt); F.y += (F.ty - F.y) * damp(9, dt);
  // the picture leans with the speed of the hand
  F.r += (clamp((F.x - ax) / dt * .012, -14, 14) - F.r) * damp(8, dt);
  const b = liste.getBoundingClientRect();
  let x = clamp(F.x + 24, 8, innerWidth - F.w - 8), y = clamp(F.y - F.h / 2, 60, innerHeight - F.h - 8);
  if (tactile) {
    // docked at the right, just under the name being read (above it when there is no room), so that name is never covered
    x = b.right - F.w;
    y = F.y + F.l + 4;
    if (y + F.h > innerHeight - 8) y = F.y - F.l - 4 - F.h;
    y = clamp(y, Math.min(60, b.top), innerHeight - F.h - 8);
  }
  flottant.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) skewX(${(-F.r).toFixed(2)}deg)`;
}
export const rangDe = f => $$('.rang', liste).find(r => r._f === f);
