// Procedural dimensions and the reality fracture between them: one full-screen triangle, drawn behind the scene.
// No textures, videos or extra animation loop; scene.ts drives it.
import {BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector2} from 'three';

/** 0 cosmic, 1 cyber city, 2 fire, 3 frozen, 4 void */
export function dimensionFor(path: string) {
  if (path === '/') return 0;
  if (/leader|rank/.test(path)) return 2;
  if (/achiev|profile|player/.test(path)) return 3;
  if (/game|arcade|play/.test(path)) return 1;
  return 4;
}

// traced from a reference crack: top left, slanting unevenly down to the bottom right
const CRACK = [[-0.02, 1.0], [0.03, 0.93], [0.11, 0.9], [0.21, 0.79], [0.3, 0.63], [0.43, 0.56], [0.48, 0.51], [0.57, 0.52], [0.69, 0.5], [0.82, 0.51], [0.89, 0.43], [0.95, 0.34], [0.96, 0.22], [1.02, -0.02]];
const VERTEX = `void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); }`;
const FRAGMENT = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uBreak, uDim, uBolt, uSeed; uniform vec2 uLook; uniform int uFrom, uTo;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < OCTAVES; i++) { v += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return v; }
float stars(vec2 p, float k){ vec2 i = floor(p*k), f = fract(p*k) - 0.5; float d = length(f); return step(0.96, hash(i)) * (smoothstep(0.08, 0.02, d) + 0.012/(d + 0.04)*smoothstep(0.5, 0.1, d)) * (0.6 + 0.4*sin(uTime*2.0 + hash(i)*30.0)); }

uniform vec2 uPts[14];
// the crack line: height of the tear at horizontal position x (both 0..1)
float path(float x){
  float y = uPts[0].y;
  for (int i = 0; i < 13; i++) if (x > uPts[i].x) y = mix(uPts[i].y, uPts[i+1].y, clamp((x - uPts[i].x)/(uPts[i+1].x - uPts[i].x), 0.0, 1.0));
  return y + (noise(vec2(x*38.0, 4.0)) - 0.5)*0.018 + (noise(vec2(x*110.0, 8.0)) - 0.5)*0.007;
}
float branch(vec2 q, vec2 a, vec2 b, float front){
  vec2 pa = q - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, clamp((front - a.x)*3.0, 0.0, 1.0));
  if (front < a.x) return 1.0;
  vec2 v = pa - ba*h; v.x += (noise(vec2(h*14.0, a.x*30.0)) - 0.5)*0.03*min(h*5.0, 1.0);
  return length(v*vec2(uRes.x/uRes.y, 1.0)) + h*0.001;
}

