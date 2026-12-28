// The 3D universe behind the interface: flowing particles, drifting structures, the energy core and dimensional rifts.
// Loaded lazily in the browser only (see background.tsx); never import this file from server-rendered code.
import {
  AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, EdgesGeometry, FogExp2, Group,
  IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry,
  PerspectiveCamera, PointLight, Points, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TetrahedronGeometry, TorusGeometry,
  Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three';
import {createDimensions} from './dimensions';
import {createModels} from './models';

export type Tier = 'high' | 'mid' | 'low';
export type UniverseOptions = {tier: Tier; motion: boolean; theme: string; onLost: () => void};
export type Universe = {setRoute: (path: string) => void; setQuiet: (quiet: boolean) => void; setTheme: (theme: string) => void; setMotion: (motion: boolean) => void; dispose: () => void};

const BUDGET = {high: {particles: 7000, streaks: 260, shapes: 16, ratio: 2}, mid: {particles: 4200, streaks: 150, shapes: 12, ratio: 2}, low: {particles: 1700, streaks: 60, shapes: 7, ratio: 2}} as const;
const PALETTES: Record<string, [string, string, string]> = {Midnight: ['#22e3ff', '#8b5cf6', '#f25bd0'], Nebula: ['#7dd3fc', '#c084fc', '#fb7185']};
const palette = (theme: string) => PALETTES[theme] ?? PALETTES['Midnight'] ?? ['#22e3ff', '#8b5cf6', '#f25bd0'];
// Gaming-vibe palettes cycled smoothly on hub pages, matching AKHIL VERSE's four core moods.
const VIBE_PALETTES: readonly [string, string, string][] = [
  ['#00d9ff', '#287bff', '#8b5cf6'], // Electric Cyan & Cobalt Blue
  ['#8b5cf6', '#5b21b6', '#f25bd0'], // Nebula Violet & Hot Magenta
  ['#6ce5a1', '#0ea5e9', '#22e3ff'], // Emerald Pulse & Aqua
  ['#f2b653', '#6366f1', '#829bf6'], // Solar Amber & Indigo
];
const GAME_PALETTES: Record<string, [string, string, string]> = {
  gravity: ['#00d9ff', '#287bff', '#22e3ff'],
  detective: ['#f2b653', '#6366f1', '#829bf6'],
  time: ['#a78bfa', '#6d28d9', '#22e3ff'],
  color: ['#ec73d1', '#8b5cf6', '#f25bd0'],
  shadow: ['#829bf6', '#3730a3', '#a78bfa'],
  survivor: ['#6ce5a1', '#0d9488', '#22e3ff'],
};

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
  const renderer = new WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  let ratio = Math.min(window.devicePixelRatio || 1, budget.ratio);
  renderer.setPixelRatio(ratio);
  const background = new Color('#04050d');
  renderer.setClearColor(background);
  const scene = new Scene();
  scene.fog = new FogExp2(background, 0.022);
  const camera = new PerspectiveCamera(55, 1, 0.1, 120);
  camera.position.set(0, 0, 14);
  const rand = seeded(20261225);
  const dimensions = createDimensions(window.location.pathname, options.tier === 'low'); scene.add(dimensions.mesh);
  const models = createModels(options.tier === 'low'); scene.add(models.group);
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

  // The Nexus Core: a faceted crystalline plasma icosahedron surrounded by three closed, concentric machined titanium rings,
  // each carrying dual symmetric LED strips and six evenly spaced beveled stabilizer nodes, plus an equatorial spark halo.
  const core = new Group(); scene.add(core);
  const coreColorA = colors[0].clone(), coreColorB = colors[1].clone(), coreColorC = colors[2].clone();
  const plasmaUniforms = {uTime: uniforms.uTime, uA: {value: coreColorA}, uB: {value: coreColorB}, uC: {value: coreColorC}, uPower: {value: 1}};
  const ORB_VERTEX = 'varying vec3 vPos; varying vec3 vN; varying vec3 vView; void main(){ vPos = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vView = -mv.xyz; gl_Position = projectionMatrix * mv; }';
  // Living crystalline plasma core: drifting energy filaments with hot faceted rim glow.
  const plasmaMaterial = new ShaderMaterial({uniforms: plasmaUniforms, vertexShader: ORB_VERTEX, fragmentShader: /* glsl */ `
    uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uPower;
    varying vec3 vPos; varying vec3 vN; varying vec3 vView;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec3(1.7); a *= 0.5; } return v; }
    void main(){
      float t = mod(uTime, 600.0) * 0.28;
      float n = fbm(vPos * 2.2 + vec3(0.0, t, t * 0.5));
      float m = fbm(vPos * 4.8 - vec3(t * 1.1, 0.0, t) + n * 1.4);
      float veins = smoothstep(0.48, 0.68, m);
      float facing = max(dot(normalize(vN), normalize(vView)), 0.0), fres = pow(1.0 - facing, 2.0);
      vec3 col = mix(uB * 0.35, uA, smoothstep(0.22, 0.78, n)) * (0.4 + n);
      col += mix(uA, vec3(1.0), 0.45) * veins * 1.15;
      col += vec3(1.0) * pow(facing, 4.0) * 0.55;
      col += uC * fres * 1.4 + vec3(1.0) * pow(fres, 3.8) * 0.75;
      gl_FragColor = vec4(col * uPower, 1.0);
    }`});
  const crystalGroup = new Group(); core.add(crystalGroup);
  const plasma = new Mesh(new IcosahedronGeometry(0.96, 3), plasmaMaterial); crystalGroup.add(plasma);
  const crystalGeo = new IcosahedronGeometry(1.18, 1);
  const crystalShell = new Mesh(crystalGeo, new MeshStandardMaterial({color: '#1b2248', emissive: coreColorA, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.14, transparent: true, opacity: 0.34, flatShading: true}));
  const crystalEdgeMat = new LineBasicMaterial({color: coreColorA, transparent: true, opacity: 0.92, blending: AdditiveBlending, depthWrite: false});
  crystalGroup.add(crystalShell, new LineSegments(new EdgesGeometry(crystalGeo), crystalEdgeMat));
  // Subtle spherical Fresnel containment halo hugging the icosahedron.
  const glassMaterial = new ShaderMaterial({uniforms: plasmaUniforms, vertexShader: ORB_VERTEX, transparent: true, depthWrite: false, blending: AdditiveBlending, fragmentShader: 'uniform vec3 uA; uniform vec3 uC; uniform float uPower; varying vec3 vN; varying vec3 vView; void main(){ float f = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 3.0); gl_FragColor = vec4(mix(uC, uA, f) * uPower, f * 0.62); }'});
  core.add(new Mesh(new SphereGeometry(1.42, 48, 32), glassMaterial));
  // Three perfectly closed, concentric machined titanium gimbal rings with dual LED strips and 6 symmetric stabilizer nodes each.
  const titanium = new MeshStandardMaterial({color: '#1c2242', metalness: 0.88, roughness: 0.28});
  const titaniumTrim = new MeshStandardMaterial({color: '#343e6d', metalness: 0.92, roughness: 0.22});
  const ringLedMaterials = [coreColorA, coreColorB, coreColorC].map(c => new MeshBasicMaterial({color: c.clone(), transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false}));
  const nodeHousingGeo = new BoxGeometry(0.18, 0.26, 0.16);
  const nodeCapGeo = new BoxGeometry(0.11, 0.09, 0.19);
  const nodeLedGeo = new BoxGeometry(0.06, 0.12, 0.2);
  const ringSpecs = [
    {radius: 1.72, tube: 0.068, spinSpeed: 0.42, ledIndex: 0},
    {radius: 2.24, tube: 0.072, spinSpeed: -0.28, ledIndex: 1},
    {radius: 2.78, tube: 0.078, spinSpeed: 0.16, ledIndex: 2},
  ] as const;
  const gimbals = ringSpecs.map(({radius, tube, spinSpeed, ledIndex}) => {
    const gimbal = new Group();
    const ring = new Group();
    const stripMat = ringLedMaterials[ledIndex] ?? ringLedMaterials[0]!;
    const innerStripMat = ringLedMaterials[(ledIndex + 2) % 3] ?? ringLedMaterials[0]!;
    // Closed 360-degree torus hull for strict radial symmetry from any 3D angle.
    ring.add(new Mesh(new TorusGeometry(radius, tube, 16, 128), titanium));
    // Symmetric dual inlaid LED strips on outer and inner edges (front & back).
    const outerLedGeo = new TorusGeometry(radius + tube * 0.98, 0.015, 8, 128);
    const innerLedGeo = new TorusGeometry(radius - tube * 0.98, 0.015, 8, 128);
    for (const zOff of [-0.032, 0.032]) {
      const outerLed = new Mesh(outerLedGeo, stripMat); outerLed.position.z = zOff; ring.add(outerLed);
      const innerLed = new Mesh(innerLedGeo, innerStripMat); innerLed.position.z = zOff; ring.add(innerLed);
    }
    // Six evenly spaced beveled stabilizer nodes (60-degree radial symmetry).
    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI) / 3;
      const node = new Group();
      node.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      node.rotation.z = angle - Math.PI / 2;
      node.add(new Mesh(nodeHousingGeo, titaniumTrim));
      const cap = new Mesh(nodeCapGeo, titanium); cap.position.y = 0.09; node.add(cap);
      node.add(new Mesh(nodeLedGeo, stripMat));
      ring.add(node);
    }
    gimbal.add(ring);
    core.add(gimbal);
    return {gimbal, ring, spinSpeed};
  });
  // Delicate outer orbital energy tracks sweeping through opposing 3D planes for cinematic depth.
  const orbitalTrackMaterials = [coreColorA, coreColorC].map(
    c => new MeshBasicMaterial({color: c.clone(), transparent: true, opacity: 0.34, blending: AdditiveBlending, depthWrite: false}),
  );
  const trackA = new Mesh(new TorusGeometry(3.16, 0.011, 8, 160), orbitalTrackMaterials[0]!);
  const trackB = new Mesh(new TorusGeometry(3.42, 0.009, 8, 160), orbitalTrackMaterials[1]!);
  trackA.rotation.set(1.08, 0.42, 0);
  trackB.rotation.set(-0.92, -0.55, 0.35);
  core.add(trackA, trackB);
  const coreLight = new PointLight(coreColorB, 52, 20, 1.3); core.add(coreLight);
  const sparkCount = options.tier === 'low' ? 360 : 900, sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = (i / sparkCount) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const r = 3.28 + (rand() - 0.5) * 0.72 * rand();
    const h = (rand() - 0.5) * 0.18;
    sparkPos[i * 3] = Math.cos(a) * r; sparkPos[i * 3 + 1] = h; sparkPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const glow = glowTexture();
  const sparkGeometry = new BufferGeometry(); sparkGeometry.setAttribute('position', new BufferAttribute(sparkPos, 3));
  const sparkMaterial = new ShaderMaterial({
    uniforms: {uSize: uniforms.uSize, uColor: {value: coreColorA}, uColor2: {value: coreColorC}},
    vertexShader: 'uniform float uSize; varying float vT; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * 0.65 / max(-mv.z, 0.5); vT = fract(position.x * 3.7 + position.z * 1.3); }',
    fragmentShader: 'uniform vec3 uColor; uniform vec3 uColor2; varying float vT; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(mix(uColor, uColor2, vT) + smoothstep(0.18, 0.0, r) * 0.55, a * a * 0.6 + smoothstep(0.22, 0.05, r) * 0.9); }',
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const halo = new Points(sparkGeometry, sparkMaterial); halo.rotation.x = 1.2; core.add(halo);
  // Secondary polar spark stream orbiting perpendicular to the equatorial halo.
  const polarCount = options.tier === 'low' ? 140 : 320, polarPos = new Float32Array(polarCount * 3);
  for (let i = 0; i < polarCount; i++) {
    const a = (i / polarCount) * Math.PI * 2;
    const r = 2.02 + (rand() - 0.5) * 0.28 * rand();
    polarPos[i * 3] = Math.cos(a) * r; polarPos[i * 3 + 1] = Math.sin(a) * r; polarPos[i * 3 + 2] = (rand() - 0.5) * 0.14;
  }
  const polarGeometry = new BufferGeometry(); polarGeometry.setAttribute('position', new BufferAttribute(polarPos, 3));
  const haloPolar = new Points(polarGeometry, sparkMaterial); haloPolar.rotation.set(0.45, 0.9, 0); core.add(haloPolar);
  const auraMaterial = new SpriteMaterial({map: glow, color: coreColorB, transparent: true, opacity: 0.48, blending: AdditiveBlending, depthWrite: false});
  const aura = new Sprite(auraMaterial); aura.scale.setScalar(10.8); core.add(aura);
  const orbitA = new PointLight(coreColorA, 95, 30, 1.5), orbitB = new PointLight(coreColorC, 95, 30, 1.5); core.add(orbitA, orbitB);
  core.position.set(0, 0.5, -18);
  let activeGame: string | null = null, surge = 1.25, gimbalTime = 0;
  const targetA = new Color(), targetB = new Color(), targetC = new Color(), tmpColor = new Color();
  const baseCamera = new PerspectiveCamera(55, 1, 0.1, 120);

  // State driven from outside and from input.
  let motion = options.motion, quiet = false, disposed = false, frame = 0, raf = 0, last = performance.now(), time = 0;
  let warp = 0, yawTarget = 0, yaw = 0, zoomTarget = 14, scroll = window.scrollY, smoothScroll = scroll;
  let anchor: Element | null = null, anchorAge = 99, coreScale = 1, coreGain = 0.5;
  const mouse = {x: 0, y: 0, sx: 0, sy: 0, active: false};
  const coreTarget = new Vector3(0, 0.5, -18), tmp = new Vector3();
  let slow = 0, sampled = 0, steps = 0, drawFraction = 1;

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    baseCamera.aspect = w / h; baseCamera.updateProjectionMatrix();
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
    let scaleTarget = 0.92, gainTarget = quiet ? 0.16 : 0.34;
    if (visible && rect) {
      // Project against the neutral base camera so mouse parallax never destabilizes the orb's center.
      baseCamera.position.set(0, 0, zoomTarget);
      baseCamera.lookAt(0, 0, -8);
      baseCamera.updateMatrixWorld();
      const nx = (rect.left + rect.width / 2) / window.innerWidth * 2 - 1, ny = -((rect.top + rect.height / 2) / window.innerHeight * 2 - 1);
      tmp.set(nx, ny, 0.5).unproject(baseCamera).sub(baseCamera.position).normalize();
      const distance = (0 - baseCamera.position.z) / tmp.z;
      coreTarget.copy(baseCamera.position).addScaledVector(tmp, distance);
      const unitsPerPixel = 2 * Math.tan(baseCamera.fov * Math.PI / 360) * distance / window.innerHeight;
      scaleTarget = Math.min(rect.width, rect.height) * 0.48 * unitsPerPixel / 3.45; gainTarget = 1;
    } else coreTarget.set(0, 0.5, -18);
    const k = motion ? 1 - Math.exp(-dt * (visible ? 9 : 2.5)) : 1;
    core.position.lerp(coreTarget, k); coreScale += (scaleTarget - coreScale) * k; coreGain += (gainTarget - coreGain) * k;
    core.scale.setScalar(coreScale);
    const surgeBoost = 1 + surge * 0.55;
    plasmaUniforms.uPower.value = (0.98 + Math.sin(time * 2.1) * 0.1) * (0.35 + coreGain * 0.72) * surgeBoost;
    auraMaterial.opacity = (0.4 + Math.sin(time * 1.1) * 0.06) * coreGain;
    ringLedMaterials.forEach(m => { m.opacity = Math.min(1, (0.34 + 0.65 * coreGain) * (0.95 + surge * 0.25)); });
    orbitalTrackMaterials.forEach(m => { m.opacity = 0.12 + 0.28 * coreGain; });
    crystalEdgeMat.opacity = Math.min(1, (0.38 + 0.6 * coreGain) * (0.95 + surge * 0.25));
    coreLight.intensity = (18 + 38 * coreGain) * surgeBoost;
    orbitA.intensity = orbitB.intensity = (32 + 72 * coreGain) * surgeBoost;
  }

  function updateCoreColors(dt: number) {
    const gamePal = activeGame ? GAME_PALETTES[activeGame] : undefined;
    if (gamePal) {
      targetA.set(gamePal[0]); targetB.set(gamePal[1]); targetC.set(gamePal[2]);
    } else {
      // Smooth continuous cycle across all four AKHIL VERSE gaming moods (~7s per mood).
      const phase = (time / 7) % VIBE_PALETTES.length;
      const idx = Math.floor(phase);
      const next = (idx + 1) % VIBE_PALETTES.length;
      const mixT = phase - idx;
      const smooth = mixT * mixT * (3 - 2 * mixT);
      const from = VIBE_PALETTES[idx]!, to = VIBE_PALETTES[next]!;
      targetA.set(from[0]).lerp(tmpColor.set(to[0]), smooth);
      targetB.set(from[1]).lerp(tmpColor.set(to[1]), smooth);
      targetC.set(from[2]).lerp(tmpColor.set(to[2]), smooth);
    }
    const blend = motion ? Math.min(1, dt * 2.4) : 1;
    coreColorA.lerp(targetA, blend);
    coreColorB.lerp(targetB, blend);
    coreColorC.lerp(targetC, blend);
    ringLedMaterials[0]?.color.copy(coreColorA);
    ringLedMaterials[1]?.color.copy(coreColorB);
    ringLedMaterials[2]?.color.copy(coreColorC);
    orbitalTrackMaterials[0]?.color.copy(coreColorA);
    orbitalTrackMaterials[1]?.color.copy(coreColorC);
    crystalEdgeMat.color.copy(coreColorA);
    (crystalShell.material as MeshStandardMaterial).emissive.copy(coreColorB);
    coreLight.color.copy(coreColorB);
    auraMaterial.color.copy(coreColorB);
    orbitA.color.copy(coreColorA);
    orbitB.color.copy(coreColorC);
  }

  function render(dt: number) {
    time += dt * (1 + warp * 5);
    warp = Math.max(0, warp - dt * 1.4);
    surge = motion ? Math.max(0, surge * Math.exp(-dt * 1.35) - dt * 0.02) : 0;
    gimbalTime += dt * (1 + surge * 2.4 + warp * 1.8);
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3.5); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3.5);
    smoothScroll += (scroll - smoothScroll) * (motion ? Math.min(1, dt * 6) : 1);
    yaw += (yawTarget - yaw) * Math.min(1, dt * 1.6);
    uniforms.uTime.value = time; uniforms.uWarp.value = warp;
    uniforms.uMouse.value.x = mouse.active ? mouse.sx : 9; uniforms.uMouse.value.y = mouse.active ? mouse.sy : 9;
    uniforms.uGain.value = quiet ? 0.45 : 0.9;
    camera.position.x += (mouse.sx * 1.0 - camera.position.x) * Math.min(1, dt * 2.2);
    camera.position.y += (mouse.sy * 0.7 - camera.position.y) * Math.min(1, dt * 2.2);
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
    updateCoreColors(dt);
    placeCore(dt);
    // Tactile 3D tilt following cursor without moving core.position (keeps desktop anchor rock-solid).
    core.rotation.y += (mouse.sx * 0.28 - core.rotation.y) * Math.min(1, dt * 3.2);
    core.rotation.x += (-mouse.sy * 0.22 - core.rotation.x) * Math.min(1, dt * 3.2);
    // Breathing crystal reactor pulse & dual-axis 3D crystal spin.
    const pulse = 1 + Math.sin(time * 1.9) * 0.042 + surge * 0.06;
    crystalGroup.scale.setScalar(pulse);
    crystalGroup.rotation.y += dt * (0.34 + surge * 0.8);
    crystalGroup.rotation.x += dt * (0.16 + surge * 0.3);
    plasma.rotation.y -= dt * 0.22;
    // Cinematic nested 3D gyroscopic armillary choreography (orthogonal axes, zero chaotic wobble).
    const inner = gimbals[0]!, middle = gimbals[1]!, outer = gimbals[2]!;
    // Inner ring: brisk core containment orbit.
    inner.gimbal.rotation.set(0.58 + Math.cos(gimbalTime * 0.55) * 0.34, -gimbalTime * 0.62, Math.sin(gimbalTime * 0.4) * 0.2);
    inner.ring.rotation.z = gimbalTime * inner.spinSpeed;
    // Middle ring: sweeping orthogonal cross-plane orbit.
    middle.gimbal.rotation.set(gimbalTime * 0.38, Math.sin(gimbalTime * 0.32 + 1.0) * 0.42, Math.PI / 4 + Math.cos(gimbalTime * 0.28) * 0.24);
    middle.ring.rotation.z = gimbalTime * middle.spinSpeed;
    // Outer ring: majestic slow horizon precession.
    outer.gimbal.rotation.set(0.42 + Math.sin(gimbalTime * 0.26) * 0.28, gimbalTime * 0.24, Math.cos(gimbalTime * 0.2) * 0.14);
    outer.ring.rotation.z = gimbalTime * outer.spinSpeed;
    // Opposing orbital energy tracks & dual precessing spark streams.
    trackA.rotation.set(1.08 + Math.sin(gimbalTime * 0.22) * 0.18, 0.42 + gimbalTime * 0.14, Math.cos(gimbalTime * 0.18) * 0.12);
    trackB.rotation.set(-0.92 + Math.cos(gimbalTime * 0.2) * 0.2, -0.55 - gimbalTime * 0.12, 0.35 + Math.sin(gimbalTime * 0.16) * 0.16);
    halo.rotation.set(1.2 + Math.sin(gimbalTime * 0.3) * 0.2, gimbalTime * 0.22, Math.cos(gimbalTime * 0.24) * 0.16);
    haloPolar.rotation.set(0.45 + Math.cos(gimbalTime * 0.36) * 0.25, 0.9 - gimbalTime * 0.3, Math.sin(gimbalTime * 0.28) * 0.22);
    orbitA.position.set(Math.cos(time * 0.78) * 4.2, Math.sin(time * 0.56) * 2.4, Math.sin(time * 0.78) * 4.2);
    orbitB.position.set(Math.cos(time * 0.78 + Math.PI) * 4.2, Math.sin(time * 0.56 + Math.PI) * 2.4, Math.sin(time * 0.78 + Math.PI) * 4.2);
    dimensions.update(dt, canvas.width, canvas.height, quiet, motion);
    models.update(dt, dimensions.current(), camera, quiet, motion, smoothScroll);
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

  // Tapping the gate (never a link, button or card) opens the next dimension.
  const onPortal = (e: MouseEvent) => {
    if (quiet || !motion || (e.target as Element).closest('a,button,input,select,textarea,label,summary,article,[role],[tabindex]')) return;
    if (models.hit(e.clientX, e.clientY, camera)) { dimensions.travel((dimensions.current() + 1) % 5, true); warp = 1; }
  };
  window.addEventListener('click', onPortal);
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, {passive: true});
  window.addEventListener('scroll', onScroll, {passive: true});
  document.addEventListener('visibilitychange', onVisible);
  canvas.addEventListener('webglcontextlost', onLost);
  resize(); anchorAge = 99; render(0.016);
  if (motion) raf = requestAnimationFrame(loop);

  return {
    setRoute(path) {
      dimensions.travel(path, motion && !quiet);
      const match = /^\/games\/([^/]+)/.exec(path);
      activeGame = match && match[1] && GAME_PALETTES[match[1]] ? match[1] : null;
      let hash = 0; for (let i = 0; i < path.length; i++) hash = (hash * 31 + path.charCodeAt(i)) | 0;
      const unit = ((hash % 1000) + 1000) % 1000 / 1000;
      yawTarget = path === '/' ? 0 : (unit - 0.5) * 0.5; zoomTarget = path === '/' ? 14 : 13 + unit * 3;
      warp = motion ? 1 : 0; surge = motion ? 1.1 : 0; anchor = null; anchorAge = 99;
      if (!motion) { window.setTimeout(request, 60); window.setTimeout(request, 400); }
    },
    setQuiet(value) { quiet = value; if (!motion) request(); },
    setTheme(theme) {
      colors = palette(theme).map(c => new Color(c)) as [Color, Color, Color];
      uniforms.uA.value = colors[0]; uniforms.uB.value = colors[1]; uniforms.uC.value = colors[2];
      edgeMaterials.forEach((m, i) => m.color.copy(colors[i] ?? colors[0]));
      cursorLight.color.copy(colors[0]);
      if (!activeGame) {
        coreColorA.copy(colors[0]); coreColorB.copy(colors[1]); coreColorC.copy(colors[2]);
      }
      if (!motion) request();
    },
    setMotion(value) {
      if (value === motion) return;
      motion = value; cancelAnimationFrame(raf);
      if (motion) { last = performance.now(); raf = requestAnimationFrame(loop); } else request();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(raf);
      window.removeEventListener('click', onPortal); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); window.removeEventListener('scroll', onScroll);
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
