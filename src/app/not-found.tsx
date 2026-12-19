"use client";

import Link from "next/link";
import { useRef } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

/** 复用 Gate 的 3D 场景，雕塑处于扭曲状态 */
const LostScene = dynamic(() => import("@/three/scenes/GateScene"), { ssr: false });

export default function NotFound() {
  // 固定在入场完成态：镜头不推进，雕塑只在原地起伏
  const progressRef = useRef(1);

  return (
    <div className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="absolute inset-0" aria-hidden>
        <LostScene progressRef={progressRef} lost />
      </div>
      {/* 压暗，保证文字可读 */}
      <div className="absolute inset-0 bg-void/60" aria-hidden />

      <div className="relative flex flex-col items-center">
        <motion.p
          className="section-label"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
        >
          Lost in the void
        </motion.p>

        <motion.h1
          className="display-title mt-6 text-[22vw] leading-none text-stroke md:text-[14vw]"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
        >
          404
        </motion.h1>

        <motion.p
          className="mt-6 max-w-md font-mono text-xs leading-relaxed tracking-brutal text-muted"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8 }}
        >
          这扇门后面什么都没有。回到入口，重新探索。
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="mt-10 flex flex-wrap items-center justify-center gap-6"
        >
          <Link href="/" className="btn-ghost px-8 py-3 font-mono text-xs tracking-brutal">
            ← Back to the gate
          </Link>
          <Link
            href="/music"
            className="font-mono text-xs tracking-brutal text-muted transition-colors hover:text-chrome"
          >
            The archive →
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
