"use client";

import * as React from "react";

const PHRASES = [
  "editorial soul",
  "verified safety",
  "hidden gems",
  "dietary clarity",
] as const;

export function TypewriterHeroPhrase() {
  const [phraseIdx, setPhraseIdx] = React.useState(0);
  const [charCount, setCharCount] = React.useState<number>(PHRASES[0].length);
  const [deleting, setDeleting] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  React.useEffect(() => {
    if (reducedMotion) return;
    const target = PHRASES[phraseIdx] ?? PHRASES[0];

    let delay = deleting ? 45 : 75;
    if (!deleting && charCount === target.length) {
      delay = 1900;
    } else if (deleting && charCount === 0) {
      delay = 240;
    }

    const timer = window.setTimeout(() => {
      if (!deleting && charCount < target.length) {
        setCharCount((c) => c + 1);
      } else if (!deleting && charCount === target.length) {
        setDeleting(true);
      } else if (deleting && charCount > 0) {
        setCharCount((c) => c - 1);
      } else {
        setDeleting(false);
        setPhraseIdx((idx) => (idx + 1) % PHRASES.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [charCount, deleting, phraseIdx, reducedMotion]);

  const currentPhrase = PHRASES[phraseIdx] ?? PHRASES[0];
  const displayed = reducedMotion
    ? PHRASES[0]
    : currentPhrase.slice(0, charCount);

  return (
    <span className="inline-flex min-w-0 items-baseline">
      <em className="font-display font-normal italic text-accent-coral">
        {displayed}
      </em>
      {!reducedMotion ? (
        <span
          aria-hidden="true"
          className="ml-1 inline-block h-[0.82em] w-[3px] translate-y-[0.06em] rounded-full bg-accent-saffron motion-safe:animate-pulse"
        />
      ) : null}
    </span>
  );
}
