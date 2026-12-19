"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

type Mode = "default" | "link" | "text" | "hidden";

/**
 * 自定义光标：冰蓝圆点即时跟随，金属环弹性延迟跟随。
 * - 只在精确指针设备（鼠标）上启用
 * - 挂载后才给 <html> 加 cursor-custom 隐藏系统光标，脚本没跑到时系统光标照常可用
 * - 悬浮可点击元素：外环放大变冰蓝；悬浮带 data-cursor="…" 的元素：外环变成带文字的药丸
 */
export default function Cursor() {
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>("default");
  const [label, setLabel] = useState("");

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const spring = reduced ? { stiffness: 900, damping: 60 } : { stiffness: 380, damping: 36 };
  const ringX = useSpring(x, spring);
  const ringY = useSpring(y, spring);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    setEnabled(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add("cursor-custom");

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
    };
    const onOver = (e: PointerEvent) => {
      const t = e.target;
      if (e.pointerType !== "mouse" || !(t instanceof Element)) return;
      if (t.closest("input, textarea")) {
        setMode("hidden");
        return;
      }
      const labelled = t.closest("[data-cursor]");
      if (labelled) {
        setLabel(labelled.getAttribute("data-cursor") ?? "");
        setMode("text");
        return;
      }
      if (t.closest('a, button, [role="button"], [role="tab"], [role="link"], label, summary')) {
        setMode("link");
        return;
      }
      setMode("default");
    };
    const hide = () => setMode("hidden");
    const show = () => setMode((m) => (m === "hidden" ? "default" : m));

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    root.addEventListener("pointerleave", hide);
    root.addEventListener("pointerenter", show);
    return () => {
      root.classList.remove("cursor-custom");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", hide);
      root.removeEventListener("pointerenter", show);
    };
  }, [enabled, x, y]);

  // 路由切换后鼠标没动，不会触发 pointerover，手动复位
  useEffect(() => {
    setMode("default");
  }, [pathname]);

  if (!enabled) return null;

  const ringMode = mode === "link" ? "is-link" : mode === "text" ? "is-text" : "";

  return (
    <>
      <motion.div className={`cursor-dot is-${mode}`} style={{ x, y }} aria-hidden />
      <motion.div
        className={`cursor-ring ${ringMode} is-${mode}`}
        style={{ x: ringX, y: ringY }}
        aria-hidden
      >
        <div className="cursor-ring-inner">
          <span className="cursor-label">{label}</span>
        </div>
      </motion.div>
    </>
  );
}
