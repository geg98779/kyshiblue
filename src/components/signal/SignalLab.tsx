"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  SIGNAL_DEFAULTS,
  SIGNAL_KEY,
  applySignal,
  readSignal,
  signalColors,
  type Signal,
} from "@/lib/signal";
// 这里的 audio 是音效引擎；Taste Signal 里有个叫 sound 的 state（用户选的"声音"），所以起别名
import { sound as audio, type SliderVoice } from "@/lib/sound";

/**
 * SIGNAL LAB — 五个互动模块
 * 1. Current Signal  当前状态
 * 2. Taste Signal    审美频率测试
 * 3. Signal Generator 三个滑杆驱动全站氛围（光色 / 颗粒 / 张力），并跨页面记忆
 * 4. Under the Hood   技术面板
 * 5. Open Channel     低门槛联系
 */

const EMAIL = "hello@kyshiblue.world";

type Archetype = "architect" | "ghost" | "believer" | "drifter";

const SOUND_OPTIONS: { label: string; archetype: Archetype }[] = [
  { label: "Boom Bap", archetype: "architect" },
  { label: "Trap", archetype: "believer" },
  { label: "Underground", archetype: "ghost" },
  { label: "Experimental", archetype: "drifter" },
];

const MOOD_OPTIONS: { label: string; archetype: Archetype }[] = [
  { label: "Cold", archetype: "ghost" },
  { label: "Loud", archetype: "believer" },
  { label: "Quiet", archetype: "drifter" },
  { label: "Broken", archetype: "architect" },
];

const VISUAL_OPTIONS: { label: string; archetype: Archetype }[] = [
  { label: "Chrome", archetype: "ghost" },
  { label: "Grain", archetype: "drifter" },
  { label: "Glitch", archetype: "believer" },
  { label: "Negative space", archetype: "architect" },
];

const ARCHETYPES: Record<
  Archetype,
  { title: string; description: string; album: string; visual: string }
> = {
  architect: {
    title: "The Architect",
    description: "You trust structure more than decoration. You like when a beat feels engineered.",
    album: "Illmatic",
    visual: "Cold grid / precise type",
  },
  ghost: {
    title: "The Ghost",
    description: "You are drawn to restraint, cold surfaces, and things that almost disappear.",
    album: "Controll1001",
    visual: "Chrome / negative space",
  },
  believer: {
    title: "The Believer",
    description: "You like noise, pressure, and sound that feels like it believes in something.",
    album: "佛哦佛",
    visual: "Glitch / heavy grain",
  },
  drifter: {
    title: "The Drifter",
    description: "You follow texture and mood more than genre. You like records that breathe.",
    album: "流水平静之前",
    visual: "Grain / soft blue",
  },
};

