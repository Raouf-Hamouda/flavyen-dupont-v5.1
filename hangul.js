// The opening: under the hand, the film is rewritten in Korean. The picture breaks into letters of his name, 플라비앙 뒤퐁,
// each in the colour of the film behind it, big where the film is bright and small where it is dark. They go as the hand moves on.
// On a touch screen a patch of letters wanders by itself under the name and follows the finger. Plain WebGL over the two intro videos;
// without WebGL, or with reduced motion, the videos show as they are.
(function () {
  'use strict';
  const NOM = '플라비앙뒤퐁', N = 14, DUREE = 1.5, RAYON = .17;   // letters, places remembered, seconds a place lives, its radius (share of the screen height)
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
varying vec2 v; uniform sampler2D uTex, uLet; uniform vec2 uTaille, uCover; uniform vec3 uTr[${N}]; uniform float uT, uPas;
float hash(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec3 film(vec2 u){ return texture2D(uTex, (u-.5)*uCover+.5).rgb; }
void main(){
  vec3 c = film(v);
  vec2 q = v*uTaille/uPas, cell = floor(q), centre = (cell+.5)*uPas;
  float m = 0.;
  for (int i = 0; i < ${N}; i++) {
    float vie = 1.-uTr[i].z, r = length(centre-uTr[i].xy*uTaille)/(min(uTaille.y, uTaille.x*1.6)*${RAYON});
    m = max(m, (1.-r)*smoothstep(0.,.55,vie));
  }
  // every letter has its own moment: the edge of the patch crumbles letter by letter
  float la = smoothstep(0., .16, m-hash(cell)*.42);
  if (la > 0.) {
    vec3 f = film(centre/uTaille); float l = dot(f, vec3(.299,.587,.114));
    float taille = mix(.62, 1.12, smoothstep(.02,.6,l))*mix(.5,1.,la);
    // his name runs along each line; now and then a letter flips to another one
    float tic = floor(uT*7.+hash(cell+3.)*40.), n = mod(cell.x+cell.y*2., 6.);
    if (hash(cell+tic) > .955 || la < .6) n = floor(hash(cell-tic)*6.);
    vec2 g = (fract(q)-.5)/taille+.5;
    float encre = g.x < 0. || g.x > 1. || g.y < 0. || g.y > 1. ? 0. : texture2D(uLet, vec2((n+g.x)/6., g.y)).r;
    vec3 ton = f*1.25+.16+.1*l;
    c = mix(c, mix(f*.24, ton, encre), la);
  }
  gl_FragColor = vec4(c,1.);
}`;
  window.HANGUL = function (el, video) {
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
    const texture = function (unite) {
      gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    };
    const u = n => gl.getUniformLocation(p, n), uTaille = u('uTaille'), uCover = u('uCover'), uTr = u('uTr'), uT = u('uT'), uPas = u('uPas');
    gl.uniform1i(u('uTex'), 0); gl.uniform1i(u('uLet'), 1);
    // the six letters, drawn once, white on black
    const lettres = function () {
      const c = document.createElement('canvas'), g = c.getContext('2d'), T = 64;
      c.width = T * 6; c.height = T; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, T);
      g.fillStyle = '#fff'; g.font = `700 ${T * .9}px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      [...NOM].forEach((l, k) => g.fillText(l, (k + .5) * T, T * .83));
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.activeTexture(gl.TEXTURE0);
    };
    texture(1); lettres(); texture(0);
    if (document.fonts) document.fonts.load('700 58px "Noto Sans KR"', NOM).then(lettres).catch(function () {});
    cv.className = 'hangul'; cv.style.opacity = 0;
    el.querySelector('.cadre').appendChild(cv);
    const trace = new Float32Array(N * 3).fill(1);
    let i = 0, x0 = -99, y0 = -99, raf = 0, avant = 0, vu = null, vuT = -1, calme = false, main = -1e4;
    const poser = function (x, y) {
      if (Math.hypot(x - x0, y - y0) < 18) return;
      x0 = x; y0 = y; trace.set([x / innerWidth, y / innerHeight, 0], i * 3); i = (i + 1) % N;
    };
    const bouge = function (e) { main = performance.now(); poser(e.clientX, e.clientY); };
    el.addEventListener('pointermove', bouge); el.addEventListener('pointerdown', bouge);
    const image = function (ms) {
      raf = requestAnimationFrame(image);
      const dt = Math.min(.05, (ms - avant) / 1000); avant = ms;
      // a still mouse keeps its letters
      const tenu = !tactile && ms - main < 4000 ? (i + N - 1) % N : -1;
      for (let k = 0; k < N; k++) if (k !== tenu) trace[k * 3 + 2] = Math.min(1, trace[k * 3 + 2] + dt / DUREE);
      const v = video(), W = cv.clientWidth, H = cv.clientHeight, s = ms / 1000;
      if (tactile && ms - main > 900) poser(W * (.5 + .42 * Math.sin(s * .9)), H * (.75 + .07 * Math.sin(s * .57 + 1)))   /* under the name, clear of the faces */;
      if (!v || v.readyState < 2 || !v.videoWidth || !W) return;
      let repos = true; for (let k = 2; k < trace.length; k += 3) if (trace[k] < 1) repos = false;
      const neuf = v !== vu || v.currentTime !== vuT, d = Math.min(devicePixelRatio || 1, tactile ? 2 : 1.5), w = Math.round(W * d), h = Math.round(H * d);
      if (!neuf && repos && calme && cv.width === w && cv.height === h) return;   // same picture, no letter: nothing to redraw
      calme = repos;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      if (neuf) try { vu = v; vuT = v.currentTime; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); } catch (e) { return stop(); }
      const rv = v.videoWidth / v.videoHeight, re = W / H;
      gl.uniform2f(uTaille, W, H); gl.uniform2f(uCover, rv > re ? re / rv : 1, rv > re ? 1 : rv / re);
      gl.uniform1f(uPas, Math.max(13, Math.min(20, Math.max(W, H) / 78))); gl.uniform3fv(uTr, trace); gl.uniform1f(uT, s % 1000);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      cv.style.opacity = 1;
    };
    const stop = function () { cancelAnimationFrame(raf); el.removeEventListener('pointermove', bouge); el.removeEventListener('pointerdown', bouge); cv.remove(); };
    cv.addEventListener('webglcontextlost', stop);
    raf = requestAnimationFrame(image);
    return { cv, stop };
  };
})();
