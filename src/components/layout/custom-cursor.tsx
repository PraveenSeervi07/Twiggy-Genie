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
          className={`flex items-center gap-1.5 rounded-full border-2 border-[#F8EBD7] bg-[#211321] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F1C75B] shadow-[0_6px_20px_rgba(33,19,33,0.35)] transition-transform duration-100 ${
            pressed ? "scale-90" : "scale-100"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#E56C43]" />
          <span>{label}</span>
        </div>
      ) : (
        <div
          className={`flex items-center justify-center rounded-full border-2 border-[#F8EBD7] transition-all duration-150 ${
            pressed ? "scale-75" : "scale-100"
          } ${
            isButton
              ? "h-9 w-9 bg-[#E56C43]/30 shadow-[0_0_0_2px_rgba(33,19,33,0.75)]"
              : isText
                ? "h-6 w-6 bg-[#211321]/25 shadow-[0_0_0_1.5px_rgba(229,108,67,0.8)]"
                : "h-4 w-4 bg-[#E56C43] shadow-[0_0_0_2px_#211321]"
          }`}
        />
      )}
    </div>
  );
}