export default function SignalLab() {
  return (
    <section className="mx-auto max-w-7xl px-6 pb-24 pt-4" aria-label="Signal lab">
      <header className="mb-10">
        <p className="section-label">Signal lab</p>
        <h2 className="display-title mt-4 text-4xl md:text-6xl">
          Don&apos;t just <span className="text-stroke">look</span>. Interact.
        </h2>
        <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted">
          这个网站不是一张静态海报。你可以测自己的审美频率、调一个视觉信号、看它怎么跑起来，然后直接给我发一封不用想开场白的邮件。
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <CurrentSignal />
        <TasteSignal />
        <SignalGenerator />
        <UnderTheHood />
        <OpenChannel />
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────
   1. CURRENT SIGNAL
   ──────────────────────────────────────────────── */

function CurrentSignal() {
  const rows = [
    { label: "Now listening", value: "Controll1001" },
    { label: "Building", value: "Taste Signal v0.1" },
    { label: "Thinking about", value: "Interfaces with mood" },
    { label: "Open to", value: "Collabs / frontend / visual systems" },
  ];

  return (
    <article className="signal-card group relative overflow-hidden panel-chrome p-6">
      <p className="section-label">Current signal</p>
      <h3 className="mt-4 font-display text-2xl tracking-wide text-bone">
        Alive, not archived
      </h3>
      <div className="mt-6 space-y-4">
        {rows.map((r) => (
          <div
            key={r.label}
            className="group/row flex items-baseline justify-between gap-4 border-b border-white/10 pb-3 transition-all duration-300 hover:border-chrome/50 hover:pl-1"
          >
            <span className="font-mono text-[10px] tracking-brutal text-muted">
              {r.label}
            </span>
            <span className="text-right text-sm text-bone/80">{r.value}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 font-mono text-[10px] leading-relaxed tracking-brutal text-muted">
        Updated whenever something changes the way I hear.
      </p>
    </article>
  );
}

/* ────────────────────────────────────────────────
   2. TASTE SIGNAL
   ──────────────────────────────────────────────── */

function TasteSignal() {
  const [sound, setSound] = useState<string | null>(null);
  const [mood, setMood] = useState<string | null>(null);
  const [visual, setVisual] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (!sound || !mood || !visual) return null;

    const choices: Archetype[] = [
      SOUND_OPTIONS.find((o) => o.label === sound)?.archetype ?? "ghost",
      MOOD_OPTIONS.find((o) => o.label === mood)?.archetype ?? "ghost",
      VISUAL_OPTIONS.find((o) => o.label === visual)?.archetype ?? "ghost",
    ];

    const counts = choices.reduce<Record<string, number>>((acc, a) => {
      acc[a] = (acc[a] ?? 0) + 1;
      return acc;
    }, {});

    const [archetype, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const match = Math.min(94, 70 + (count - 1) * 11);
    const info = ARCHETYPES[archetype as Archetype];

    return { archetype: archetype as Archetype, match, info };
  }, [sound, mood, visual]);

  // 结果出现时落一个和弦；之后改选给轻量版
  const revealed = useRef(false);
  useEffect(() => {
    if (!result) return;
    audio.chord(revealed.current ? "update" : "reveal");
    revealed.current = true;
  }, [result]);

  const signalText = result
    ? `You are ${result.match}% KYSHIBLUE.\n${result.info.title}\n${result.info.description}\nEntry point: ${result.info.album}\nVisual: ${result.info.visual}`
    : "";

  const mailto = result
    ? `mailto:${EMAIL}?subject=${encodeURIComponent(
        `KYSHIBLUE signal from a ${result.match}% match`
      )}&body=${encodeURIComponent(`${signalText}\n\nI want to talk because: `)}`
    : "#";

  return (
    <article className="signal-card relative panel-chrome p-6">
      <p className="section-label">Taste signal</p>
      <h3 className="mt-4 font-display text-2xl tracking-wide text-bone">
        Find your frequency
      </h3>

      <div className="mt-6 space-y-6">
        <Question
          title="Sound"
          options={SOUND_OPTIONS}
          selected={sound}
          onSelect={setSound}
        />
        <Question
          title="Mood"
          options={MOOD_OPTIONS}
          selected={mood}
          onSelect={setMood}
        />
        <Question
          title="Visual"
          options={VISUAL_OPTIONS}
          selected={visual}
          onSelect={setVisual}
        />
      </div>

      {result ? (
        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="font-mono text-[10px] tracking-brutal text-muted">
            You are
          </p>
          <p className="display-title mt-1 text-4xl text-bone">
            <CountUp value={result.match} />% KYSHIBLUE
          </p>
          <h4 className="mt-5 font-display text-xl tracking-wide text-bone">
            {result.info.title}
          </h4>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {result.info.description}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-mono text-[10px] tracking-brutal text-muted">
                Entry point
              </p>
              <p className="mt-1 text-bone/80">{result.info.album}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] tracking-brutal text-muted">
                Visual
              </p>
              <p className="mt-1 text-bone/80">{result.info.visual}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={mailto}
              className="btn-ghost px-5 py-3 font-mono text-xs tracking-brutal"
            >
              Send me your result →
            </a>
            <button
              type="button"
              data-sound="none"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(signalText);
                  setCopied(true);
                  audio.copyOk();
                  setTimeout(() => setCopied(false), 1800);
                } catch {
                  setCopied(false);
                }
              }}
              className="chip px-5 py-3 font-mono text-xs tracking-brutal text-muted"
            >
              {copied ? "Copied ✓" : "Copy my signal"}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-8 font-mono text-[10px] tracking-brutal text-muted">
          Pick one answer in each row.
        </p>
      )}
    </article>
  );
}

/** 匹配度数字滚动：0 → 目标值；滚动时配细碎的 tick，音高跟着进度爬升 */
function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      audio.countTick(p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  return <>{shown}</>;
}

