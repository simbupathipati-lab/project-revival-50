// The 3D universe behind the interface: flowing particles, drifting structures and the energy core.
// Loaded lazily in the browser only (see background.tsx); never import this file from server-rendered code.
import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, Color, EdgesGeometry, FogExp2, Group,
  IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry,
  PerspectiveCamera, PointLight, Points, Scene, ShaderMaterial, Sprite, SpriteMaterial, TetrahedronGeometry, TorusGeometry,
  Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three';

export type Tier = 'high' | 'mid' | 'low';
export type UniverseOptions = {tier: Tier; motion: boolean; theme: string; onLost: () => void};
export type Universe = {setRoute: (path: string) => void; setQuiet: (quiet: boolean) => void; setTheme: (theme: string) => void; setMotion: (motion: boolean) => void; dispose: () => void};

const BUDGET = {high: {particles: 7000, streaks: 260, shapes: 16, ratio: 2}, mid: {particles: 4200, streaks: 150, shapes: 12, ratio: 2}, low: {particles: 1700, streaks: 60, shapes: 7, ratio: 2}} as const;
const PALETTES: Record<string, [string, string, string]> = {Midnight: ['#22e3ff', '#8b5cf6', '#f25bd0'], Nebula: ['#7dd3fc', '#c084fc', '#fb7185']};
const palette = (theme: string) => PALETTES[theme] ?? PALETTES['Midnight'] ?? ['#22e3ff', '#8b5cf6', '#f25bd0'];

const VERTEX = /* glsl */ `
uniform float uTime; uniform float uSize; uniform float uAspect; uniform vec2 uMouse; uniform float uWarp;
attribute vec4 aSeed;
#ifdef STREAK
attribute float aLag;
#endif
varying float vAlpha; varying float vMix;
const vec3 BOX = vec3(76.0, 44.0, 52.0);
void main(){
  float t = uTime;
  #ifdef STREAK
  t -= aLag * (0.55 + uWarp * 1.6);
  #endif
  vec3 p = position;
  p.x = mod(p.x + t * (0.5 + aSeed.y * 1.1) + BOX.x * 0.5, BOX.x) - BOX.x * 0.5;
  p.y += sin(t * 0.22 + aSeed.x * 6.283 + p.x * 0.16) * 1.6 + sin(p.x * 0.05 + t * 0.1) * 2.4;
  p.z += cos(t * 0.18 + aSeed.x * 4.0 + p.x * 0.11) * 1.8;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / max(clip.w, 0.0001);
  vec2 d = ndc - uMouse; d.x *= uAspect;
  float near = smoothstep(0.5, 0.0, length(d));
  clip.xy += normalize(d + 0.0001) * near * 0.08 * clip.w * vec2(1.0 / uAspect, 1.0);
  gl_Position = clip;
  float depth = -mv.z;
  gl_PointSize = uSize * aSeed.z * (1.0 + near * 1.3) / max(depth, 0.5);
  float twinkle = 0.6 + 0.4 * sin(uTime * 1.2 + aSeed.x * 40.0);
  vAlpha = smoothstep(58.0, 16.0, depth) * smoothstep(0.6, 4.0, depth) * twinkle;
  #ifdef STREAK
  vAlpha *= (1.0 - aLag) * (0.55 + uWarp);
  #endif
  vMix = aSeed.w;
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uGain;
varying float vAlpha; varying float vMix;
void main(){
  #ifdef STREAK
  float a = 1.0;
  #else
  float r = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, r); a = a * a * 0.6 + smoothstep(0.2, 0.05, r) * 0.95;
  #endif
  vec3 col = vMix < 0.5 ? mix(uA, uB, vMix * 2.0) : mix(uB, uC, (vMix - 0.5) * 2.0);
  gl_FragColor = vec4(col, a * vAlpha * uGain);
}`;

function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (g) { const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64); grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,.55)'); grad.addColorStop(0.6, 'rgba(255,255,255,.12)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grad; g.fillRect(0, 0, 128, 128); }
  return new CanvasTexture(c);
}

