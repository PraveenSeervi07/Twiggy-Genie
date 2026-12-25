import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      id,
      label,
      error,
      hint,
      "aria-invalid": ariaInvalidProp,
      "aria-describedby": ariaDescribedByProp,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const isInvalid = ariaInvalidProp === true || ariaInvalidProp === "true" || Boolean(error);

    const describedBy = [ariaDescribedByProp, hintId, errorId]
      .filter(Boolean)
      .join(" ") || undefined;

    const inputElement = (
      <input
        ref={ref}
        id={inputId}
        type={type}
        aria-invalid={isInvalid ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "block w-full min-h-11 rounded-xl border bg-surface-card px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-secondary/70 backdrop-blur-md",
          "transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary",
          "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-55",
          isInvalid
            ? "border-safety-block/70 focus-visible:outline-safety-block"
            : "border-border-hairline hover:border-border-strong",
          className,
        )}
        {...props}
      />
    );

    if (!label && !hint && !error) {
      return inputElement;
    }

    return (
      <div className="space-y-1.5">
        {label ? (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-ink-primary"
          >
            {label}
          </label>
        ) : null}
        {inputElement}
        {hint && !error ? (
          <p id={hintId} className="text-xs text-ink-secondary">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p
            id={errorId}
            role="alert"
            className="text-xs font-medium text-safety-block"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = "Input";