function Question({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: { label: string; archetype: Archetype }[];
  selected: string | null;
  onSelect: (v: string) => void;
}) {
  return (
    <div>
      <p className="font-mono text-[10px] tracking-brutal text-muted">{title}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((o) => {
          const active = selected === o.label;
          return (
            <button
              key={o.label}
              type="button"
              onClick={() => onSelect(o.label)}
              className={`px-3 py-2.5 text-left font-mono text-xs tracking-brutal ${
              active
                ? "chip chip-on"
                : "chip text-muted"
            }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────
   3. SIGNAL GENERATOR — 三个滑杆驱动全站氛围
   ──────────────────────────────────────────────── */

function SignalGenerator() {
  const [warmth, setWarmth] = useState(SIGNAL_DEFAULTS.warmth);
  const [grain, setGrain] = useState(SIGNAL_DEFAULTS.grain);
  const [tension, setTension] = useState(SIGNAL_DEFAULTS.tension);
  // 首次挂载时只读一次 localStorage，之后每次改动都写回
  const restored = useRef(false);

  useEffect(() => {
    let next: Signal = { warmth, grain, tension };
    if (!restored.current) {
      restored.current = true;
      const saved = readSignal();
      if (saved) {
        next = saved;
        setWarmth(saved.warmth);
        setGrain(saved.grain);
        setTension(saved.tension);
      }
    }
    applySignal(next);
    try {
      localStorage.setItem(SIGNAL_KEY, JSON.stringify(next));
    } catch {
      /* 隐私模式下写不进去，不影响当页效果 */
    }
  }, [warmth, grain, tension]);

  const { ice, indigo } = signalColors(warmth);
  const blue = 0.18 + (warmth / 100) * 0.28;
  const violet = 0.35 + (tension / 100) * 0.35;
  const contrast = 0.85 + (grain / 100) * 0.45;
  const saturation = 0.65 + (warmth / 100) * 0.55;

  const style = warmth < 35 ? "COLD" : warmth > 70 ? "WARM" : "COOL";
  const texture = grain < 35 ? "CLEAN" : grain > 70 ? "BROKEN" : "GRAINED";
  const mood = tension < 35 ? "CALM" : tension > 70 ? "TENSE" : "STABLE";
  const match = Math.round(60 + (100 - Math.abs(50 - warmth) / 2) * 0.2);

  return (
    <article className="panel-chrome p-6">
      <p className="section-label">Signal generator</p>
      <h3 className="mt-4 font-display text-2xl tracking-wide text-bone">
        Tune a visual signal
      </h3>

      <div
        className="relative mt-6 aspect-[4/3] overflow-hidden rounded-xl border border-white/10"
        style={{
          background: `radial-gradient(circle at 28% 22%, rgb(${ice} / ${blue}), transparent 58%), linear-gradient(135deg, rgba(6, 7, 11, 1), rgb(${indigo} / ${violet}))`,
          filter: `contrast(${contrast}) saturate(${saturation})`,
        }}
      >
        <div className="signal-scan" />
        <div className="absolute inset-0 flex flex-col justify-end p-5">
          <p className="font-mono text-[10px] tracking-brutal text-bone/70">
            {style} / {texture} / {mood}
          </p>
          <p className="mt-2 font-display text-3xl tracking-wide text-bone">
            {match}% signal
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <Slider
          label="Warmth"
          voice="warmth"
          value={warmth}
          onChange={setWarmth}
          left="Cold"
          right="Warm"
        />
        <Slider
          label="Grain"
          voice="grain"
          value={grain}
          onChange={setGrain}
          left="Clean"
          right="Broken"
        />
        <Slider
          label="Tension"
          voice="tension"
          value={tension}
          onChange={setTension}
          left="Calm"
          right="Tense"
        />
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <p className="font-mono text-[10px] leading-relaxed tracking-brutal text-muted">
          The whole page reacts — light, grain, accents. Saved across pages.
        </p>
        <button
          type="button"
          onClick={() => {
            setWarmth(SIGNAL_DEFAULTS.warmth);
            setGrain(SIGNAL_DEFAULTS.grain);
            setTension(SIGNAL_DEFAULTS.tension);
          }}
          className="chip shrink-0 px-3 py-2 font-mono text-[10px] tracking-brutal text-muted"
        >
          Reset
        </button>
      </div>
    </article>
  );
}

function Slider({
  label,
  voice,
  value,
  onChange,
  left,
  right,
}: {
  label: string;
  /** 拖动时哪只小合成器出声 */
  voice: SliderVoice;
  value: number;
  onChange: (v: number) => void;
  left: string;
  right: string;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between font-mono text-[10px] tracking-brutal text-muted">
        <span>{label}</span>
        <span>
          {left} / {right}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          onChange(v);
          audio.sliderMove(voice, v);
        }}
        onPointerUp={() => audio.sliderStop(voice)}
        onPointerCancel={() => audio.sliderStop(voice)}
        onBlur={() => audio.sliderStop(voice)}
        className="mt-3 w-full accent-chrome"
        aria-label={label}
      />
    </label>
  );
}

/* ────────────────────────────────────────────────
   4. UNDER THE HOOD
   ──────────────────────────────────────────────── */

function UnderTheHood() {
  const [stats, setStats] = useState({ fps: 0, dpr: 1, canvases: 0 });
  const frame = useRef(0);
  const last = useRef(performance.now());
  const count = useRef(0);

  useEffect(() => {
    const update = () => {
      count.current += 1;
      const now = performance.now();
      if (now - last.current >= 500) {
        const fps = Math.round((count.current * 1000) / (now - last.current));
        setStats({
          fps,
          dpr: window.devicePixelRatio,
          canvases: document.querySelectorAll("canvas").length,
        });
        count.current = 0;
        last.current = now;
      }
      frame.current = requestAnimationFrame(update);
    };

    frame.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame.current);
  }, []);

  const rows = [
    { label: "FPS", value: `${stats.fps}` },
    { label: "DPR", value: `${stats.dpr}` },
    { label: "Canvas", value: `${stats.canvases}` },
    { label: "Framework", value: "Next.js 14" },
    { label: "3D", value: "R3F / Three.js" },
    { label: "Motion", value: "GSAP / Framer" },
  ];

  return (
    <article className="signal-card relative panel-chrome p-6">
      <p className="section-label">Under the hood</p>
      <h3 className="mt-4 font-display text-2xl tracking-wide text-bone">
        It runs, not just renders
      </h3>

      <div className="mt-6 grid grid-cols-2 gap-4">
        {rows.map((r) => (
          <div key={r.label} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
            <p className="font-mono text-[10px] tracking-brutal text-muted">
              {r.label}
            </p>
            <p className="mt-1 text-sm text-bone/80">{r.value}</p>
          </div>
        ))}
      </div>

      <pre className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-4 font-mono text-[10px] leading-relaxed text-bone/70">
        <code>{`useFrame(({ camera, clock }) => {
  const t = clock.getElapsedTime();
  const targetZ = 9 - dollyRef.current;
  camera.position.z += (targetZ - camera.position.z) * 0.06;
});`}</code>
      </pre>

      <p className="mt-5 font-mono text-[10px] leading-relaxed tracking-brutal text-muted">
        Live numbers come from the page you are on.
      </p>
    </article>
  );
}

/* ────────────────────────────────────────────────
   5. OPEN CHANNEL
   ──────────────────────────────────────────────── */

function OpenChannel() {
  const intents = [
    "I want to collaborate",
    "I like your taste",
    "I want to build something",
    "I just want to say something",
  ];
  const vibes = ["Cold", "Loud", "Quiet", "Broken", "Precise"];
  const [intent, setIntent] = useState(intents[0]);
  const [vibe, setVibe] = useState(vibes[4]);
  const [message, setMessage] = useState("");

  const body = `Intent: ${intent}\nVibe: ${vibe}\n\n${message}`;
  const href = `mailto:${EMAIL}?subject=${encodeURIComponent(
    "Open a channel — KYSHIBLUE"
  )}&body=${encodeURIComponent(body)}`;

  return (
    <article className="signal-card relative panel-chrome p-6 lg:col-span-2">
      <p className="section-label">Open channel</p>
      <h3 className="mt-4 font-display text-2xl tracking-wide text-bone">
        Skip the awkward opener
      </h3>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
        选一个来意、带一种氛围，写一句话。我这边收到的是一封已经整理好的邮件，不是空白表单。
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <p className="font-mono text-[10px] tracking-brutal text-muted">Intent</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {intents.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIntent(i)}
                className={`px-3 py-2 font-mono text-[10px] tracking-brutal ${
                  intent === i ? "chip chip-on" : "chip text-muted"
                }`}
              >
                {i}
              </button>
            ))}
          </div>

          <p className="mt-6 font-mono text-[10px] tracking-brutal text-muted">Vibe</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {vibes.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVibe(v)}
                className={`px-3 py-2 font-mono text-[10px] tracking-brutal ${
                  vibe === v ? "chip chip-on" : "chip text-muted"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col">
          <label className="font-mono text-[10px] tracking-brutal text-muted" htmlFor="open-channel-message">
            One line
          </label>
          <textarea
            id="open-channel-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            placeholder="Write one honest sentence."
            className="input-chrome mt-3 w-full resize-none p-4 font-mono text-xs tracking-brutal"
          />
          <a
            href={href}
            className="btn-ghost mt-4 inline-block w-max px-6 py-3 font-mono text-xs tracking-brutal"
          >
            Open mail client →
          </a>
        </div>
      </div>
    </article>
  );
}
