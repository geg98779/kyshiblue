"use client";

import Link from "next/link";
import { useRef } from "react";
import { motion } from "framer-motion";
import type { Album } from "@/types";
import CoverArt from "./CoverArt";
import { sound } from "@/lib/sound";

export default function AlbumCard({ album, index = 0 }: { album: Album; index?: number }) {
  const tiltRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<{ x: number; y: number; t: number } | null>(null);

  // 跟手倾斜：鼠标在卡片内的位置 → rotateX / rotateY（只写 CSS 变量，不触发重渲染）
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!el || e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-py * 8).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(px * 8).toFixed(2)}deg`);

    // 滑动声跟着指针速度走，停手后由引擎自己收掉
    const now = performance.now();
    const prev = lastPointer.current;
    lastPointer.current = { x: e.clientX, y: e.clientY, t: now };
    if (prev) {
      const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
      const speed = dist / Math.max(now - prev.t, 1);
      sound.slide(Math.min(speed / 1.6, 1));
    }
  };

  const resetTilt = () => {
    const el = tiltRef.current;
    el?.style.setProperty("--rx", "0deg");
    el?.style.setProperty("--ry", "0deg");
    lastPointer.current = null;
  };

  return (
    <div
      ref={tiltRef}
      className="relative hover:z-10"
      onPointerMove={onPointerMove}
      onPointerLeave={resetTilt}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.5, delay: Math.min(index * 0.06, 0.4) }}
      >
        <motion.div
          whileHover={{ y: -6 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 300, damping: 22 }}
        >
          <div className="tilt-inner">
            <Link
              href={`/music/albums/${album.slug}`}
              className="group block"
              data-cursor="Open"
              data-sound-click="cardOpen"
            >
              <div className="relative">
                <div className="cover-chrome">
                  <div className="relative">
                    <div className="transition-transform duration-700 ease-out group-hover:scale-[1.06]">
                      <CoverArt
                        cover={album.cover}
                        coverImage={album.coverImage}
                        title={album.title}
                        artistName={album.artistName}
                      />
                    </div>
                    {/* 评分玻璃徽章 */}
                    <span className="absolute right-2 top-2 z-[3] rounded-full border border-white/25 bg-void/65 px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] text-bone backdrop-blur-md">
                      {album.rating.toFixed(1)}
                    </span>
                    {/* Hover 底部信息条 */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] flex translate-y-full items-center justify-between bg-gradient-to-t from-void/95 to-transparent px-3 pb-2 pt-8 transition-transform duration-500 group-hover:translate-y-0">
                      <span className="font-mono text-[10px] tracking-brutal text-bone">
                        {album.year} · {album.rating.toFixed(1)}
                      </span>
                      <span className="font-mono text-[10px] tracking-brutal text-bone">
                        Open →
                      </span>
                    </div>
                  </div>
                </div>
                {/* 封面倒影：悬浮时出现在封面下方 */}
                {album.coverImage && (
                  <div className="cover-reflect" aria-hidden>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={album.coverImage} alt="" loading="lazy" />
                  </div>
                )}
              </div>
              <div className="relative z-[1] mt-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm tracking-wide text-bone">
                    {album.title}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-muted">
                    {album.artistName} · {album.year}
                  </p>
                </div>
                <span className="font-mono text-xs text-chrome">
                  {album.rating.toFixed(1)}
                </span>
              </div>
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
