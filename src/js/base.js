import '../donnees.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
// a div that acts on click is a button for the keyboard and screen readers (Enter and Space click it, see site.js)
export const bouton = (e, nom) => { e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', nom); return e; };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const pad = n => String(n).padStart(2, '0');
export const rien = () => {};
const IPS = 24;
export const tc = t => { const f = Math.max(0, Math.floor(t * IPS)), s = Math.floor(f / IPS); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % IPS)}`; };

export const tactile = matchMedia('(hover: none)').matches;
export const repos = matchMedia('(prefers-reduced-motion: reduce)');
const reseau = navigator.connection || {};
export const econome = !!reseau.saveData || /^(slow-2g|2g|3g)$/.test(reseau.effectiveType);
export const cellulaire = reseau.type === 'cellular';

// release order, newest first: the Vimeo upload number grows with the date
export const FILMS = window.FILMS.sort((a, b) => (+b.vimeo || 0) - (+a.vimeo || 0));
// his own labels, the same in every language
export const CATS = { pub: 'ADS', fiction: 'FILMS', autre: 'MOTION | Edit lab' };
export const titreDe = f => { const d = FILMS[f], i = el('span', 'i', (d.lien ? d.lien + ' ' : '') + d.i); return [el('span', 'g', d.g), i]; };
export const nomDe = f => `${FILMS[f].g} ${FILMS[f].lien ? FILMS[f].lien + ' ' : ''}${FILMS[f].i}`;

// what every part of the site needs to know
export const E = {
  vue: 'bande', film: false, ferme: false, passage: false, intro: true, vertical: true, leger: repos.matches,
  filtre: 'tout', visibles: FILMS.map((_, i) => i), son: false, coupe: false, niveau: 1, langue: 'en',
  // son: the films of the page sound by themselves. coupe: the visitor asked for silence. A film someone opens sounds unless they did
  get audible() { return this.film ? !this.coupe : this.son; },
};
export const corps = document.body;

// ---------------------------------------------------------------- languages: the browser's own at first, then the visitor's pick, kept
const LANGUES = ['fr', 'en', 'ko'], nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'fr';
E.langue = /^ko\b/i.test(nav) ? 'ko' : /^fr\b/i.test(nav) ? 'fr' : 'en';
try { const m = localStorage.getItem('lang'); if (LANGUES.includes(m)) E.langue = m; } catch (e) {}
export const T = (fr, en, ko) => E.langue === 'fr' ? fr : E.langue === 'ko' ? ko || en : en;
const suivent = [];
export const siLangue = f => { suivent.push(f); f(); };
const textes = $$('[data-en]').map(e => ({ e, fr: e.innerHTML, en: e.dataset.en, ko: e.dataset.ko || e.dataset.en }));
export function poserLangue(l, garder) {
  E.langue = l;
  document.documentElement.lang = l;
  for (const t of textes) if (t.e.innerHTML !== t[l]) t.e.innerHTML = t[l];
  for (const b of $$('.langues button')) { b.classList.toggle('actif', b.dataset.l === l); b.setAttribute('aria-pressed', b.dataset.l === l); }
  if (garder) try { localStorage.setItem('lang', l); } catch (e) {}
  suivent.forEach(f => f());
}
