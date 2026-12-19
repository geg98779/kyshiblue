"use client";

import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { sound } from "@/lib/sound";

type Segment = { text: string; tone: "solid" | "outline" };

/**
 * 首页歌词标题的逐字揭示：每个字一个 inline-block，从下方带裁切地升起。
 * 金属 / 玻璃描边样式加在每个字上（而不是整行），这样位移不会破坏 background-clip: text。
 * 空格保留为真实文本节点，窄屏下仍可自然换行。
 */
export default function CharReveal({
  segments,
  className = "",
  delay = 0,
}: {
  segments: Segment[];
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const timers = useRef<number[]>([]);
  let index = 0;

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  // 金属字粒的碎响：每 3 个字一粒，按和动画相同的延迟公式排好
  const onViewportEnter = () => {
    if (reduced) return;
    timers.current.forEach((id) => window.clearTimeout(id));
    const total = segments.reduce((n, s) => n + s.text.replace(/\s+/g, "").length, 0);
    timers.current = [];
    for (let i = 0; i < total; i += 3) {
      const at = (delay + i * 0.028 + 0.1) * 1000;
      const id = window.setTimeout(() => sound.charTick(i), at);
      timers.current.push(id);
    }
  };

  return (
    <motion.span
      className={className}
      onViewportEnter={onViewportEnter}
      viewport={{ once: true, margin: "-60px" }}
    >
      {segments.map((seg, si) => (
        <span key={si} aria-hidden>
          {seg.text.split(/(\s+)/).map((part, pi) =>
            /^\s+$/.test(part)
              ? part
              : Array.from(part).map((ch, ci) => {
                  const i = index++;
                  return (
                    <motion.span
                      key={`${pi}-${ci}`}
                      className={`char ${seg.tone === "solid" ? "intro-solid" : "intro-outline"}`}
                      initial={
                        reduced ? false : { y: "45%", clipPath: "inset(150% -15% -25% -15%)" }
                      }
                      whileInView={{ y: "0%", clipPath: "inset(-30% -15% -25% -15%)" }}
                      viewport={{ once: true, margin: "-60px" }}
                      transition={{
                        duration: 0.7,
                        delay: delay + i * 0.028,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {ch}
                    </motion.span>
                  );
                })
          )}
        </span>
      ))}
      <span className="sr-only">{segments.map((s) => s.text).join("")}</span>
    </motion.span>
  );
}
