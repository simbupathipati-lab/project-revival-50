// Procedural landmarks for each dimension, the clickable portal gate and energy explosions.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, PlaneGeometry, ShaderMaterial, Color, CylinderGeometry,
  Group, InstancedMesh, BackSide, CanvasTexture, DirectionalLight, IcosahedronGeometry, SRGBColorSpace, Vector3, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PerspectiveCamera, PointLight, Points, TorusGeometry,
  PointsMaterial, Raycaster, RingGeometry, SphereGeometry, TorusKnotGeometry, Vector2, type Material,
} from 'three';

const PORTAL = `uniform float uTime, uCharge; uniform vec3 uColor; varying vec2 v;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a*noise(p); p = p*2.1 + 5.3; a *= 0.5; } return s; }
void main(){
  float r = length(v), t = uTime*(1.0 + uCharge*3.0), a = atan(v.y, v.x) + t*0.35 + r*1.5;
  vec2 q = vec2(cos(a), sin(a))*r;
  vec2 w = q*4.5 + vec2(fbm(q*3.0 + t*0.3), fbm(q*3.0 - t*0.25))*2.0;
  float veins = pow(1.0 - abs(fbm(w)*2.0 - 1.0), 7.0);                    // crackling filaments
  float cloud = fbm(w*1.6 - t*0.2);
  float band = exp(-pow((r - 0.62 - (cloud - 0.5)*0.2)*6.0, 2.0));        // thick rolling energy ring
  vec3 col = uColor*(0.05 + band*(0.15 + cloud*0.7) + veins*(0.3 + band*1.1));
  col += vec3(1.0)*(pow(veins, 3.0)*band*0.7 + pow(band*cloud, 4.0)*0.8);
  col += uColor*exp(-r*r*14.0)*uCharge*3.0;
  float edge = 0.9 + (noise(q*13.0 + t) - 0.5)*0.09;
  float disc = smoothstep(edge, edge - 0.06, r);
  float halo = 0.006/(abs(r - 0.965) + 0.004);                            // containment ring
  gl_FragColor = vec4(col*disc + mix(uColor, vec3(1.0), 0.55)*halo, clamp(disc*0.95 + halo, 0.0, 1.0));
}`;
const COLORS = ['#a855f7', '#22d3ee', '#ff6a1a', '#8fe3ff', '#6d4aff'];
const solid = (color: string, glow = '#000000', power = 1) => new MeshStandardMaterial({color, emissive: glow, emissiveIntensity: power, roughness: 0.45, metalness: 0.5, flatShading: true});
const rnd = (i: number, k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

// Jagged rock: a subdivided ball pushed in and out by layered ridges, so every edge catches light.
function rock(radius: number, detail = 3) {
  const g = new IcosahedronGeometry(radius, detail), p = g.attributes['position']!, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * 3.1 + v.y * 1.7) * 0.22 + Math.abs(Math.sin(v.y * 6.3 + v.z * 4.1)) * 0.2 + Math.sin(v.z * 13 + v.x * 11) * 0.07 + Math.sin(v.x * 23 - v.y * 19) * 0.035;
    v.multiplyScalar(radius * (0.85 + n)); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}

