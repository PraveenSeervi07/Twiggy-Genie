"use client";

import * as React from "react";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ✦✧✶";

export function FloralScramble({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [rendered, setRendered] = React.useState(text);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setRendered(text);
      return;
    }

    let step = 0;
    const totalSteps = Math.max(6, text.length);
    const id = window.setInterval(() => {
      step += 1;
      const revealCount = Math.floor((step / totalSteps) * text.length);
      const next = text
        .split("")
        .map((ch, idx) => {
          if (ch === " " || idx < revealCount) return ch;
          return GLYPHS[(idx + step) % GLYPHS.length] ?? ch;
        })
        .join("");
      setRendered(next);
      if (step >= totalSteps) {
        window.clearInterval(id);
        setRendered(text);
      }
    }, 28);

    return () => window.clearInterval(id);
  }, [text]);

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span>{rendered}</span>
    </span>
  );
}
