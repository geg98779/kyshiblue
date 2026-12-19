/**
 * SOUND — 全站音效引擎
 *
 * 全部用 Web Audio 实时合成，没有音频文件：加载零成本，音色和"液态金属"的视觉语言统一
 * （金属 = 非谐波分音，液态 = 上扬的液滴，穿越 = 噪声扫频 + 低频冲击）。
 *
 * 播放规则：
 *   - 浏览器禁止自动播放，首次 pointerdown / keydown 之后才 resume（unlock）
 *   - 静音状态记在 localStorage；系统开启"减少动态效果"且没有记录时默认静音
 *   - muted 或上下文不存在时，所有方法都是廉价的 no-op
 *
 * 一次性音效走 sfx 总线；持续层（Gate 底噪 / 涟漪、卡片滑动、滑杆）各自有独立节点组。
 * 每帧更新的慢变参数直接写 .value，其余包络用 setValueAtTime / exponentialRamp。
 */

export type SoundState = { muted: boolean; ready: boolean };
export type OneShot = "click" | "navHover" | "navClick" | "cardOpen";
export type SliderVoice = "warmth" | "grain" | "tension";
export type ChordKind = "reveal" | "update";

const STORAGE_KEY = "kyshiblue-sound";
const MASTER = 0.9;

/** Gate 底噪电平（峰值约 -18 dBFS、RMS 约 -28 dBFS，稳稳待在背景里） */
const GATE_BODY = 0.18;

/** 三只滑杆各自的音量，按离线渲染的结果配平（纯音比噪声更“响”，RMS 要给得低一些） */
const SLIDER_LEVEL: Record<SliderVoice, number> = {
  warmth: 0.15,
  grain: 0.72,
  tension: 0.13,
};

/** A 小调五声音阶（A3 起）：3D 封面按专辑序号取音，怎么扫都不会难听 */
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const penta = (step: number, base = 220) =>
  base * Math.pow(2, PENTA[((step % PENTA.length) + PENTA.length) % PENTA.length] / 12);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * 软削波曲线：y = 0.8 · tanh(x / 0.5)，配上前级 0.5、后级 1.25。
 * 小信号保持单位增益（0.3 以内偏差不到 3%），大信号平滑地压向 0.96，永远不会硬削波。
 */
function softClipCurve(length = 4096): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = 0.8 * Math.tanh(x / 0.5);
  }
  return curve;
}

type Env = {
  dur: number;
  gain: number;
  /** 相对当前的起始延迟 */
  at?: number;
  attack?: number;
  /** 起音后保持在峰值的时间 */
  hold?: number;
  dest?: AudioNode;
};

/** 包络：线性起音 →（可选保持）→ 指数衰减到静音 */
function envelope(param: AudioParam, t: number, e: Env) {
  const attack = e.attack ?? 0.004;
  const hold = e.hold ?? 0;
  const end = Math.max(e.dur, attack + hold + 0.03);
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(e.gain, t + attack);
  if (hold) param.setValueAtTime(e.gain, t + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, t + end);
  return end;
}

type GateLayer = {
  out: GainNode;
  body: GainNode;
  filter: BiquadFilterNode;
  ripple: GainNode;
  rippleOscs: OscillatorNode[];
  rippleFilter: BiquadFilterNode;
  sources: AudioScheduledSourceNode[];
  rippleLevel: number;
  lastDrop: number;
  /** 底噪基准电平（随首屏是否在视口内变化），帧间平滑 */
  base: number;
};

