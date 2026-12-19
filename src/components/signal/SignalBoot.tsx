"use client";

import { useEffect } from "react";
import { applySignal, readSignal } from "@/lib/signal";

/** 每个页面挂载时恢复用户在首页 Signal Generator 调过的氛围 */
export default function SignalBoot() {
  useEffect(() => {
    const saved = readSignal();
    if (saved) applySignal(saved);
  }, []);

  return null;
}
