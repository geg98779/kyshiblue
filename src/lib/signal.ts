/** Signal Generator 的持久化 key 与默认值（默认值正好对应品牌色） */
export const SIGNAL_KEY = "kyshiblue-signal";
export const SIGNAL_DEFAULTS = { warmth: 20, grain: 65, tension: 45 };

export type Signal = typeof SIGNAL_DEFAULTS;

type RGB = [number, number, number];

const ICE: RGB = [139, 233, 255];
const INDIGO: RGB = [108, 123, 255];
const ICE_COLD: RGB = [118, 212, 255];
const INDIGO_COLD: RGB = [84, 104, 255];
const ICE_WARM: RGB = [255, 214, 160];
const INDIGO_WARM: RGB = [255, 128, 176];

function mix(a: RGB, b: RGB, t: number): string {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ");
}

/** Warmth：默认值对应品牌冰蓝 / 靛蓝，往左更冷，往右偏香槟 / 珊瑚。返回 "r g b" 字符串 */
export function signalColors(warmth: number) {
  if (warmth <= SIGNAL_DEFAULTS.warmth) {
    const t = (SIGNAL_DEFAULTS.warmth - warmth) / SIGNAL_DEFAULTS.warmth;
    return { ice: mix(ICE, ICE_COLD, t), indigo: mix(INDIGO, INDIGO_COLD, t) };
  }
  const t = (warmth - SIGNAL_DEFAULTS.warmth) / (100 - SIGNAL_DEFAULTS.warmth);
  return { ice: mix(ICE, ICE_WARM, t), indigo: mix(INDIGO, INDIGO_WARM, t) };
}

/** 把三个滑杆写进全站 CSS 变量 */
export function applySignal({ warmth, grain, tension }: Signal) {
  const root = document.documentElement.style;
  const { ice, indigo } = signalColors(warmth);
  root.setProperty("--ice-rgb", ice);
  root.setProperty("--indigo-rgb", indigo);
  root.setProperty("--grain-opacity", (0.012 + grain * 0.0006).toFixed(4));
  root.setProperty("--scan-opacity", (0.015 + tension * 0.0006).toFixed(4));
  root.setProperty("--ambient", (0.06 + tension * 0.0013).toFixed(4));
}

export function readSignal(): Signal | null {
  try {
    const raw = localStorage.getItem(SIGNAL_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown>;
    const nums = [v.warmth, v.grain, v.tension];
    if (nums.every((n) => typeof n === "number" && n >= 0 && n <= 100)) {
      return { warmth: v.warmth as number, grain: v.grain as number, tension: v.tension as number };
    }
  } catch {
    /* 读不到就用默认值 */
  }
  return null;
}
