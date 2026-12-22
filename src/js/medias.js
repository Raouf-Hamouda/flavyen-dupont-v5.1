import { FILMS, rien } from './base.js';

// The page's head has already found what this browser reads (window.FD). A clip it cannot decode after all moves the whole site to the next format.
const FD = window.FD || {}, SUITE = ['.hevc.mp4', '.av1.mp4', '.mp4'];
let rang = Math.max(0, SUITE.indexOf(FD.ext || '.mp4'));
export const ext = () => SUITE[rang];
export const boucle = f => `media/boucles/${FILMS[f].slug}${ext()}`;
export function secours(v, adresse) {
  const u = v.getAttribute('src');
  if (!u || !v.error) return;
  if (u.endsWith(ext())) { if (rang === 2) return; rang = rang === 0 && FD.av1 ? 1 : 2; }
  v.src = adresse();
  v.play().catch(rien);
}
// the still of a film, 900 or 1600 px wide: the size follows the place it has to fill (h = its height there, in css px)
export const image = (f, h = 0) => {
  const d = FILMS[f], besoin = h * Math.min(devicePixelRatio || 1, 2);
  return `media/images/${d.slug}-${besoin > 1.25 * 900 / d.rs ? 1600 : 900}${FD.img || '.avif'}`;
};
export const pellicule = f => `media/bandes/${FILMS[f].slug}${FD.img || '.avif'}`;
// the first picture of a clip is on the screen
export const peinte = v => new Promise(ok => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => ok()) : requestAnimationFrame(() => requestAnimationFrame(ok)); setTimeout(ok, 180); });
