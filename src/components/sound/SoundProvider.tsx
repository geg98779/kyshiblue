"use client";

import { useEffect } from "react";
import { sound } from "@/lib/sound";

/**
 * 挂在根布局：恢复静音偏好、监听首次手势解锁音频、全局委托播放
 * data-sound-hover / data-sound-click 指定的音效，以及按钮 / chip 的通用点击音。
 */
export default function SoundProvider() {
  useEffect(() => sound.install(), []);
  return null;
}
