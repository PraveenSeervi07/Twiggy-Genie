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
    "venom-cta bg-surface-aubergine text-surface-canvas border border-surface-aubergine shadow-[0_3px_10px_rgba(33,19,33,0.22)] hover:border-accent-coral active:bg-surface-aubergine-deep",
  secondary:
    "bg-surface-card text-ink-primary border border-border-strong hover:bg-surface-subtle hover:border-accent-coral/60",
  warm:
    "bg-accent-coral text-white border border-accent-coral shadow-[0_3px_10px_rgba(229,108,67,0.28)] hover:bg-accent-terracotta active:bg-[#A63D1B]",
  saffron:
    "bg-accent-saffron text-surface-aubergine border border-accent-saffron shadow-[0_2px_8px_rgba(241,199,91,0.3)] hover:bg-[#E7B83E]",
  ghost:
    "bg-transparent text-ink-primary border border-transparent hover:bg-surface-subtle",
  destructive:
    "bg-safety-block text-white border border-safety-block hover:bg-[#7F1D1D] active:bg-[#651717]",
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
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-coral",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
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
