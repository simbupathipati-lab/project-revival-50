// Procedural dimensions and the reality fracture between them: one full-screen triangle, drawn behind the scene.
// No textures, videos or extra animation loop; scene.ts drives it.
import {BufferAttribute, BufferGeometry, Mesh, ShaderMaterial} from 'three';

/** 0 cosmic, 1 cyber city, 2 fire, 3 frozen, 4 void */
export function dimensionFor(path: string) {
  if (path === '/') return 0;
  if (/leader|rank/.test(path)) return 2;
  if (/achiev|profile|player/.test(path)) return 3;
  if (/game|arcade|play/.test(path)) return 1;
  return 4;
}

const VERTEX = `void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const FRAGMENT = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uBreak, uDim, uBolt, uSeed; uniform vec2 uLook; uniform int uFrom, uTo;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < OCTAVES; i++) { v += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return v; }
float stars(vec2 p, float k){ vec2 i = floor(p*k), f = fract(p*k) - 0.5; float d = length(f); return step(0.96, hash(i)) * (smoothstep(0.08, 0.02, d) + 0.012/(d + 0.04)*smoothstep(0.5, 0.1, d)) * (0.6 + 0.4*sin(uTime*2.0 + hash(i)*30.0)); }

vec3 world(int id, vec2 p){
  float t = uTime, r = length(p), a = atan(p.y, p.x);
  if (id == 0) { // purple nebula and lit planet
    float n = fbm(p*2.2 + vec2(t*0.015, 0.0) + fbm(p*3.0));
    vec3 c = mix(vec3(0.012,0.008,0.04), vec3(0.3,0.07,0.48), smoothstep(0.3,0.8,n)) + vec3(0.5,0.1,0.35)*pow(n,4.0);
    c += stars(p, 22.0) + stars(p + 3.0, 45.0)*0.6;
    vec2 q = p - vec2(0.22, 0.2); float d = length(q) / 0.24;
    if (d < 1.0) { vec3 nm = vec3(q/0.24, sqrt(1.0 - d*d));
      c = vec3(0.16,0.05,0.28) * (0.3 + fbm(q*14.0 + t*0.02)) * max(dot(nm, normalize(vec3(-0.5,0.7,0.3))), 0.06); }
    return c + vec3(0.55,0.2,0.9) * exp(-abs(d - 1.0)*14.0) * smoothstep(-0.2, 0.25, q.y - q.x);
  }
  if (id == 1) { // neon city with digital rain
    vec3 c = mix(vec3(0.16,0.03,0.3), vec3(0.005,0.01,0.04), smoothstep(-0.4,0.4,p.y));
    for (int l = 0; l < 3; l++) { float fl = float(l), x = p.x*(14.0 - fl*3.5) + fl*11.0 + t*0.03*(fl+1.0), col = floor(x);
      float top = -0.05 - fl*0.13 + hash(vec2(col, fl))*0.28;
      if (p.y < top) { float win = step(0.82, hash(floor(vec2(x*4.0, p.y*70.0)))) * step(0.3, fract(x*4.0));
        c = vec3(0.012,0.016,0.05)*(3.0-fl) + win*mix(vec3(0.1,0.8,1.0), vec3(0.7,0.25,1.0), hash(vec2(col,3.0)))*(0.3+fl*0.25); } }
    c += vec3(0.5,0.12,0.7) * exp(-abs(p.y + 0.22)*14.0) * 0.45;
    if (p.y < -0.24) { float z = 0.16/(-0.2 - p.y); vec2 g = abs(fract(vec2(p.x*z*9.0, z*3.0 + t*0.6)) - 0.5);
      c = vec3(0.008,0.01,0.03) + (vec3(0.1,0.8,1.0)*smoothstep(0.46,0.5,g.x) + vec3(0.8,0.2,1.0)*smoothstep(0.44,0.5,g.y)) * exp(-z*0.55);
      c += vec3(0.4,0.15,0.6) * pow(noise(vec2(p.x*40.0, p.y*6.0 + t)), 3.0) * 0.4; }
    float col = floor(p.x*55.0), fall = fract(p.y*1.6 + t*(0.3+hash(vec2(col,1.0))*0.5) + hash(vec2(col,2.0)));
    return c + vec3(0.1,0.6,0.9) * pow(1.0 - fall, 14.0) * step(0.75, hash(vec2(col,5.0))) * 0.6;
  }
  if (id == 2) { // ring of fire over a reflective floor
    vec2 q = p - vec2(0.0, 0.06); float rr = length(q), aa = atan(q.y, q.x) + t*0.5 + rr*5.0;
    float n = fbm(vec2(cos(aa), sin(aa))*3.0 + rr*9.0 - t*0.6);
    float ring = exp(-abs(rr - 0.27 - (n-0.5)*0.16)*15.0) * (0.4 + n*1.4);
    vec3 c = vec3(0.04,0.01,0.005) + vec3(1.0,0.36,0.05)*ring + vec3(1.0,0.8,0.4)*pow(ring,3.0)*0.5;
    if (p.y < -0.22) { float depth = 0.12 / (-p.y - 0.17); c += vec3(0.8,0.22,0.02) * pow(noise(vec2(p.x*depth*30.0, depth*3.0 - t)), 3.0) * exp(-abs(p.x)*3.0); }
    return c + vec3(1.0,0.5,0.1) * stars(p - vec2(sin(t*0.3)*0.05, t*0.06), 30.0);
  }
  if (id == 3) { // frozen reactor: crystals, core, arcs
    vec3 c = mix(vec3(0.004,0.015,0.04), vec3(0.03,0.16,0.3), exp(-r*3.0));
    vec2 m = abs(p); float shard = noise(vec2(m.y*9.0, 2.0))*0.14 + abs(fract(m.y*7.0) - 0.5)*0.09;
    float wall = smoothstep(0.0, 0.006, m.x - 0.34 + shard);
    c = mix(c, vec3(0.02,0.09,0.17) + vec3(0.08,0.3,0.45)*fbm(p*18.0), wall);
    c += vec3(0.4,0.85,1.0) * exp(-abs(m.x - 0.34 + shard)*110.0);
    float arc = abs(m.y - m.x*0.8 - (fbm(vec2(m.x*14.0, floor(t*9.0))) - 0.47)*0.1);
    c += vec3(0.35,0.75,1.0) * 0.003/(arc + 0.004) * step(m.x, 0.36);
    c += vec3(0.5,0.9,1.0) * (exp(-r*r*260.0)*(0.7 + fbm(p*30.0 + t)) + 0.018/(r + 0.06));
    return c + stars(p + vec2(t*0.02, t*0.05), 28.0)*0.7;
  }
  // unknown void: endless rotating geometry
  float z = 0.25/(r + 0.03) + t*0.25, sq = max(abs(cos(a + t*0.07)), abs(sin(a + t*0.07)))*r;
  float frame = smoothstep(0.07, 0.0, abs(fract(0.22/(sq + 0.03) + t*0.2) - 0.5));
  return vec3(0.004,0.002,0.012) + vec3(0.28,0.12,0.6)*frame*smoothstep(0.05,0.5,r)
    + vec3(0.5,0.3,1.0)*(0.012/(abs(r - 0.11 - 0.008*sin(a*7.0 + t)) + 0.01)) + vec3(0.05,0.5,0.6)*pow(noise(vec2(a*6.0, z*2.0)), 6.0)*r + stars(p, 30.0)*0.5;
}

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  float b = uBreak;
  vec2 screen = p; p += uLook * (0.6 + 0.4*smoothstep(0.6, -0.6, p.y));
  vec3 c;
  if (b <= 0.0) c = world(uTo, p);
  else {
    p += (vec2(noise(vec2(uTime*40.0, 1.0)), noise(vec2(uTime*40.0, 9.0))) - 0.5) * 0.02 * (1.0 - smoothstep(0.3, 0.55, b));
    float r = length(p), a = atan(p.y, p.x)/6.2831853 + 0.5;
    // radial shards with jagged edges; sectors wrap cleanly around the circle
    float sx = a*13.0 + (noise(vec2(r*9.0, uSeed)) - 0.5)*0.7*sin(a*6.2831853*3.0);
    float id = mod(floor(sx), 13.0), ry = r*5.0 + hash(vec2(id, uSeed))*1.7 + noise(vec2(sx*3.0, uSeed))*0.5;
    vec2 cell = vec2(id, floor(ry));
    float edge = min(min(fract(sx), 1.0 - fract(sx)) * r * 0.48, min(fract(ry), 1.0 - fract(ry)) * 0.2);
    float spread = smoothstep(0.1, 0.5, b) * 1.3, open = pow(smoothstep(0.52, 1.0, b), 1.6) * 2.0;
    float push = open * (0.35 + hash(cell)*0.5);
    float hole = smoothstep(open*0.9 - 0.01, open*0.9 + 0.01, r - (noise(vec2(sx*2.0, uSeed)) - 0.5)*0.16*step(0.001, open));
    vec3 behind = world(uTo, p * mix(0.45, 1.0, smoothstep(0.5, 1.0, b)));
    vec2 dir = p / max(r, 0.001);
    vec3 glass = world(uFrom, p - dir*push*0.35 + (hash(cell + 4.0) - 0.5)*spread*0.05);
    glass += vec3(0.25,0.4,0.6) * (hash(cell + 9.0) - 0.4) * smoothstep(0.3, 0.6, b) * 0.5;
    c = mix(behind, glass, hole * (1.0 - smoothstep(0.9, 1.0, b)));
    float live = step(r, max(spread, open + 0.3)) * (1.0 - smoothstep(0.82, 1.0, b));
    c += live * hole * vec3(0.5,0.8,1.0) * (0.0022/(edge + 0.002)) * smoothstep(0.1, 0.4, b);
    c += vec3(0.6,0.45,1.0) * exp(-abs(r - open*0.9)*18.0) * step(0.001, open) * (1.0 - b) * 2.0; // shockwave
    c += vec3(0.7,0.85,1.0) * exp(-r*7.0) * exp(-pow((b - 0.52)*9.0, 2.0)) * 0.8;                  // burst
  }
  if (uBolt > 0.0) { // occasional branching lightning
    float x = (hash(vec2(uSeed, 2.0)) - 0.5)*uRes.x/uRes.y + (fbm(vec2(p.y*7.0, uSeed)) - 0.5)*0.35;
    float d = abs(p.x - x), d2 = abs(p.x - x - (0.3 - p.y)*0.35 - (fbm(vec2(p.y*18.0, uSeed + 3.0)) - 0.5)*0.12);
    c += vec3(0.55,0.65,1.0) * uBolt * (0.004/(d + 0.004) + step(p.y, 0.3)*0.0015/(d2 + 0.003) + 0.04);
  }
  c = max(c, 0.0); c = c*(1.0 + c*0.25)/(1.0 + c*0.3); c = mix(c, c*c*(3.0 - 2.0*min(c, 1.0)), 0.15);
  c *= 1.0 - 0.35*dot(screen, screen);
  gl_FragColor = vec4(c * uDim + (hash(gl_FragCoord.xy) - 0.5)/255.0, 1.0);
}`;

