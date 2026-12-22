import { $, $$, el, bouton, clamp, damp, pad, tc, rien, tactile, repos, econome, cellulaire, E, FILMS, CATS, T, corps, titreDe, nomDe } from './base.js';
import { boucle, image, pellicule, secours, peinte } from './medias.js';
import { P, scene, annonces, possible } from './projecteur.js';

// ---------------------------------------------------------------- the films page. On a wide screen: an edit under its window. On a phone: a strip that runs down.
export const bandeEl = $('#bande'), titres = $('#titres'), lu = $('#lu'), regle = $('#regle'), axe = $('.axe'), fenetre = $('#fenetre');
const piste = $('#piste'), teteL = $('.tetel'), luTc = $('#luTc'), racine = document.documentElement.style;
export const H = { items: [], span: 0, pos: 0, cible: 0, vs: 0, W: 0, S: 0, L: 0, X0: 0, PAS: 1, hp: 66, pied: 0, fh: 0, sous: null, frac: 0, luF: -1, geste: -1e4, navette: 0 };
const ici = () => E.vue === 'bande' && !E.film;
let ouvrir = rien, filtrer = rien;
export const brancher = o => { ouvrir = o.ouvrir; filtrer = o.filtrer; };

// ---------------------------------------------------------------- the strip of the phones
let lean = 0, leanV = 0, enVue = null, attenteRepos = 0;
const vif = el('video');
vif.muted = vif.loop = vif.playsInline = true; vif.preload = 'auto'; vif.disableRemotePlayback = true;
vif.addEventListener('error', () => secours(vif, () => boucle(enVue.f)));
vif.addEventListener('playing', () => peinte(vif).then(() => { if (!vif.paused) vif.classList.add('bouge'); }));
function construireBande() {
  piste.innerHTML = '';
  H.items = []; enVue = null;
  const vw = innerWidth, n = E.visibles.length, L = H.L = bandeEl.clientHeight, R = vw < 700 ? 4 / 3 : 1.5;
  // upright, a film runs edge to edge and stands 4:3, so it fills the screen; sideways it leaves a column for the words
  const W = H.W = vw < 700 && innerHeight > 469 ? Math.min(vw, Math.max(150, (L - 40) * .76 * R)) : clamp(Math.min(vw * .44, (L - 40) * .62 * 1.5), 240, 900);
  H.S = W / R; H.X0 = (vw - W) / 2; H.PAS = H.S + 8;
  racine.setProperty('--w', W + 'px'); racine.setProperty('--ha', H.S + 'px'); racine.setProperty('--x0', H.X0 + 'px');
  if (!n) { H.span = 0; return; }
  const jeux = Math.ceil((L + H.PAS * 5) / (n * H.PAS));
  for (let j = 0; j < jeux * n; j++) {
    const f = E.visibles[j % n], a = bouton(el('div', 'vignette'), nomDe(f)), cadre = a.appendChild(el('div', 'cadre')), im = cadre.appendChild(new Image());
    im.decoding = 'async'; im.alt = ''; im.draggable = false;
    cadre.style.setProperty('--d1', Math.min(j, 8) * 55 + 'ms');
    if (j >= n) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); }
    a.addEventListener('click', () => { if (glisse.bouge < 7) ouvrir(f, rectDe(a), a); });
    piste.appendChild(a);
    H.items.push({ el: a, cadre, im, f, j, n: j % n, charge: false });
  }
  H.span = H.items.length * H.PAS;
  H.luF = -1;
}
export const rectDe = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
// the still becomes the film, in its own picture
export function animer(it) {
  if (it === enVue && !vif.paused) return;
  figer();
  enVue = it;
  it.el.classList.add('actif');
  vif.classList.remove('bouge');
  vif.src = boucle(it.f);
  it.cadre.appendChild(vif);
  vif.play().catch(rien);
}
export function figer() {
  if (!enVue) return;
  enVue.el.classList.remove('actif');
  enVue = null;
  vif.pause();
  vif.classList.remove('bouge');
}
function bande(dt, now) {
  const { span, L, S, PAS } = H;
  if (!span) return;
  const mi = L / 2, decale = mi - S / 2 + PAS * 2.5;
  // left alone, the strip comes to rest with one film on the line
  if (!glisse.on && !E.film && now - H.geste > 240) H.cible += (Math.round((H.cible + decale) / PAS) * PAS - decale - H.cible) * damp(6, dt);
  const avant = H.pos;
  H.pos += (H.cible - H.pos) * damp(6, dt);
  H.vs += ((H.pos - avant) / dt - H.vs) * damp(12, dt);
  // the lean is a spring: it overshoots a little when the hand stops
  leanV += ((clamp(H.vs * .0075, -16, 16) - lean) * 110 - leanV * 13) * dt;
  lean += leanV * dt;
  const etire = clamp(H.vs / 2600, -1, 1);
  let proche = null, dmin = 1e9, yP = 0;
  for (const it of H.items) {
    let p = ((it.j * PAS - H.pos) % span + span) % span - PAS * 2.5;
    const c = p + S / 2 - mi, xn = clamp(c / mi, -1.5, 1.5), a = Math.abs(xn);
    if (Math.abs(c) < dmin) { dmin = Math.abs(c); proche = it; }
    // the further from the line, the more a picture trails: the strip stretches like elastic
    p += etire * 44 * a * Math.sqrt(a);
    const loin = p < -S * 1.7 || p > L + S * .7;
    if (loin !== it.loin) { it.loin = loin; it.el.style.visibility = loin ? 'hidden' : ''; }
    if (loin) continue;
    if (!it.charge) { it.charge = true; it.im.src = image(it.f, S); }
    if (proche === it) yP = p;
    it.el.style.transform = E.leger ? `translate3d(${H.X0}px,${p.toFixed(1)}px,0)`
      : `translate3d(${(H.X0 + a * a * Math.abs(etire) * 9).toFixed(2)}px,${p.toFixed(2)}px,0) skewY(${(lean * .45).toFixed(3)}deg) rotate(${(-xn * etire * 1.5).toFixed(3)}deg)`;
  }
  montrerTitre(proche.f, now);
  if (enVue !== proche && Math.abs(H.vs) < 140 && ici() && !E.passage) animer(proche);
  // with the sound on, the film on the line plays itself over its extract once the strip rests; scrolling on cuts it
  const calme = ici() && !glisse.on && !E.passage && (voulu === proche.f ? Math.abs(H.vs) < 140 : Math.abs(H.vs) < 30 && now - H.geste > 450);
  vouloir(E.son && calme ? proche.f : -1);
  if (voulu >= 0 && P.a.f === voulu && !E.film) P.a.poser({ x: H.X0, y: bandeEl.offsetTop + yP, w: H.W, h: S }, P.a.projette ? P.a.d.rf : P.a.d.r);
  // the eye rests on a film: it gets ready, so that a tap opens it at once
  if (calme && Math.abs(H.vs) < 8) { if (attenteRepos !== proche.f) { attenteRepos = proche.f; clearTimeout(preparerT); preparerT = setTimeout(() => { if (ici() && attenteRepos === proche.f) P.preparer(proche.f, true); }, 900); } }
  else if (attenteRepos >= 0) { attenteRepos = -1; clearTimeout(preparerT); }
  dire(proche);
  const txt = tc(P.a.projette && P.a.f === voulu ? P.a.p.temps() : enVue ? vif.currentTime : 0);
  if (txt !== code) luTc.textContent = code = txt;
}
let preparerT = 0;

