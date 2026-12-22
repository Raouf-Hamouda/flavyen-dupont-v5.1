import { $, $$, el, clamp, E, FILMS, corps, titreDe } from './base.js';
import { image, pellicule } from './medias.js';
import { P, scene } from './projecteur.js';
import { H, bandeEl, titres, lu, regle, axe, titreVu, sansFonte, placeDe, figer, animer, auCentre } from './accueil.js';
import { liste, ranger } from './liste.js';

// ---------------------------------------------------------------- films <-> list: a film is the same object in both views
// To the list: every film lies down. Its picture (on a wide screen, the frames of its clip) closes into a line at its foot, the line
// travels to the film's row and is gone there. Its name travels with it and grows into the title of the row. The window closes into a
// line the same way. Films nearest the playhead leave first. Back to the films is the same film played backwards.
const boite = document.body.appendChild(el('div'));
boite.id = 'passage';
const DOUX = 'cubic-bezier(.65,0,.35,1)', SORTIE = 'cubic-bezier(.22,1,.36,1)', VITESSE = 1.7;
const cadre = r => ({ left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
export function passer(vers, voir) {
  if (E.passage) return;
  if (E.leger) return voir(vers);
  E.passage = true;
  sansFonte(); ranger();
  const versListe = vers === 'liste', v = E.vertical, anims = [], anime = (e, images, o) => { const a = e.animate(images, Object.assign({ fill: 'both' }, o)); a.playbackRate = VITESSE; anims.push(a); return a; };
  corps.classList.add('net');
  const mi = v ? H.L / 2 : innerWidth / 2, hautB = bandeEl.offsetTop, rangs = $$('.rang', liste);
  if (P.a.p) P.a.p.arreter();
  // the strip holds still while it is laid down; on a phone it first sits exactly on a film
  if (v && H.span) { const d = mi - H.S / 2 + H.PAS * 2.5; H.cible = Math.round((H.cible + d) / H.PAS) * H.PAS - d; }
  H.pos = H.cible; H.navette = 0; H.vs = 0;
  // on a phone the film on the line is already running when the strip comes back
  if (v && !versListe && H.span) { const c = auCentre().it; if (!c.charge) { c.charge = true; c.im.src = image(c.f, H.S); } animer(c); }
  // the row of the film under the playhead is brought into view, and the list starts on a whole row
  const courant = v ? H.luF : H.sous ? H.sous.f : -1, nC = Math.max(0, E.visibles.indexOf(courant)), hR = rangs[0] ? rangs[0].getBoundingClientRect().height : 1;
  if (versListe && rangs[nC]) liste.scrollTop = Math.round(clamp(rangs[nC].offsetTop - liste.clientHeight / 2, 0, liste.scrollHeight - liste.clientHeight) / hR) * hR;
  const haut = liste.offsetTop - liste.scrollTop, gauche = liste.offsetLeft, large = liste.clientWidth, bas = liste.offsetTop + liste.clientHeight;
  // where a film stands among the pictures: the copy of it nearest the playhead, as a box and its foot line
  const source = f => {
    let it = null, p = 0, m = 1e12;
    for (const i of H.items) {
      if (i.f !== f) continue;
      const q = v ? ((i.j * H.PAS - H.pos) % H.span + H.span) % H.span - H.PAS * 2.5 : ((i.x - H.pos + mi + 1500) % H.span + H.span) % H.span - 1500;
      const d = Math.abs(q + (v ? H.S : i.w) / 2 - mi);
      if (d < m) { m = d; it = i; p = q; }
    }
    if (!it) return null;
    const actif = f === courant;
    if (v) {
      const y0 = hautB + p, y1 = y0 + H.S, a = clamp(y0, hautB, hautB + H.L), b = clamp(y1, hautB, hautB + H.L);
      if (b - a < 1) { const l = { x: H.X0, y: y1 <= hautB + 1 ? -30 : innerHeight + 30, w: H.W, h: 1 }; return { h: H.S, coupe: 0, o: 0, photo: true, src: image(f, H.S), S: l, F: l }; }
      return { actif, h: H.S, coupe: y1 - b, o: actif ? 1 : .35, photo: true, src: image(f, H.S), S: { x: H.X0, y: a, w: H.W, h: b - a }, F: { x: H.X0, y: b - 1, w: H.W, h: 1 } };
    }
    const x = clamp(p, -it.w - 80, innerWidth + 80), y = hautB + it.y * H.hp + 22, h = H.hp - 30;
    return { actif, h, coupe: 0, o: actif ? 1 : .38, gris: !actif, src: pellicule(f), S: { x, y, w: it.w - 3, h }, F: { x, y: y + h - 1, w: it.w - 3, h: 1 },
      nom: !actif && p + it.w > 40 && p < innerWidth - 40 ? $('.etiq', it.el) : null, dx: x, dy: hautB + it.y * H.hp };
  };
  // every row that can be seen travels; the one of the film on the line leaves first
  const vues = rangs.map((r, n) => ({ r, n, y: haut + n * hR })).filter(o => o.y + hR > liste.offsetTop + 1 && o.y < bas - 1);
  const centre = vues.length ? vues.reduce((m, o) => Math.abs(o.n - nC) < Math.abs(m.n - nC) ? o : m).n : 0, loin = vues.reduce((m, o) => Math.max(m, Math.abs(o.n - centre)), 0);
  const PAS_T = 22, VOL = 950, DUREE = (versListe ? 140 : 0) + loin * PAS_T + VOL + 160;
  // a word flies from one place to the other: the copy has the size of its row, scaled where it comes from. x: where its first letter stands, y: the middle of its line
  const encre = e => { const t = document.createRange(); t.selectNodeContents(e); const q = t.getBoundingClientRect(); return { x: q.left, y: q.top + q.height / 2 }; };
  const vol = (mot, t0, k, de, fort, r) => {
    const c = boite.appendChild(el('span', 'vole')), a = encre(r);
    c.append(...[].concat(mot));
    const loinP = { transform: `translate(${de.x.toFixed(2)}px,${(de.y - hR / 2 * k).toFixed(2)}px) scale(${k.toFixed(4)})`, color: fort ? '#0c0c0c' : '#6b6b6b' }, pres = { transform: `translate(${a.x.toFixed(2)}px,${(a.y - hR / 2).toFixed(2)}px) scale(1)`, color: '#0c0c0c' };
    anime(c, versListe ? [loinP, pres] : [pres, loinP], { duration: VOL, delay: t0, easing: DOUX });
  };
  const tM = parseFloat(getComputedStyle($('.titre', liste) || liste).fontSize) || 24, gros = titreVu();
  for (const o of vues) {
    const f = E.visibles[o.n], c = source(f);
    if (!c) continue;
    const rang = Math.abs(o.n - centre), titre = $('.titre', o.r), t0 = (versListe ? 140 : 0) + rang * PAS_T, R = { x: gauche, y: o.y + hR - 1, w: large, h: 1 };
    let vole = false;
    if (c.actif && gros && gros.childNodes.length > 1 && !gros.classList.contains('cache')) {
      // the title under the window: its two words go to their places in the row
      vole = true;
      const k = parseFloat(getComputedStyle(gros).fontSize) / tM, mots = titreDe(f), dans = $$('span', titre);
      $$('span', gros).slice(0, 2).forEach((s, i) => vol(mots[i], t0, k, encre(s), true, dans[i]));
    } else if (c.nom) { vole = true; const k = parseFloat(getComputedStyle(c.nom).fontSize) / tM; vol(titreDe(f), t0, k, { x: c.dx, y: c.dy + 9 }, false, titre); }
    if (vole) anime(titre, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE });
    const trait = boite.appendChild(el('i', 'trait' + (c.gris ? ' gris' : '') + (c.photo ? ' photo' : ''))), im = trait.appendChild(el('b'));
    im.style.cssText = `background-image:url("${c.src}");height:${c.h}px;bottom:${-c.coupe}px`;
    const FORT = 'rgba(12,12,12,.4)', FIN = 'rgba(12,12,12,0)', FOND = v ? 'rgb(236,236,236)' : FIN, d = { duration: VOL + 60, delay: versListe ? t0 - 140 : t0 };
    anime(trait, versListe ? [{ ...cadre(c.S), backgroundColor: FOND, easing: DOUX }, { ...cadre(c.F), backgroundColor: FORT, offset: .36, easing: DOUX }, { ...cadre(R), backgroundColor: FIN }]
      : [{ ...cadre(R), backgroundColor: FIN, easing: DOUX }, { ...cadre(c.F), backgroundColor: FORT, offset: .64, easing: SORTIE }, { ...cadre(c.S), backgroundColor: FOND }], d);
    anime(im, versListe ? [{ opacity: c.o }, { opacity: c.o, offset: .24 }, { opacity: 0, offset: .36 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 0, offset: .64 }, { opacity: c.o, offset: .74 }, { opacity: c.o }], d);
    for (const e of [...o.r.children].filter(e => e !== titre || !vole)) anime(e, versListe ? [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }],
      versListe ? { duration: 520, delay: t0 + (v ? 260 : VOL - 420), easing: SORTIE } : { duration: 200, delay: v ? (loin - rang) * 14 : 0 });
  }
  // the real pictures are replaced by the travelling ones for the whole passage
  for (const it of H.items) if (!it.loin) anime(it.el, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE });
  const meubles = [axe, lu, regle, $('#sonAccueil'), ...$$('.nompiste')], filtres = $('.filtres');
  for (const e of meubles) anime(e, versListe ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], versListe ? { duration: 260 } : { duration: 420, delay: DUREE - 520 });
  if (!v) anime(filtres, versListe ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], versListe ? { duration: 420, delay: DUREE - 520 } : { duration: 160 });
  anime(titres, [{ opacity: 0 }, { opacity: 0 }], { duration: DUREE });
  if (versListe) anime(liste, [{ opacity: 1 }, { opacity: 1 }], { duration: DUREE });
  else anime(bandeEl, [{ opacity: 1 }, { opacity: 1 }], { duration: DUREE });
  // the window closes onto the line it stands on, and opens from it
  if (!v && P.a.f >= 0) {
    const t = placeDe(P.a.rv), a = `inset(${t.y}px 0 ${innerHeight - t.y - t.h}px 0)`, b = `inset(${t.y + t.h}px 0 ${innerHeight - t.y - t.h}px 0)`;
    if (!versListe) { P.a.la(true); P.a.rouler(); }
    anime(scene, versListe ? [{ clipPath: a, opacity: 1 }, { clipPath: b, opacity: 1 }] : [{ clipPath: b, opacity: 1 }, { clipPath: a, opacity: 1 }], versListe ? { duration: 560, easing: DOUX } : { duration: 700, delay: Math.max(0, DUREE - 860), easing: SORTIE });
  } else if (versListe) figer();
  setTimeout(() => {
    // the target is only entered if nothing else moved the view during the passage
    if (E.vue === (versListe ? 'bande' : 'liste')) voir(vers);
    anims.forEach(a => a.cancel());
    boite.innerHTML = '';
    // the final state is taken in while transitions are still off: the view that has just left is not seen fading once more
    void getComputedStyle(liste).opacity; void getComputedStyle(bandeEl).opacity;
    requestAnimationFrame(() => requestAnimationFrame(() => { corps.classList.remove('net'); E.passage = false; H.geste = performance.now(); }));
  }, DUREE / VITESSE);
}
