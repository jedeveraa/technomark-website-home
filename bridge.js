/* v5 hero: the v4 suspension bridge in morning fog (three.js, built from primitives, no models).
   The fog lifts on load. v5 keeps the hero one screen tall, so the camera holds the opening shot
   (no scroll-driven crossing) and only follows the pointer a little. */
(async function () {
  const canvas = document.querySelector('[data-gl]');
  if (!canvas) return;
  const stage = document.querySelector('[data-stage]');
  const hero = document.querySelector('[data-hero]');
  const whiteout = document.querySelector('[data-whiteout]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let THREE, renderer;
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { document.documentElement.classList.remove('gl-wait'); return; }
  document.documentElement.classList.add('has-gl');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const C = {
    /* brand kit: Ink Navy steel in a Mist fog, Cell Blue lamps; beacons: Cell Blue on the lab tower, Signal Red on the patient tower */
    ink: '#1A2C40', fogCol: '#D3DDE7', water: '#AABBCC', streak: '#E6EDF3',
    lamp: '#5EA9DD', beacon: '#DF462A', light: '#CFE6F7'
  };

  /* ---------- scene, sky, fog ---------- */
  const scene = new THREE.Scene();
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 512;
  const g = sky.getContext('2d'); const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#F2F5F8'); grd.addColorStop(.55, '#E0E8EF'); grd.addColorStop(1, '#CCD8E3');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 512);
  const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;

  const BASE_FOG = 0.00031;
  scene.fog = new THREE.FogExp2(C.fogCol, reduce ? BASE_FOG : 0.0022);

  const ink = new THREE.MeshBasicMaterial({ color: C.ink });
  const inkLine = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: .9 });

  /* ---------- geometry helpers ---------- */
  const TX = 480, TOP = 250, DECK = 58, Z = 17, ANCH = 900, LEN = 1900;
  function cableY(x) {
    const a = Math.abs(x);
    if (a <= TX) return DECK + 6 + (TOP - 4 - DECK - 6) * Math.pow(a / TX, 2);
    const t = Math.min((a - TX) / (ANCH - TX), 1);
    return (TOP - 4) + (DECK + 2 - (TOP - 4)) * t - 34 * 4 * t * (1 - t);
  }
  function box(w, h, d, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ink);
    m.position.set(x, y, z); parent.add(m); return m;
  }

  function buildBridge() {
    const b = new THREE.Group();
    // towers
    for (const tx of [-TX, TX]) {
      for (const z of [-Z, Z]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.6, TOP, 4), ink);
        leg.rotation.y = Math.PI / 4; leg.position.set(tx, TOP / 2, z); b.add(leg);
      }
      for (const y of [TOP - 4, TOP - 52, TOP - 118, 38]) box(6.5, y === TOP - 4 ? 8 : 6, Z * 2 + 6, tx, y, 0, b);
      box(30, 12, 56, tx, 6, 0, b);           // footing
      box(4, 10, 4, tx, TOP + 5, 0, b);       // beacon mast
    }
    // deck and its truss
    box(LEN * 2, 3.6, Z * 2 + 2, 0, DECK, 0, b);
    const tr = [];
    for (const z of [-Z, Z]) {
      tr.push(-LEN, DECK - 10, z, LEN, DECK - 10, z);
      for (let x = -LEN, up = false; x < LEN; x += 14, up = !up) {
        tr.push(x, up ? DECK - 1 : DECK - 10, z, x + 14, up ? DECK - 10 : DECK - 1, z);
      }
    }
    const trG = new THREE.BufferGeometry(); trG.setAttribute('position', new THREE.Float32BufferAttribute(tr, 3));
    b.add(new THREE.LineSegments(trG, inkLine));
    // main cables
    for (const z of [-Z, Z]) {
      const pts = [];
      for (let x = -ANCH; x <= ANCH; x += 8) pts.push(new THREE.Vector3(x, cableY(x), z));
      b.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 1.3, 5), ink));
    }
    // hangers
    const hg = [];
    for (const z of [-Z, Z]) {
      for (let x = -ANCH + 30; x <= ANCH - 30; x += 15) {
        if (Math.abs(Math.abs(x) - TX) < 9) continue;
        const y = cableY(x); if (y - DECK < 5) continue;
        hg.push(x, y, z, x, DECK + 1.5, z);
      }
    }
    const hgG = new THREE.BufferGeometry(); hgG.setAttribute('position', new THREE.Float32BufferAttribute(hg, 3));
    b.add(new THREE.LineSegments(hgG, inkLine));
    // anchorages and approach piers
    for (const s of [-1, 1]) {
      box(76, 54, 76, s * ANCH, 27, 0, b);
      for (let x = 620; x < LEN; x += 150) if (Math.abs(x - ANCH) > 60) for (const z of [-Z + 3, Z - 3]) box(6, DECK - 4, 6, s * x, (DECK - 4) / 2, z, b);
    }
    return b;
  }

  const bridge = buildBridge();
  scene.add(bridge);
  // mirrored copy under the water line = reflection
  const reflection = bridge.clone(); reflection.scale.y = -1; scene.add(reflection);

  /* ---------- water ---------- */
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uDen: { value: scene.fog.density },
      uWater: { value: new THREE.Color(C.water) }, uStreak: { value: new THREE.Color(C.streak) }, uFog: { value: new THREE.Color(C.fogCol) }
    },
    vertexShader: `
      varying vec3 vW; varying float vD;
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uTime, uDen; uniform vec3 uWater, uStreak, uFog; varying vec3 vW; varying float vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 p = vec2(vW.x * .0035, vW.z * .045 + uTime * .12);
        float r = n(p) * .6 + n(p * 2.3 + 4.1) * .4;
        float a = .74 + .24 * smoothstep(.35, .85, r);
        vec3 col = mix(uWater, uStreak, smoothstep(.62, .95, r) * .55);
        float f = 1. - exp(-pow(uDen * vD, 2.));
        gl_FragColor = vec4(mix(col, uFog, f), mix(a, 1., f));
        #include <colorspace_fragment>
      }`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), waterMat);
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);

  /* ---------- lights on the bridge ---------- */
  function glowTex(inner, outer) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, inner); r.addColorStop(.25, inner); r.addColorStop(1, outer);
    x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const lampPos = [];
  for (let x = -LEN; x <= LEN; x += 34) for (const z of [-Z, Z]) lampPos.push(x, DECK + 4, z);
  const lampG = new THREE.BufferGeometry(); lampG.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
  const lamps = new THREE.Points(lampG, new THREE.PointsMaterial({ color: C.lamp, size: 3.2 * renderer.getPixelRatio(), sizeAttenuation: false }));
  scene.add(lamps);

  // one light per tower: Cell Blue on the lab tower (left), Signal Red on the patient tower (right)
  const beaconTex = { lab: glowTex('rgba(94,169,221,1)', 'rgba(94,169,221,0)'), patient: glowTex('rgba(223,70,42,1)', 'rgba(223,70,42,0)') };
  const beacons = [[-TX, beaconTex.lab], [TX, beaconTex.patient]].map(([tx, map]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    s.position.set(tx, TOP + 12, 0); s.scale.set(16, 16, 1); scene.add(s); return s;
  });

  // a single program crossing the span, lab to patient
  const traveller = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(94,169,221,1)', 'rgba(94,169,221,0)'), transparent: true, depthWrite: false }));
  traveller.scale.set(13, 13, 1); scene.add(traveller);

  /* ---------- camera ---------- */
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 12000);
  const shot = {
    start: { p: new THREE.Vector3(-760, 52, 1640), t: new THREE.Vector3(60, 272, 0) },
    end:   { p: new THREE.Vector3(250, 70, 430),  t: new THREE.Vector3(560, 190, -20) }
  };
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  let fit = 1;

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // keep both towers in frame on wide screens; on phones, frame the lab tower and the span
    fit = cam.aspect < .8 ? 1.0 : Math.max(.78, Math.min(1.1, 1.62 / cam.aspect));
    cam.updateProjectionMatrix();
  }
  resize();

  /* ---------- state ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let progress = 0, intro = reduce ? 1 : 0, visible = true;
  const narrow = () => cam.aspect < .8;

  function heroProgress() { return 0; }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;


  /* ---------- loop ---------- */
  const t0 = performance.now();
  let last = t0;
  function frame(now) {
    const t = (now - t0) / 1000;
    const dt = Math.min((now - last) / 1000, .1); last = now;
    progress = heroProgress();
    const k = ease(progress);

    const f = 1 - Math.pow(.96, dt * 60);   // same easing at 60Hz and 120Hz
    mouse.x += (mouse.tx - mouse.x) * f; mouse.y += (mouse.ty - mouse.y) * f;
    tmpP.lerpVectors(shot.start.p, shot.end.p, k);
    tmpT.lerpVectors(shot.start.t, shot.end.t, k);
    if (narrow()) { tmpP.x += -330 * (1 - k); tmpT.x += -400 * (1 - k); tmpT.y += 30 * (1 - k); }
    tmpP.sub(tmpT).multiplyScalar(fit * (narrow() ? 1.18 : 1)).add(tmpT);
    tmpP.x += mouse.x * 46; tmpP.y += mouse.y * -14;
    cam.position.copy(tmpP); cam.lookAt(tmpT);

    // fog: lifts on load, closes in at the end of the hero scroll
    const close = Math.max(0, (progress - .55) / .45);
    const den = BASE_FOG + (0.0022 - BASE_FOG) * (1 - intro) + close * close * 0.0032;
    scene.fog.density = den; waterMat.uniforms.uDen.value = den;
    waterMat.uniforms.uTime.value = t;
    if (whiteout) whiteout.style.opacity = Math.max(0, (progress - .72) / .28).toFixed(3);

    // beacons blink like aviation lights; the traveller crosses every 7s
    const on = reduce || (t % 2.4) < 1.5;
    beacons.forEach(b => { b.material.opacity = on ? 1 : .18; });
    const c = reduce ? .5 : (t % 7) / 7;
    const cx = -TX - 60 + (TX * 2 + 120) * ease(Math.min(c / .86, 1));
    traveller.position.set(cx, DECK + 5, Z + 3);
    traveller.material.opacity = c < .04 ? c / .04 : c > .86 ? Math.max(0, 1 - (c - .86) / .1) : 1;


    renderer.render(scene, cam);
    if (!reduce && visible) requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { resize(); if (reduce || !visible) requestAnimationFrame(frame); });
  if (!reduce) {
    stage.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5;
    });
    stage.addEventListener('pointerleave', () => { mouse.tx = 0; mouse.ty = 0; });   // drift back to the opening shot
    document.addEventListener('visibilitychange', () => { if (!document.hidden) last = performance.now(); });
    new IntersectionObserver(([en]) => {
      const was = visible; visible = en.isIntersecting;
      if (visible && !was) requestAnimationFrame(frame);
    }).observe(hero);
  }

  window.TMBridge = {
    lift(duration = 2.6) {           // the fog lifts
      if (reduce) return;
      const s = performance.now();
      (function step(n) {
        const p = Math.min((n - s) / (duration * 1000), 1);
        intro = 1 - Math.pow(1 - p, 3);
        if (p < 1) requestAnimationFrame(step);
      })(s);
    }
  };
  requestAnimationFrame(n => { frame(n); requestAnimationFrame(() => document.documentElement.classList.remove('gl-wait')); });   // fade the scene in once its first frame is drawn
  window.TMBridge.lift();
})();
