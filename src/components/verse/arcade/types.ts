export const W = 900;
export const H = 480;
/** Physics always advances in steps of this size, so behaviour does not depend on frame rate. */
export const STEP = 1 / 120;

export type Hud = { score: number; lives: number; time: number; level: number; coins: number; energy: number; health: number; distance: number; boss: number };
export type Env = {
  keys: Set<string>;
  pointer: { x: number; y: number };
  difficulty: number;
  mode: string;
  sound: (pitch?: number) => void;
  cue?: (event: "correct" | "wrong" | "bonus" | "level") => void;
  end: (won: boolean, result: { score: number; perfect: boolean; metric: number }) => void;
};
export type Engine = { step: (dt: number) => void; draw: (ctx: CanvasRenderingContext2D) => void; action: (name: string) => void; hud: () => Hud };

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string) { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); }
export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size = 14, colour = "#99abc9", align: CanvasTextAlign = "left") { ctx.fillStyle = colour; ctx.font = `600 ${size}px Inter, sans-serif`; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.textAlign = "left"; }
export function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, colour: string) { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
export function notice(ctx: CanvasRenderingContext2D, message: string, life: number) {
  if (life <= 0 || !message) return;
  ctx.globalAlpha = Math.min(1, life * 2);
  rounded(ctx, W / 2 - 270, H - 66, 540, 32, 8, "#121f35ee");
  text(ctx, message, W / 2, H - 45, 13, "#d3e7ff", "center");
  ctx.globalAlpha = 1;
}
export const held = (keys: Set<string>, ...codes: string[]) => codes.some((c) => keys.has(c));