// ---------------------------------------------------------------- the edit of the wide screens
// The films lie end to end like clips in an edit, each on the track of its kind, a longer film making a longer clip. The playhead stands
// still in the middle; the wheel or the hand slides the edit under it, and the film it crosses plays in the window above, scrubbed by the
// playhead while it moves fast. Left alone, the edit plays on by itself. Zoom: cmd + wheel, pinch, + - 0. Track height: alt + wheel, the
// handle under the tracks. J K L shuttle the playhead as in an edit suite.
const PISTES = ['pub', 'fiction', 'autre'], MARGE = 1500, ZMIN = .35, ZMAX = 5;
let z = 1, zc = 1, zVu = 1, zPose = 0, posVu = NaN, spanB = 0, arret = false, hpMain = 0, sousF = -1;
// a long film makes a long clip, but a short film of 15 s still has room for its name
const longueur = f => Math.round(60 + 34 * Math.sqrt(FILMS[f].duree || 60));
function construireTemps() {
  piste.innerHTML = '';
  H.items = [];
  sousF = -1; H.sous = null;
  hauteurs();
  PISTES.forEach((c, k) => {
    // a track name works like the filters of the list: a click keeps only that track, a second click brings the others back
    const nom = piste.appendChild(el('button', 'nompiste' + (E.filtre === c ? ' solo' : E.filtre === 'tout' ? '' : ' eteint'), CATS[c]));
    nom.dataset.k = k; nom.dataset.c = c;
    nom.style.top = `calc(${k}*var(--hp))`;
    nom.setAttribute('aria-pressed', E.filtre === c);
    nom.addEventListener('pointerdown', e => e.stopPropagation());
    nom.addEventListener('click', () => filtrer(E.filtre === c ? 'tout' : c));
  });
  let t = 0;
  const seq = E.visibles.map((f, k) => { const s = { f, k, x: t, w: longueur(f), y: PISTES.indexOf(FILMS[f].cat) }; t += s.w; return s; });
  if (!t) { H.span = 0; return; }
  // enough copies of the edit to go round the screen even zoomed all the way out
  const jeux = Math.max(1, Math.ceil((innerWidth + MARGE * 2) / (t * ZMIN)));
  for (let j = 0; j < jeux; j++) for (const s of seq) {
    const a = bouton(el('div', 'clip'), nomDe(s.f)), cadre = a.appendChild(el('div', 'cadre')), nom = a.appendChild(el('span', 'etiq'));
    nom.append(...titreDe(s.f), el('span', '', FILMS[s.f].duree ? tc(FILMS[s.f].duree).slice(3, 8) : ''));
    a.style.width = s.w * z - 3 + 'px';
    a.style.top = `calc(${s.y}*var(--hp))`;
    if (j) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); }
    const it = { el: a, cadre, f: s.f, n: s.k, bx: s.x + j * t, bw: s.w, x: 0, w: 0, y: s.y, charge: false };
    it.x = it.bx * z; it.w = it.bw * z;
    a.addEventListener('click', () => {
      if (glisse.bouge > 6) return;
      if (tactile) return ouvrir(it.f, rectDe(a), a);           // the finger already chose this clip
      if (H.sous && H.sous.f === it.f) return ouvrir(it.f, rectDe(fenetre), fenetre);
      rejoindre(it);
    });
    piste.appendChild(a);
    H.items.push(it);
  }
  spanB = t * jeux;
  H.span = spanB * z;
  posVu = NaN; H.luF = -1;
}
// the playhead goes to the first picture of a clip, by the shortest way
const ecartA = (x, de) => ((x - de) % H.span + H.span * 1.5) % H.span - H.span / 2;
function rejoindre(it) { H.cible += ecartA(it.x + 2, H.cible); H.navette = 0; arret = false; H.geste = performance.now(); }
export function placer(f, frac = 0) {
  const it = H.items.filter(i => i.f === f).sort((a, b) => Math.abs(ecartA(a.x, H.pos)) - Math.abs(ecartA(b.x, H.pos)))[0];
  if (!it) return;
  H.pos = H.cible = E.vertical ? it.j * H.PAS - (H.L / 2 - H.S / 2 + H.PAS * 2.5) : it.x + Math.max(2, frac * it.w);
  H.vs = 0; H.geste = performance.now();
}
export function sauter(sens) {
  if (!H.span || !H.items.length) return;
  const x = (H.cible % H.span + H.span) % H.span, i = H.items.findIndex(it => x >= it.x && x < it.x + it.w);
  rejoindre(H.items[(Math.max(0, i) + sens + H.items.length) % H.items.length]);
}
// L and J: start, then double; the other direction first stops, then turns round; K holds
export function navetter(sens) {
  if (!sens) { H.navette = 0; arret = true; H.cible = H.pos; return; }
  H.navette = Math.sign(H.navette) === sens ? clamp(H.navette * 2, -8, 8) : H.navette ? 0 : sens;
  arret = !H.navette;
  H.geste = performance.now();
}
export const tenir = () => navetter(H.navette || !arret ? 0 : 1);
export const viserZoom = n => { zc = clamp(n, ZMIN, ZMAX); H.geste = performance.now(); };
export const zoomer = k => viserZoom(k ? zc * k : 1);
// the window keeps the picture as large as the page allows; what it leaves goes to the tracks
function hauteurs(h) {
  const Hh = innerHeight, base = clamp(Hh * .0733, 52, 66), max = Math.max(52, (Hh - 440) / 3);
  if (h) hpMain = clamp(h, 52, max);
  const libre = (Hh - 240 - Math.min(Hh - 240 - base * 3, (innerWidth - 40) * 9 / 16)) / 3;
  H.hp = hpMain ? clamp(hpMain, 52, max) : clamp(libre, 52, 118);
  H.pied = Hh - 112 - H.hp * 3;
  H.fh = Math.max(120, H.pied - 128);
  racine.setProperty('--hp', H.hp.toFixed(1) + 'px');
  racine.setProperty('--pied', H.pied.toFixed(1) + 'px');
  posVu = NaN;
  if (H.sous) recadrer();
}
export const hausser = d => { hauteurs(H.hp + d); };
// the place of a picture of shape r above the playhead: it stands on the line, never crosses the words of the head
export function placeDe(r) {
  const W = innerWidth, g = Math.max(Math.min(H.fh, (W - 500) / r), Math.min(H.fh - 44, (W - 40) / r), 90), w = g * r;
  return { x: (W - w) / 2, y: H.pied - 44 - g, w, h: g };
}
function viserFenetre(r) { const t = placeDe(r); for (const [k, v] of [['left', t.x], ['top', t.y], ['width', t.w], ['height', t.h]]) fenetre.style[k] = v.toFixed(1) + 'px'; return t; }
export function recadrer() {
  const c = P.a;
  if (E.vertical || c.f < 0 || E.film || !H.sous || c.f !== H.sous.f) return;
  const r = c.projette ? c.d.rf : c.d.r;
  c.poser(viserFenetre(r), r);
}

