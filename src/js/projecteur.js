import { $, el, clamp, rien, E, FILMS, econome, tactile } from './base.js';
import { boucle, image, secours, peinte, ext } from './medias.js';

// The projector. Two holders ("porteurs"), one in front, one behind. A holder carries one film: its silent extract, then the film
// itself over it, at the same place and the same scale. The window of the edit, the picture of the phone strip and the full screen are
// only three places for the same holder: it moves, nothing is loaded again, a film that is playing goes on playing.
export const scene = $('#projection');
export const annonces = new EventTarget();
const dire = (quoi, c) => annonces.dispatchEvent(new CustomEvent(quoi, { detail: c }));

// where a picture stands on the full screen: whole; when the bands left at its sides would only be thin, enlarged to the full width
export function plein(r) {
  const W = innerWidth, H = innerHeight, k = W / H / r;
  return k > 1 && 1 - 1 / k > .12 ? { x: (W - H * r) / 2, y: 0, w: H * r, h: H } : { x: 0, y: (H - W / r) / 2, w: W, h: W / r };
}

class Porteur {
  constructor() {
    this.f = -1; this.p = null; this.rv = 1; this.P = null;
    this.el = scene.appendChild(el('div', 'porteur'));
    this.boite = this.el.appendChild(el('div', 'extrait'));
    this.img = this.boite.appendChild(new Image());
    this.img.alt = ''; this.img.decoding = 'async';
    const v = this.v = this.boite.appendChild(el('video'));
    v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true;
    v.addEventListener('error', () => secours(v, () => boucle(this.f)));
    v.addEventListener('playing', () => peinte(v).then(() => { if (v.readyState > 1) { this.boite.classList.add('bouge'); dire('extrait', this); } }));
    // our own films play in one same element, so a browser that gave it the right to sound once keeps it
    const m = this.maison = el('video', 'vrai');
    m.playsInline = true; m.preload = 'auto'; m.disableRemotePlayback = true;
  }
  get d() { return FILMS[this.f]; }
  charger(f) {
    if (this.f === f) return this;
    this.vider();
    this.f = f;
    this.boite.classList.remove('bouge');
    this.tailler();
    this.img.src = image(f, 420);
    this.v.src = boucle(f);
    return this;
  }
  vider() { if (this.p) { this.p.detruire(); this.p = null; } this.el.classList.remove('film'); }
  // the holder has the size of the film full screen; every other place is that same holder scaled down
  tailler() {
    if (this.f < 0) return;
    const d = this.d, R = d.l / d.h, rp = this.rp = d.serre && innerWidth < innerHeight ? d.rf : R, P = this.P = plein(rp);
    const F = this.F = rp < R ? { w: P.h * R, h: P.h } : { w: P.w, h: P.w / R };
    F.x = P.x + (P.w - F.w) / 2; F.y = P.y + (P.h - F.h) / 2;
    const b = d.r < R ? { w: F.h * d.r, h: F.h } : { w: F.w, h: F.w / d.r }, px = o => { for (const k in o) o[k] = o[k].toFixed(2) + 'px'; return o; };
    Object.assign(this.el.style, px({ left: F.x, top: F.y, width: F.w, height: F.h }));
    Object.assign(this.boite.style, px({ left: (F.w - b.w) / 2, top: (F.h - b.h) / 2, width: b.w, height: b.h }));
  }
  // the middle of the film, cut to the shape rv, laid on the rectangle t (cut further when t has another shape)
  pose(t, rv) {
    const F = this.F, R = F.w / F.h, q = rv < R ? { w: F.h * rv, h: F.h } : { w: F.w, h: F.w / rv };
    const s = Math.max(t.w / q.w, t.h / q.h), n = x => Math.max(0, x).toFixed(2);
    return {
      transform: `translate(${(t.x + t.w / 2 - s * F.w / 2 - F.x).toFixed(2)}px,${(t.y + t.h / 2 - s * F.h / 2 - F.y).toFixed(2)}px) scale(${s.toFixed(5)})`,
      clipPath: `inset(${n((F.h - t.h / s) / 2)}px ${n((F.w - t.w / s) / 2)}px)`,
    };
  }
  poser(t, rv = this.rv) { this.rv = rv; if (this.anim) { this.anim.cancel(); this.anim = null; } Object.assign(this.el.style, this.pose(t, rv)); }
  // from where it is now to another place
  glisser(t, rv, duration, easing) {
    const c = getComputedStyle(this.el), de = { transform: c.transform, clipPath: c.clipPath };
    this.poser(t, rv);
    this.anim = this.el.animate([de, this.pose(t, rv)], { duration: E.leger ? 1 : duration, easing });
    return this.anim;
  }
  la(oui) { this.el.classList.toggle('la', oui); if (!oui) { this.v.pause(); if (this.p) this.p.arreter(); } }
  rouler() { if (this.v.paused && !this.projette) this.v.play().catch(rien); }
  // the film itself
  lancer(t0 = 0) { if (!this.p) this.p = new Lecteur(this, t0); return this.p.jouer(t0); }
  get projette() { return !!this.p && this.p.parti && this.p.veut && !this.p.pause; }
}

