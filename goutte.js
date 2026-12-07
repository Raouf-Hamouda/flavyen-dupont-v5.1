// The opening: a drop of liquid glass follows the hand, and inside it the next shot is already running, in slow motion.
// When the cut comes, that shot takes the whole screen. The drop stretches with the movement and dries up when the hand rests.
// On a touch screen it drifts by itself and follows the finger. Plain WebGL over the two intro videos; without WebGL, or
// with reduced motion, the videos show as they are.
(function () {
  'use strict';
  const N = 9, RAYON = .155;   // beads that make the drop, radius of the first one (share of the screen height)
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D uA, uB; uniform vec2 uTaille, uCA, uCB; uniform vec3 uG[${N}]; uniform float uR, uClair;
float goutte(vec2 p){
  float d = 1e5, k = uR*.55;
  for (int i = 0; i < ${N}; i++) {
    if (uG[i].z < .5) continue;
    float e = length(p-uG[i].xy)-uG[i].z, h = clamp(.5+.5*(e-d)/k, 0., 1.);
    d = mix(e, d, h)-k*h*(1.-h);
  }
  return d;
}
void main(){
  vec2 p = v*uTaille;
  vec3 c = texture2D(uA, (v-.5)*uCA+.5).rgb;
  float d = uR < 1. ? 1e5 : goutte(p);
  if (d < uR*.5) {
    vec2 n = vec2(goutte(p+vec2(1.5,0.))-d, goutte(p+vec2(0.,1.5))-d); n /= max(length(n), 1e-4);
    // a soft shadow under the drop, then the drop: the picture bends towards its edge as in a lens
    c *= 1.-.28*smoothstep(uR*.5, 0., d);
    float bord = 1.-clamp(-d/(uR*.62), 0., 1.); bord *= bord*bord;
    vec2 q = (p-n*bord*uR*.75)/uTaille;
    vec2 f = n*bord*uR*.035/uTaille;                                    // a breath of colour split on the rim
    vec3 g = vec3(texture2D(uB, (q+f-.5)*uCB+.5).r, texture2D(uB, (q-.5)*uCB+.5).g, texture2D(uB, (q-f-.5)*uCB+.5).b);
    float lum = dot(n, normalize(vec2(-.6,-.8)));
    g += bord*(.30*max(lum,0.)*max(lum,0.)+.10*max(-lum,0.));
    // the name passes over the drop: white highlights are held back under the white name, blacks lifted under the black one
    float l = dot(g, vec3(.2126,.7152,.0722));
    g = mix(g*(1.-.3*smoothstep(.5,1.,l)), mix(g, vec3(.62), .3*(1.-smoothstep(0.,.5,l))), uClair);
    c = mix(c, g, smoothstep(.8, -.8, d));
  }
  gl_FragColor = vec4(c,1.);
}`;
  // paire() gives the extract on screen and the one that comes next
  window.GOUTTE = function (el, paire) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData)) return null;
    const tactile = !matchMedia('(hover: hover) and (pointer: fine)').matches;
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { antialias: false });
    if (!gl) return null;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(p, n), uTaille = u('uTaille'), uCA = u('uCA'), uCB = u('uCB'), uG = u('uG'), uR = u('uR'), uClair = u('uClair');
    gl.uniform1i(u('uA'), 0); gl.uniform1i(u('uB'), 1);
    // one texture per player: after a cut the drop keeps the shot that has just left until the next one is loaded
    const films = new Map();
    const image2 = function (v) {
      let f = films.get(v);
      if (!f) {
        films.set(v, f = { t: gl.createTexture(), ratio: 0, temps: -1, src: '' });
        gl.bindTexture(gl.TEXTURE_2D, f.t);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      }
      f.neuf = false;
      if (v.readyState >= 2 && v.videoWidth && (v.currentTime !== f.temps || v.currentSrc !== f.src)) {
        gl.bindTexture(gl.TEXTURE_2D, f.t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        f.temps = v.currentTime; f.src = v.currentSrc; f.ratio = v.videoWidth / v.videoHeight; f.neuf = true;
      }
      return f;
    };
    cv.className = 'goutte'; cv.style.opacity = 0;
    el.querySelector('.cadre').appendChild(cv);
    const perles = Array.from({ length: N }, () => ({ x: innerWidth / 2, y: innerHeight * .75 })), G = new Float32Array(N * 3);
    let mx = innerWidth / 2, my = innerHeight * .75, main = -1e5, ouv = 0, raf = 0, avant = 0, devant = null;
    const bouge = function (e) {
      mx = e.clientX; my = e.clientY; main = performance.now();
      if (ouv < .02) for (const b of perles) { b.x = mx; b.y = my; }      // a new drop is born under the hand
    };
    el.addEventListener('pointermove', bouge); el.addEventListener('pointerdown', bouge);
    const dessin = function (ms) {
      raf = requestAnimationFrame(dessin);
      const dt = Math.min(.05, (ms - avant) / 1000), s = ms / 1000; avant = ms;
      const W = cv.clientWidth, H = cv.clientHeight, [va, vb] = paire();
      if (!va || !W) return;
      const seule = tactile && ms - main > 900;
      if (seule) { mx = W * (.5 + .36 * Math.sin(s * .8)); my = H * (.5 + .3 * Math.sin(s * .53 + 1.2)); }
      let A, B;
      try { A = image2(va); if (ouv > .01 || seule || ms - main < 1800) B = image2(vb); } catch (e) { return stop(); }
      if (!A.ratio) return;
      const but = B && B.ratio && (seule || ms - main < 1800) ? 1 : 0;
      ouv += (but - ouv) * (1 - Math.exp(-(but ? 7 : 4) * dt)); if (!but && ouv < .01) ouv = 0;
      // the beads run after one another: the drop stretches, then gathers
      const R = Math.min(H, W * 1.5) * RAYON * ouv;
      perles.forEach(function (b, k) {
        const c = k ? perles[k - 1] : { x: mx, y: my }, f = 1 - Math.exp(-(k ? 17 : 13) * dt);
        b.x += (c.x - b.x) * f; b.y += (c.y - b.y) * f;
        G[k * 3] = b.x; G[k * 3 + 1] = b.y; G[k * 3 + 2] = R * (1 - k * .095);
      });
      const d = Math.min(devicePixelRatio || 1, tactile ? 2 : 1.5), w = Math.round(W * d), h = Math.round(H * d), change = cv.width !== w || cv.height !== h;
      if (!change && !ouv && !A.neuf && devant === va) return;            // same picture, no drop: nothing to redraw
      devant = va;
      if (change) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      const re = W / H, cover = (lieu, r) => gl.uniform2f(lieu, r > re ? re / r : 1, r > re ? 1 : r / re);
      cover(uCA, A.ratio); cover(uCB, B && B.ratio || A.ratio);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B && B.ratio ? B.t : A.t);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t);
      gl.uniform2f(uTaille, W, H); gl.uniform3fv(uG, G); gl.uniform1f(uR, R); gl.uniform1f(uClair, el.classList.contains('clair') ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      cv.style.opacity = 1;
    };
    const stop = function () { cancelAnimationFrame(raf); el.removeEventListener('pointermove', bouge); el.removeEventListener('pointerdown', bouge); cv.remove(); };
    cv.addEventListener('webglcontextlost', stop);
    raf = requestAnimationFrame(dessin);
    return { cv, stop };
  };
})();