// ---- the picture melts into the next one: each is pushed sideways by its own colours while they cross, from one shape to the other
const fonte = $('.fonte'), gl = fonte.getContext('webgl', { alpha: true, antialias: false }), fondu = { run: 0, prog: null };
if (gl) {
  const shader = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pg = gl.createProgram();
  gl.attachShader(pg, shader(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pg, shader(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform float p;uniform vec4 rA,rB;uniform vec2 cA,cB;
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec4 lire(sampler2D t,vec2 u,vec2 c){vec2 d=abs(u-.5);return vec4(texture2D(t,(u-.5)*c+.5).rgb,1.)*step(d.x,.5)*step(d.y,.5);}
void main(){vec2 a=(v-rA.xy)/rA.zw,b=(v-rB.xy)/rB.zw;vec4 ca=lire(A,clamp(a,.001,.999),cA),cb=lire(B,clamp(b,.001,.999),cB);
gl_FragColor=mix(lire(A,a+rot(.9)*ca.rg*.1*p,cA),lire(B,b+rot(2.4)*cb.rg*.1*(1.-p),cB),p);}`));
  gl.linkProgram(pg);
  gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pg, 'p'), U = n => gl.getUniformLocation(pg, n), tex = [0, 1].map(k => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    return t;
  });
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(U('A'), 0); gl.uniform1i(U('B'), 1);
  const u = { p: U('p'), rA: U('rA'), rB: U('rB'), cA: U('cA'), cB: U('cB') };
  // what a holder shows right now: its running extract, else its still
  const vueDe = c => c.boite.classList.contains('bouge') && c.v.readyState > 1 ? c.v : c.img.complete && c.img.naturalWidth ? c.img : null;
  fondu.prog = function (c0, t0, c1, t1, duree, fin) {
    if (!vueDe(c0)) return false;
    const run = ++fondu.run, x = Math.min(t0.x, t1.x), y = Math.min(t0.y, t1.y), w = Math.max(t0.x + t0.w, t1.x + t1.w) - x, h = Math.max(t0.y + t0.h, t1.y + t1.h) - y, k = Math.min(devicePixelRatio || 1, 1.5);
    fonte.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    fonte.width = Math.round(w * k); fonte.height = Math.round(h * k);
    gl.viewport(0, 0, fonte.width, fonte.height);
    gl.uniform4f(u.rA, (t0.x - x) / w, (t0.y - y) / h, t0.w / w, t0.h / h);
    gl.uniform4f(u.rB, (t1.x - x) / w, (t1.y - y) / h, t1.w / w, t1.h / h);
    const poser = (k, s, r, coupe) => {
      const a = (s.videoWidth || s.naturalWidth) / (s.videoHeight || s.naturalHeight);
      gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, tex[k]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s);
      gl.uniform2f(coupe, Math.min(1, r / a), Math.min(1, a / r));
    };
    let debut = 0, sA = null, sB = null;
    const pas = now => {
      if (run !== fondu.run) return;
      const b = vueDe(c1);
      // the next picture is not there yet: the one on screen simply stays
      if (!b && !debut) { if (now - demande > 1500) return finir(); requestAnimationFrame(pas); return; }
      if (!debut) debut = now;
      const t = Math.min(1, (now - debut) / duree), p = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, a = vueDe(c0) || sA;
      try {
        if (a && (a !== sA || a.videoWidth)) poser(0, sA = a, t0.w / t0.h, u.cA);
        if (b && (b !== sB || b.videoWidth)) poser(1, sB = b, t1.w / t1.h, u.cB);
      } catch (e) { return finir(); }
      gl.uniform1f(u.p, p);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!fonte.classList.contains('la')) { fonte.classList.add('la'); c0.el.classList.remove('la'); if (c0.p) c0.p.arreter(); }
      t < 1 ? requestAnimationFrame(pas) : finir();
    }, finir = () => { if (run === fondu.run) { fin(); fonte.classList.remove('la'); c0.la(false); } }, demande = performance.now();
    requestAnimationFrame(pas);
    return true;
  };
}
export const sansFonte = () => { fondu.run++; fonte.classList.remove('la'); };
function cadrer(f) {
  const c0 = P.a, t0 = c0.f >= 0 && c0.el.classList.contains('la') ? rectVu(c0) : null;
  sansFonte();
  fenetre.setAttribute('aria-label', nomDe(f));
  const change = P.devant(f), c = P.a, r = c.projette ? c.d.rf : c.d.r;
  c.poser(viserFenetre(r), r);
  c.rouler();
  if (!change) { c.la(true); return; }
  P.b.la(false);
  const montrer = () => { if (P.a === c) c.la(true); c.rouler(); };
  if (t0 && !E.leger && fondu.prog && !corps.classList.contains('net') ) {
    // the old film keeps the screen under the melt until the melt has begun
    P.b.el.classList.add('la');
    c.el.classList.remove('la');
    if (fondu.prog(P.b, t0, c, placeDe(r), 850, montrer)) return;
    P.b.la(false);
  }
  montrer();
}
const rectVu = c => placeDe(c.rv);

let regleT = { on: false, y: 0, h: 0 };
const poignee = $('#poignee');
poignee.addEventListener('pointerdown', e => { e.stopPropagation(); regleT = { on: true, y: e.clientY, h: H.hp }; poignee.setPointerCapture(e.pointerId); });
poignee.addEventListener('pointermove', e => { if (regleT.on) hauteurs(regleT.h + (e.clientY - regleT.y) / 3); });
for (const q of ['pointerup', 'pointercancel']) poignee.addEventListener(q, () => { regleT.on = false; });

let calmeDepuis = 0, code = '';
function temps(dt, now) {
  if (!H.span) return;
  const mi = innerWidth / 2, c = P.a;
  z += (zc - z) * damp(10, dt);
  if (Math.abs(zc - z) < .0005) z = zc;
  if (z !== zVu) {
    // the zoom keeps the playhead where it is: everything is stretched around it
    H.pos *= z / zVu; H.cible *= z / zVu; zVu = z; H.span = spanB * z;
    for (const it of H.items) { it.x = it.bx * z; it.w = it.bw * z; it.el.style.width = (it.w - 3).toFixed(1) + 'px'; }
  }
  const filme = H.sous && c.f === H.sous.f && c.projette && c.p.veut;
  if (H.navette && !glisse.on && !E.film) H.cible += H.navette * 60 * z * dt;
  // left alone the edit plays on by itself; with the sound on it moves at the speed of the film, and waits for a film on its way
  else if (!arret && !glisse.on && !repos.matches && now - H.geste > (E.son ? 500 : 2600) && ici() && !corps.classList.contains('intro-on')) {
    const vient = E.son && voulu >= 0 && !filme && now - vouluT < 7000 && !(c.p && c.p.refus);
    if (!vient) H.cible += (filme && c.p.d ? H.sous.w / c.p.d : 40) * dt;
  }
  const avant = H.pos;
  H.pos += (H.cible - H.pos) * damp(6, dt);
  if (Math.abs(H.cible - H.pos) < .02) H.pos = H.cible;
  H.vs += ((H.pos - avant) / dt - H.vs) * damp(12, dt);
  // the edit is only laid out again when it has moved or been resized
  if (H.pos !== posVu || z !== zPose) {
    posVu = H.pos; zPose = z; H.sous = null;
    for (const it of H.items) {
      const p = ((it.x - H.pos + mi + MARGE) % H.span + H.span) % H.span - MARGE, loin = p > innerWidth || p + it.w < 0;
      if (loin !== it.loin) { it.loin = loin; it.el.style.visibility = loin ? 'hidden' : ''; }
      if (p <= mi && p + it.w > mi) { H.sous = it; H.frac = (mi - p) / it.w; }
      if (!it.charge && p < innerWidth + 500 && p + it.w > -500) { it.charge = true; it.cadre.style.backgroundImage = `url("${pellicule(it.f)}")`; }
      if (!loin) it.el.style.transform = `translate3d(${p.toFixed(1)}px,0,0)`;
    }
  }
  const sous = H.sous;
  if (!sous) return;
  if ((sous.f !== sousF || P.a.f !== sous.f) && !E.film && !E.ferme && !E.passage) {
    sousF = sous.f;
    for (const it of H.items) it.el.classList.toggle('actif', it.f === sousF);
    cadrer(sousF);
    calmeDepuis = now;
  }
  const d = FILMS[sous.f], v = P.a.v, main = glisse.on || H.navette || now - H.geste < 700;
  // with the sound on, the film itself plays once the playhead rests on it. The wheel may still slide it, a throw or a drag cuts it
  const calme = ici() && !E.passage && !glisse.on && !H.navette && !corps.classList.contains('intro-on');
  vouloir(E.son && calme && Math.abs(H.vs) < (voulu === sous.f ? 900 : 260) ? sous.f : -1, H.frac * (d.duree || 0) > 3 ? H.frac * d.duree : 0);
  if (filme && P.a.p.d) {
    const p = P.a.p, veut = H.frac * p.d, reel = p.temps(), ecart = veut - reel;
    if (main) { if (Math.abs(ecart) > 1.5 && now - saut > 400) { saut = now; p.aller(veut); } }
    // left alone: the playhead follows the film, the sound never jumps
    else if (veut < p.d - 1.2 && Math.abs(ecart) < 30) H.cible -= ecart / p.d * sous.w * damp(3, dt);
    p.allure(Math.abs(H.vs) < 40 ? 1 : +clamp(1 + Math.abs(H.vs) / 300, 1, 2).toFixed(2));
  } else if (!E.film) {
    // the hand moves fast: the playhead scrubs the extract; it slows down: the extract plays
    if (!ici()) { if (!v.paused) v.pause(); }
    else if (v.duration && (glisse.on || Math.abs(H.vs) > 140)) { if (!v.paused) v.pause(); const t = H.frac * v.duration; if (!v.seeking && Math.abs(v.currentTime - t) > 1 / 24) v.currentTime = t; }
    else if (v.paused && P.a.el.classList.contains('la')) P.a.rouler();
  }
  // at rest, the next film of the edit gets ready
  if (!calme || Math.abs(H.vs) > 120) calmeDepuis = now;
  else if (calmeDepuis && now - calmeDepuis > 1200 && (!E.son || filme || d.refus || d.mort) && !cellulaire) { calmeDepuis = 0; const n = E.visibles; P.preparer(n[(sous.n + 1) % n.length], E.son); }
  montrerTitre(sous.f, now);
  const txt = (H.navette ? `${H.navette < 0 ? '–' : ''}${Math.abs(H.navette)}×  ` : '') + tc(filme ? P.a.p.temps() : H.frac * (d.duree || v.duration || 0));
  if (txt !== code) teteL.textContent = code = txt;
  dire(sous);
}
let saut = 0;

// ---------------------------------------------------------------- the film asked for with its sound (-1: none), in the window or on the phone's strip
let voulu = -1, vouluT = 0, vT = 0;
export function vouloir(f, t0 = 0) {
  if (f >= 0 && (!possible(f) || FILMS[f].refus)) f = -1;
  if (f === voulu) return;
  voulu = f; vouluT = performance.now();
  clearTimeout(vT);
  sonAttend(f >= 0);
  if (P.a.p && P.a.p.veut && P.a.f !== f && !E.film) { P.a.p.arreter(); P.a.rouler(); }
  if (f < 0) { if (E.vertical && !E.film && !E.ferme) { P.a.la(false); if (enVue) vif.play().catch(rien); } else if (!E.film) recadrer(); return; }
  vT = setTimeout(() => {
    if (voulu !== f) return;
    if (E.vertical) { P.devant(f); P.b.la(false); P.a.v.pause(); }
    if (P.a.f === f) P.a.lancer(t0);
  }, P.a.f === f && P.a.p ? 60 : 280);
}
export const oublier = () => { voulu = -1; clearTimeout(vT); };
export const tenirFilm = f => { voulu = f; };
const sonAccueil = $('#sonAccueil'), sonAttend = oui => sonAccueil.classList.toggle('attente', oui);
annonces.addEventListener('depart', e => {
  const c = e.detail;
  sonAttend(false);
  if (E.film || c !== P.a) return;
  c.la(true);
  if (E.vertical) return setTimeout(() => { if (c.projette) vif.pause(); }, 400);
  // the film may be wider than its extract: the window opens to its true shape
  if (Math.abs(c.d.rf - c.rv) > .01) c.glisser(viserFenetre(c.d.rf), c.d.rf, 600, 'cubic-bezier(.2,.7,.2,1)');
});
annonces.addEventListener('refus', e => { const c = e.detail; if (c !== P.a) return; sonAttend(false); if (!E.film && c.p && c.p.net) { voulu = -1; c.vider(); } });
annonces.addEventListener('fin', e => { if (!E.film && e.detail === P.a) { P.a.p.arreter(); P.a.rouler(); if (arret || E.vertical) { P.a.p.t = P.a.p.t0 = 0; } else H.cible = H.pos + (1 - H.frac) * H.sous.w + 3; } });
fenetre.addEventListener('click', () => { if (H.sous) ouvrir(H.sous.f, rectDe(fenetre), fenetre); });

// ---------------------------------------------------------------- the title of the film under the line: it rolls like a counter
let couches = [], devant = 0, titreF = -1, titreT = 0, tour = 0, titreAnims = [];
export function construireTitres() {
  titreAnims.forEach(a => { a.onfinish = null; a.cancel(); });
  titreAnims = [];
  titres.innerHTML = '';
  couches = [0, 1].map(() => titres.appendChild(el('div', 't cache')));
  devant = 0; titreF = -1;
}
export const titreVu = () => couches[devant];
function montrerTitre(f, now) {
  if (f === titreF || !couches.length) return;
  const vite = Math.abs(H.vs);
  if (titreF >= 0 && vite > 1400 && now - titreT < 110) return;      // a strip that is flying skips titles, it does not smear them
  const sens = H.vs < -40 ? -1 : 1, duration = E.leger ? 1 : clamp(700 - vite * .2, 220, 700), easing = 'cubic-bezier(.3,.7,.2,1)', t = ++tour;
  titreAnims.forEach(a => { a.onfinish = null; a.cancel(); });
  const sort = couches[devant], entre = couches[devant = 1 - devant];
  entre.replaceChildren(...titreDe(f));
  entre.classList.remove('cache');
  sort.classList.toggle('cache', titreF < 0);
  titreAnims = titreF < 0 ? [] : [
    sort.animate([{ transform: 'none' }, { transform: `translateY(${-100 * sens}%)` }], { duration, easing, fill: 'both' }),
    entre.animate([{ transform: `translateY(${100 * sens}%)` }, { transform: 'none' }], { duration, easing, fill: 'both' })];
  if (titreAnims[1]) titreAnims[1].onfinish = () => { if (t !== tour) return; sort.classList.add('cache'); titreAnims.forEach(a => a.cancel()); titreAnims = []; };
  titreF = f; titreT = now;
}
// the kind of the film and its place in the edit
function dire(it) {
  if (it.f === H.luF) return;
  H.luF = it.f;
  $('#luCat').textContent = CATS[FILMS[it.f].cat];
  $('#luNo').textContent = `${pad(it.n + 1)} / ${pad(E.visibles.length)}`;
}

// ---------------------------------------------------------------- the ruler: it stretches with the zoom, and counts in bigger steps when its marks would crowd
const rc = regle.getContext('2d');
let rw = 0, rh = 0, regleVue = NaN, pasVu = 0;
function tailleRegle() { const d = Math.min(devicePixelRatio || 1, 2); rw = regle.clientWidth; rh = regle.clientHeight; regle.width = Math.round(rw * d); regle.height = Math.round(rh * d); rc.setTransform(d, 0, 0, d, 0, 0); regleVue = NaN; }
function dessinerRegle() {
  const zz = E.vertical ? 1 : z, pas = 8 * zz * ([.5, 1, 2, 5, 10].find(m => 8 * zz * m >= 6) || 10), long = E.vertical ? rh : rw, mi = E.vertical ? 0 : rw / 2;
  if (Math.abs(H.pos - regleVue) < .05 && pas === pasVu) return;
  regleVue = H.pos; pasVu = pas;
  rc.clearRect(0, 0, rw, rh);
  rc.fillStyle = '#0c0c0c';
  for (let k = Math.floor((H.pos - mi) / pas); k * pas - H.pos + mi < long; k++) {
    const p = Math.round(k * pas - H.pos + mi) + .5, dix = k % 10 === 0, cinq = k % 5 === 0, t = dix ? 9 : cinq ? 6 : 3;
    rc.globalAlpha = dix ? .9 : cinq ? .5 : .22;
    E.vertical ? rc.fillRect(0, p, t, 1) : rc.fillRect(p, 0, 1, t);
  }
}

// ---------------------------------------------------------------- the hand: wheel, drag, pinch
const pousser = d => { H.cible += d; H.geste = performance.now(); corps.classList.add('defile'); };
export const avancer = sens => E.vertical ? pousser(sens * H.PAS) : sauter(sens);
addEventListener('wheel', e => {
  if (!ici() || E.intro || (E.vertical && (e.ctrlKey || e.metaKey))) return;
  e.preventDefault();
  if (E.passage) return;
  const ligne = e.deltaMode === 1 ? 32 : 1, dy = e.deltaY * ligne;
  if (!E.vertical && (e.ctrlKey || e.metaKey)) return viserZoom(zc * Math.exp(-clamp(dy, -50, 50) * .006));
  if (!E.vertical && e.altKey) return hauteurs(H.hp - dy * .25);
  arret = false;
  pousser((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * ligne * 1.15);
}, { passive: false });
// Safari reports a trackpad pinch with its own events, not as a wheel
let zGeste = 1;
addEventListener('gesturestart', e => { if (!E.vertical && ici()) { e.preventDefault(); zGeste = zc; } });
addEventListener('gesturechange', e => { if (!E.vertical && ici()) { e.preventDefault(); viserZoom(zGeste * e.scale); } });
export const glisse = { on: false, p: 0, bouge: 0, v: 0, t: 0 };
const doigts = new Map(), axeDe = e => E.vertical ? e.clientY : e.clientX, ecartD = () => { const [a, b] = [...doigts.values()]; return Math.max(1, Math.abs(a - b)); };
let ecart0 = 1, zPince = 1;
bandeEl.addEventListener('pointerdown', e => {
  if (E.passage) return;
  if (e.pointerType === 'touch' && !E.vertical) { doigts.set(e.pointerId, e.clientX); if (doigts.size === 2) { ecart0 = ecartD(); zPince = zc; glisse.on = false; return; } }
  Object.assign(glisse, { on: true, p: axeDe(e), bouge: 0, v: 0, t: performance.now() });
  H.navette = 0; arret = false;
  bandeEl.classList.add('prise');
});
addEventListener('pointermove', e => {
  if (doigts.has(e.pointerId)) { doigts.set(e.pointerId, e.clientX); if (doigts.size === 2) return viserZoom(zPince * ecartD() / ecart0); }
  if (!glisse.on) return;
  const d = glisse.p - axeDe(e), now = performance.now();
  glisse.bouge += Math.abs(d); glisse.v = d / Math.max(1, now - glisse.t); glisse.p = axeDe(e); glisse.t = now;
  if (glisse.bouge > 3) pousser(d * (E.vertical ? 1.2 : 1.5));
});
const lacher = e => { doigts.delete(e.pointerId); if (!glisse.on) return; glisse.on = false; bandeEl.classList.remove('prise'); if (performance.now() - glisse.t < 80 && glisse.bouge > 6) pousser(glisse.v * 320); };
addEventListener('pointerup', lacher);
addEventListener('pointercancel', lacher);

// ---------------------------------------------------------------- size, and one picture of the page
let largeur = 0, hauteur = 0;
export function construire() { E.vertical ? construireBande() : construireTemps(); construireTitres(); }
export function taille() {
  const v = innerWidth < 700 || innerHeight < 470, change = v !== E.vertical || !largeur;
  E.vertical = v;                                                      // the edit needs about 470 px of height: a phone held sideways keeps the strip
  corps.classList.toggle('temps', !v);
  if (change) { sansFonte(); P.a.la(false); P.b.la(false); oublier(); figer(); }
  if (!v) hauteurs();
  P.tailler();
  tailleRegle();
  // a browser bar that comes and goes changes the height a little: the strip is only rebuilt for a real change
  if (change || innerWidth !== largeur || (v && Math.abs(bandeEl.clientHeight - hauteur) > 120)) { const f = H.luF; largeur = innerWidth; hauteur = bandeEl.clientHeight; construire(); placer(E.visibles.includes(f) ? f : E.visibles[0]); }
  else if (v) H.L = bandeEl.clientHeight;
  scene.style.clipPath = '';
  recadrer();
}
export function battre(dt, now) { E.vertical ? bande(dt, now) : temps(dt, now); if (E.vue === 'bande') dessinerRegle(); }
// the picture that stands nearest the line
export const auCentre = () => H.items.reduce((m, it) => { const d = Math.abs(((it.j * H.PAS - H.pos) % H.span + H.span) % H.span - H.PAS * 2.5 + H.S / 2 - H.L / 2); return !m || d < m.d ? { it, d } : m; }, null);
export const dormir = () => { vif.pause(); P.a.v.pause(); };
export const reveiller = () => { if (!E.vertical) P.a.rouler(); else if (enVue) vif.play().catch(rien); };
if ('ResizeObserver' in window) new ResizeObserver(() => { if (E.vertical && Math.abs(bandeEl.clientHeight - hauteur) > 120) taille(); }).observe(bandeEl);