// ---------------------------------------------------------------- the film itself, from our own file when there is one, from Vimeo otherwise: same commands, same news
let script = null;
const vimeo = () => script || (script = new Promise((ok, non) => {
  const s = el('script'); s.src = 'player.js?v=2.30.4';
  s.onload = () => ok(window.Vimeo.Player); s.onerror = () => { script = null; non(); };
  document.head.appendChild(s);
}));
export const possible = f => f >= 0 && !!(FILMS[f].local || (FILMS[f].vimeo && !FILMS[f].mort));
const ATTENTE = 7000;
class Lecteur {
  constructor(c, t0) {
    const d = c.d;
    Object.assign(this, { c, f: c.f, d: d.duree || 0, t: t0, t0, vu: 0, taux: 1, pause: true, parti: false, refus: false, veut: false, mort: false, sourdine: true, volume: 0, qualites: [], qualite: 'auto', chez: !!d.local });
    this.pret = new Promise((ok, non) => { this.chez ? this.monterMaison(ok, non) : this.monterVimeo(ok, non); });
    this.pret.then(() => { this.ok = true; }, () => this.refuser(true));
  }
  monterVimeo(ok, non) {
    const fr = this.el = el('iframe', 'vrai');
    fr.src = `https://player.vimeo.com/video/${this.c.d.vimeo}?muted=1&controls=0&title=0&byline=0&portrait=0&dnt=1&playsinline=1&autopause=0&keyboard=0${this.t0 > 3 ? `#t=${Math.floor(this.t0)}s` : ''}`;
    fr.allow = 'autoplay; fullscreen; picture-in-picture';
    fr.tabIndex = -1;
    this.c.el.appendChild(fr);
    vimeo().then(Player => {
      if (this.mort) return;
      const j = this.j = new Player(fr);
      j.on('timeupdate', x => this.avance(x.seconds, x.duration));
      j.on('play', () => { this.pause = false; dire('etat', this.c); });
      j.on('pause', () => { this.t = this.temps(); this.pause = true; dire('etat', this.c); });
      j.on('ended', () => { this.pause = true; dire('fin', this.c); });
      j.on('error', e => { if (e && /^(Privacy|Password|NotFound)/.test(e.name)) this.refuser(true); });
      j.ready().then(ok, non);
    }, non);
  }
  monterMaison(ok, non) {
    const v = this.el = this.c.maison, s = this.fil = new AbortController(), o = { signal: s.signal };
    v.muted = true;
    const lieu = (window.FD.films || 'media/films/') + this.c.d.slug;
    v.src = lieu + ext();
    this.c.el.appendChild(v);
    v.addEventListener('loadedmetadata', () => { this.d = v.duration; if (this.t0) v.currentTime = this.t0; ok(); }, o);
    v.addEventListener('timeupdate', () => this.avance(v.currentTime, v.duration), o);
    v.addEventListener('play', () => { this.pause = false; dire('etat', this.c); }, o);
    v.addEventListener('pause', () => { this.pause = true; dire('etat', this.c); }, o);
    v.addEventListener('ended', () => dire('fin', this.c), o);
    v.addEventListener('error', () => { if (v.getAttribute('src') !== lieu + '.mp4') v.src = lieu + '.mp4'; else non(); }, o);
    v.load();
  }
  // the film tells its time four times a second; its first moving picture is what brings it on screen
  avance(t, d) {
    this.t = t; this.vu = performance.now();
    if (d) this.d = d;
    if (this.parti || !this.veut || t < .04 || Math.abs(t - this.t0) < .02) return;
    this.parti = true; this.refus = false; clearTimeout(this.tard); this.c.d.refus = false;
    this.c.el.classList.add('film');
    dire('depart', this.c);
    setTimeout(() => { if (this.c.p === this && this.parti) this.c.v.pause(); }, 400);
  }
  temps() { return this.chez ? this.el.currentTime : this.pause || !this.vu ? this.t : clamp(this.t + Math.min(.6, (performance.now() - this.vu) / 1000) * this.taux, 0, this.d || 1e9); }
  // sound: the mute flag, then the volume, that never starts or stops dry (a phone keeps its own volume keys)
  sourd(oui) { this.sourdine = oui; if (this.chez) { this.el.muted = oui; return Promise.resolve(); } return this.j.setMuted(oui).catch(rien); }
  regler(v) { this.volume = v = clamp(v, 0, 1); if (this.chez) this.el.volume = v; else this.j.setVolume(v).catch(rien); }
  fondre(a, ms, fin) {
    clearInterval(this.iv);
    const de = this.volume, t0 = performance.now();
    this.iv = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); this.regler(de + (a - de) * k); if (k === 1) { clearInterval(this.iv); if (fin) fin(); } }, 40);
  }
  jouer(t0) {
    this.veut = true;
    clearInterval(this.iv);
    clearTimeout(this.tard);
    if (!this.parti) this.tard = setTimeout(() => this.refuser(), ATTENTE);
    // still inside the click: Safari only lets a player sound when a click has reached it
    if (this.ok && E.audible && this.sourdine) { this.libre = true; this.regler(0); this.sourd(false); }
    return this.pret.then(async () => {
      if (!this.veut || this.mort) return;
      if (t0 != null && Math.abs(t0 - this.temps()) > .4) { this.t0 = t0; this.parti = false; await this.aller(t0); }
      if (E.audible) this.regler(0);
      if (this.sourdine === E.audible) await this.sourd(!E.audible);
      try { await this.marche(); } catch (e) {
        // the browser wants a click before any sound: the picture goes first, the next click brings the sound
        if (this.mort || !this.veut || !e || !/NotAllowed/.test(e.name + e.message)) return;
        this.bride = true; this.libre = false;
        await this.sourd(true);
        dire('son', this.c);
        await this.marche().catch(rien);
      }
      if (!this.veut) return this.arret();
      if (this.parti) this.c.el.classList.add('film');
      if (E.audible && !this.sourdine) this.fondre(E.niveau, 400);
    }).catch(rien);
  }
  // inside a click: a player that is ready gets the right to sound, and a film the browser had started mute gets its sound back
  liberer() {
    if (!this.ok || !E.audible || this.libre) return false;
    const b = this.bride;
    this.libre = true; this.bride = false;
    if (this.sourdine) { this.regler(0); this.sourd(false); if (this.veut) { this.marche().catch(rien); this.fondre(E.niveau, 260); } }
    return b;
  }
  marche() { return this.chez ? this.el.play() : this.j.play(); }
  arret() { return this.chez ? (this.el.pause(), Promise.resolve()) : this.j.pause().catch(rien); }
  // stops it, its extract is back on screen
  arreter() {
    if (!this.veut) return;
    this.veut = false;
    this.c.el.classList.remove('film');
    if (!this.ok) return;
    this.sourdine ? this.arret() : this.fondre(0, 150, () => { if (!this.veut) this.arret(); });
  }
  suspendre(oui) { if (!this.ok) return; oui ? this.arret() : this.marche().catch(rien); }
  aller(t) { t = clamp(t, 0, Math.max(0, (this.d || 1e9) - .2)); this.t = t; this.vu = performance.now(); if (this.chez) { this.el.currentTime = t; return Promise.resolve(); } return this.ok ? this.j.setCurrentTime(t).catch(rien) : Promise.resolve(); }
  allure(k) { if (k === this.taux) return; this.taux = k; if (this.chez) this.el.playbackRate = k; else if (this.ok) this.j.setPlaybackRate(k).catch(rien); }
  // no picture: for good (the film was taken down, or is private), or only late, and then it may still come
  refuser(net) { if (this.mort || this.parti || (!net && !this.veut)) return; this.refus = true; this.net = !!net; if (net) this.c.d.refus = true; dire('refus', this.c); }
  // only some Vimeo accounts let the viewer pick: the list stays empty for the others
  chercherQualites() { return this.chez || !this.ok ? Promise.resolve([]) : this.j.getQualities().then(l => (this.qualites = l.map(q => q.id).filter(q => q !== 'auto').sort((a, b) => parseInt(b, 10) - parseInt(a, 10))).length ? this.qualites = [...this.qualites, 'auto'] : []).catch(() => []); }
  choisirQualite() { const l = this.qualites, q = l[(l.indexOf(this.qualite) + 1) % l.length]; return this.j.setQuality(q).then(() => this.qualite = q); }
  detruire() {
    this.mort = true; this.veut = false;
    clearInterval(this.iv); clearTimeout(this.tard);
    if (this.chez) { this.fil.abort(); this.el.pause(); this.el.removeAttribute('src'); this.el.load(); this.el.remove(); return; }
    const fr = this.el;
    if (this.j) this.j.destroy().catch(rien).then(() => fr.remove()); else fr.remove();
  }
}

