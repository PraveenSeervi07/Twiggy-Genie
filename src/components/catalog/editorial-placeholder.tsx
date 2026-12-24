import { cn } from "@/lib/utils";

export function EditorialPlaceholder({
  name,
  subtitle,
  className,
}: {
  name: string;
  subtitle?: string;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  return (
    <div
      aria-hidden="true"
      className={cn(
        "blueprint-surface relative flex items-center justify-center overflow-hidden rounded-xl border border-border-hairline bg-surface-aubergine text-surface-canvas",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-1 px-4 text-center">
        <span className="font-display text-3xl font-medium tracking-[-0.04em] text-accent-saffron">
          {initials || "TG"}
        </span>
        {subtitle ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent-mauve">
            {subtitle.replaceAll("_", " ")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