// Textures are painted once on a canvas: no image downloads.
function painted(material: MeshStandardMaterial, size: number, paint: (g: CanvasRenderingContext2D) => void, glow = false) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); if (!g) return material;
  paint(g); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  if (glow) { material.emissiveMap = t; material.emissive.set('#ffffff'); } else material.map = t;
  material.addEventListener('dispose', () => t.dispose()); return material;
}
const terrain = (g: CanvasRenderingContext2D) => {
  g.fillStyle = '#4a2a80'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = `hsla(${250 + rnd(i, 1) * 60},60%,${15 + rnd(i, 2) * 45}%,.35)`; g.beginPath(); g.ellipse(rnd(i, 3) * 512, rnd(i, 4) * 512, 20 + rnd(i, 5) * 110, 3 + rnd(i, 6) * 16, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 260; i++) { const x = rnd(i, 7) * 512, y = rnd(i, 8) * 512, r = 1 + rnd(i, 9) ** 3 * 16; g.fillStyle = 'rgba(8,2,20,.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(215,190,255,.45)'; g.beginPath(); g.arc(x, y, r, 0.3, 2.6); g.stroke(); }
};
const windows = (g: CanvasRenderingContext2D) => {
  g.fillStyle = '#02040a'; g.fillRect(0, 0, 128, 128);
  for (let y = 3; y < 128; y += 8) for (let x = 3; x < 128; x += 10) if (rnd(x, y) > 0.55) { g.fillStyle = rnd(y, x) > 0.8 ? '#ffd28a' : rnd(y, x) > 0.35 ? '#5ee7ff' : '#b28cff'; g.fillRect(x, y, 6, 4); }
};

function scatter(geometry: BufferGeometry, material: Material, count: number, place: (o: Object3D, i: number) => void) {
  const mesh = new InstancedMesh(geometry, material, count), o = new Object3D();
  for (let i = 0; i < count; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, i); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
  return mesh;
}

function landmark(id: number, low: boolean) {
  const g = new Group(), color = COLORS[id]!;
  if (id === 0) { // ringed planet with floating islands
    const skin = painted(new MeshStandardMaterial({roughness: 0.85}), 512, terrain);
    g.add(new Mesh(new SphereGeometry(1.7, low ? 32 : 64, low ? 24 : 48), skin));
    [1.76, 1.86, 1.98].forEach((r, i) => g.add(new Mesh(new SphereGeometry(r, 32, 24), new MeshBasicMaterial({color, transparent: true, opacity: 0.14 - i * 0.04, side: BackSide, blending: AdditiveBlending, depthWrite: false}))));
    for (let i = 0; i < 9; i++) { const ring = new Mesh(new RingGeometry(2.25 + i * 0.12, 2.33 + i * 0.12, 96), new MeshBasicMaterial({color: i % 3 ? color : '#e9d5ff', transparent: true, opacity: 0.12 + rnd(i, 3) * 0.4, side: 2, depthWrite: false})); ring.rotation.x = 1.25; g.add(ring); }
    for (let i = 0; i < 3; i++) {
      const island = new Group(), base = new Mesh(rock(0.75, 2), solid('#2b2140')); base.scale.y = 1.25;
      const top = new Mesh(new CylinderGeometry(0.72, 0.7, 0.16, 7), solid('#3c2a66', color, 0.4)); top.position.y = 0.72;
      island.add(base, top); island.position.set(Math.cos(i * 2.1) * 3.6, Math.sin(i * 2.1) * 2.6, rnd(i, 1) * 2); island.scale.setScalar(0.5 + rnd(i, 2) * 0.4); g.add(island);
    }
  } else if (id === 1) { // floating city
    const tower = (o: Object3D, i: number) => { const h = 0.6 + rnd(i, 1) * 2.4; o.position.set((rnd(i, 2) - 0.5) * 3.4, h / 2, (rnd(i, 3) - 0.5) * 2.4); o.scale.set(0.3, h, 0.3); };
    const glass = painted(solid('#101a38'), 128, windows, true); glass.metalness = 0.8; glass.roughness = 0.2;
    g.add(scatter(new BoxGeometry(1, 1, 1), glass, 24, tower));
    g.add(scatter(new CylinderGeometry(0.008, 0.025, 1, 5), new MeshBasicMaterial({color: '#e0f2fe'}), 9, (o, i) => { tower(o, i); const h = o.scale.y; o.position.y = h + 0.25; o.scale.set(1, 0.5, 1); }));
    g.add(scatter(new BoxGeometry(1.08, 0.015, 1.08), new MeshBasicMaterial({color}), 24, (o, i) => { tower(o, i); o.position.y *= 2; o.scale.y = 1; }));
    const base = new Mesh(new CylinderGeometry(2.6, 1.2, 0.7, 6), solid('#111a33', '#5b21b6', 0.5)); base.position.y = -0.35; g.add(base);
  } else if (id === 2) { // molten rocks around a burning core
    g.add(new Mesh(rock(1.2, 4), solid('#3a0d02', '#ff4d00', 1.4)));
    g.add(scatter(rock(0.45), solid('#1c0a06', '#b32d00', 0.45), 18, (o, i) => { const a = i / 18 * 6.283; o.position.set(Math.cos(a) * (2.3 + rnd(i, 1)), (rnd(i, 2) - 0.5) * 2, Math.sin(a) * 2.4); o.rotation.set(i, i * 2, 0); o.scale.setScalar(0.4 + rnd(i, 3)); }));
  } else if (id === 3) { // crystal cluster
    g.add(scatter(new OctahedronGeometry(1), solid('#9bdcff', '#1677b8', 0.7), 14, (o, i) => { const a = i / 14 * 6.283, r = i ? 0.8 + rnd(i, 1) : 0; o.position.set(Math.cos(a) * r, Math.sin(a) * r, rnd(i, 2) - 0.5); o.rotation.z = a - Math.PI / 2; o.scale.set(0.28, i ? 0.8 + rnd(i, 3) : 2.4, 0.28); }));
  } else { // abstract entity
    g.add(new Mesh(new TorusKnotGeometry(1.5, 0.28, low ? 90 : 180, 10, 2, 5), solid('#0c0720', color, 0.6)));
    g.add(new Mesh(new OctahedronGeometry(3), new MeshBasicMaterial({color, wireframe: true, transparent: true, opacity: 0.3})));
  }
  g.visible = false;
  return g;
}

