# KYSHIBLUE

> CODE. MUSIC. CULTURE. LIFE.  
> DON'T JUST BROWSE. EXPLORE THE WORLD.

互动式 3D 音乐档案馆 & 个人数字宇宙。第一版聚焦 **THE GATE**（3D 品牌入口）与 **THE ARCHIVE**（Hip-Hop 音乐档案）。

---

## 运行

环境要求：Node.js 18.17+（本项目在 22.x 下构建验证通过）。

```bash
npm install
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)

其他命令：

```bash
npm run build   # 生产构建
npm run start   # 运行生产构建（需先 build）
```

---

## 技术栈

| 层  | 技术                                            |
| -- | --------------------------------------------- |
| 框架 | Next.js 14（App Router）+ React 18 + TypeScript |
| 样式 | Tailwind CSS 3 + 自定义 CSS 设计系统                 |
| 3D | Three.js + React Three Fiber 8 + Drei         |
| 动画 | GSAP（镜头/转场）+ Framer Motion（UI 动效）             |
| 音频 | Web Audio API（全部实时合成，无音频文件）                |

不需要数据库、登录或后台。所有内容来自本地 TypeScript 数据文件。

---

## 页面

| 路由                                         | 内容                                     |
| ------------------------------------------ | -------------------------------------- |
| `/`                                        | THE GATE 3D 入口、Signal Lab、品牌宣言、精选专辑、循环单曲、音乐人、新入档案 |
| `/music`                                   | THE ARCHIVE：3D 专辑空间 + 风格筛选 + 搜索 + 图片网格 |
| `/music/albums/[slug]`                     | 专辑详情：评价、收藏理由、喜欢曲目、外链、相关推荐              |
| `/music/tracks`                            | 单曲档案：私人注脚、风格/搜索筛选                      |
| `/music/artists` · `/music/artists/[slug]` | 音乐人列表与详情                               |
| `/about`                                   | 个人宣言、音乐审美、五重身份、创作方向                    |
| `/contact`                                 | GitHub / Email / Instagram             |
| `sitemap.xml` · `robots.txt`               | 自动生成                                   |

---

## 交互说明

- **THE GATE**：抽象 Chrome Torus Knot 雕塑保留在背景中，叠加冰蓝反射与底部冰蓝点光。前景为 `The Ice / Chain Shine` 错落双行大字：上行更大、下行右移且更小，实心字使用金属渐变，空心字加粗玻璃描边；悬浮标题时实心 / 空心互逆、第二行轻微右移。三行歌词 `Sipping on the blue / Young Kysh making a move / Make me outta the hood` 悬浮时右移、变亮并出现冰蓝辉光。顶部 `KYSHIBLUE` 只保留一个导航栏 Logo，等宽字体、宽字距、金属渐变。`Enter the world` 为金属实体按钮，穿越入口进入 `/music`；可点 `Skip` 或按 `ESC` 跳过入场动画，`Enter` 键也可进入。
- **THE ARCHIVE**：3D 空间内专辑封面漂浮，Hover 浮起发光并显示信息，点击打开详情，滚轮推进镜头纵深。`Controll1001` 与《佛哦佛》固定排在 3D 场景最前。右上角 `3D ON/OFF` 可关闭 3D 画布，只用普通列表浏览（移动端/低性能设备推荐）。
- **SIGNAL LAB**：首页 Gate 后的互动层，包含五个模块：
  1. `Current Signal` — 当前在听 / 在做 / 在想 / 开放合作。
  2. `Taste Signal` — 三组选择生成 KYSHIBLUE 匹配度、人格化结果、入口专辑与视觉语言，可复制或通过 mailto 发送。
  3. `Signal Generator` — Warmth / Grain / Tension 滑杆实时改变视觉卡片，同时驱动**全站氛围**：Warmth 切换强调色（冷 = 冰蓝/靛蓝，暖 = 琥珀/粉），Grain 控制胶片颗粒，Tension 控制扫描线与环境光强度。设置写入 `localStorage`，跨页面保留，`Reset` 恢复默认。
  4. `Under the Hood` — 展示实时 FPS、DPR、canvas 数量与技术栈。
  5. `Open Channel` — 用 Intent + Vibe + 一句话生成预填邮件，降低联系门槛。
- **首页简介**：`KYSHIBLUE` 小标悬浮变冰蓝并拉大字距；三行歌词逐行悬浮右移，标题整体悬浮时实心 / 空心字互逆；说明文字悬浮时出现冰蓝左边框、淡蓝底色与位移；`Read the manifesto →` 悬浮变亮并右移，点击进入 `/about`。
- **首页标题逐字揭示**：三行歌词在进入视口后逐字从下方裁切升起（实心 / 空心交替），一次性播放。
- **专辑卡片**：悬浮时跟随鼠标 3D 倾斜，封面下方浮现倒影与信息条，光标变为 `OPEN` 胶囊。
- **单曲列表**：悬浮某一行时序号换成跳动音柱，年份换成 `▶ OPEN`（首页，进入专辑页）或 `▶ PLAY`（单曲页）。
- **全站细节**：
  - 自定义光标：金属圆环 + 中心点，可点击元素上圆环收缩并显示 `data-cursor` 标签（如 `OPEN`），文本上变为竖线；仅 `pointer: fine` 设备启用。
  - 页面转场：客户端路由切换时液态金属幕布先落下再升起（`app/template.tsx`），刷新 / 首次进入不播放。
  - 导航栏底部有一条随滚动进度从左到右点亮的冰蓝光线。
  - 404 页复用 Gate 的 3D 场景（雕塑位移幅度更大），`404` 为玻璃描边大字。
- **声音**（导航栏右侧 `Sound on / off` 开关；浏览器不允许自动播放，首次点击或按键后才开始出声；静音偏好会记住；系统开启「减少动态效果」时默认静音）：
  - Gate：雕塑背后有随灯光呼吸的低频底噪，首屏滚出视口后压低；鼠标在雕塑表面快速划过时有液态金属微光声，超过约 1200 px/s 会落「液滴」；点击 `Enter the world` 是上升音 + 落地低频冲击。
  - 导航：悬停 tick、点击确认音。
  - 专辑卡片：封面跟手倾斜时有滑动声，点击打开时一声落定；Archive 的 3D 封面悬停时按专辑序号在 A 小调五声音阶上取一个音。
  - Signal Lab：三个滑杆各是一只小合成器（Warmth 三角波音高、Grain 窄带噪声、Tension 锯齿波低通），Taste Signal 结果揭晓时数字滚动 + 和弦，复制成功一声 blip。
  - 首页三行标题逐字升起时每 3 个字一粒金属碎响；全站按钮 / chip / 开关有统一的点击音。
- 尊重系统「减少动态效果」偏好：开启后跳过入场动画、逐字揭示与页面转场，卡片不做倾斜。

---

## 目录结构

```
src/
├── app/                    # 路由与页面（含 template.tsx 转场、sitemap.ts / robots.ts / not-found.tsx）
├── components/
│   ├── albums/             # 程序化封面 CoverArt、专辑卡片（跟手倾斜 + 倒影）
│   ├── cursor/             # 自定义金属环光标
│   ├── gate/               # THE GATE 交互流程与 HTML 覆盖层
│   ├── music/              # 档案馆筛选/搜索、单曲列表、音柱 EqBars
│   ├── layout/             # Footer
│   ├── navigation/         # Navbar（含滚动进度线、声音开关）
│   ├── signal/             # Signal Lab、启动时恢复氛围设置的 SignalBoot
│   ├── sound/              # SoundProvider（全局委托播放）、SoundToggle（导航栏开关）
│   └── text/               # 逐字揭示 CharReveal
├── three/
│   ├── scenes/             # GateScene、Marionette、ArchiveScene
│   ├── materials/          # LiquidMetalMaterial：呼吸位移 + 鼠标涟漪
│   └── createCoverTexture.ts  # Canvas 程序化专辑封面纹理
├── data/                   # albums / tracks / artists / genres
├── lib/                    # site-url、全站氛围信号 signal.ts、音效引擎 sound.ts
├── types/                  # 统一数据类型
└── styles/globals.css      # 色彩系统、字体、金属/玻璃原子类、胶片颗粒、扫描线
```

3D Canvas 与 HTML/CSS 内容层分离，页面逻辑没有塞进单个大型组件。

---

## 添加内容

直接编辑 `src/data/` 下的文件，类型定义在 `src/types/index.ts`：

- **加专辑**：向 `albums.ts` 的 `rawAlbums` 追加一条 `Album`，填 `slug / title / artist / year / genres / cover / rating / review / reason / favoriteTracks / links`。详情路由会自动静态生成。真实封面按 slug 自动挂载 `/images/albums/<slug>.jpg`，把图放进该目录即可；没有图时自动回退到程序化封面。
- **控制展示区域**：`featured: true` 让专辑进入首页 Relics；`newBlood: true` 让专辑进入首页 New bloods；`genres` 含 `chinese-hip-hop` 会进入中文说唱专区。三个字段可以单独或叠加使用，顺序按 `rawAlbums` 里的排列。
- **加单曲**：向 `tracks.ts` 追加 `Track`，用 `album` 字段关联专辑 slug。
- **加音乐人**：向 `artists.ts` 追加 `Artist`，详情路由自动生成。
- **风格**：`genres.ts`，筛选按钮自动读取。

`cover` 是程序化封面配置（`from / to / accent / pattern`），不依赖任何外部图片资源。`pattern` 可选 `rings | bars | grid | slash | halo | noise`。2D 卡片与 3D 场景共用同一套配色与图案语言。

---

## 设计系统 — 液态金属（Chrome / Liquid Metal）

| 名称           | 色值                       | 用途                     |
| ------------ | ------------------------ | ---------------------- |
| Night Void   | `#06070B`                | 主背景（深蓝黑 + 冰蓝/靛蓝氛围光）  |
| Dark Gray    | `#10121A`                | 次级背景                  |
| Bone White   | `#ECECF1`                | 主文字                   |
| Ice          | `#8BE9FF`                | 主强调（选中态 / 链接 hover）   |
| Indigo       | `#6C7BFF`                | 次级强调（渐变终点 / 氛围光）     |
| Muted Gray   | `#7D8292`                | 辅助文字                   |

