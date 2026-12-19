"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

/** 上一次渲染过的路由；首次加载为 null，只有客户端路由切换才播放转场 */
let lastPath: string | null = null;

/**
 * 液态金属转场：路由切换时一块金属幕布盖住新页面，随后向上掀起。
 * 硬加载（首次打开 / 刷新）不播放，首页有自己的 Gate 入场。
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const play = lastPath !== null && lastPath !== pathname && !reduced;

  useEffect(() => {
    lastPath = pathname;
  }, [pathname]);

  return (
    <>
      {children}
      {play && (
        <motion.div
          className="page-wipe"
          aria-hidden
          initial={{ scaleY: 1 }}
          animate={{ scaleY: 0 }}
          transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}
          style={{ transformOrigin: "50% 0%" }}
        />
      )}
    </>
  );
}
