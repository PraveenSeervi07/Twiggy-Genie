"use client";

import * as React from "react";

type CursorIntent =
  | "default"
  | "text"
  | "button"
  | "restaurant"
  | "dish"
  | "gallery"
  | "drag";

const INTENT_LABELS: Record<CursorIntent, string | null> = {
  default: null,
  text: null,
  button: null,
  restaurant: "Explore",
  dish: "View Dish",
  gallery: "Browse",
  drag: "Drag",
};

export function resolveCursorIntent(target: EventTarget | null): CursorIntent {
  if (typeof Element === "undefined" || !(target instanceof Element)) {
    return "default";
  }

  const tagged = target.closest<HTMLElement>("[data-cursor]");
  if (tagged) {
    const val = tagged.dataset.cursor;
    if (
      val === "restaurant" ||
      val === "dish" ||
      val === "gallery" ||
      val === "drag" ||
      val === "button" ||
      val === "text"
    ) {
      return val;
    }
  }

  if (target.closest("button, a, [role='button'], [role='tab'], summary")) {
    return "button";
  }

  if (
    target.closest(
      "p, h1, h2, h3, h4, li, input, textarea, label, span, blockquote",
    )
  ) {
    return "text";
  }

  return "default";
}

export function CustomCursor() {
  const [enabled, setEnabled] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const [intent, setIntent] = React.useState<CursorIntent>("default");
  const cursorRef = React.useRef<HTMLDivElement>(null);
  const targetPos = React.useRef({ x: -100, y: -100 });
  const currentPos = React.useRef({ x: -100, y: -100 });

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateAvailability = () => {
      setEnabled(finePointer.matches && !reducedMotion.matches);
    };
    updateAvailability();

    finePointer.addEventListener("change", updateAvailability);
    reducedMotion.addEventListener("change", updateAvailability);
    return () => {
      finePointer.removeEventListener("change", updateAvailability);
      reducedMotion.removeEventListener("change", updateAvailability);
    };
  }, []);

  React.useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    const animate = () => {
      const dx = targetPos.current.x - currentPos.current.x;
      const dy = targetPos.current.y - currentPos.current.y;
      currentPos.current.x += dx * 0.24;
      currentPos.current.y += dy * 0.24;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentPos.current.x}px, ${currentPos.current.y}px, 0)`;
      }
      rafId = window.requestAnimationFrame(animate);
    };

    const onPointerMove = (e: PointerEvent) => {
      targetPos.current.x = e.clientX;
      targetPos.current.y = e.clientY;
      setVisible(true);
      setIntent(resolveCursorIntent(e.target));
    };

    const onPointerLeave = () => setVisible(false);
    const onPointerDown = () => setPressed(true);
    const onPointerUp = () => setPressed(false);

    rafId = window.requestAnimationFrame(animate);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  const label = INTENT_LABELS[intent];
  const isPill = label !== null;
  const isButton = intent === "button";
  const isText = intent === "text";

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-[100] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-150 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {isPill ? (
        <div
          className={`glass-popover flex items-center gap-1.5 rounded-full border-accent-primary/50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-primary transition-transform duration-100 ${
            pressed ? "scale-90" : "scale-100"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-accent-coral" />
          <span>{label}</span>
        </div>
      ) : (
        <div
          className={`flex items-center justify-center rounded-full border transition-all duration-150 ${
            pressed ? "scale-75" : "scale-100"
          } ${
            isButton
              ? "h-9 w-9 border-accent-primary/80 bg-accent-primary/15 shadow-[0_0_20px_rgba(201,82,43,0.28)]"
              : isText
                ? "h-5 w-5 border-accent-coral/70 bg-accent-coral/15"
                : "h-3.5 w-3.5 border-ink-primary/80 bg-accent-coral shadow-[0_0_12px_rgba(238,117,76,0.55)]"
          }`}
        />
      )}
    </div>
  );
}