type SliderNodes = {
  gain: GainNode;
  osc?: OscillatorNode;
  filter: BiquadFilterNode;
  sources: AudioScheduledSourceNode[];
  timer?: ReturnType<typeof setTimeout>;
  /** 正在被拖动；收尾定时器据此判断要不要真的拆掉节点 */
  active: boolean;
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private amb: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private gateLayer: GateLayer | null = null;
  private gateWanted = false;
  private slideLayer: { gain: GainNode } | null = null;
  private sliders = new Map<SliderVoice, SliderNodes>();

  private timers = new Set<ReturnType<typeof setTimeout>>();
  /** 同一类音效的最小间隔（秒），避免密集触发变成噪音 */
  private gaps: Partial<Record<string, number>> = {
    click: 0.03,
    navHover: 0.05,
    note: 0.07,
    countTick: 0.045,
  };
  private lastAt = new Map<string, number>();

  private state: SoundState = { muted: false, ready: false };
  private listeners = new Set<() => void>();
  private removeUnlock: (() => void) | null = null;
  private removeDelegates: (() => void) | null = null;

  /* ───────────── 状态 ───────────── */

  getSnapshot = (): SoundState => this.state;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(next: Partial<SoundState>) {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((fn) => fn());
  }

  /** 上下文已存在且未静音：手势触发的音效可以排进去 */
  private armed() {
    return !!this.ctx && !this.state.muted;
  }

  /** 上下文已经真正跑起来：悬停类音效和持续层才允许出声 */
  private live() {
    return this.armed() && this.state.ready;
  }

  private after(ms: number, fn: () => void) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private cancel(id: ReturnType<typeof setTimeout> | undefined) {
    if (id === undefined) return;
    clearTimeout(id);
    this.timers.delete(id);
  }

  /* ───────────── 安装 / 解锁 / 静音 ───────────── */

  /** 由根布局调用：恢复静音偏好 + 监听首次手势 + 全局委托播放。返回卸载函数 */
  install(): () => void {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* 隐私模式读不到就按默认处理 */
    }
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const muted = stored === "off" || (stored === null && reduced);
    this.set({ muted });
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(muted ? 0 : MASTER, this.ctx.currentTime);
    }

    if (!this.removeUnlock) {
      const onGesture = () => this.unlock();
      const opts = { capture: true, passive: true } as const;
      window.addEventListener("pointerdown", onGesture, opts);
      window.addEventListener("keydown", onGesture, opts);
      window.addEventListener("click", onGesture, opts);
      // 切到别的标签页时挂起，别让底噪在后台一直响；回来再恢复
      const onVisibility = () => {
        const ctx = this.ctx;
        if (!ctx) return;
        if (document.hidden) {
          if (ctx.state === "running" && !this.state.muted) void ctx.suspend();
        } else if (!this.state.muted && this.state.ready && ctx.state !== "running") {
          void ctx.resume().catch(() => {});
        }
      };
      document.addEventListener("visibilitychange", onVisibility);
      this.removeUnlock = () => {
        window.removeEventListener("pointerdown", onGesture, opts);
        window.removeEventListener("keydown", onGesture, opts);
        window.removeEventListener("click", onGesture, opts);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }

    if (!this.removeDelegates) {
      const onOver = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
        const el = e.target.closest<HTMLElement>("[data-sound-hover]");
        if (!el) return;
        // 在同一个元素的子节点之间移动不算重新进入
        if (e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return;
        this.play(el.dataset.soundHover as OneShot);
      };
      const onClick = (e: MouseEvent) => {
        if (!(e.target instanceof Element)) return;
        const el = e.target.closest<HTMLElement>("[data-sound-click]");
        if (el) {
          this.play(el.dataset.soundClick as OneShot);
          return;
        }
        // 通用规则：按钮 / chip / 实体按钮统一点击音，data-sound="none" 的不碰
        const generic = e.target.closest<HTMLElement>(
          "button, [role='button'], a.btn-ghost, a.btn-metal"
        );
        if (generic && !generic.closest("[data-sound='none']")) this.play("click");
      };
      document.addEventListener("pointerover", onOver, true);
      document.addEventListener("click", onClick, true);
      this.removeDelegates = () => {
        document.removeEventListener("pointerover", onOver, true);
        document.removeEventListener("click", onClick, true);
      };
    }

    return () => {
      this.removeUnlock?.();
      this.removeUnlock = null;
      this.removeDelegates?.();
      this.removeDelegates = null;
    };
  }

  /** 必须在用户手势里调用：创建（或唤醒）AudioContext */
  unlock() {
    if (this.state.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "running") {
      this.ready();
      return;
    }
    ctx.resume()
      .then(() => {
        if (ctx.state === "running") this.ready();
      })
      .catch(() => {
        /* 这次手势不算数，等下一次 */
      });
  }

  private ready() {
    if (!this.state.ready) this.set({ ready: true });
    if (this.gateWanted) this.gateStart();
  }

  setMuted(muted: boolean) {
    this.set({ muted });
    try {
      localStorage.setItem(STORAGE_KEY, muted ? "off" : "on");
    } catch {
      /* 写不进去不影响当页 */
    }
    const ctx = this.ctx;
    // 取消静音总是发生在开关的点击里，本身就是有效手势，可以直接唤醒
    if (!ctx || !this.master) {
      if (!muted) this.unlock();
      return;
    }
    const gain = this.master.gain;
    if (muted) {
      const t = ctx.currentTime;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(0, t, 0.04);
      // 淡出后挂起上下文，省电也省 CPU
      this.after(320, () => {
        if (this.state.muted && ctx.state === "running") void ctx.suspend();
      });
    } else {
      // 页面在后台时先不唤醒，等切回来由 visibilitychange 恢复
      if (document.hidden) return;
      void ctx.resume()
        .then(() => {
          if (this.state.muted) return;
          const t = ctx.currentTime;
          gain.cancelScheduledValues(t);
          gain.setTargetAtTime(MASTER, t, 0.06);
          this.ready();
        })
        .catch(() => {
          /* 没有有效手势时 resume 会被拒绝，保持静音 */
        });
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.attach(new Ctor());
    } catch {
      return null;
    }
    return this.ctx;
  }

  private attach(ctx: AudioContext) {
    const master = ctx.createGain();
    master.gain.value = this.state.muted ? 0 : MASTER;

    // 限幅不用 DynamicsCompressor：实测图上一旦挂了循环噪声源（卡片滑动层、Gate 底噪），
    // 它的压缩量会从 14 dB 掉到 3 dB 左右，形同虚设。这里改成"前级增益分级 + 无状态软削波"：
    // 每个音效的峰值都在离线渲染里量过，多个音效叠加时由这条曲线兜底，输出不会超过 0.96。
    const pre = ctx.createGain();
    pre.gain.value = 0.5;
    const shaper = ctx.createWaveShaper();
    shaper.oversample = "2x";
    shaper.curve = softClipCurve();
    const post = ctx.createGain();
    post.gain.value = 1.25;
    master.connect(pre);
    pre.connect(shaper);
    shaper.connect(post);
    post.connect(ctx.destination);

    const sfx = ctx.createGain();
    sfx.gain.value = 0.8;
    sfx.connect(master);
    const amb = ctx.createGain();
    amb.gain.value = 0.5;
    amb.connect(master);

    this.ctx = ctx;
    this.master = master;
    this.sfx = sfx;
    this.amb = amb;
    this.noiseBuffer = null;
  }

  /** 仅供离线渲染测试：挂一个外部上下文并视为已解锁 */
  attachForTest(ctx: BaseAudioContext) {
    this.attach(ctx as AudioContext);
    this.state = { muted: false, ready: true };
  }

  /* ───────────── 基础发声 ───────────── */

  private noise(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(o: Env & {
    type?: OscillatorType;
    f0: number;
    f1?: number;
    detune?: number;
    /** 可选低通：[起始频率, 结束频率] */
    lp?: [number, number?];
  }) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.at ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    if (o.detune) osc.detune.value = o.detune;

    const gain = ctx.createGain();
    const end = envelope(gain.gain, t, o);

    let node: AudioNode = osc;
    if (o.lp) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(o.lp[0], t);
      if (o.lp[1] !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(o.lp[1], t + o.dur);
      }
      node.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(o.dest ?? this.sfx!);
    osc.start(t);
    osc.stop(t + end + 0.05);
  }

  private hiss(o: Env & {
    type: BiquadFilterType;
    f0: number;
    f1?: number;
    q?: number;
  }) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = o.type;
    filter.frequency.setValueAtTime(o.f0, t);
    if (o.f1 !== undefined) filter.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    filter.Q.value = o.q ?? 1;
    const gain = ctx.createGain();
    const end = envelope(gain.gain, t, o);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(o.dest ?? this.sfx!);
    // 随机起点，两次触发听起来不一样
    src.start(t, Math.random());
    src.stop(t + end + 0.05);
  }

  /** 金属分音：钟磬式的非谐波比例，高次分音衰减更快、更暗 */
  private metal(f: number, dur: number, gain: number, at = 0, bright = 0.6) {
    [1, 2.76, 5.404, 8.933].forEach((ratio, i) => {
      this.tone({
        type: "sine",
        f0: f * ratio,
        dur: dur * (1 - i * 0.2),
        gain: gain * Math.pow(bright, i),
        at,
        attack: 0.003,
      });
    });
  }

  private droplet(level: number) {
    const f = penta(Math.floor(Math.random() * 6), 880);
    // 液滴：短促上扬的音高
    this.tone({ type: "sine", f0: f, f1: f * 1.9, dur: 0.11, gain: 0.09 + level * 0.072, dest: this.amb! });
    this.tone({ type: "sine", f0: f * 2.76, f1: f * 3.1, dur: 0.045, gain: 0.02, dest: this.amb! });
  }

  /* ───────────── 一次性音效 ───────────── */

  /** 节流：同一 key 在间隔内只响一次 */
  private throttle(key: string) {
    const gap = this.gaps[key] ?? 0;
    if (!gap || !this.ctx) return true;
    const now = this.ctx.currentTime;
    if (now - (this.lastAt.get(key) ?? -1) < gap) return false;
    this.lastAt.set(key, now);
    return true;
  }

  /** 全局委托入口：data-sound-hover / data-sound-click 的值 */
  play(name: OneShot) {
    // 悬停类要等上下文真正跑起来；点击类本身是手势，可以排进刚被这次手势唤醒的上下文
    if (name === "navHover" ? !this.live() : !this.armed()) return;
    if (!this.throttle(name)) return;
    switch (name) {
      case "click":
        this.click();
        break;
      case "navHover":
        this.navHover();
        break;
      case "navClick":
        this.navClick();
        break;
      case "cardOpen":
        this.cardOpen();
        break;
    }
  }

  /** 通用点击：轻巧的"哒"，每次音高略有随机 */
  private click() {
    const d = 1 + (Math.random() - 0.5) * 0.08;
    this.tone({ type: "sine", f0: 360 * d, f1: 190 * d, dur: 0.1, gain: 0.23 });
    this.hiss({ type: "bandpass", f0: 2600, q: 2.5, dur: 0.035, gain: 0.076 });
  }

  private navHover() {
    this.hiss({ type: "bandpass", f0: 5200, q: 2, dur: 0.028, gain: 0.066 });
    this.tone({ type: "sine", f0: 2350, f1: 2100, dur: 0.04, gain: 0.042 });
  }

  private navClick() {
    this.tone({ type: "triangle", f0: 620, f1: 830, dur: 0.12, gain: 0.081 });
    this.tone({ type: "sine", f0: 320, f1: 210, dur: 0.08, gain: 0.14 });
  }

  /** 打开专辑：低频落定 + 一点金属余响 */
  private cardOpen() {
    this.tone({ type: "sine", f0: 176, f1: 88, dur: 0.2, gain: 0.25 });
    this.hiss({ type: "bandpass", f0: 1500, f1: 420, q: 1.4, dur: 0.13, gain: 0.071 });
    this.metal(523.25, 0.55, 0.046, 0.01, 0.5);
  }

  /** Gate 穿越：噪声上扫 + 低频上扬，dur 与镜头飞行对齐 */
  riser(short = false) {
    if (!this.armed()) return;
    const d = short ? 0.35 : 1.6;
    this.hiss({ type: "bandpass", f0: 260, f1: 5600, q: 1.1, dur: d, gain: 0.32, attack: d * 0.82 });
    this.hiss({ type: "bandpass", f0: 1500, f1: 4200, q: 9, dur: d, gain: 0.08, attack: d * 0.6 });
    this.tone({ type: "sine", f0: 55, f1: 220, dur: d, gain: 0.224, attack: d * 0.8 });
    this.tone({
      type: "sawtooth",
      f0: 70,
      f1: 640,
      dur: d,
      gain: 0.112,
      attack: d * 0.7,
      lp: [320, 3200],
    });
  }

  /** 穿越落点：低频冲击 + 噪声扑面 —— 全站最重的一下 */
  impact() {
    if (!this.armed()) return;
    this.tone({ type: "sine", f0: 150, f1: 36, dur: 0.7, gain: 0.52 });
    this.hiss({ type: "lowpass", f0: 2400, f1: 140, q: 0.7, dur: 0.4, gain: 0.23 });
    this.metal(96, 1.6, 0.046, 0.02, 0.5);
  }

  /** Archive 3D 封面：按专辑序号在五声音阶上取音 */
  note(step: number) {
    if (!this.live() || !this.throttle("note")) return;
    const f = penta(step);
    this.metal(f, 0.95, 0.093, 0, 0.5);
    this.tone({ type: "sine", f0: f, dur: 0.5, gain: 0.065, attack: 0.012, hold: 0.08 });
  }

  /** 逐字揭示：每 3 个字一粒金属碎响 */
  charTick(i: number) {
    if (!this.live()) return;
    const f = penta(i * 2, 880);
    this.tone({ type: "sine", f0: f, dur: 0.07, gain: 0.032 });
    this.tone({ type: "sine", f0: f * 2.76, dur: 0.04, gain: 0.014 });
  }

  /** 匹配度数字滚动：音高跟着进度爬升 */
  countTick(progress: number) {
    if (!this.live() || !this.throttle("countTick")) return;
    this.tone({ type: "sine", f0: 1400 + progress * 1000, dur: 0.03, gain: 0.043 });
  }

  /** 结果揭晓的和弦；update 是改选后的轻量版 */
  chord(kind: ChordKind) {
    if (!this.armed()) return;
    const reveal = kind === "reveal";
    const notes = reveal ? [220, 261.63, 329.63, 440, 493.88] : [329.63, 440];
    notes.forEach((f, i) => {
      const at = i * 0.07;
      const dur = reveal ? 2.4 : 1.1;
      this.tone({ type: "triangle", f0: f, dur, gain: 0.088, at, attack: 0.09, hold: dur * 0.25 });
      this.tone({ type: "sine", f0: f * 2, dur: dur * 0.7, gain: 0.021, at, attack: 0.09 });
    });
  }

  copyOk() {
    if (!this.armed()) return;
    this.tone({ type: "triangle", f0: 880, dur: 0.1, gain: 0.2 });
    this.tone({ type: "triangle", f0: 1318.51, dur: 0.2, gain: 0.2, at: 0.085 });
  }

  /* ───────────── Gate：环境底噪 + 雕塑涟漪 ───────────── */

  /** Gate 场景挂载时调用；上下文还没解锁则先记下，解锁后自动开始 */
  gateStart() {
    this.gateWanted = true;
    if (!this.live() || this.gateLayer) return;
    this.buildGate();
  }

  gateStop() {
    this.gateWanted = false;
    const layer = this.gateLayer;
    if (!layer) return;
    this.gateLayer = null;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const gain = layer.out.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(Math.max(gain.value, 0.0001), t);
    gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    layer.sources.forEach((s) => s.stop(t + 1.3));
  }

  /** 每帧调用：breath ∈ [-1, 1] 与灯光呼吸同步；level ∈ [0, 1] 表示首屏还在不在视口里 */
  gateFrame(breath: number, level: number, dt = 1 / 60) {
    const layer = this.gateLayer;
    if (!layer || !this.live()) return;
    // 按时间而不是按帧平滑，帧率高低都一样快
    layer.base += (clamp(level, 0, 1) - layer.base) * (1 - Math.exp(-dt * 2.45));
    layer.filter.frequency.value = 190 + breath * 105;
    // 底噪是背景层，电平压在一次性音效之下；首屏滚出视口后再降 5 dB
    layer.body.gain.value = GATE_BODY * (0.55 + layer.base * 0.45) * (1 + breath * 0.2);
  }

  /**
   * 每帧调用。strength 是涟漪强度（静止时基线 0.3），prox ∈ [0, 1] 表示指针离雕塑多近，
   * velocity 是指针的瞬时速度（NDC/秒）——液滴只跟它走，和强度的爬升快慢无关。
   */
  ripple(strength: number, prox: number, dt = 1 / 60, velocity = 0) {
    const layer = this.gateLayer;
    if (!layer || !this.live()) return;
    const near = clamp(prox, 0, 1);
    const target = clamp((strength - 0.3) / 0.7, 0, 1) * near;
    layer.rippleLevel += (target - layer.rippleLevel) * (1 - Math.exp(-dt * 17.3));
    const lv = layer.rippleLevel;
    // 涟漪层落在中高频，比低频底噪更“入耳”，所以电平压得比底噪还低一点
    layer.ripple.gain.value = lv * 0.09;
    const f = 1180 + lv * 760;
    layer.rippleOscs[0].frequency.value = f;
    layer.rippleOscs[1].frequency.value = f * 1.5;
    layer.rippleFilter.frequency.value = 2200 + lv * 1400;

    // 快速划过雕塑表面（约 1200 px/s 以上）时落一滴"液滴"
    if (velocity * near > 1.4 && lv > 0.06) {
      const now = this.ctx!.currentTime;
      if (now - layer.lastDrop > 0.16) {
        layer.lastDrop = now;
        this.droplet(lv);
      }
    }
  }

  private buildGate() {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const sources: AudioScheduledSourceNode[] = [];

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(1, t + 3);
    out.connect(this.amb!);

    // 底噪：两只微失谐的锯齿 + 三角 + 正弦 → 低通；呼吸调制的就是这个低通和电平
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 190;
    filter.Q.value = 1.1;
    const body = ctx.createGain();
    body.gain.value = GATE_BODY;
    filter.connect(body);
    body.connect(out);
    const voices: { type: OscillatorType; f: number; detune: number; g: number }[] = [
      { type: "sawtooth", f: 55, detune: -7, g: 0.5 },
      { type: "sawtooth", f: 55, detune: 9, g: 0.5 },
      { type: "triangle", f: 82.41, detune: 4, g: 0.24 },
      { type: "sine", f: 110, detune: 0, g: 0.34 },
    ];
    voices.forEach((v) => {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.value = v.f;
      osc.detune.value = v.detune;
      const gain = ctx.createGain();
      gain.gain.value = v.g;
      osc.connect(gain);
      gain.connect(filter);
      osc.start(t);
      sources.push(osc);
    });

    // 空气层：窄带噪声缓慢漂移
    const air = ctx.createBufferSource();
    air.buffer = this.noise();
    air.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.value = 700;
    airFilter.Q.value = 9;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.25;
    air.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(out);
    air.start(t);
    sources.push(air);
    const drift = ctx.createOscillator();
    drift.frequency.value = 0.06;
    const driftAmt = ctx.createGain();
    driftAmt.gain.value = 220;
    drift.connect(driftAmt);
    driftAmt.connect(airFilter.frequency);
    drift.start(t);
    sources.push(drift);

    // 涟漪层：两只正弦 + 窄带噪声，电平和音高跟着指针速度走
    const ripple = ctx.createGain();
    ripple.gain.value = 0;
    ripple.connect(this.amb!);
    const rippleFilter = ctx.createBiquadFilter();
    rippleFilter.type = "bandpass";
    rippleFilter.frequency.value = 2200;
    rippleFilter.Q.value = 4;
    const rippleNoise = ctx.createBufferSource();
    rippleNoise.buffer = this.noise();
    rippleNoise.loop = true;
    const rippleNoiseGain = ctx.createGain();
    rippleNoiseGain.gain.value = 0.7;
    rippleNoise.connect(rippleFilter);
    rippleFilter.connect(rippleNoiseGain);
    rippleNoiseGain.connect(ripple);
    rippleNoise.start(t);
    sources.push(rippleNoise);
    const rippleOscs = [1180, 1770].map((f, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.value = i === 0 ? 1 : 0.45;
      osc.connect(gain);
      gain.connect(ripple);
      osc.start(t);
      sources.push(osc);
      return osc;
    });

    this.gateLayer = {
      out,
      body,
      filter,
      ripple,
      rippleOscs,
      rippleFilter,
      sources,
      rippleLevel: 0,
      lastDrop: -1,
      base: 1,
    };
  }

  /* ───────────── 卡片滑动 ───────────── */

  /** 专辑卡片跟手倾斜时调用：intensity ∈ [0, 1] 是指针速度；停手后自动收掉 */
  slide(intensity: number) {
    if (!this.live()) return;
    if (!this.slideLayer) {
      const ctx = this.ctx!;
      const src = ctx.createBufferSource();
      src.buffer = this.noise();
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1300;
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfx!);
      src.start();
      this.slideLayer = { gain };
    }
    const now = this.ctx!.currentTime;
    const param = this.slideLayer.gain.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(clamp(intensity, 0, 1) * 0.225, now, 0.025);
    // 兜底衰减：指针停了没有新的 push，也会自己归零
    param.setTargetAtTime(0, now + 0.08, 0.06);
  }

  /* ───────────── 滑杆：三只小合成器 ───────────── */

  /** 拖动滑杆时调用；停手 320ms 后自动收音，pointerup / blur 时调用 sliderStop 立即收 */
  sliderMove(voice: SliderVoice, value: number) {
    if (!this.armed()) return;
    const nodes = this.sliders.get(voice) ?? this.buildSlider(voice);
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const n = clamp(value / 100, 0, 1);

    switch (voice) {
      case "warmth":
        // 三角波，两个八度
        nodes.osc!.frequency.setTargetAtTime(110 * Math.pow(2, n * 2), now, 0.03);
        break;
      case "grain":
        // 窄带噪声，中心频率往上爬
        nodes.filter.frequency.setTargetAtTime(320 * Math.pow(2, n * 2.4), now, 0.03);
        break;
      case "tension":
        // 锯齿波，低通越开越大声、越亮
        nodes.filter.frequency.setTargetAtTime(220 * Math.pow(2, n * 3.2), now, 0.03);
        nodes.osc!.detune.setTargetAtTime((n - 0.5) * 24, now, 0.05);
        break;
    }

    this.cancel(nodes.timer);
    nodes.active = true;
    const param = nodes.gain.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(SLIDER_LEVEL[voice], now, 0.02);
    nodes.timer = this.after(320, () => this.sliderStop(voice));
  }

  sliderStop(voice: SliderVoice) {
    const nodes = this.sliders.get(voice);
    if (!nodes || !this.ctx) return;
    this.cancel(nodes.timer);
    nodes.timer = undefined;
    nodes.active = false;
    const now = this.ctx.currentTime;
    const param = nodes.gain.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(0, now, 0.05);
    this.after(260, () => {
      // 淡出期间又被拖动：这一组还在用，留着
      if (nodes.active) return;
      nodes.sources.forEach((s) => {
        try {
          s.stop();
        } catch {
          /* 已经停过 */
        }
      });
      nodes.gain.disconnect();
      if (this.sliders.get(voice) === nodes) this.sliders.delete(voice);
    });
  }

  private buildSlider(voice: SliderVoice): SliderNodes {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.sfx!);
    const filter = ctx.createBiquadFilter();
    const sources: AudioScheduledSourceNode[] = [];
    let osc: OscillatorNode | undefined;

    if (voice === "grain") {
      filter.type = "bandpass";
      filter.frequency.value = 320;
      filter.Q.value = 8;
      const noise = ctx.createBufferSource();
      noise.buffer = this.noise();
      noise.loop = true;
      noise.connect(filter);
      noise.start();
      sources.push(noise);
    } else {
      osc = ctx.createOscillator();
      osc.type = voice === "warmth" ? "triangle" : "sawtooth";
      osc.frequency.value = voice === "warmth" ? 110 : 73.42;
      filter.type = "lowpass";
      filter.Q.value = voice === "warmth" ? 0.7 : 2;
      filter.frequency.value = voice === "warmth" ? 1800 : 220;
      osc.connect(filter);
      osc.start();
      sources.push(osc);
    }
    filter.connect(gain);

    const nodes: SliderNodes = { gain, osc, filter, sources, active: false };
    this.sliders.set(voice, nodes);
    return nodes;
  }
}

export const sound = new SoundEngine();
