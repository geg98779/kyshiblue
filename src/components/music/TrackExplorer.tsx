"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import EqBars from "@/components/music/EqBars";
import type { Track } from "@/types";
import { genres } from "@/data/genres";

export default function TrackExplorer({ tracks }: { tracks: Track[] }) {
  const [genre, setGenre] = useState("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      tracks.filter((t) => {
        const mg = genre === "all" || t.genres.includes(genre);
        const q = query.trim().toLowerCase();
        const mq =
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.artistName.toLowerCase().includes(q);
        return mg && mq;
      }),
    [tracks, genre, query]
  );

  return (
    <div className="mt-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <Chip active={genre === "all"} onClick={() => setGenre("all")}>All</Chip>
          {genres.map((g) => (
            <Chip key={g.slug} active={genre === g.slug} onClick={() => setGenre(g.slug)}>
              {g.name}
            </Chip>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tracks…"
          aria-label="搜索单曲"
          className="input-chrome px-4 py-2.5 font-mono text-xs tracking-brutal md:w-56"
        />
      </div>

      <ul className="mt-10 space-y-px">
        {filtered.map((t, i) => (
          <motion.li
            key={t.slug}
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: Math.min(i * 0.04, 0.3) }}
            className="row-chrome group border-b border-white/10 p-5 pl-6 hover:bg-white/[0.03]"
          >
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span className="relative inline-flex w-6 shrink-0 items-center font-mono text-xs text-muted">
                <span className="transition-opacity duration-300 group-hover:opacity-0">{String(i + 1).padStart(2, "0")}</span>
                <span className="eq-bars absolute left-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  <EqBars />
                </span>
              </span>
              <h2 className="font-display text-xl tracking-wide text-bone transition-colors duration-300 group-hover:text-chrome md:text-2xl">
                {t.title}
              </h2>
              <span className="font-mono text-xs text-muted">{t.artistName}</span>
              {t.album && (
                <Link
                  href={`/music/albums/${t.album}`}
                  className="font-mono text-xs text-bone/70 transition-colors hover:text-bone"
                >
                  {t.albumTitle} →
                </Link>
              )}
              <span className="relative ml-auto inline-flex w-16 shrink-0 justify-end font-mono text-xs text-muted">
                <span className="transition-opacity duration-300 group-hover:opacity-0">{t.year}</span>
                <span className="absolute right-0 text-chrome opacity-0 transition-opacity duration-300 group-hover:opacity-100">▶ PLAY</span>
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              {t.feeling}
            </p>
            {t.links.youtube && (
              <a
                href={t.links.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block font-mono text-[10px] tracking-brutal text-muted transition-colors hover:text-bone"
              >
                Listen ↗
              </a>
            )}
          </motion.li>
        ))}
      </ul>
      {filtered.length === 0 && (
        <p className="mt-16 text-center font-mono text-xs tracking-brutal text-muted">
          Nothing found in the void.
        </p>
      )}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 font-mono text-[10px] tracking-brutal ${
        active ? "chip chip-on" : "chip text-muted"
      }`}
    >
      {children}
    </button>
  );
}
