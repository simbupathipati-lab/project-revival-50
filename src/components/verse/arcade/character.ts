/**
 * A jointed 2D human drawn on canvas. Each animation is a target pose (joint angles); the
 * current pose eases toward it every frame, which gives smooth blends between states.
 */
export type Outfit = { jacket: string; jacketDark: string; pants: string; pantsDark: string; skin: string; hair: string; shoes: string; accent: string };
export type Anim = "idle" | "walk" | "run" | "jump" | "fall" | "land" | "tuck" | "interact" | "hurt";
export type Pose = { hipF: number; kneeF: number; hipB: number; kneeB: number; armF: number; elbowF: number; armB: number; elbowB: number; lean: number; bob: number };
type DrawOptions = { outfit: Outfit; facing?: number; scale?: number; rotation?: number; aim?: number | null; alpha?: number; flow?: number; glow?: string | null };

export const OUTFITS = {
  runner: { jacket: "#22b8e6", jacketDark: "#14749a", pants: "#1c2a44", pantsDark: "#121b2e", skin: "#e6b58f", hair: "#2a2233", shoes: "#f4f7ff", accent: "#ff5c8a" },
  traveler: { jacket: "#8b63e6", jacketDark: "#56399c", pants: "#2a2440", pantsDark: "#1a162b", skin: "#c98f68", hair: "#1c1622", shoes: "#d9c9ff", accent: "#ffcf5c" },
  survivor: { jacket: "#3fae78", jacketDark: "#27714d", pants: "#2e3a33", pantsDark: "#1c2420", skin: "#dba77f", hair: "#3a2a1c", shoes: "#20262b", accent: "#ffb347" },
} as const satisfies Record<string, Outfit>;

const AIR: readonly Anim[] = ["jump", "fall", "tuck"];
const UPPER = 11.5;
const TORSO = 19;

export function targetPose(anim: Anim, phase: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  switch (anim) {
    case "run": return { hipF: 0.95 * s, kneeF: 0.2 + 1.25 * Math.max(0, c), hipB: -0.95 * s, kneeB: 0.2 + 1.25 * Math.max(0, -c), armF: -0.95 * s, elbowF: 1.25, armB: 0.95 * s, elbowB: 1.25, lean: 0.2, bob: -2.5 * Math.abs(s) };
    case "walk": return { hipF: 0.45 * s, kneeF: 0.1 + 0.55 * Math.max(0, c), hipB: -0.45 * s, kneeB: 0.1 + 0.55 * Math.max(0, -c), armF: -0.4 * s, elbowF: 0.35, armB: 0.4 * s, elbowB: 0.35, lean: 0.06, bob: -1 * Math.abs(s) };
    case "jump": return { hipF: 1.0, kneeF: 1.3, hipB: -0.35, kneeB: 0.5, armF: 2.5, elbowF: 0.3, armB: -2.2, elbowB: 0.3, lean: 0.1, bob: 0 };
    case "fall": return { hipF: 0.45 + 0.08 * s, kneeF: 0.5, hipB: -0.3 - 0.08 * s, kneeB: 0.7, armF: 2.0 + 0.15 * s, elbowF: 0.5, armB: -2.3 - 0.15 * s, elbowB: 0.5, lean: -0.05, bob: 0 };
    case "land": return { hipF: 1.1, kneeF: 1.9, hipB: 0.7, kneeB: 1.7, armF: 0.6, elbowF: 0.6, armB: -0.5, elbowB: 0.4, lean: 0.45, bob: 0 };
    case "tuck": return { hipF: 1.9, kneeF: 2.3, hipB: 1.7, kneeB: 2.3, armF: 1.3, elbowF: 1.5, armB: 1.1, elbowB: 1.5, lean: 0.5, bob: 0 };
    case "interact": return { hipF: 0.12, kneeF: 0.1, hipB: -0.15, kneeB: 0.1, armF: 1.35, elbowF: 0.25, armB: -0.1, elbowB: 0.2, lean: 0.14, bob: 0 };
    case "hurt": return { hipF: 0.5, kneeF: 0.6, hipB: -0.5, kneeB: 0.3, armF: 2.6, elbowF: 0.4, armB: -2.6, elbowB: 0.4, lean: -0.4, bob: 0 };
    default: return { hipF: 0.06, kneeF: 0.06, hipB: -0.06, kneeB: 0.06, armF: 0.1, elbowF: 0.18, armB: -0.1, elbowB: 0.18, lean: 0.02, bob: 0.8 * s };
  }
}

export class Humanoid {
  pose: Pose = targetPose("idle", 0);
  anim: Anim = "idle";
  phase = 0;

  /** rate scales the stride speed, so legs keep time with how fast the body really moves. */
  update(dt: number, anim: Anim, rate = 1) {
    this.anim = anim;
    this.phase += dt * rate * (anim === "run" ? 13 : anim === "walk" ? 8.5 : 2.4);
    const target = targetPose(anim, this.phase);
    const k = 1 - Math.exp(-dt * (anim === "run" || anim === "walk" ? 28 : 15));
    for (const key of Object.keys(target) as (keyof Pose)[]) this.pose[key] += (target[key] - this.pose[key]) * k;
  }

