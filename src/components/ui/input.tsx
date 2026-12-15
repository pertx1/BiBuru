import * as React from "react";
import { cn } from "@/lib/utils";

/** text-base evita el zoom automático de Safari en iOS al enfocar el campo. */
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "field-control min-h-11 w-full rounded-md border border-[var(--color-field)] bg-surface px-3 text-base placeholder:text-muted focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)] disabled:opacity-50 md:min-h-10 md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