export function createModels(low: boolean) {
  const group = new Group(), tint = new Color();
  const key = new DirectionalLight('#fff1dc', 2.4); key.position.set(-6, 8, 9);
  const rim = new DirectionalLight('#6ea8ff', 2); rim.position.set(8, -2, -6); group.add(key, rim);
  const landmarks = COLORS.map((_, i) => landmark(i, low)); group.add(...landmarks);

  // The machine gate: a plasma core held by six clamping segments, a counter-rotating gear ring and pistons.
  const gate = new Group();
  const uni = {uTime: {value: 0}, uCharge: {value: 0}, uColor: {value: new Color(COLORS[0]!)}};
  const core = new Mesh(new PlaneGeometry(3.9, 3.9), new ShaderMaterial({uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: PORTAL}));
  const steel = solid('#56627a', '#0b1020'); steel.metalness = 0.75; steel.roughness = 0.35;
  const dark = solid('#232a3a', '#05070f'); dark.metalness = 0.8; dark.roughness = 0.45;
  const copper = solid('#b87340', '#2a1000'); copper.metalness = 0.85; copper.roughness = 0.3;
  const lamp = new MeshBasicMaterial({color: COLORS[0]!});
  const part = (parent: Group, geometry: BufferGeometry, material: Material, x: number, y: number, z = 0, turn = 0) => {
    const mesh = new Mesh(geometry, material); mesh.position.set(x, y, z); mesh.rotation.z = turn; parent.add(mesh); return mesh;
  };
  const arc = 0.9, from = Math.PI / 2 - arc / 2;
  const hull = new TorusGeometry(2.3, 0.2, 4, 14, arc), strip = new TorusGeometry(2.17, 0.028, 6, 18, arc * 0.82);
  const block = new BoxGeometry(0.28, 0.42, 0.5), bolt = new CylinderGeometry(0.045, 0.045, 0.14, 8);
  const rod = new CylinderGeometry(0.05, 0.05, 0.5, 8), coil = new CylinderGeometry(0.13, 0.13, 0.05, 12), tip = new SphereGeometry(0.07, 10, 8);
  const segments = Array.from({length: 6}, (_, i) => {
    const segment = new Group(), slide = new Group(), piston = new Group();
    part(slide, hull, steel, 0, 0, 0, from);
    part(slide, strip, lamp, 0, 0, 0.2, from + arc * 0.09);
    for (const side of [-1, 1]) {
      const a = Math.PI / 2 + side * arc / 2;
      part(slide, block, dark, Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0, a - Math.PI / 2);
      const b = Math.PI / 2 + side * arc * 0.24;
      part(slide, block, steel, Math.cos(b) * 2.47, Math.sin(b) * 2.47, 0, b - Math.PI / 2).scale.set(0.8, 0.45, 0.8);
      part(slide, bolt, copper, Math.cos(b) * 2.3, Math.sin(b) * 2.3, 0.27).rotation.x = Math.PI / 2;
    }
    part(piston, rod, steel, 0, 0.2);
    for (let k = 0; k < 4; k++) part(piston, coil, copper, 0, 0.08 + k * 0.09).scale.setScalar(1 - k * 0.14);
    part(piston, tip, lamp, 0, 0.48);
    piston.position.y = 2.45; slide.add(piston); segment.add(slide); segment.rotation.z = i * Math.PI / 3; gate.add(segment);
    return {segment, slide, piston};
  });
  const gear = scatter(new BoxGeometry(0.09, 0.17, 0.16), dark, 36, (o, i) => { const a = i / 36 * 6.283; o.position.set(Math.cos(a) * 2.03, Math.sin(a) * 2.03, -0.1); o.rotation.z = a - Math.PI / 2; });
  const glow = new PointLight(COLORS[0]!, 10, 9); glow.position.z = 1;
  let spin = 0;
  gate.add(core, gear, glow); group.add(gate);

  // Near and far rock layers: they move at different speeds, which is what reads as depth.
  const rocks = [-14, -7, 3].map((z, layer) => {
    const mesh = scatter(rock(0.3, low ? 2 : 3), solid('#3a3f5c', '#120f30', 0.4), low ? 8 : 18, (o, i) => {
      const side = i % 2 ? 1 : -1; o.position.set(side * (0.55 + rnd(i, layer) * 0.6), (rnd(i, layer + 8) - 0.5) * 2, rnd(i, layer + 3) * 0.15);
      const k = 0.05 + rnd(i, 9) * 0.07; o.scale.set(k, k * 0.6, k);
    });
    mesh.userData = {z, speed: (layer + 1) * 0.0016}; group.add(mesh); return mesh;
  });

  // One burst system, reused for every explosion.
  const n = low ? 160 : 420, velocity = new Float32Array(n * 3), position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rnd(i, 4) * 6.283, z = rnd(i, 5) * 2 - 1, r = Math.sqrt(1 - z * z), s = 3 + rnd(i, 6) * 7; velocity.set([Math.cos(a) * r * s, Math.sin(a) * r * s, z * s], i * 3); }
  const geometry = new BufferGeometry(); geometry.setAttribute('position', new BufferAttribute(position, 3));
  const sparks = new PointsMaterial({size: 0.18, transparent: true, depthWrite: false, blending: AdditiveBlending});
  const burst = new Points(geometry, sparks); burst.frustumCulled = false;
  const waveMaterial = new MeshBasicMaterial({transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2});
  const wave = new Mesh(new RingGeometry(0.92, 1, 64), waveMaterial);
  const light = new PointLight('#ffffff', 0, 40);
  group.add(burst, wave, light);

  let age = 9, next = 14, time = 0, shown = -1, charge = 0;
  const ray = new Raycaster(), pointer = new Vector2();
  function explode(x: number, y: number, id: number) {
    age = 0; burst.position.set(x, y, -5); wave.position.copy(burst.position); light.position.set(x, y, -2);
    const c = new Color(COLORS[id]!); sparks.color.copy(c); waveMaterial.color.copy(c); light.color.copy(c);
  }
  return {
    group,
    /** True when the pointer is on the portal gate. */
    hit(x: number, y: number, camera: PerspectiveCamera) {
      pointer.set(x / window.innerWidth * 2 - 1, 1 - y / window.innerHeight * 2); ray.setFromCamera(pointer, camera);
      const uv = group.visible ? ray.intersectObject(gate, true)[0]?.uv : undefined;
      const found = !!uv && Math.hypot(uv.x - 0.5, uv.y - 0.5) < 0.47;
      if (found) charge = 1;
      return found;
    },
    update(dt: number, id: number, camera: PerspectiveCamera, quiet: boolean, motion: boolean, scroll: number) {
      group.visible = !quiet; if (quiet) return;
      if (motion) time += dt;
      const half = 9.4 * camera.aspect, size = Math.min(1, 0.3 + camera.aspect * 0.6), drift = Math.min(1, scroll / 2500);
      gate.position.set(half * 0.68, -4.6 + drift * 3, -4); gate.scale.setScalar(size * 0.95);
      gate.rotation.y = -0.25 + Math.sin(time * 0.3) * 0.15;
      // colours ease over to the current dimension
      const blend = motion ? Math.min(1, dt * 3) : 1;
      uni.uColor.value.lerp(tint.set(COLORS[id]!), blend); lamp.color.copy(uni.uColor.value); glow.color.copy(uni.uColor.value);
      uni.uTime.value = time; uni.uCharge.value = charge; glow.intensity = 10 + charge * 35;
      // clockwork: turn a notch, lock, pause; a tap unclamps everything and spins it up
      const beat = time / 1.8, k = Math.min(1, (beat % 1) / 0.35), ease = k * k * (3 - 2 * k);
      spin += dt * charge * 4 * (motion ? 1 : 0);
      segments.forEach(({segment, slide, piston}, i) => {
        segment.rotation.z = i * Math.PI / 3 + (Math.floor(beat) + ease) * Math.PI / 18 + spin;
        slide.position.y = Math.sin(ease * Math.PI) * (i % 2 ? 0.12 : 0.05) + charge * 0.4;
        piston.position.y = 2.45 + Math.max(0, Math.sin(time * 3 - i * 1.05)) * 0.16 + charge * 0.15;
      });
      gear.rotation.z = -time * 0.5 - spin * 2;
      // rocks are stretched to the screen edges at their own distance
      for (const rock of rocks) {
        const spread = (14 - rock.userData['z']) * 0.52;
        rock.position.set(0, ((drift * 8 + time * 0.1) * rock.userData['speed'] * 200) % 3 - 1.5, rock.userData['z']);
        rock.scale.set(spread * camera.aspect, spread, spread * 0.2);
      }
      charge = Math.max(0, charge - dt * 0.8);
      const current = landmarks[id]!;
      if (shown !== id) { landmarks.forEach((l, i) => { l.visible = i === id; }); if (shown >= 0 && motion) explode(0, 0, id); shown = id; }
      current.position.set(-half * 0.68, 3.6 + Math.sin(time * 0.5) * 0.35 + drift * 4, -4 - drift * 3); current.scale.setScalar(size);
      current.rotation.y = time * 0.12 + drift; current.rotation.x = 0.15;
      // occasional distant explosion
      next -= dt; if (motion && next <= 0) { next = 18 + Math.random() * 14; explode((Math.random() - 0.5) * half * 1.6, (Math.random() - 0.3) * 8, id); }
      age += dt; const live = motion && age < 2; burst.visible = wave.visible = live; light.intensity = live ? 120 * Math.exp(-age * 3) : 0;
      if (!live) return;
      const reach = (1 - Math.exp(-age * 2.2)) / 2.2;
      for (let i = 0; i < n * 3; i++) position[i] = velocity[i]! * reach;
      geometry.attributes['position']!.needsUpdate = true;
      sparks.opacity = 1 - age / 2; wave.scale.setScalar(0.2 + reach * 14); waveMaterial.opacity = Math.max(0, 0.6 - age * 0.45);
    },
  };
}