  /** Draws the body centred on cx, cy; the unscaled figure is 56 units tall. */
  draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, o: DrawOptions) {
    const p = this.pose, f = o.outfit, scale = o.scale ?? 1;
    ctx.save();
    ctx.translate(cx, cy);
    if (o.rotation) ctx.rotate(o.rotation);
    ctx.scale((o.facing ?? 1) < 0 ? -scale : scale, scale);
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = 14; }

    const reach = (hip: number, knee: number) => UPPER * (Math.cos(hip) + Math.cos(hip - knee));
    const grounded = !AIR.includes(this.anim);
    const hipY = (grounded ? 28 - Math.max(reach(p.hipF, p.kneeF), reach(p.hipB, p.kneeB)) : 5) + p.bob;
    const hipX = grounded ? 0 : -1;
    const shX = hipX + TORSO * Math.sin(p.lean), shY = hipY - TORSO * Math.cos(p.lean);
    const headX = shX + 8.5 * Math.sin(p.lean * 1.2), headY = shY - 8.5 * Math.cos(p.lean * 1.2);

    const leg = (hip: number, knee: number, colour: string, shoe: string) => {
      const kx = hipX + UPPER * Math.sin(hip), ky = hipY + UPPER * Math.cos(hip);
      const lower = hip - knee;
      const fx = kx + UPPER * Math.sin(lower), fy = ky + UPPER * Math.cos(lower);
      ctx.strokeStyle = colour; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 1.5); ctx.stroke();
      ctx.fillStyle = shoe;
      ctx.save(); ctx.translate(fx, fy - 1.6); ctx.rotate(-lower * 0.6);
      ctx.beginPath(); ctx.ellipse(2.2, 0, 5, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    };
    const arm = (angle: number, elbow: number, colour: string, weapon: boolean) => {
      const a = angle + p.lean * 0.5;
      const ex = shX + 9.5 * Math.sin(a), ey = shY + 2 + 9.5 * Math.cos(a);
      const b = a + elbow;
      const hx = ex + 9 * Math.sin(b), hy = ey + 9 * Math.cos(b);
      ctx.strokeStyle = colour; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(shX, shY + 2); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(hx, hy, 2.7, 0, Math.PI * 2); ctx.fill();
      if (weapon) {
        ctx.strokeStyle = "#dfe9f2"; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 11 * Math.sin(b), hy + 11 * Math.cos(b)); ctx.stroke();
        ctx.strokeStyle = "#3a4654"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 4 * Math.sin(b + 1.4), hy + 4 * Math.cos(b + 1.4)); ctx.stroke();
      }
    };

    // Scarf: trails behind the neck and stretches with speed.
    const flow = o.flow ?? 0;
    if (flow > 0.02) {
      const wave = Math.sin(this.phase * 1.7) * 3;
      ctx.strokeStyle = f.accent; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(shX - 2, shY - 1);
      ctx.quadraticCurveTo(shX - 8 - flow * 8, shY - 2 + wave, shX - 10 - flow * 20, shY + 2 - wave);
      ctx.stroke();
    }
    arm(p.armB, p.elbowB, f.jacketDark, false);
    leg(p.hipB, p.kneeB, f.pantsDark, f.shoes);
    leg(p.hipF, p.kneeF, f.pants, f.shoes);
    // Torso with a lighter chest panel and a belt.
    ctx.strokeStyle = f.jacket; ctx.lineWidth = 11.5;
    ctx.beginPath(); ctx.moveTo(hipX, hipY - 2); ctx.lineTo(shX, shY + 3); ctx.stroke();
    ctx.strokeStyle = f.jacketDark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hipX - 2.5, hipY - 2); ctx.lineTo(shX - 2.5, shY + 4); ctx.stroke();
    ctx.strokeStyle = f.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hipX - 4.5, hipY - 0.5); ctx.lineTo(hipX + 4.5, hipY - 0.5); ctx.stroke();
    // Neck, head, hair and face.
    ctx.strokeStyle = f.skin; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(shX, shY); ctx.lineTo(headX, headY + 3); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(headX, headY, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = f.hair;
    ctx.beginPath(); ctx.arc(headX - 0.6, headY - 0.8, 6.9, Math.PI * 0.86, Math.PI * 1.92); ctx.lineTo(headX + 3.5, headY - 2.2); ctx.lineTo(headX - 6, headY + 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#1a1620"; ctx.beginPath(); ctx.arc(headX + 3.6, headY - 0.3, 0.9, 0, Math.PI * 2); ctx.fill();
    if (o.aim !== undefined && o.aim !== null) arm(Math.PI / 2 - o.aim - p.lean * 0.5, 0, f.jacket, true);
    else arm(p.armF, p.elbowF, f.jacket, false);
    ctx.restore();
  }
}

export type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; colour: string; gravity: number };

export class Particles {
  items: Particle[] = [];
  burst(x: number, y: number, count: number, colour: string, speed = 120, gravity = 0, size = 3) {
    if (this.items.length > 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65), life = 0.25 + Math.random() * 0.45;
      this.items.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, size: size * (0.6 + Math.random() * 0.8), colour, gravity });
    }
  }
  step(dt: number, drift = 0) {
    for (const p of this.items) { p.vy += p.gravity * dt; p.x += (p.vx - drift) * dt; p.y += p.vy * dt; p.life -= dt; }
    this.items = this.items.filter((p) => p.life > 0);
  }
  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.items) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