export function createDimensions(path: string, low: boolean) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const first = dimensionFor(path);
  const uniforms = {uRes: {value: {x: 1, y: 1}}, uTime: {value: 0}, uBreak: {value: 0}, uDim: {value: 0.65}, uBolt: {value: 0}, uSeed: {value: 1}, uLook: {value: {x: 0, y: 0}}, uFrom: {value: first}, uTo: {value: first}};
  const material = new ShaderMaterial({uniforms, defines: {OCTAVES: low ? 3 : 4}, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false});
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (_r, _s, camera) => { uniforms.uLook.value.x = -camera.position.x * 0.018; uniforms.uLook.value.y = -camera.position.y * 0.018; };
  let nextBolt = 6, bolt = 0;
  return {
    mesh,
    /** The dimension on screen: it swaps as the fracture opens. */
    current: () => uniforms.uBreak.value > 0 && uniforms.uBreak.value < 0.55 ? uniforms.uFrom.value : uniforms.uTo.value,
    travel(next: string | number, animate: boolean) {
      const to = typeof next === 'number' ? next : dimensionFor(next);
      if (to === uniforms.uTo.value) return;
      uniforms.uFrom.value = uniforms.uTo.value; uniforms.uTo.value = to;
      uniforms.uSeed.value = Math.random() * 90; uniforms.uBreak.value = animate ? 0.001 : 0;
    },
    update(dt: number, width: number, height: number, quiet: boolean, motion: boolean) {
      uniforms.uRes.value.x = width; uniforms.uRes.value.y = height;
      uniforms.uDim.value = quiet ? 0.3 : 0.9; // kept dim so text stays readable
      if (!motion || quiet) { uniforms.uBreak.value = 0; uniforms.uBolt.value = 0; if (motion) uniforms.uTime.value += dt; return; }
      uniforms.uTime.value += dt;
      const b = uniforms.uBreak.value;
      if (b > 0) uniforms.uBreak.value = b + dt / 2.4 >= 1 ? 0 : b + dt / 2.4;
      // a single soft strike every 9-20 s, never a rapid flash
      nextBolt -= dt;
      if (nextBolt <= 0) { nextBolt = 9 + Math.random() * 11; bolt = 0.8; uniforms.uSeed.value = b > 0 ? uniforms.uSeed.value : Math.random() * 90; }
      bolt = Math.max(0, bolt - dt * 2.5); uniforms.uBolt.value = bolt;
    },
  };
}