export function createUniverse(canvas: HTMLCanvasElement, options: UniverseOptions): Universe {
  const budget = BUDGET[options.tier];
  const renderer = new WebGLRenderer({canvas, antialias: options.tier !== 'low', alpha: false, powerPreference: 'high-performance'});
  let ratio = Math.min(window.devicePixelRatio || 1, budget.ratio);
  renderer.setPixelRatio(ratio);
  const background = new Color('#04050d');
  renderer.setClearColor(background);
  const scene = new Scene();
  scene.fog = new FogExp2(background, 0.022);
  const camera = new PerspectiveCamera(55, 1, 0.1, 120);
  camera.position.set(0, 0, 14);
  const rand = seeded(20261225);
  let colors = palette(options.theme).map(c => new Color(c)) as [Color, Color, Color];

  // Particles and their trails share one flow field, computed on the GPU.
  const uniforms = {uTime: {value: 0}, uSize: {value: 1}, uAspect: {value: 1}, uMouse: {value: {x: 9, y: 9}}, uWarp: {value: 0}, uA: {value: colors[0]}, uB: {value: colors[1]}, uC: {value: colors[2]}, uGain: {value: 0.9}};
  const field = new Group(); scene.add(field);
  const count = budget.particles, pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * 76; pos[i * 3 + 1] = (rand() - 0.5) * 44; pos[i * 3 + 2] = -42 + rand() * 52;
    const big = rand() < 0.06;
    seed[i * 4] = rand(); seed[i * 4 + 1] = rand(); seed[i * 4 + 2] = big ? 2.2 + rand() * 1.6 : 0.5 + rand() * 0.9; seed[i * 4 + 3] = rand();
  }
  const particleGeometry = new BufferGeometry();
  particleGeometry.setAttribute('position', new BufferAttribute(pos, 3));
  particleGeometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
  const particleMaterial = new ShaderMaterial({uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending});
  const particles = new Points(particleGeometry, particleMaterial); particles.frustumCulled = false; field.add(particles);

  const streakCount = budget.streaks, sPos = new Float32Array(streakCount * 6), sSeed = new Float32Array(streakCount * 8), sLag = new Float32Array(streakCount * 2);
  for (let i = 0; i < streakCount; i++) {
    const x = (rand() - 0.5) * 76, y = (rand() - 0.5) * 40, z = -34 + rand() * 40, a = rand(), b = 0.5 + rand() * 0.5, m = rand();
    for (let v = 0; v < 2; v++) { sPos.set([x, y, z], i * 6 + v * 3); sSeed.set([a, b, 1, m], i * 8 + v * 4); sLag[i * 2 + v] = v; }
  }
  const streakGeometry = new BufferGeometry();
  streakGeometry.setAttribute('position', new BufferAttribute(sPos, 3));
  streakGeometry.setAttribute('aSeed', new BufferAttribute(sSeed, 4));
  streakGeometry.setAttribute('aLag', new BufferAttribute(sLag, 1));
  const streakMaterial = new ShaderMaterial({uniforms, defines: {STREAK: ''}, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending});
  const streaks = new LineSegments(streakGeometry, streakMaterial); streaks.frustumCulled = false; field.add(streaks);

  // Lighting: a cursor-following light plus two lights orbiting the core.
  scene.add(new AmbientLight('#3a2f7a', 1.1));
  const cursorLight = new PointLight(colors[0], 60, 40, 1.6); cursorLight.position.set(0, 0, 8); scene.add(cursorLight);

  // Slowly rotating structures floating at different depths.
  const shapes = new Group(); scene.add(shapes);
  const solid = new MeshStandardMaterial({color: '#141636', metalness: 0.75, roughness: 0.32, flatShading: true, transparent: true, opacity: 0.9});
  const edgeMaterials = colors.map(c => new LineBasicMaterial({color: c, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false}));
  const builders = [() => new IcosahedronGeometry(1, 0), () => new OctahedronGeometry(1, 0), () => new TetrahedronGeometry(1, 0), () => new TorusGeometry(0.9, 0.22, 6, 14)];
  const floaters: {node: Group; baseY: number; spin: Vector3; rate: number; phase: number}[] = [];
  for (let i = 0; i < budget.shapes; i++) {
    const geometry = (builders[i % builders.length] ?? builders[0]!)();
    const node = new Group(), scale = 0.5 + rand() * 1.5;
    node.add(new Mesh(geometry, solid));
    node.add(new LineSegments(new EdgesGeometry(geometry), edgeMaterials[i % 3] ?? edgeMaterials[0]!));
    const side = i % 2 ? 1 : -1;
    node.position.set(side * (7 + rand() * 20), (rand() - 0.5) * 34, -30 + rand() * 30);
    node.scale.setScalar(scale);
    node.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    floaters.push({node, baseY: node.position.y, spin: new Vector3((rand() - 0.5) * 0.3, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.2), rate: 0.004 + rand() * 0.012, phase: rand() * 6.28});
    shapes.add(node);
  }

  // The energy core: a faceted heart, a wire shell, gyroscope rings and an orbiting halo of sparks.
  const core = new Group(); scene.add(core);
  const heartMaterial = new MeshStandardMaterial({color: '#1c1150', emissive: colors[1], emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.2, flatShading: true});
  const heart = new Mesh(new IcosahedronGeometry(1, 1), heartMaterial); core.add(heart);
  // Crisp facet outlines and a small inner crystal keep the heart reading as cut glass rather than a soft blob.
  heart.add(new LineSegments(new EdgesGeometry(new IcosahedronGeometry(1.012, 1)), new LineBasicMaterial({color: '#e8f6ff', transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false})));
  const crystal = new LineSegments(new EdgesGeometry(new OctahedronGeometry(1.28, 0)), new LineBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false})); core.add(crystal);
  const shellMaterial = new LineBasicMaterial({color: colors[0], transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false});
  const shell = new LineSegments(new EdgesGeometry(new IcosahedronGeometry(1.6, 1)), shellMaterial); core.add(shell);
  const ringMaterials = colors.map(c => new MeshBasicMaterial({color: c, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false}));
  const rings = [2.15, 2.6, 3.05].map((radius, i) => { const ring = new Mesh(new TorusGeometry(radius, 0.014 + i * 0.005, 10, 220), ringMaterials[i] ?? ringMaterials[0]!); ring.rotation.set(1.1 + i * 0.7, i * 0.9, 0); core.add(ring); return ring; });
  const sparkCount = options.tier === 'low' ? 320 : 900, sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) { const a = rand() * Math.PI * 2, r = 3.5 + (rand() - 0.5) * 1.1 * rand(), h = (rand() - 0.5) * 0.5 * rand(); sparkPos[i * 3] = Math.cos(a) * r; sparkPos[i * 3 + 1] = h; sparkPos[i * 3 + 2] = Math.sin(a) * r; }
  const glow = glowTexture();
  const sparkGeometry = new BufferGeometry(); sparkGeometry.setAttribute('position', new BufferAttribute(sparkPos, 3));
  const sparkMaterial = new ShaderMaterial({
    uniforms: {uSize: uniforms.uSize, uColor: {value: colors[0]}, uColor2: {value: colors[2]}},
    vertexShader: 'uniform float uSize; varying float vT; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * 0.7 / max(-mv.z, 0.5); vT = fract(position.x * 3.7 + position.z * 1.3); }',
    fragmentShader: 'uniform vec3 uColor; uniform vec3 uColor2; varying float vT; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(mix(uColor, uColor2, vT) + smoothstep(0.18, 0.0, r) * 0.6, a * a * 0.6 + smoothstep(0.22, 0.05, r) * 0.9); }',
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const halo = new Points(sparkGeometry, sparkMaterial); halo.rotation.x = 1.25; core.add(halo);
  const auraMaterial = new SpriteMaterial({map: glow, color: colors[1], transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false});
  const aura = new Sprite(auraMaterial); aura.scale.setScalar(11); core.add(aura);
  const orbitA = new PointLight(colors[0], 90, 30, 1.5), orbitB = new PointLight(colors[2], 90, 30, 1.5); core.add(orbitA, orbitB);
  core.position.set(10, 5, -16);

  // State driven from outside and from input.
  let motion = options.motion, quiet = false, disposed = false, frame = 0, raf = 0, last = performance.now(), time = 0;
  let warp = 0, yawTarget = 0, yaw = 0, zoomTarget = 14, scroll = window.scrollY, smoothScroll = scroll;
  let anchor: Element | null = null, anchorAge = 99, coreScale = 1, coreGain = 0.5;
  const mouse = {x: 0, y: 0, sx: 0, sy: 0, active: false};
  const coreTarget = new Vector3(10, 5, -16), tmp = new Vector3();
  let slow = 0, sampled = 0, steps = 0, drawFraction = 1;

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    uniforms.uAspect.value = w / h; uniforms.uSize.value = h * ratio * 0.11;
    if (!motion) request();
  };
  const onMove = (e: PointerEvent) => { mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = -(e.clientY / window.innerHeight * 2 - 1); mouse.active = e.pointerType !== 'touch'; };
  const onScroll = () => { scroll = window.scrollY; if (!motion) request(); };
  const onVisible = () => { if (!document.hidden && motion) { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } };
  const onLost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(raf); options.onLost(); };

  function placeCore(dt: number) {
    if (anchorAge++ > 20) { anchor = document.querySelector('[data-core-anchor]'); anchorAge = 0; }
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
    const visible = !!rect && rect.width > 40 && rect.bottom > -rect.height && rect.top < window.innerHeight * 1.4;
    let scaleTarget = 1, gainTarget = quiet ? 0.2 : 0.42;
    if (visible && rect) {
      const nx = (rect.left + rect.width / 2) / window.innerWidth * 2 - 1, ny = -((rect.top + rect.height / 2) / window.innerHeight * 2 - 1);
      tmp.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
      const distance = (0 - camera.position.z) / tmp.z;
      coreTarget.copy(camera.position).addScaledVector(tmp, distance);
      const unitsPerPixel = 2 * Math.tan(camera.fov * Math.PI / 360) * distance / window.innerHeight;
      scaleTarget = Math.min(rect.width, rect.height) * 0.5 * unitsPerPixel / 3.9; gainTarget = 1;
    } else coreTarget.set(camera.aspect > 1 ? 13 : 5, 7, -20);
    const k = motion ? 1 - Math.exp(-dt * (visible ? 7 : 2.2)) : 1;
    core.position.lerp(coreTarget, k); coreScale += (scaleTarget - coreScale) * k; coreGain += (gainTarget - coreGain) * k;
    core.scale.setScalar(coreScale);
    heartMaterial.emissiveIntensity = (0.75 + Math.sin(time * 1.6) * 0.25) * (0.2 + coreGain * 0.35);
    auraMaterial.opacity = (0.26 + Math.sin(time * 1.1) * 0.06) * coreGain;
    shellMaterial.opacity = 0.3 + 0.6 * coreGain; ringMaterials.forEach(m => { m.opacity = 0.25 + 0.6 * coreGain; });
    orbitA.intensity = orbitB.intensity = 30 + 70 * coreGain;
  }

  function render(dt: number) {
    time += dt * (1 + warp * 5); warp = Math.max(0, warp - dt * 1.4);
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3.5); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3.5);
    smoothScroll += (scroll - smoothScroll) * (motion ? Math.min(1, dt * 6) : 1);
    yaw += (yawTarget - yaw) * Math.min(1, dt * 1.6);
    uniforms.uTime.value = time; uniforms.uWarp.value = warp;
    uniforms.uMouse.value.x = mouse.active ? mouse.sx : 9; uniforms.uMouse.value.y = mouse.active ? mouse.sy : 9;
    uniforms.uGain.value = quiet ? 0.45 : 0.9;
    camera.position.x += (mouse.sx * 1.3 - camera.position.x) * Math.min(1, dt * 2.2);
    camera.position.y += (mouse.sy * 0.9 - camera.position.y) * Math.min(1, dt * 2.2);
    camera.position.z += (zoomTarget - warp * 1.5 - camera.position.z) * Math.min(1, dt * 2.5);
    camera.lookAt(0, 0, -8); camera.updateMatrixWorld();
    field.rotation.y = yaw; field.position.y = smoothScroll * 0.0035 % 20; field.rotation.x = Math.min(0.2, smoothScroll * 0.00008);
    shapes.rotation.y = yaw * 1.6;
    for (const f of floaters) {
      f.node.rotation.x += f.spin.x * dt; f.node.rotation.y += f.spin.y * dt; f.node.rotation.z += f.spin.z * dt;
      const y = f.baseY + smoothScroll * f.rate + Math.sin(time * 0.3 + f.phase) * 0.8;
      f.node.position.y = ((y + 22) % 44 + 44) % 44 - 22;
    }
    cursorLight.position.set(mouse.sx * 14, mouse.sy * 9, 6);
    placeCore(dt);
    heart.rotation.y += dt * 0.35; heart.rotation.x += dt * 0.12; crystal.rotation.y -= dt * 0.5; crystal.rotation.x += dt * 0.21; shell.rotation.y -= dt * 0.18; shell.rotation.z += dt * 0.07;
    rings.forEach((ring, i) => { ring.rotation.x += dt * (0.22 + i * 0.09); ring.rotation.y += dt * (0.16 - i * 0.05); });
    halo.rotation.y += dt * 0.12; halo.rotation.x = 1.25 + mouse.sy * 0.18; halo.rotation.z = mouse.sx * 0.18;
    orbitA.position.set(Math.cos(time * 0.7) * 4, Math.sin(time * 0.5) * 2.5, Math.sin(time * 0.7) * 4);
    orbitB.position.set(Math.cos(time * 0.55 + 3.1) * 4, Math.sin(time * 0.4 + 2) * 2.5, Math.sin(time * 0.55 + 3.1) * 4);
    renderer.render(scene, camera);
  }

  // If the device cannot keep up, lower resolution first and particle count second.
  function adapt(dt: number) {
    sampled++; if (dt > 0.03) slow++;
    if (sampled < 90) return;
    if (slow > 45 && steps < 5) {
      steps++;
      if (steps % 2 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); }
      else { drawFraction *= 0.6; particleGeometry.setDrawRange(0, Math.floor(count * drawFraction)); streakGeometry.setDrawRange(0, Math.floor(streakCount * drawFraction) * 2); }
    }
    sampled = 0; slow = 0;
  }

  function loop(now: number) {
    if (disposed || !motion || document.hidden) return;
    raf = requestAnimationFrame(loop);
    frame++;
    if (quiet && frame % 3) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    render(dt); if (!quiet) adapt(dt);
  }
  function request() { if (disposed || motion) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { anchorAge = 99; render(0.016); }); }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, {passive: true});
  window.addEventListener('scroll', onScroll, {passive: true});
  document.addEventListener('visibilitychange', onVisible);
  canvas.addEventListener('webglcontextlost', onLost);
  resize(); anchorAge = 99; render(0.016);
  if (motion) raf = requestAnimationFrame(loop);

  return {
    setRoute(path) {
      let hash = 0; for (let i = 0; i < path.length; i++) hash = (hash * 31 + path.charCodeAt(i)) | 0;
      const unit = ((hash % 1000) + 1000) % 1000 / 1000;
      yawTarget = path === '/' ? 0 : (unit - 0.5) * 0.5; zoomTarget = path === '/' ? 14 : 13 + unit * 3;
      warp = motion ? 1 : 0; anchor = null; anchorAge = 99;
      if (!motion) { window.setTimeout(request, 60); window.setTimeout(request, 400); }
    },
    setQuiet(value) { quiet = value; if (!motion) request(); },
    setTheme(theme) {
      colors = palette(theme).map(c => new Color(c)) as [Color, Color, Color];
      uniforms.uA.value = colors[0]; uniforms.uB.value = colors[1]; uniforms.uC.value = colors[2];
      edgeMaterials.forEach((m, i) => m.color.copy(colors[i] ?? colors[0])); ringMaterials.forEach((m, i) => m.color.copy(colors[i] ?? colors[0]));
      heartMaterial.emissive.copy(colors[1]); shellMaterial.color.copy(colors[0]); auraMaterial.color.copy(colors[1]);
      sparkMaterial.uniforms['uColor']!.value = colors[0]; sparkMaterial.uniforms['uColor2']!.value = colors[2];
      cursorLight.color.copy(colors[0]); orbitA.color.copy(colors[0]); orbitB.color.copy(colors[2]);
      if (!motion) request();
    },
    setMotion(value) {
      if (value === motion) return;
      motion = value; cancelAnimationFrame(raf);
      if (motion) { last = performance.now(); raf = requestAnimationFrame(loop); } else request();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisible); canvas.removeEventListener('webglcontextlost', onLost);
      scene.traverse((node: Object3D) => {
        const item = node as Object3D & {geometry?: BufferGeometry; material?: Material | Material[]};
        item.geometry?.dispose();
        const material = item.material; if (Array.isArray(material)) material.forEach(m => m.dispose()); else material?.dispose();
      });
      glow.dispose(); renderer.dispose();
    },
  };
}
