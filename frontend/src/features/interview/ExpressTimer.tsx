"use client";

import { useEffect, useState } from "react";

import styles from "./ExpressPractice.module.css";

export function ExpressTimer({ startedAt, durationSeconds }: { startedAt: number; durationSeconds: number }) {
  const [now, setNow] = useState(startedAt);
  const deadline = startedAt + durationSeconds * 1000;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [deadline]);

  return seconds > 0 ? (
    <span role="timer" aria-label="Temps restant" className={styles.timer}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  ) : (
    <span role="status" className={styles.timer}>Temps écoulé</span>
  );
}