Tailwind 中已注册 `bg-void / text-bone / text-chrome / text-indigo / text-muted` 等工具类（`chrome` 已重定义为 Ice `#8BE9FF`）。

强调色不是写死的：Ice / Indigo 存在 CSS 变量 `--ice-rgb / --indigo-rgb` 里，颗粒、扫描线、环境光分别是 `--grain-opacity / --scan-opacity / --ambient`，全部由首页的 Signal Generator 驱动（见 `src/lib/signal.ts`）。

视觉语言：金属渐变标题字（`.metal-text` 动态流光；`h1.display-title` 为按行平铺的静态金属渐变）、冰蓝→靛蓝渐变字（`.accent-gradient`）、玻璃描边（`.panel-chrome / .chip / .btn-ghost / .text-stroke`）、金属实体按钮（`.btn-metal`）、封面玻璃框 + 高光扫过（`.cover-chrome`）、封面倒影（`.cover-reflect`）、卡片倾斜（`.tilt-inner`，旋转量由 `--rx / --ry` 控制）、列表行悬浮光线（`.row-chrome`）与音柱（`.eq-bars`）、逐字揭示（`.char / .intro-solid / .intro-outline`）、导航进度线（`.nav-progress`）、页面转场幕布（`.page-wipe`）、自定义光标（`.cursor-*`）。选中态 chip 使用深色文字配冰蓝渐变填充以保证可读性。全局叠加胶片颗粒与扫描线，可在 `globals.css` 中调整或移除。

