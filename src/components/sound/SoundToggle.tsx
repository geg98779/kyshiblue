"use client";

import { useSyncExternalStore } from "react";
import { sound } from "@/lib/sound";

function useSoundState() {
  return useSyncExternalStore(sound.subscribe, sound.getSnapshot, sound.getSnapshot);
}

/** 导航栏的声音开关：三根小音柱在出声时跳动 */
export default function SoundToggle() {
  const { muted, ready } = useSoundState();

  return (
    <button
      type="button"
      data-sound="none"
      onClick={() => {
        const next = !muted;
        sound.setMuted(next);
        // 开启后的第一声：确认音，也让人知道声音回来了
        if (!next) window.setTimeout(() => sound.play("click"), 120);
      }}
      aria-pressed={!muted}
      aria-label={muted ? "Turn sound on" : "Mute sound"}
      title={muted ? "Sound off" : "Sound on"}
      className="flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 font-mono text-[10px] tracking-brutal text-muted transition-colors hover:text-bone"
    >
      <span className={`sound-bars${!muted && ready ? " is-live" : ""}`} aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <span className="hidden lg:inline">{muted ? "Sound off" : "Sound on"}</span>
    </button>
  );
}
