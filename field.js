/* Time capsule background: the v3 hero's live cell field (the logo's Cell Blue dots as a microscope
   field), raw WebGL, no library. Changes from v3 for v5:
   - it sits behind content, so it is dimmed in CSS and under a navy wash;
   - no cursor parting and no ring: dots near the pointer only brighten and swell a little;
   - no scroll zoom; the field blooms out from the 1987 stop when the track starts (TMField.bloom),
     so the field fills in with the history;
   - it renders only while the section is on screen. Reduced motion: one still frame, fully shown. */
(function () {
  const canvas = document.querySelector('[data-field]');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, premultipliedAlpha: false });
  if (!gl) return;
  const section = canvas.closest('section');
  section.classList.add('has-field');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const vs = `
  attribute vec2 aPos;
  attribute float aSeed;
  uniform vec2 uRes, uMouse, uOrigin;
  uniform float uTime, uDpr, uReveal, uMouseOn;
  varying float vA;
  varying float vBig;

  vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
  vec2 mod289(vec2 x){return x-floor(x*(1./289.))*289.;}
  vec3 permute(vec3 x){return mod289(((x*34.)+1.)*x);}
  float snoise(vec2 v){
    const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
    vec2 i=floor(v+dot(v,C.yy)); vec2 x0=v-i+dot(i,C.xx);
    vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
    vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1; i=mod289(i);
    vec3 p=permute(permute(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
    vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.); m=m*m; m=m*m;
    vec3 x=2.*fract(p*C.www)-1.; vec3 h=abs(x)-.5; vec3 ox=floor(x+.5); vec3 a0=x-ox;
    m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
    vec3 g; g.x=a0.x*x0.x+h.x*x0.y; g.yz=a0.yz*x12.xz+h.yz*x12.yw; return 130.*dot(m,g);
  }

  void main(){
    vec2 p = aPos;
    float t = uTime;

    // slow domain-warped noise: clusters that read as cells
    vec2 q = p * .0026;
    vec2 w = vec2(snoise(q + t*.025), snoise(q + 7.3 - t*.02));
    float n = snoise(q*1.35 + w*.9 + vec2(t*.018, 0.));
    float cluster = smoothstep(-.15, .85, n);

    // gentle drift so the field breathes
    p += vec2(snoise(p*.004 + t*.05 + aSeed), snoise(p*.004 - t*.05 + aSeed*2.)) * 3.;

    // pointer: the dots nearby brighten and swell a little. Nothing moves away, no ring.
    vec2 dm = p - uMouse;
    float near = exp(-dot(dm, dm) / 9000.) * uMouseOn;

    // bloom out from the 1987 stop
    float dc = distance(aPos, uOrigin);
    float rev = 1. - smoothstep(uReveal - 260., uReveal, dc);

    float size = mix(1.1, 6.2, cluster) + near * 1.6;
    size *= .85 + .3 * fract(aSeed * 13.7);
    size *= rev;

    vA = (.18 + .7 * cluster + near * .3) * rev;
    vBig = cluster;

    vec2 clip = (p / uRes) * 2. - 1.;
    gl_Position = vec4(clip.x, -clip.y, 0., 1.);
    gl_PointSize = size * uDpr;
  }`;

  const fs = `
  precision mediump float;
  varying float vA;
  varying float vBig;
  void main(){
    vec2 c = gl_PointCoord - .5;
    float r = length(c);
    float edge = smoothstep(.5, .38, r);
    // larger cells get a faint lighter core, like a nucleus
    vec3 blue = vec3(.369,.663,.867);
    vec3 col = mix(blue, vec3(.72,.86,.96), smoothstep(.22, 0., r) * vBig * .35);
    gl_FragColor = vec4(col, edge * vA);
  }`;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const prog = gl.createProgram();
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  const fail = () => section.classList.remove('has-field');
  if (!v || !f) return fail();
  gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return fail();
  gl.useProgram(prog);

  const loc = {};
  ['uRes', 'uTime', 'uDpr', 'uReveal', 'uMouse', 'uOrigin', 'uMouseOn'].forEach(k => loc[k] = gl.getUniformLocation(prog, k));
  const aPos = gl.getAttribLocation(prog, 'aPos');
  const aSeed = gl.getAttribLocation(prog, 'aSeed');
  const buf = gl.createBuffer();

  const S = { w: 0, h: 0, dpr: 1, count: 0, reveal: 0, bloomed: reduce,
    mouse: [-9999, -9999], target: [-9999, -9999], on: 0, onT: 0, origin: [0, 0], visible: false };
  const full = () => Math.hypot(S.w, S.h) + 400;

  function build() {
    const r = canvas.getBoundingClientRect();
    S.w = r.width; S.h = r.height;
    S.dpr = Math.min(window.devicePixelRatio || 1, S.w < 700 ? 1.5 : 2);
    canvas.width = Math.round(S.w * S.dpr);
    canvas.height = Math.round(S.h * S.dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    // hex grid, a little beyond the edges
    const gap = S.w < 700 ? 13 : 15, rowH = gap * .866, pad = 40, data = [];
    for (let y = -pad, row = 0; y < S.h + pad; y += rowH, row++) {
      const off = (row % 2) * gap * .5;
      for (let x = -pad + off; x < S.w + pad; x += gap) data.push(x, y, Math.random() * 10);
    }
    S.count = data.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(aSeed);
    gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 12, 8);

    // the bloom starts at the first stop on the track
    const first = section.querySelector('.moment');
    const mark = section.querySelector('[data-field-origin]');   // other pages: bloom from this element
    if (first) {
      const fr = first.getBoundingClientRect();
      S.origin = [fr.left - r.left + 6.5, fr.top - r.top - (innerWidth > 1100 ? 31.5 : 0)];
    } else if (mark) {
      const mr = mark.getBoundingClientRect();
      S.origin = [mr.left - r.left, mr.top - r.top + mr.height / 2];
    }
    if (S.bloomed && S.reveal < full()) S.reveal = full();
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const t0 = performance.now();
  let last = t0, raf = 0;
  function draw(now) {
    const t = reduce ? 12 : (now - t0) / 1000;
    const dt = Math.min((now - last) / 1000, .1); last = now;
    const k = 1 - Math.pow(.92, dt * 60), kOn = 1 - Math.pow(.94, dt * 60);   // same feel at 60Hz and 120Hz
    S.mouse[0] += (S.target[0] - S.mouse[0]) * k;
    S.mouse[1] += (S.target[1] - S.mouse[1]) * k;
    S.on += (S.onT - S.on) * kOn;

    gl.clearColor(15 / 255, 30 / 255, 46 / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.uRes, S.w, S.h);
    gl.uniform1f(loc.uTime, t);
    gl.uniform1f(loc.uDpr, S.dpr);
    gl.uniform1f(loc.uReveal, S.reveal);
    gl.uniform2f(loc.uMouse, S.mouse[0], S.mouse[1]);
    gl.uniform2f(loc.uOrigin, S.origin[0], S.origin[1]);
    gl.uniform1f(loc.uMouseOn, S.on);
    gl.drawArrays(gl.POINTS, 0, S.count);
  }
  function loop(now) { raf = 0; draw(now); if (S.visible && !reduce) raf = requestAnimationFrame(loop); }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  build();
  requestAnimationFrame(draw);

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); requestAnimationFrame(draw); }, 120); });

  new IntersectionObserver(([en]) => {
    S.visible = en.isIntersecting;
    if (S.visible && !reduce) kick();
  }).observe(section);

  if (!reduce) {
    section.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      S.target = [e.clientX - r.left, e.clientY - r.top];
      if (S.mouse[0] < -5000) S.mouse = S.target.slice();
      S.onT = 1;
    });
    section.addEventListener('pointerleave', () => { S.onT = 0; });
  }

  window.TMField = {
    /* fills the field in from the 1987 stop, in step with the track (2.2s after a .2s wait) */
    bloom(duration = 2.8, delay = .2) {
      if (S.bloomed) return;
      S.bloomed = true;
      if (reduce) { S.reveal = full(); requestAnimationFrame(draw); return; }
      const s = performance.now() + delay * 1000;
      (function step(n) {
        const p = Math.min(Math.max((n - s) / (duration * 1000), 0), 1);
        S.reveal = full() * (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
        if (p < 1) requestAnimationFrame(step);
      })(performance.now());
    }
  };
})();