3D：Gate 雕塑使用 `LiquidMetalMaterial`，通过 `onBeforeCompile` 注入顶点位移（呼吸 + 鼠标涟漪）与菲涅尔边缘光。位移场只用 sin/cos，没有用 simplex noise —— 软件渲染下顶点阶段的噪声输出会越界，导致模型炸开。

---

## 声音系统

全部音效由 `src/lib/sound.ts` 用 Web Audio 实时合成：振荡器 + 噪声 + 滤波器，没有任何音频文件。金属感来自非谐波分音（1 / 2.76 / 5.404 / 8.933），液态感来自上扬的液滴音。

- **解锁**：浏览器禁止自动播放，首次 `pointerdown` / `keydown` 之后才 `resume()`；切到别的标签页会挂起，回来再恢复。
- **静音**：状态记在 `localStorage["kyshiblue-sound"]`，导航栏开关切换；`prefers-reduced-motion` 且没有记录时默认静音。
- **挂接方式**：一次性音效是声明式的 —— `data-sound-hover="navHover"`、`data-sound-click="cardOpen"`；`button / [role=button] / .btn-ghost / .btn-metal` 默认带通用点击音，`data-sound="none"` 可以排除。持续层（底噪、涟漪、滑动、滑杆）由组件每帧或每次事件直接调用引擎。
- **电平**：没有用 `DynamicsCompressor` —— 实测图上一旦挂了循环噪声源（卡片滑动层、Gate 底噪），它的压缩量会从 14 dB 掉到 3 dB 左右。每个音效的增益按离线渲染量出的峰值定好（点击约 -16 dBFS、底噪 RMS 约 -28 dBFS、穿越冲击约 -7 dBFS），末级用一条无状态的软削波曲线兜底，输出不会超过 0.96。
- **调音**：改完 `sound.ts` 里的增益，用 `OfflineAudioContext` 把每个音效渲染一遍量峰值 / RMS，不需要靠耳朵猜。

---

## 备注

- 外链（Spotify / YouTube / GitHub / Email / Instagram）为示例地址，上线前替换为真实链接。
- 专辑封面默认使用真实图片：`public/images/albums/<slug>.jpg`（来源 iTunes / 网易云，共 19 张，含 7 张中文说唱）。`Album.cover`（程序化配置）保留作为图片缺失时的兜底，也用于 3D 场景加载真实纹理前的即时占位。抓取脚本见 `scripts/fetch-covers-final.py`（新增封面也可直接用网易云 API 按「专辑名 + 艺人」搜索下载）。
- `sitemap.ts` / `robots.ts` 中的域名 `https://kyshiblue.world` 为占位，部署时改为实际域名。
- 后续路线（THE STUDIO / THE CULTURE / THE LAB / MDX 博客）见项目蓝图，第一版刻意不做。
