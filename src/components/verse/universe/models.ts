// Procedural landmarks for each dimension, the clickable portal gate and energy explosions.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, PlaneGeometry, ShaderMaterial, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry, PerspectiveCamera, PointLight, Points,
  PointsMaterial, Raycaster, RingGeometry, SphereGeometry, TorusGeometry, TorusKnotGeometry, Vector2, type Material,
} from 'three';

const COLORS = ['#a855f7', '#22d3ee', '#ff6a1a', '#8fe3ff', '#6d4aff'];
const solid = (color: string, glow = '#000000', power = 1) => new MeshStandardMaterial({color, emissive: glow, emissiveIntensity: power, roughness: 0.45, metalness: 0.5, flatShading: true});
const rnd = (i: number, k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

function scatter(geometry: BufferGeometry, material: Material, count: number, place: (o: Object3D, i: number) => void) {
  const mesh = new InstancedMesh(geometry, material, count), o = new Object3D();
  for (let i = 0; i < count; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, i); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
  return mesh;
}

function landmark(id: number, low: boolean) {
  const g = new Group(), color = COLORS[id]!;
  if (id === 0) { // ringed planet with floating islands
    g.add(new Mesh(new SphereGeometry(1.7, low ? 20 : 40, low ? 14 : 28), solid('#2a1250', '#3b0f70', 0.5)));
    const ring = new Mesh(new RingGeometry(2.3, 3.2, 64), new MeshBasicMaterial({color, transparent: true, opacity: 0.35, side: 2})); ring.rotation.x = 1.25; g.add(ring);
    for (let i = 0; i < 3; i++) {
      const island = new Group(), rock = new Mesh(new ConeGeometry(0.7, 1.3, 7), solid('#241a38')); rock.rotation.x = Math.PI;
      const top = new Mesh(new CylinderGeometry(0.72, 0.7, 0.16, 7), solid('#3c2a66', color, 0.4)); top.position.y = 0.72;
      island.add(rock, top); island.position.set(Math.cos(i * 2.1) * 3.6, Math.sin(i * 2.1) * 2.6, rnd(i, 1) * 2); island.scale.setScalar(0.5 + rnd(i, 2) * 0.4); g.add(island);
    }
  } else if (id === 1) { // floating city
    const tower = (o: Object3D, i: number) => { const h = 0.6 + rnd(i, 1) * 2.4; o.position.set((rnd(i, 2) - 0.5) * 3.4, h / 2, (rnd(i, 3) - 0.5) * 2.4); o.scale.set(0.3, h, 0.3); };
    g.add(scatter(new BoxGeometry(1, 1, 1), solid('#0d1530', '#123a66', 0.6), 24, tower));
    g.add(scatter(new BoxGeometry(1.08, 0.015, 1.08), new MeshBasicMaterial({color}), 24, (o, i) => { tower(o, i); o.position.y *= 2; o.scale.y = 1; }));
    const base = new Mesh(new CylinderGeometry(2.6, 1.2, 0.7, 6), solid('#111a33', '#5b21b6', 0.5)); base.position.y = -0.35; g.add(base);
  } else if (id === 2) { // molten rocks around a burning core
    g.add(new Mesh(new DodecahedronGeometry(1.2, 1), solid('#3a0d02', '#ff4d00', 1.4)));
    g.add(scatter(new DodecahedronGeometry(0.45), solid('#1c0a06', '#b32d00', 0.45), 18, (o, i) => { const a = i / 18 * 6.283; o.position.set(Math.cos(a) * (2.3 + rnd(i, 1)), (rnd(i, 2) - 0.5) * 2, Math.sin(a) * 2.4); o.rotation.set(i, i * 2, 0); o.scale.setScalar(0.4 + rnd(i, 3)); }));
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
  const group = new Group();
  const landmarks = COLORS.map((_, i) => landmark(i, low)); group.add(...landmarks);

  // The shard rift: a torn opening with a spiralling tunnel inside, held open by orbiting blades.
  const gate = new Group();
  const uni = {uTime: {value: 0}, uCharge: {value: 0}, uColor: {value: new Color(COLORS[0]!)}};
  const tear = new Mesh(new PlaneGeometry(3, 5), new ShaderMaterial({uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uCharge; uniform vec3 uColor; varying vec2 v;
void main(){
  float jag = sin(v.y*17.0 + uTime*3.0)*0.045 + sin(v.y*41.0 - uTime*5.0)*0.025;
  float w = (0.48 + uCharge*0.4) * (1.0 - v.y*v.y) + jag*(1.0 - abs(v.y));
  float d = abs(v.x) - w;
  vec2 q = vec2(v.x/max(w, 0.05), v.y); float r = length(q) + 0.05, a = atan(q.y, q.x);
  float spiral = pow(0.5 + 0.5*sin(a*5.0 + 3.0/r + uTime*(2.0 + uCharge*8.0)), 4.0);
  vec3 inside = uColor*spiral*r + vec3(1.0)*exp(-r*5.0);
  float rim = 0.025/(abs(d) + 0.025);
  vec3 col = (d < 0.0 ? inside : vec3(0.0)) + mix(uColor, vec3(1.0), rim*rim)*rim;
  gl_FragColor = vec4(col, d < 0.0 ? 0.96 : rim*smoothstep(0.45, 0.0, d));
}`}));
  const bladeMaterial = solid('#1b2442', COLORS[0]!, 0.35); bladeMaterial.metalness = 0.85; bladeMaterial.roughness = 0.2;
  const blades = new Group();
  for (let i = 0; i < 14; i++) { const blade = new Mesh(new OctahedronGeometry(1), bladeMaterial); blade.scale.set(0.13, 0.4 + rnd(i, 7) * 0.5, 0.1); blades.add(blade); }
  gate.add(tear, blades); group.add(gate);

  // Near and far rock layers: they move at different speeds, which is what reads as depth.
  const rocks = [-14, -7, 3].map((z, layer) => {
    const mesh = scatter(new DodecahedronGeometry(0.3), solid('#161a2c', '#1e1b4b', 0.4), low ? 8 : 18, (o, i) => {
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
      const found = group.visible && ray.intersectObject(gate, true).length > 0;
      if (found) charge = 1;
      return found;
    },
    update(dt: number, id: number, camera: PerspectiveCamera, quiet: boolean, motion: boolean, scroll: number) {
      group.visible = !quiet; if (quiet) return;
      if (motion) time += dt;
      const half = 9.4 * camera.aspect, size = Math.min(1, 0.3 + camera.aspect * 0.6), drift = Math.min(1, scroll / 2500);
      gate.position.set(half * 0.68, -4.6 + drift * 3, -4); gate.scale.setScalar(size * (1 + charge * 0.25));
      gate.rotation.y = -0.25 + Math.sin(time * 0.3) * 0.15;
      uni.uTime.value = time; uni.uCharge.value = charge; uni.uColor.value.set(COLORS[(id + 1) % 5]!); bladeMaterial.emissive.set(COLORS[(id + 1) % 5]!);
      blades.children.forEach((blade, i) => {
        const a = i / 14 * 6.283 + time * 0.25, out = 1 + charge * 0.9 + Math.sin(time * 1.5 + i) * 0.06;
        blade.position.set(Math.cos(a) * 1.55 * out, Math.sin(a) * 2.55 * out, Math.sin(a * 2 + time) * 0.5);
        blade.rotation.set(time * charge * 2, i + time * 0.4, a - 1.5708);
      });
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
