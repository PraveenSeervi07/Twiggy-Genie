import * as React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "warm"
  | "saffron"
  | "ghost"
  | "destructive";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "venom-cta bg-accent-primary text-[var(--theme-on-accent)] font-semibold border border-accent-primary/90 shadow-[0_8px_24px_-8px_rgba(201,82,43,0.42)] hover:border-accent-coral",
  secondary:
    "glass-pill text-ink-primary font-medium hover:border-accent-primary/55 hover:text-accent-primary",
  warm:
    "bg-accent-terracotta text-white font-semibold border border-accent-coral/80 shadow-[0_6px_20px_-6px_rgba(201,82,43,0.4)] hover:bg-[#8A2F14] active:bg-[#73260F]",
  saffron:
    "bg-accent-primary text-[var(--theme-on-accent)] font-semibold border border-accent-primary shadow-[0_6px_18px_-6px_rgba(201,82,43,0.35)] hover:opacity-90",
  ghost:
    "bg-transparent text-ink-primary border border-transparent hover:bg-surface-subtle/75",
  destructive:
    "bg-[#991B1B] text-white border border-red-500/40 hover:bg-[#7F1D1D] active:bg-[#651717]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2 text-sm",
  md: "min-h-11 px-5 py-2.5 text-sm",
  lg: "min-h-12 px-6 py-3 text-base",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleOptions = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition-all duration-200 select-none whitespace-nowrap",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary",
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonVariants({ variant, size, className })}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