vec3 world(int id, vec2 p){
  float t = uTime, r = length(p), a = atan(p.y, p.x);
  if (id == 0) { // purple nebula and lit planet
    float n = fbm(p*2.2 + vec2(t*0.015, 0.0) + fbm(p*3.0));
    vec3 c = mix(vec3(0.012,0.008,0.04), vec3(0.3,0.07,0.48), smoothstep(0.3,0.8,n)) + vec3(0.5,0.1,0.35)*pow(n,4.0);
    c += stars(p, 22.0) + stars(p + 3.0, 45.0)*0.6;
    vec2 q = p - vec2(0.22, 0.2); float d = length(q) / 0.24;
    if (d < 1.0) { vec3 nm = vec3(q/0.24, sqrt(1.0 - d*d));
      vec2 uv = q*14.0/(0.5 + nm.z*0.5) + vec2(t*0.04, 0.0); float land = fbm(uv + fbm(uv*1.7)), lit = max(dot(nm, normalize(vec3(-0.6,0.65,0.45))), 0.0);
      c = mix(vec3(0.07,0.02,0.16), vec3(0.62,0.3,0.85), smoothstep(0.35,0.72,land)) * (0.04 + lit*1.3) + vec3(0.5,0.25,1.0)*pow(1.0 - nm.z, 2.5)*(0.15 + lit); }
    return c + vec3(0.55,0.2,0.9) * exp(-abs(d - 1.0)*14.0) * smoothstep(-0.2, 0.25, q.y - q.x);
  }
  if (id == 1) { // neon city with digital rain
    vec3 c = mix(vec3(0.16,0.03,0.3), vec3(0.005,0.01,0.04), smoothstep(-0.4,0.4,p.y));
    for (int l = 0; l < 3; l++) { float fl = float(l), x = p.x*(14.0 - fl*3.5) + fl*11.0 + t*0.03*(fl+1.0), col = floor(x);
      float top = -0.05 - fl*0.13 + hash(vec2(col, fl))*0.28;
      if (p.y < top) { float win = step(0.82, hash(floor(vec2(x*4.0, p.y*70.0)))) * step(0.3, fract(x*4.0));
        c = vec3(0.012,0.016,0.05)*(3.0-fl) + vec3(0.2,0.7,1.0)*smoothstep(0.006, 0.0, top - p.y)*0.7 + vec3(0.04,0.07,0.16)*step(fract(x), 0.08) + win*mix(vec3(0.1,0.8,1.0), vec3(0.7,0.25,1.0), hash(vec2(col,3.0)))*(0.3+fl*0.25); } }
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
  else { // a slow, uneven slanted crack that then tears the screen into two halves
    vec2 uv = vec2(p.x*uRes.y/uRes.x + 0.5, p.y + 0.5);
    float t = clamp(b/0.68, 0.0, 1.0), front = t + 0.045*sin(t*19.0); // stalls, then lurches
    float open = pow(clamp((b - 0.68)/0.32, 0.0, 1.0), 1.7)*1.25;
    vec2 shift = vec2(0.18, 1.0)*open;
    vec2 up = uv - shift, down = uv + shift;
    float du = up.y - path(up.x), dd = down.y - path(down.x);
    vec3 next = world(uTo, p*mix(0.75, 1.0, smoothstep(0.65, 1.0, b)));
    vec2 q = uv; float side = 0.0, dist;
    if (du > 0.0) { q = up; side = 1.0; dist = du; } else if (dd < 0.0) { q = down; side = -1.0; dist = -dd; } else dist = 0.0;
    float k = 1.35*uRes.y/uRes.x; dist /= sqrt(1.0 + k*k*0.5);
    float seen = smoothstep(front + 0.01, front - 0.03, q.x);
    float width = seen*(0.002 + max(front - q.x, 0.0)*0.018*(0.4 + noise(vec2(q.x*23.0, 3.0))) + open*0.004);
    if (side == 0.0) c = next;
    else {
      c = world(uFrom, p - (q.y - uv.y)*vec2(0.0, 0.4));
      float br = min(min(branch(q, vec2(0.21,0.80), vec2(0.36,0.83), front), branch(q, vec2(0.58,0.51), vec2(0.68,0.66), front)),
                     min(branch(q, vec2(0.33,0.62), vec2(0.27,0.48), front), branch(q, vec2(0.86,0.47), vec2(0.78,0.30), front)));
      float gap = min(dist - width, br - 0.0024);
      if (seen < 0.01) gap = max(gap, br - 0.0024);
      float edge = max(gap, 0.0);
      c *= 1.0 - 0.6*exp(-edge*90.0)*seen;                                   // shadowed lip
      // energy leaking out: hot core, wide halo, pulses racing to the tip and crawling arcs
      float pulse = pow(0.5 + 0.5*sin(q.x*26.0 - uTime*11.0), 6.0);
      float arc = abs(edge - 0.012 - (noise(vec2(q.x*60.0 + uTime*5.0, q.y*60.0 - uTime*7.0)) - 0.5)*0.03);
      vec3 energy = vec3(1.0)*exp(-edge*420.0)*1.3 + vec3(0.3,0.75,1.0)*exp(-edge*75.0)*(0.8 + pulse*1.4)
        + vec3(0.6,0.35,1.0)*exp(-edge*42.0)*0.45 + vec3(0.7,0.9,1.0)*0.0016/(arc + 0.002)*exp(-edge*55.0);
      c += energy*seen*(0.85 + 0.35*b)*(1.0 - smoothstep(0.93, 1.0, b));
      if (gap < 0.0) c = mix(vec3(0.0,0.002,0.008), next*0.6 + vec3(0.1,0.3,0.6)*b, smoothstep(0.2, 0.68, b));
    }
    c += vec3(0.8,0.9,1.0)*0.011/(length((uv - vec2(front, path(front)))*vec2(uRes.x/uRes.y, 1.0)) + 0.012)*(1.0 - step(1.0, t));
  }
  if (uBolt > 0.0) { // forked lightning: a jagged trunk with thinner branches
    float x = (hash(vec2(uSeed, 2.0)) - 0.5)*uRes.x/uRes.y*0.8 + (fbm(vec2(p.y*5.0, uSeed)) - 0.47)*0.4 + (fbm(vec2(p.y*31.0, uSeed)) - 0.47)*0.07;
    float d = abs(p.x - x), glow = 0.0022/(d + 0.0016) + 0.012/(d + 0.08);
    for (int k = 0; k < 3; k++) { float f = float(k), y0 = 0.3 - f*0.22, run = y0 - p.y, side = mod(f, 2.0)*2.0 - 1.0;
      float bd = abs(p.x - x - side*run*0.6 - (fbm(vec2(p.y*24.0, uSeed + f*7.0)) - 0.47)*run*0.5);
      glow += step(0.0, run) * smoothstep(0.3, 0.0, run) * 0.0012/(bd + 0.0015); }
    c += vec3(0.6,0.7,1.0) * uBolt * (glow + 0.03);
  }
  c = max(c, 0.0); c = c*(1.0 + c*0.25)/(1.0 + c*0.3); c = mix(c, c*c*(3.0 - 2.0*min(c, 1.0)), 0.15);
  c *= 1.0 - 0.35*dot(screen, screen);
  gl_FragColor = vec4(c * uDim + (hash(gl_FragCoord.xy) - 0.5)/255.0, 1.0);
}`;

export function createDimensions(path: string, low: boolean) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const first = dimensionFor(path);
  const uniforms = {uRes: {value: {x: 1, y: 1}}, uTime: {value: 0}, uBreak: {value: 0}, uDim: {value: 0.65}, uBolt: {value: 0}, uSeed: {value: 1}, uLook: {value: {x: 0, y: 0}}, uPts: {value: CRACK.map(([x, y]) => new Vector2(x, y))}, uFrom: {value: first}, uTo: {value: first}};
  const material = new ShaderMaterial({uniforms, defines: {OCTAVES: low ? 3 : 4}, vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false});
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (_r, _s, camera) => { uniforms.uLook.value.x = -camera.position.x * 0.018; uniforms.uLook.value.y = -camera.position.y * 0.018; };
  let nextBolt = 6, bolt = 0;
  return {
    mesh,
    /** The dimension on screen: it swaps as the fracture opens. */
    current: () => uniforms.uBreak.value > 0 && uniforms.uBreak.value < 0.75 ? uniforms.uFrom.value : uniforms.uTo.value,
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
      if (b > 0) uniforms.uBreak.value = b + dt / 3.2 >= 1 ? 0 : b + dt / 3.2;
      // a single soft strike every 9-20 s, never a rapid flash
      nextBolt -= dt;
      if (nextBolt <= 0) { nextBolt = 9 + Math.random() * 11; bolt = 0.8; uniforms.uSeed.value = b > 0 ? uniforms.uSeed.value : Math.random() * 90; }
      bolt = Math.max(0, bolt - dt * 2.5); uniforms.uBolt.value = bolt;
    },
  };
}