// ---------------------------------------------------------------- the two holders
export const P = {
  a: new Porteur(), b: new Porteur(),
  // the holder behind gets ready for a film the eye is about to meet
  preparer(f, film) {
    if (f < 0 || econome || document.hidden || this.a.f === f && !film) return;
    const c = this.a.f === f ? this.a : this.b.charger(f);
    if (film && !c.p && possible(f) && !FILMS[f].refus) c.p = new Lecteur(c, 0);
  },
  // a film comes to the front
  devant(f) {
    if (this.a.f === f) return false;
    this.b.charger(f);
    const c = this.a; this.a = this.b; this.b = c;
    this.a.el.style.zIndex = 2; this.b.el.style.zIndex = 1;
    return true;
  },
  tailler() { this.a.tailler(); this.b.tailler(); },
  liberer() { let b = false; for (const c of [this.a, this.b]) if (c.p && c.p.liberer()) b = true; if (b) { this.rendu = performance.now(); dire('son', this.a); } },
  // true for the click that has just given a film its sound: that click asks for nothing else
  vient() { return performance.now() - (this.rendu || -1e4) < 80; },
};
document.addEventListener('click', () => P.liberer(), true);
// the first click of the visit gives our own two film elements the right to sound
document.addEventListener('click', () => { for (const c of [P.a, P.b]) if (!c.p) { c.maison.muted = false; c.maison.load(); } }, { capture: true, once: true });
// a hidden tab or a locked phone goes silent; the film comes back with the tab
let coupes = [];
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { coupes = [P.a, P.b].filter(c => c.projette); coupes.forEach(c => c.p.suspendre(true)); [P.a, P.b].forEach(c => c.v.pause()); }
  else { if (!E.film) coupes.forEach(c => { if (c.p && c.p.veut) c.p.suspendre(false); }); coupes = []; }
});
