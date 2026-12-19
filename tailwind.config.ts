import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#06070B",
        "dark-gray": "#10121A",
        violet: "#1B1E33",
        // 冰蓝：跟随 --ice-rgb（首页 Signal Generator 可实时改写）
        chrome: "rgb(var(--ice-rgb) / <alpha-value>)",
        indigo: "rgb(var(--indigo-rgb) / <alpha-value>)",
        bone: "#ECECF1",
        muted: "#7D8292",
      },
      fontFamily: {
        display: ["var(--font-display)", "Arial Black", "sans-serif"],
        body: ["var(--font-body)", "Helvetica Neue", "sans-serif"],
        mono: ["var(--font-mono)", "Cascadia Mono", "Courier New", "monospace"],
      },
      letterSpacing: {
        brutal: "0.12em",
      },
    },
  },
  plugins: [],
};

export default config;
